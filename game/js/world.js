'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - the level runtime: tiles, player, enemies, boss, pickups.
// ---------------------------------------------------------------------------

const GRAVITY = 0.55;
const MAX_FALL = 12;
const RUN_SPEED = 4.2;
const JUMP_VEL = -11.6;
const SPRING_VEL = -18;
const STOMP_BOUNCE = -8.5;

class Level {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.world = def.world;
    const data = def.build();
    this.w = data.w; this.h = data.h;
    this.pw = this.w * TILE; this.ph = this.h * TILE;
    this.grid = data.grid.map((r) => r.split(''));
    this.signs = [];
    this.enemies = [];
    this.pickups = [];
    this.platforms = [];
    this.springs = [];
    this.checkpoints = [];
    this.projectiles = [];
    this.waves = [];
    this.particles = [];
    this.crumbles = new Map();
    this.gooTiles = [];
    this.exit = null;
    this.boss = null;
    this.totalSpoons = 0;
    this.spawn = { x: 64, y: 64 };
    let goldenIdx = 0;
    let signIdx = 0;
    const signTexts = data.signs.slice().sort((a, b) => a.y - b.y || a.x - b.x);
    const signAt = (x, y) => data.signs.find((s) => s.x === x && s.y === y) || signTexts[signIdx++] || {};

    for (let ty = 0; ty < this.h; ty++) {
      for (let tx = 0; tx < this.w; tx++) {
        const c = this.grid[ty][tx];
        const px = tx * TILE, py = ty * TILE;
        let clear = true;
        switch (c) {
          case 'S': this.spawn = { x: px + 6, y: py + TILE - 46 }; break;
          case 'C': this.checkpoints.push({ x: px, y: py, w: TILE, h: TILE, active: false, t: 0 }); break;
          case 'E': this.exit = { x: px, y: py - 24, w: 64, h: 56 }; break;
          case 'o': this.pickups.push({ type: 'spoon', x: px + 16, y: py + 16, t: Math.random() * 6 }); this.totalSpoons++; break;
          case 'G': this.pickups.push({ type: 'golden', x: px + 16, y: py + 16, idx: goldenIdx++, t: 0 }); break;
          case 'h': this.pickups.push({ type: 'heart', x: px + 16, y: py + 16, t: 0 }); break;
          case 'i': { const sg = signAt(tx, ty); this.signs.push({ x: px, y: py, text: sg.text, touch: sg.touch }); break; }
          case 'T': this.springs.push({ x: px, y: py, w: TILE, h: TILE, anim: 0 }); break;
          case 'M': this.platforms.push(new MovingPlatform(px, py, 'x', 3 * TILE)); break;
          case 'V': this.platforms.push(new MovingPlatform(px, py, 'y', -5 * TILE)); break;
          case 'B': this.boss = new SlimeKing(px, py); break;
          case 'g': case 'b': case 'r': case 'k': case 'f':
            this.enemies.push(new Slime(c, px + 16, py + TILE)); break;
          case 'x': this.crumbles.set(tx + ',' + ty, { tx, ty, state: 0, t: 0 }); clear = false; break;
          case '~': this.gooTiles.push({ tx, ty, top: ty === 0 || this.grid[ty - 1][tx] !== '~' }); clear = false; break;
          default: clear = false;
        }
        if (clear) this.grid[ty][tx] = ' ';
      }
    }
    this.goldenCount = goldenIdx;
  }

  tile(tx, ty) {
    if (tx < 0 || tx >= this.w) return '#';
    if (ty < 0 || ty >= this.h) return ' ';
    return this.grid[ty][tx];
  }
  solid(tx, ty) {
    const c = this.tile(tx, ty);
    if (c === '#') return true;
    if (c === 'x') return this.crumbles.get(tx + ',' + ty).state < 2;
    return false;
  }
  oneWay(tx, ty) { return this.tile(tx, ty) === '='; }
  solidAtPx(x, y) { return this.solid(Math.floor(x / TILE), Math.floor(y / TILE)); }
  standableAtPx(x, y) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return this.solid(tx, ty) || this.oneWay(tx, ty);
  }
}

// Move a body through the tile map. Returns flags about what was hit.
// body: {x,y,w,h,vx,vy}. opts.dropThrough ignores one-way tiles.
function moveBody(level, b, opts = {}) {
  const res = { hitX: false, hitY: false, landed: false, ceiling: false };
  // --- X axis
  if (b.vx !== 0) {
    b.x += b.vx;
    const y0 = Math.floor(b.y / TILE), y1 = Math.floor((b.y + b.h - 0.01) / TILE);
    if (b.vx > 0) {
      const tx = Math.floor((b.x + b.w) / TILE);
      for (let ty = y0; ty <= y1; ty++) if (level.solid(tx, ty)) { b.x = tx * TILE - b.w; res.hitX = true; break; }
    } else {
      const tx = Math.floor(b.x / TILE);
      for (let ty = y0; ty <= y1; ty++) if (level.solid(tx, ty)) { b.x = (tx + 1) * TILE; res.hitX = true; break; }
    }
  }
  // --- Y axis
  const prevBottom = b.y + b.h;
  b.y += b.vy;
  const x0 = Math.floor((b.x + 0.01) / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE);
  if (b.vy > 0) {
    const ty = Math.floor((b.y + b.h) / TILE);
    const top = ty * TILE;
    for (let tx = x0; tx <= x1; tx++) {
      const s = level.solid(tx, ty);
      const ow = !s && !opts.dropThrough && level.oneWay(tx, ty) && prevBottom <= top + 0.5;
      if (s || ow) { b.y = top - b.h; res.hitY = true; res.landed = true; break; }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = x0; tx <= x1; tx++) if (level.solid(tx, ty)) { b.y = (ty + 1) * TILE; res.hitY = true; res.ceiling = true; break; }
  }
  return res;
}

// ---------------------------------------------------------------------------
class MovingPlatform {
  constructor(x, y, axis, range) {
    this.x0 = x; this.y0 = y; this.x = x; this.y = y;
    this.w = 3 * TILE; this.h = 14;
    this.axis = axis; this.range = range;
    this.t = 0; this.dx = 0; this.dy = 0;
    this.speed = axis === 'x' ? 0.016 : 0.012;
  }
  update() {
    this.t += 1;
    const k = 0.5 - 0.5 * Math.cos(this.t * this.speed);
    const nx = this.axis === 'x' ? this.x0 + this.range * k : this.x0;
    const ny = this.axis === 'y' ? this.y0 + this.range * k : this.y0;
    this.dx = nx - this.x; this.dy = ny - this.y;
    this.x = nx; this.y = ny;
  }
}

// ---------------------------------------------------------------------------
const SLIME_TYPES = {
  g: { img: 'slime_green', speed: 0.8, hp: 1, points: 1 },
  r: { img: 'slime_red', speed: 1.5, hp: 2, points: 2 },
  b: { img: 'slime_blue', speed: 0, hp: 1, points: 2 },
  k: { img: 'slime_grey', speed: 0.6, hp: 2, points: 3, spiky: true },
  f: { img: 'slime_purple', speed: 1.0, hp: 1, points: 2, flying: true },
  mini: { img: 'slime_green', speed: 1.8, hp: 1, points: 1, small: true },
  miniBlue: { img: 'slime_blue', speed: 0, hp: 1, points: 1, small: true, hopper: true },
};

class Slime {
  constructor(type, cx, bottom) {
    this.type = type;
    const T = SLIME_TYPES[type];
    this.T = T;
    this.small = !!T.small;
    this.w = this.small ? 28 : 40;
    this.h = this.small ? 22 : 32;
    this.x = cx - this.w / 2; this.y = bottom - this.h;
    this.vx = 0; this.vy = 0;
    this.dir = -1;
    this.hp = T.hp;
    this.flash = 0;
    this.dead = false; this.deadT = 0;
    this.t = Math.random() * 100;
    this.onGround = false;
    this.hopT = 60 + Math.random() * 60;
    this.baseX = this.x; this.baseY = this.y;
    this.squash = 0;
    this.remove = false;
  }
  get cx() { return this.x + this.w / 2; }
  update(level, player) {
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.dead) { this.deadT++; if (this.deadT > 24) this.remove = true; return; }
    const T = this.T;
    if (T.flying) {
      const k = Math.sin(this.t * 0.02);
      this.x = this.baseX + k * 3 * TILE;
      this.dir = Math.cos(this.t * 0.02) > 0 ? 1 : -1;
      this.y = this.baseY - 8 + Math.sin(this.t * 0.07) * 20;
      return;
    }
    if (this.type === 'b' || T.hopper) {
      if (this.onGround) {
        this.vx *= 0.7;
        this.hopT--;
        const near = Math.abs(player.cx - this.cx) < 320 && Math.abs(player.cy - this.y) < 200;
        if (this.hopT <= 0) {
          this.dir = player.cx < this.cx ? -1 : 1;
          if (near) { this.vy = -9.5; this.vx = this.dir * 2.6; } else { this.vy = -5; this.vx = 0; }
          this.hopT = 70 + Math.random() * 50;
          this.squash = -8;
          this.onGround = false;
        }
      }
    } else {
      // walkers: patrol, turn at walls and ledges
      this.vx = this.dir * T.speed;
      if (this.onGround) {
        const fx = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
        if (!level.standableAtPx(fx, this.y + this.h + 4)) { this.dir *= -1; this.vx = this.dir * T.speed; }
      }
    }
    this.vy = Math.min(this.vy + GRAVITY, MAX_FALL);
    const r = moveBody(level, this);
    if (r.hitX) this.dir *= -1;
    const was = this.onGround;
    this.onGround = r.landed;
    if (r.landed && !was) this.squash = 6;
    if (this.squash > 0) this.squash -= 0.5; else if (this.squash < 0) this.squash += 0.5;
    if (this.y > level.ph + 100) this.remove = true;
  }
  hit(dmg, game, fromX) {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 12;
    if (this.hp <= 0) {
      this.dead = true; this.deadT = 0;
      Sound.play('squish');
      const col = { g: '#a8c46a', r: '#d0608a', b: '#6f9ccc', k: '#a8a8a0', f: '#9878c8', mini: '#a8c46a', miniBlue: '#6f9ccc' }[this.type];
      game.burst(this.cx, this.y + this.h / 2, col, 14);
      game.addScore(this.T.points);
      if (this.small && game.player.hp < game.player.maxHp && Math.random() < 0.3) {
        game.level.pickups.push({ type: 'heart', x: this.cx, y: this.y, t: 0, vy: -4, falling: true });
      }
    } else {
      Sound.play('stomp');
      if (fromX != null) this.vx = sign(this.cx - fromX) * 3;
    }
    return true;
  }
  draw(ctx, cam) {
    const img = Assets.images[this.T.img];
    const scale = this.small ? 0.25 : 0.36;
    let w = 160 * scale, h = 141 * scale;
    let sx = 1, sy = 1;
    if (this.dead) { sy = Math.max(0.05, 1 - this.deadT / 12); sx = 1 + this.deadT / 20; }
    else {
      const wob = Math.sin(this.t * 0.15) * 0.05;
      sx = 1 + wob + this.squash * 0.02; sy = 1 - wob - this.squash * 0.025;
    }
    const cx = this.cx - cam.x, by = this.y + this.h + 3 - cam.y;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(by));
    ctx.scale(sx * (this.dir > 0 ? -1 : 1), sy);
    if (this.dead) ctx.globalAlpha = Math.max(0, 1 - this.deadT / 24);
    if (this.T.flying) {
      // little wings
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const f = Math.sin(this.t * 0.5) * 6;
      ctx.beginPath(); ctx.ellipse(-w * 0.45, -h * 0.6, 12, 6 + f * 0.3, -0.6 + f * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.45, -h * 0.6, 12, 6 + f * 0.3, 0.6 - f * 0.05, 0, Math.PI * 2); ctx.fill();
    }
    ctx.drawImage(img, -w / 2, -h, w, h);
    if (this.T.spiky) {
      ctx.fillStyle = '#e8e8f0'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        const bx = i * 8, byy = -h + 6 + Math.abs(i) * 4;
        ctx.beginPath(); ctx.moveTo(bx - 5, byy + 4); ctx.lineTo(bx, byy - 10); ctx.lineTo(bx + 5, byy + 4); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }
    if (this.flash > 0 && this.flash % 4 < 2) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.6;
      ctx.drawImage(img, -w / 2, -h, w, h);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// The Slime King
// ---------------------------------------------------------------------------
class SlimeKing {
  constructor(px, py) {
    this.homeX = px; this.homeY = py;
    this.reset();
  }
  reset() {
    this.w = 112; this.h = 92;
    this.x = this.homeX - this.w / 2; this.y = -260;
    this.vx = 0; this.vy = 0;
    this.maxHp = 30; this.hp = this.maxHp;
    this.state = 'wait'; this.t = 0;
    this.dir = -1; this.flash = 0; this.invuln = 0;
    this.phase = 1; this.hops = 0; this.squash = 0;
    this.defeated = false; this.gone = false;
    this.started = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  setState(s) { this.state = s; this.t = 0; }
  update(level, game) {
    const p = game.player;
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.invuln > 0) this.invuln--;
    if (this.squash > 0) this.squash -= 0.5;
    const ground = () => {
      this.vy = Math.min(this.vy + GRAVITY, 14);
      const r = moveBody(level, this, { dropThrough: true }); // ledges are safe spots for the player
      if (r.hitX) { this.vx = 0; }
      return r;
    };
    switch (this.state) {
      case 'wait':
        if (this.t > 70) { this.setState('enter'); this.y = -260; this.vy = 0; Sound.play('roar'); }
        break;
      case 'enter': {
        const r = ground();
        if (r.landed) {
          Sound.play('thud'); game.shake(14); this.squash = 10;
          game.banner('THE SLIME KING', 'Stomp the king or pelt them with spoons!');
          Sound.playMusic('boss');
          this.started = true;
          this.setState('idle');
        }
        break;
      }
      case 'idle': {
        this.vx = 0; ground();
        this.dir = p.cx < this.cx ? -1 : 1;
        const wait = this.phase === 2 ? 34 : 56;
        if (this.t > wait && !p.dead) {
          const minis = level.enemies.filter((e) => !e.dead).length;
          const r = Math.random();
          if (this.phase === 2 && r < 0.25) this.setState('windup');
          else if (minis < (this.phase === 2 ? 3 : 2) && r < 0.5) this.setState('summon');
          else { this.hops = this.phase === 2 ? 2 : 1; this.hop(p); }
        }
        break;
      }
      case 'hop': {
        const r = ground();
        if (r.landed && this.t > 4) {
          Sound.play('thud'); game.shake(10); this.squash = 10;
          const gy = this.y + this.h;
          level.waves.push({ x: this.x - 20, y: gy - 22, w: 22, h: 22, vx: -5, t: 0 });
          level.waves.push({ x: this.x + this.w, y: gy - 22, w: 22, h: 22, vx: 5, t: 0 });
          game.dust(this.cx, gy, 16);
          this.hops--;
          if (this.hops > 0) { this.setState('pause'); } else this.setState('idle');
        }
        break;
      }
      case 'pause':
        this.vx = 0; ground();
        if (this.t > 16) this.hop(p);
        break;
      case 'summon':
        this.vx = 0; ground();
        this.squash = 4 + Math.sin(this.t * 0.6) * 4;
        if (this.t === 40) {
          Sound.play('roar');
          for (const d of [-1, 1]) {
            const m = new Slime(this.phase === 2 && d > 0 ? 'miniBlue' : 'mini', this.cx, this.y + 10);
            m.vy = -8; m.vx = d * 3; m.dir = d; m.onGround = false;
            level.enemies.push(m);
          }
          if (this.phase === 2) {
            // goo rains from the ceiling
            for (let i = 0; i < 5; i++) {
              const x = TILE * 2 + Math.random() * (level.pw - TILE * 4);
              level.waves.push({ x, y: -40 - i * 70, w: 16, h: 20, vx: 0, vy: 1, drop: true, t: 0 });
            }
          }
        }
        if (this.t > 60) this.setState('idle');
        break;
      case 'windup':
        this.vx = 0; ground();
        this.dir = p.cx < this.cx ? -1 : 1;
        this.squash = 6;
        if (this.t > 36) { this.vx = this.dir * 7.5; this.setState('charge'); Sound.play('roar'); }
        break;
      case 'charge': {
        this.vx = this.dir * 7.5;
        const r = ground();
        if (this.t % 4 === 0) game.dust(this.cx - this.dir * 40, this.y + this.h, 2);
        if (r.hitX) { Sound.play('thud'); game.shake(16); this.vx = 0; this.setState('stunned'); }
        break;
      }
      case 'recoil': {
        const r = ground();
        if (r.landed && this.t > 4) { Sound.play('thud'); game.shake(6); this.squash = 8; this.setState('idle'); }
        break;
      }
      case 'stunned':
        this.vx = 0; ground();
        if (this.t > 70) this.setState('idle');
        break;
      case 'dying':
        this.vx = 0; ground();
        if (this.t % 8 === 0) {
          game.burst(this.x + Math.random() * this.w, this.y + Math.random() * this.h, ['#e8c060', '#fff', '#c9a040'][this.t % 3], 10);
          Sound.play('stomp');
        }
        if (this.t === 120) {
          Sound.play('boom'); game.shake(20);
          game.burst(this.cx, this.cy, '#e8c060', 40); game.burst(this.cx, this.cy, '#ffffff', 30);
          this.gone = true;
          level.pickups.push({ type: 'special', x: this.cx, y: this.y + 20, t: 0, vy: -6, falling: true });
        }
        break;
    }
  }
  hop(p) {
    this.dir = p.cx < this.cx ? -1 : 1;
    const dx = p.cx - this.cx;
    this.vy = this.phase === 2 ? -14 : -13;
    this.vx = clamp(dx / 48, -5.5, 5.5);
    this.squash = 8;
    this.setState('hop');
  }
  vulnerable() { return this.started && !this.defeated && this.invuln <= 0 && this.state !== 'wait' && this.state !== 'enter'; }
  hit(dmg, game) {
    if (!this.vulnerable()) return false;
    this.hp -= dmg;
    this.flash = 20;
    this.invuln = dmg > 1 ? 70 : 8;
    Sound.play('bosshit');
    if (dmg > 1 && this.hp > 0) {
      // squashed from above: bounce away from the player so stomps can't be chained
      const p = game.player;
      const mid = game.level.pw / 2;
      const away = Math.abs(p.cx - this.cx) < 8 ? (this.cx < mid ? 1 : -1) : (this.cx > p.cx ? 1 : -1);
      this.vx = away * 5; this.vy = -9; this.dir = -away;
      this.setState('recoil');
    }
    game.burst(this.cx, this.y + 10, '#e8c060', 8);
    if (this.hp <= 0) {
      this.defeated = true;
      this.setState('dying');
      Sound.stopMusic();
      Sound.play('roar');
      for (const e of game.level.enemies) if (!e.dead) e.hit(99, game);
      game.level.waves.length = 0;
    } else if (this.phase === 1 && this.hp <= this.maxHp / 2) {
      this.phase = 2;
      game.banner('THE KING IS ANGRY!', '');
      Sound.play('roar');
      this.setState('summon');
    }
    return true;
  }
  draw(ctx, cam) {
    if (this.gone) return;
    const img = Assets.images.slime_gold;
    const w = 160 * 0.95, h = 141 * 0.95;
    let sx = 1 + this.squash * 0.02, sy = 1 - this.squash * 0.02;
    if (this.state === 'hop' || this.state === 'enter') { sx = 0.92; sy = 1.08; }
    if (this.state === 'windup') { sx += Math.sin(this.t) * 0.03; }
    const shakeX = this.state === 'dying' ? (Math.random() - 0.5) * 8 : this.state === 'stunned' ? Math.sin(this.t * 0.8) * 2 : 0;
    ctx.save();
    ctx.translate(Math.round(this.cx - cam.x + shakeX), Math.round(this.y + this.h + 6 - cam.y));
    ctx.scale(sx * (this.dir > 0 ? -1 : 1), sy);
    if (this.phase === 2 && !SlimeKing.angryImg) SlimeKing.angryImg = tinted(img, '#ff2a2a', 0.3);
    ctx.drawImage(this.phase === 2 ? SlimeKing.angryImg : img, -w / 2, -h, w, h);
    if (this.flash > 0 && this.flash % 4 < 2) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7;
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    drawCrown(ctx, -6, -h + 4, 1, this.state === 'stunned' ? Math.sin(this.t * 0.3) * 0.25 : -0.08);
    ctx.restore();
    if (this.state === 'stunned') {
      for (let i = 0; i < 3; i++) {
        const a = this.t * 0.1 + (i * Math.PI * 2) / 3;
        drawStar(ctx, this.cx - cam.x + Math.cos(a) * 40, this.y - 30 - cam.y + Math.sin(a) * 8, 6, '#fff3a0');
      }
    }
  }
}

function drawCrown(ctx, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(-34, -30); ctx.lineTo(-17, -14); ctx.lineTo(0, -38); ctx.lineTo(17, -14); ctx.lineTo(34, -30); ctx.lineTo(30, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e83a5a'; ctx.beginPath(); ctx.arc(0, -10, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3ac0e8'; ctx.beginPath(); ctx.arc(-20, -7, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(20, -7, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------
class Player {
  constructor(x, y) {
    this.w = 20; this.h = 46;
    this.maxHp = 3;
    this.respawn(x, y);
  }
  respawn(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.hp = this.maxHp;
    this.facing = 1;
    this.onGround = false;
    this.platform = null;
    this.coyote = 0; this.jumpBuf = 0;
    this.invuln = 60;
    this.throwT = 0; this.throwCd = 0;
    this.dead = false; this.deadT = 0;
    this.animT = 0; this.landT = 0;
    this.won = false;
    this.jumpHeld = false;
    this.dropT = 0;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get bottom() { return this.y + this.h; }

  update(game) {
    const level = game.level;
    if (this.invuln > 0) this.invuln--;
    if (this.throwT > 0) this.throwT--;
    if (this.throwCd > 0) this.throwCd--;
    if (this.landT > 0) this.landT--;
    if (this.dropT > 0) this.dropT--;
    if (this.dead) {
      this.deadT++;
      if (this.deadT < 30) { this.vy = Math.min(this.vy + GRAVITY, MAX_FALL); this.vx *= 0.9; if (!this.fellOut) moveBody(level, this); }
      return;
    }
    if (this.won) {
      this.vx *= 0.85; this.vy = Math.min(this.vy + GRAVITY, MAX_FALL);
      const r = moveBody(level, this); if (r.landed) this.onGround = true;
      this.animT += 1;
      return;
    }

    const left = Input.down('left'), right = Input.down('right');
    const ax = (right ? 1 : 0) - (left ? 1 : 0);
    // horizontal
    const accel = this.onGround ? 0.6 : 0.42;
    if (ax !== 0) {
      if (sign(this.vx) === ax && Math.abs(this.vx) > RUN_SPEED) {
        // moving faster than running speed (knockback etc): bleed it off
        this.vx = ax * Math.max(RUN_SPEED, Math.abs(this.vx) - 0.3);
      } else {
        this.vx = clamp(this.vx + ax * accel, -RUN_SPEED, RUN_SPEED);
      }
      this.facing = ax;
    } else {
      const fr = this.onGround ? 0.72 : 0.4;
      if (Math.abs(this.vx) <= fr) this.vx = 0; else this.vx -= sign(this.vx) * fr;
    }

    // jumping
    if (Input.pressed('jump')) this.jumpBuf = 7;
    else if (this.jumpBuf > 0) this.jumpBuf--;
    if (this.onGround) this.coyote = 7; else if (this.coyote > 0) this.coyote--;

    const standingOnOneWay = this.onGround && !this.platform && this.onOneWayOnly(level);
    if (this.jumpBuf > 0 && Input.down('down') && (standingOnOneWay || this.platform)) {
      // drop through
      this.dropT = 12; this.jumpBuf = 0; this.onGround = false; this.platform = null; this.coyote = 0;
      this.y += 2;
    } else if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vy = JUMP_VEL - Math.abs(this.vx) * 0.12;
      this.jumpBuf = 0; this.coyote = 0;
      this.onGround = false; this.platform = null;
      this.jumpHeld = true;
      Sound.play('jump');
      game.dust(this.cx, this.bottom, 4);
    }
    if (this.jumpHeld && !Input.down('jump') && this.vy < -3) { this.vy *= 0.5; this.jumpHeld = false; }
    if (this.vy >= 0) this.jumpHeld = false;

    // throwing
    if (Input.pressed('throw') && this.throwCd <= 0) {
      const mine = level.projectiles.filter((p) => p.owner === 'player').length;
      if (mine < 3) {
        level.projectiles.push({ owner: 'player', x: this.cx + this.facing * 10 - 8, y: this.y + this.h - 26, w: 16, h: 12, vx: this.facing * 9 + this.vx * 0.3, vy: 0, life: 46, rot: 0 });
        this.throwT = 14; this.throwCd = 16;
        Sound.play('throw');
      }
    }

    // gravity
    this.vy = Math.min(this.vy + GRAVITY, MAX_FALL);

    // riding a moving platform
    if (this.platform) {
      const p = this.platform;
      this.x += p.dx;
      if (this.x + this.w < p.x || this.x > p.x + p.w || this.vy < 0) this.platform = null;
      else { this.y = p.y - this.h; this.vy = Math.max(this.vy, 0); }
    }

    const wasGround = this.onGround;
    const preVy = this.vy;
    const prevBottom = this.bottom;
    const r = moveBody(level, this, { dropThrough: this.dropT > 0 });
    if (r.hitX) this.vx = 0;
    if (r.ceiling) this.vy = 0.5;
    this.onGround = r.landed;
    if (r.landed) { this.vy = 0; this.platform = null; }

    // land on moving platforms
    if (!this.onGround && this.vy >= 0 && this.dropT <= 0) {
      for (const p of level.platforms) {
        if (this.x + this.w > p.x + 2 && this.x < p.x + p.w - 2 && prevBottom <= p.y - p.dy + 1 && this.bottom >= p.y) {
          this.y = p.y - this.h; this.vy = 0; this.onGround = true; this.platform = p; break;
        }
      }
    } else if (this.platform && this.vy >= 0) {
      this.onGround = true;
    }

    if (this.onGround && !wasGround) {
      if (preVy > 7) { this.landT = 6; game.dust(this.cx, this.bottom, 6); Sound.play('land'); }
    }

    // keep inside level horizontally
    if (this.x < 0) { this.x = 0; this.vx = 0; }
    if (this.x + this.w > level.pw) { this.x = level.pw - this.w; this.vx = 0; }

    // running dust
    if (this.onGround && Math.abs(this.vx) > 3.5 && Math.random() < 0.15) game.dust(this.cx - this.facing * 6, this.bottom, 1);

    // anim clock
    this.animT += this.onGround ? Math.abs(this.vx) * 0.055 : 0.15;
  }

  onOneWayOnly(level) {
    const ty = Math.floor((this.bottom + 1) / TILE);
    const x0 = Math.floor(this.x / TILE), x1 = Math.floor((this.x + this.w - 0.01) / TILE);
    let ow = false;
    for (let tx = x0; tx <= x1; tx++) {
      if (level.solid(tx, ty)) return false;
      if (level.oneWay(tx, ty)) ow = true;
    }
    return ow;
  }

  frame() {
    if (this.dead) return [19, 20, 21, 22, 23][Math.min(4, Math.floor(this.deadT / 6))];
    if (this.won) return this.onGround ? [26, 27][Math.floor(this.animT / 12) % 2] : 44;
    if (this.throwT > 0) return [28, 29, 30, 30, 30][Math.min(4, Math.floor((14 - this.throwT) / 2))];
    if (this.invuln > 70) return 26;
    if (!this.onGround) {
      if (this.vy < -4) return 43;
      if (this.vy < -0.5) return 44;
      if (this.vy < 3) return 45;
      return 46 + (Math.floor(this.animT * 2) % 2);
    }
    if (this.landT > 0) return 41;
    const s = Math.abs(this.vx);
    if (s > 2.6) return 48 + (Math.floor(this.animT * 2.2) % 16);
    if (s > 0.2) return 32 + (Math.floor(this.animT * 2.5) % 8);
    return 64;
  }

  draw(ctx, cam, sheet) {
    if (this.invuln > 0 && !this.dead && !this.won && Math.floor(this.invuln / 4) % 2 === 0 && this.invuln < 85) return;
    const f = this.frame();
    const sx = (f % 8) * 64, sy = Math.floor(f / 8) * 64;
    const s = 1.0;
    ctx.save();
    ctx.translate(Math.round(this.cx - cam.x), Math.round(this.bottom - cam.y + 1));
    if (this.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, 64, 64, -32 * s - 1, -64 * s, 64 * s, 64 * s);
    ctx.restore();
  }
}
