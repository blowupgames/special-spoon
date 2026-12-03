'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - game controller: screens, gameplay loop, HUD.
// ---------------------------------------------------------------------------

const INTRO_PAGES = [
  { text: 'Every year, the village of Brothbury holds the Great Soup Festival.', art: 'pot' },
  { text: 'The festival soup may only be stirred with one utensil: the legendary SPECIAL SPOON.', art: 'spoon' },
  { text: 'But this year, the greedy Slime King slurped it right out of the pot!', art: 'king' },
  { text: 'Armed with a drawer full of ordinary spoons, you set off to bring it back.', art: 'hero' },
];

const ENDING_LINES = [
  'With a mighty SPLORCH, the Slime King melts away...',
  'You hold the Special Spoon high. It still smells faintly of soup.',
  'Back in Brothbury, the Great Soup Festival goes on after all.',
  'Everyone agrees it is the best soup ever stirred.',
];

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.t = 0;
    this.state = 'title';
    this.sel = 0;
    this.clicks = [];
    this.fade = 1;          // screen fade (1 = black)
    this.fadeTarget = 0;
    this.pending = null;    // action to run when fade completes
    this.mapSel = Math.max(0, Math.min(LEVELS.length - 1, Save.data.unlocked - 1));
    this.introPage = 0;
    this.endingT = 0;
    this.shakeAmt = 0;
    this.cam = { x: 0, y: 0 };
    this.bannerData = null;
    this.sheet = null;
    this.resetConfirm = 0;
    this.applySettings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('pointerdown', (e) => this.onPointer(e));
    Sound.playMusic('title');
  }

  applySettings() {
    const s = Save.data.settings;
    Sound.setVolumes(s.music, s.sfx);
    const base = Assets.images.hero;
    if (base) this.sheet = s.golden ? tinted(base, '#ffc830', 0.55) : tinted(base, '#3a6ad8', 0.42);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ww = window.innerWidth, wh = window.innerHeight;
    const scale = Math.min(ww / VIEW_W, wh / VIEW_H);
    const cw = Math.floor(VIEW_W * scale), ch = Math.floor(VIEW_H * scale);
    this.canvas.style.width = cw + 'px';
    this.canvas.style.height = ch + 'px';
    this.canvas.width = Math.floor(cw * dpr);
    this.canvas.height = Math.floor(ch * dpr);
    this.pixelScale = (cw * dpr) / VIEW_W;
  }

  onPointer(e) {
    Sound.unlock();
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VIEW_W;
    const y = ((e.clientY - r.top) / r.height) * VIEW_H;
    for (let i = this.clicks.length - 1; i >= 0; i--) {
      const c = this.clicks[i];
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { c.fn(); return; }
    }
    if (this.state === 'intro' || this.state === 'ending' || this.state === 'credits') this.tapAdvance = true;
  }
  click(x, y, w, h, fn) { this.clicks.push({ x, y, w, h, fn }); }

  go(fn) {
    if (this.pending) return;
    this.fadeTarget = 1;
    this.pending = fn;
  }

  // ------------------------------------------------------------------------
  update() {
    this.t++;
    Input.update();
    // fades
    if (this.fadeTarget > this.fade) {
      this.fade = Math.min(1, this.fade + 0.08);
      if (this.fade >= 1 && this.pending) { const p = this.pending; this.pending = null; p(); this.fadeTarget = 0; Input.clear(); }
    } else if (this.fadeTarget < this.fade) this.fade = Math.max(0, this.fade - 0.06);
    if (this.pending) return;

    const playing = this.state === 'play';
    if (!playing && document.body.classList.contains('playing')) Input.releaseTouch();
    document.body.classList.toggle('playing', playing);

    switch (this.state) {
      case 'title': this.updateMenu(this.titleItems()); break;
      case 'intro': this.updateIntro(); break;
      case 'map': this.updateMap(); break;
      case 'play': this.updatePlay(); break;
      case 'paused': this.updateMenu(this.pauseItems(), () => this.resume()); break;
      case 'clear': this.updateMenu(this.clearItems()); break;
      case 'options': this.updateMenu(this.optionItems(), () => this.closeOptions()); break;
      case 'credits': if (Input.pressed('confirm') || Input.pressed('jump') || Input.pressed('back') || Input.pressed('pause') || this.tapAdvance) { Sound.play('back'); this.state = 'title'; this.sel = 0; } break;
      case 'ending': this.updateEnding(); break;
    }
    this.tapAdvance = false;
  }

  // ---- generic menus -------------------------------------------------------
  updateMenu(items, onBack) {
    const n = items.length;
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; Sound.play('select'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; Sound.play('select'); }
    this.sel = clamp(this.sel, 0, n - 1);
    const it = items[this.sel];
    if (it.adjust) {
      if (Input.pressed('left')) { it.adjust(-1); Sound.play('select'); }
      if (Input.pressed('right')) { it.adjust(1); Sound.play('select'); }
    }
    if (Input.pressed('confirm') || Input.pressed('jump')) this.activate(it);
    else if (onBack && (Input.pressed('back') || Input.pressed('pause'))) { Sound.play('back'); onBack(); }
  }
  activate(it) {
    if (it.disabled) { Sound.play('error'); return; }
    if (it.action) { Sound.play('confirm'); it.action(); } else if (it.adjust) { it.adjust(1); Sound.play('select'); }
  }

  titleItems() {
    const started = Save.data.seenIntro;
    return [
      { label: started ? 'Continue' : 'New Game', action: () => this.go(() => { if (!Save.data.seenIntro) { this.state = 'intro'; this.introPage = 0; } else this.openMap(); }) },
      { label: 'Options', action: () => { this.optionsFrom = 'title'; this.state = 'options'; this.sel = 0; } },
      { label: 'Credits', action: () => { this.state = 'credits'; } },
    ];
  }
  pauseItems() {
    return [
      { label: 'Resume', action: () => this.resume() },
      { label: 'Restart Level', action: () => this.go(() => this.startLevel(this.level.index)) },
      { label: 'Options', action: () => { this.optionsFrom = 'paused'; this.state = 'options'; this.sel = 0; } },
      { label: 'Quit to Map', action: () => this.go(() => this.openMap()) },
    ];
  }
  clearItems() {
    const last = this.level.index >= LEVELS.length - 1;
    const items = [];
    if (!last) items.push({ label: 'Next Level', action: () => this.go(() => this.startLevel(this.level.index + 1)) });
    items.push({ label: 'Replay', action: () => this.go(() => this.startLevel(this.level.index)) });
    items.push({ label: 'World Map', action: () => this.go(() => this.openMap()) });
    return items;
  }
  optionItems() {
    const s = Save.data.settings;
    const pct = (v) => Math.round(v * 100) + '%';
    const unlockedGold = Save.totalGolden() >= 24;
    const items = [
      { label: 'Music', value: pct(s.music), adjust: (d) => { s.music = clamp(Math.round((s.music + d * 0.1) * 10) / 10, 0, 1); this.applySettings(); Save.write(); } },
      { label: 'Sound FX', value: pct(s.sfx), adjust: (d) => { s.sfx = clamp(Math.round((s.sfx + d * 0.1) * 10) / 10, 0, 1); this.applySettings(); Save.write(); } },
      { label: 'Screen Shake', value: s.screenshake ? 'On' : 'Off', adjust: () => { s.screenshake = !s.screenshake; Save.write(); } },
      {
        label: 'Golden Hero', value: unlockedGold ? (s.golden ? 'On' : 'Off') : 'Locked',
        disabled: !unlockedGold, hint: unlockedGold ? null : 'Find all 24 golden spoons to unlock',
        adjust: (d) => { if (!unlockedGold) return; s.golden = !s.golden; this.applySettings(); Save.write(); },
      },
      { label: 'Fullscreen', value: document.fullscreenElement ? 'On' : 'Off', action: () => toggleFullscreen() },
    ];
    if (this.optionsFrom === 'title') {
      items.push({
        label: this.resetConfirm ? 'Really erase? Press again' : 'Erase Save Data',
        action: () => {
          if (this.resetConfirm) { Save.reset(); this.resetConfirm = 0; this.mapSel = 0; Sound.play('die'); }
          else this.resetConfirm = 1;
        },
      });
    }
    items.push({ label: 'Back', action: () => this.closeOptions() });
    return items;
  }
  closeOptions() {
    this.resetConfirm = 0;
    this.state = this.optionsFrom || 'title';
    this.sel = this.state === 'paused' ? 2 : 1;
  }

  // ---- intro / map ---------------------------------------------------------
  updateIntro() {
    if (Input.pressed('confirm') || Input.pressed('jump') || this.tapAdvance) {
      Sound.play('select');
      this.introPage++;
      if (this.introPage >= INTRO_PAGES.length) {
        Save.data.seenIntro = true; Save.write();
        this.go(() => this.openMap());
      }
    } else if (Input.pressed('pause') || Input.pressed('back')) {
      Save.data.seenIntro = true; Save.write();
      this.go(() => this.openMap());
    }
  }

  openMap() {
    this.state = 'map';
    this.level = null;
    this.mapSel = clamp(this.mapSel, 0, Save.data.unlocked - 1);
    Sound.playMusic('title');
  }

  updateMap() {
    const unlocked = Math.min(Save.data.unlocked, LEVELS.length);
    let s = this.mapSel;
    if (Input.pressed('right')) s++;
    if (Input.pressed('left')) s--;
    if (Input.pressed('down')) s += 3;
    if (Input.pressed('up')) s -= 3;
    s = clamp(s, 0, LEVELS.length - 1);
    if (s !== this.mapSel) {
      if (s < unlocked) { this.mapSel = s; Sound.play('select'); } else Sound.play('error');
    }
    if (Input.pressed('confirm') || Input.pressed('jump')) { Sound.play('confirm'); this.go(() => this.startLevel(this.mapSel)); }
    if (Input.pressed('back') || Input.pressed('pause')) { Sound.play('back'); this.go(() => { this.state = 'title'; this.sel = 0; }); }
  }

  // ---- gameplay ------------------------------------------------------------
  startLevel(i) {
    const def = LEVELS[i];
    this.level = new Level(def, i);
    this.terrain = buildTerrain(this.level);
    this.player = new Player(this.level.spawn.x, this.level.spawn.y);
    this.checkpoint = { ...this.level.spawn };
    this.stats = { spoons: 0, golden: [false, false, false], deaths: 0, time: 0, squished: 0 };
    this.prevGolden = Save.level(def.id).golden.slice();
    this.state = 'play';
    this.mapSel = i;
    this.clearT = 0;
    this.dieT = 0;
    this.snapCamera();
    const W = WORLDS[def.world];
    this.banner(`${def.id}  ${def.name}`, W.name);
    if (def.boss) Sound.stopMusic(); else Sound.playMusic(W.music);
    this.signText = null;
  }

  resume() { this.state = 'play'; Sound.play('pause'); }

  banner(title, sub) { this.bannerData = { title, sub, t: 0 }; }
  shake(n) { if (Save.data.settings.screenshake) this.shakeAmt = Math.max(this.shakeAmt, n); }
  addScore() { if (this.stats) this.stats.squished++; }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(1, 5);
      this.level.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: rand(20, 40), max: 40, color, size: rand(2, 5), grav: 0.2 });
    }
  }
  dust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.level.particles.push({ x: x + rand(-8, 8), y: y - 2, vx: rand(-1.2, 1.2), vy: rand(-1.4, -0.2), life: rand(14, 26), max: 26, color: 'rgba(255,240,230,0.8)', size: rand(2, 4), grav: 0.02 });
    }
  }
  sparkle(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.level.particles.push({ x, y, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, life: 24, max: 24, color, size: 3, grav: 0, star: true });
    }
  }

  snapCamera() {
    const p = this.player, L = this.level;
    this.cam.x = clamp(p.cx - VIEW_W / 2, 0, Math.max(0, L.pw - VIEW_W));
    this.cam.y = clamp(p.cy - VIEW_H * 0.55, 0, Math.max(0, L.ph - VIEW_H));
    if (L.pw < VIEW_W) this.cam.x = (L.pw - VIEW_W) / 2;
  }

  updatePlay() {
    const L = this.level, p = this.player;
    if (Input.pressed('pause') && !p.won) { this.state = 'paused'; this.sel = 0; Sound.play('pause'); return; }
    if (!p.won && !p.dead) this.stats.time += STEP;

    for (const pl of L.platforms) pl.update();
    p.update(this);

    // ---- crumbling blocks
    for (const cr of L.crumbles.values()) {
      if (cr.state === 0) {
        if (p.onGround && !p.dead && Math.abs(p.bottom - cr.ty * TILE) < 1 && p.x + p.w > cr.tx * TILE && p.x < cr.tx * TILE + TILE) {
          cr.state = 1; cr.t = 0; Sound.play('crack');
        }
      } else if (cr.state === 1) {
        if (++cr.t > 26) {
          cr.state = 2; cr.t = 0; Sound.play('crumble');
          for (let i = 0; i < 8; i++) L.particles.push({ x: cr.tx * TILE + rand(0, 32), y: cr.ty * TILE + rand(0, 32), vx: rand(-1, 1), vy: rand(-1, 1), life: 40, max: 40, color: '#5a1a20', size: rand(3, 6), grav: 0.3 });
        }
      } else if (++cr.t > 240) {
        const box = { x: cr.tx * TILE, y: cr.ty * TILE, w: TILE, h: TILE };
        if (!overlap(box, p)) { cr.state = 0; cr.t = 0; }
      }
    }

    if (!p.dead && !p.won) this.playerInteractions();

    // ---- enemies
    for (const e of L.enemies) e.update(L, p);
    L.enemies = L.enemies.filter((e) => !e.remove);
    if (L.boss) L.boss.update(L, this);

    // ---- projectiles
    for (const pr of L.projectiles) {
      pr.x += pr.vx; pr.y += pr.vy; pr.rot += 0.5 * sign(pr.vx); pr.life--;
      if (L.solidAtPx(pr.x + pr.w / 2 + sign(pr.vx) * 6, pr.y + pr.h / 2)) {
        pr.life = 0; Sound.play('clink');
        this.sparkle(pr.x + pr.w / 2, pr.y + pr.h / 2, '#ffffff', 5);
        continue;
      }
      for (const e of L.enemies) {
        if (!e.dead && overlap(pr, e)) {
          e.hit(1, this, pr.x);
          pr.life = 0; break;
        }
      }
      if (pr.life > 0 && !pr.deflected && !p.dead && L.boss && !L.boss.gone && overlap(pr, L.boss)) {
        if (L.boss.hit(1, this)) pr.life = 0;
        else { pr.deflected = true; pr.vx *= -0.4; pr.vy = -3; pr.life = Math.min(pr.life, 14); Sound.play('clink'); }
      }
    }
    L.projectiles = L.projectiles.filter((pr) => pr.life > 0);

    // ---- boss shockwaves
    for (const w of L.waves) {
      w.t++;
      if (w.drop) {
        w.vy = Math.min(w.vy + 0.25, 9); w.y += w.vy;
        if (w.y > 0 && L.solidAtPx(w.x + w.w / 2, w.y + w.h)) {
          w.dead = true;
          for (let i = 0; i < 6; i++) L.particles.push({ x: w.x + 8, y: w.y + w.h, vx: rand(-2, 2), vy: rand(-3, -1), life: 24, max: 24, color: '#a8e060', size: 4, grav: 0.25 });
        }
      } else {
        w.x += w.vx;
        if (L.solidAtPx(w.vx > 0 ? w.x + w.w : w.x, w.y + w.h / 2)) w.dead = true;
      }
      if (!p.dead && overlap(w, p)) this.hurtPlayer(w.x + w.w / 2);
    }
    L.waves = L.waves.filter((w) => !w.dead);

    // ---- falling pickups (hearts from minis, the Special Spoon)
    for (const pk of L.pickups) {
      if (pk.falling) {
        pk.vy = Math.min((pk.vy || 0) + 0.3, 6);
        pk.y += pk.vy;
        if (L.solidAtPx(pk.x, pk.y + 16)) { pk.y = Math.floor((pk.y + 16) / TILE) * TILE - 16; pk.falling = false; }
      }
    }

    // ---- particles
    for (const q of L.particles) { q.x += q.vx; q.y += q.vy; q.vy += q.grav; q.life--; }
    L.particles = L.particles.filter((q) => q.life > 0);
    if (L.particles.length > 400) L.particles.splice(0, L.particles.length - 400);

    for (const s of L.springs) if (s.anim > 0) s.anim--;
    for (const c of L.checkpoints) c.t++;

    // ---- death / respawn
    if (!p.dead && p.y > L.ph + 40) { p.fellOut = true; this.killPlayer(); }
    if (p.dead) {
      this.dieT++;
      if (this.dieT === 75) this.go(() => this.respawn());
    }

    // ---- level clear sequence
    if (p.won) {
      this.clearT++;
      if (this.clearT === 150) {
        if (L.def.boss) this.go(() => this.startEnding());
        else { this.state = 'clear'; this.sel = 0; }
      }
    }

    this.updateCamera();
    if (this.bannerData) { this.bannerData.t++; if (this.bannerData.t > 200) this.bannerData = null; }
    if (this.shakeAmt > 0) this.shakeAmt *= 0.85;
    if (this.shakeAmt < 0.3) this.shakeAmt = 0;
  }

  playerInteractions() {
    const L = this.level, p = this.player;
    // springs
    for (const s of L.springs) {
      const box = { x: s.x + 4, y: s.y + 12, w: 24, h: 20 };
      if (p.vy > 0 && overlap(p, box) && p.bottom - p.vy <= box.y + 10) {
        p.y = box.y - p.h; p.vy = SPRING_VEL; p.onGround = false; p.platform = null; p.jumpHeld = false;
        s.anim = 14; Sound.play('spring');
      }
    }
    // spikes and goo
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w) / TILE);
    const y0 = Math.floor(p.y / TILE), y1 = Math.floor((p.bottom - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = L.tile(tx, ty);
        if (c === '^') {
          const hb = { x: tx * TILE + 4, y: ty * TILE + 16, w: 24, h: 16 };
          if (overlap(p, hb)) this.hurtPlayer(tx * TILE + 16, true);
        } else if (c === '~') {
          const hb = { x: tx * TILE, y: ty * TILE + 12, w: 32, h: 20 };
          if (overlap(p, hb)) {
            for (let i = 0; i < 12; i++) L.particles.push({ x: p.cx + rand(-10, 10), y: ty * TILE + 10, vx: rand(-2, 2), vy: rand(-5, -2), life: 40, max: 40, color: '#9cff6a', size: rand(3, 6), grav: 0.25 });
            p.fellOut = true;
            this.killPlayer();
            return;
          }
        }
      }
    }
    // enemies
    for (const e of L.enemies) {
      if (e.dead || !overlap(p, e)) continue;
      const stomp = p.vy > 0 && p.bottom - p.vy <= e.y + 10;
      if (stomp && !e.T.spiky) {
        e.hit(e.type === 'r' ? 1 : 99, this);
        p.vy = Input.down('jump') ? JUMP_VEL * 0.95 : STOMP_BOUNCE;
        p.jumpHeld = Input.down('jump');
        p.y = e.y - p.h;
        this.dust(p.cx, p.bottom, 4);
        this.shake(3);
      } else if (stomp && e.T.spiky) {
        p.vy = STOMP_BOUNCE;
        this.hurtPlayer(e.cx);
      } else {
        this.hurtPlayer(e.cx);
      }
    }
    // boss body
    const B = L.boss;
    if (B && !B.gone && B.started && !B.defeated) {
      const body = { x: B.x + 6, y: B.y + 6, w: B.w - 12, h: B.h - 6 };
      if (overlap(p, body)) {
        const stomp = p.vy > 0 && p.bottom - p.vy <= B.y + 22;
        if (stomp) {
          if (B.hit(5, this)) this.shake(8);
          p.vy = -12; p.jumpHeld = false; p.y = B.y - p.h;
          p.vx = p.cx < B.cx ? -3 : 3;
        } else this.hurtPlayer(B.cx);
      }
    }
    // pickups
    const pbox = { x: p.x - 4, y: p.y - 4, w: p.w + 8, h: p.h + 8 };
    for (const pk of L.pickups) {
      if (pk.taken) continue;
      const box = { x: pk.x - 12, y: pk.y - 14, w: 24, h: 28 };
      if (!overlap(pbox, box)) continue;
      pk.taken = true;
      if (pk.type === 'spoon') { this.stats.spoons++; Sound.play('spoon'); this.sparkle(pk.x, pk.y, '#ffffff', 6); }
      else if (pk.type === 'golden') {
        this.stats.golden[pk.idx] = true; Sound.play('golden'); this.sparkle(pk.x, pk.y, '#ffd24a', 12);
        this.banner('Golden Spoon!', `${this.stats.golden.filter(Boolean).length} / 3 found`);
      } else if (pk.type === 'heart') {
        if (p.hp >= p.maxHp) { pk.taken = false; continue; }
        p.hp++; Sound.play('heart'); this.sparkle(pk.x, pk.y, '#ff4d6d', 8);
      } else if (pk.type === 'special') {
        Sound.jingle('fanfare'); this.sparkle(pk.x, pk.y, '#ffd24a', 20); this.sparkle(pk.x, pk.y, '#ffffff', 12);
        this.winLevel();
      }
    }
    L.pickups = L.pickups.filter((pk) => !pk.taken);
    // checkpoints
    for (const c of L.checkpoints) {
      if (!c.active && overlap(p, c)) {
        for (const o of L.checkpoints) o.active = false;
        c.active = true; c.t = 0;
        this.checkpoint = { x: c.x + 7, y: c.y + TILE - p.h };
        Sound.play('checkpoint');
        this.sparkle(c.x + 24, c.y - 10, '#ffd24a', 10);
      }
    }
    // signs
    this.signText = null;
    for (const s of L.signs) if (Math.abs(p.cx - (s.x + 16)) < 44 && Math.abs(p.cy - (s.y + 10)) < 50) this.signText = Input.device === 'touch' && s.touch ? s.touch : s.text;
    // exit
    if (L.exit && overlap(p, L.exit)) {
      Sound.jingle('clear');
      this.winLevel();
    }
  }

  hurtPlayer(fromX, spikes) {
    const p = this.player;
    if (p.invuln > 0 || p.dead || p.won) return;
    p.hp--;
    this.shake(6);
    if (p.hp <= 0) { this.killPlayer(); return; }
    Sound.play('hurt');
    p.invuln = 90;
    p.vx = (p.cx < fromX ? -1 : 1) * 4.5;
    p.vy = spikes ? -9 : -6;
    p.onGround = false; p.platform = null;
  }

  killPlayer() {
    const p = this.player;
    if (p.dead) return;
    p.dead = true; p.deadT = 0; p.hp = 0;
    p.vy = p.fellOut ? 0 : -6;
    p.vx = 0;
    this.stats.deaths++;
    this.dieT = 0;
    Sound.play('die');
    this.shake(8);
  }

  respawn() {
    const L = this.level;
    this.player.respawn(this.checkpoint.x, this.checkpoint.y);
    this.player.fellOut = false;
    L.projectiles.length = 0;
    if (L.boss) {
      L.boss.reset();
      L.enemies.length = 0; L.waves.length = 0;
      L.pickups = L.pickups.filter((pk) => pk.type !== 'heart');
      Sound.stopMusic();
    }
    for (const cr of L.crumbles.values()) { cr.state = 0; cr.t = 0; }
    this.snapCamera();
  }

  winLevel() {
    const p = this.player, L = this.level;
    if (p.won) return;
    p.won = true; p.vx = 0;
    this.clearT = 0;
    if (!L.def.boss) Sound.stopMusic();
    // save progress
    const rec = Save.level(L.def.id);
    this.newBest = rec.bestTime == null || this.stats.time < rec.bestTime;
    rec.done = true;
    rec.golden = rec.golden.map((g, i) => g || this.stats.golden[i]);
    if (this.newBest) rec.bestTime = this.stats.time;
    rec.bestSpoons = Math.max(rec.bestSpoons || 0, this.stats.spoons);
    rec.deaths = rec.deaths == null ? this.stats.deaths : Math.min(rec.deaths, this.stats.deaths);
    Save.data.unlocked = Math.max(Save.data.unlocked, Math.min(LEVELS.length, L.index + 2));
    if (L.def.boss) Save.data.finished = true;
    Save.write();
  }

  updateCamera() {
    const p = this.player, L = this.level;
    const lookX = p.facing * 70;
    const tx = clamp(p.cx - VIEW_W / 2 + lookX, 0, Math.max(0, L.pw - VIEW_W));
    const ty = clamp(p.cy - VIEW_H * 0.55, 0, Math.max(0, L.ph - VIEW_H));
    this.cam.x += (tx - this.cam.x) * 0.1;
    this.cam.y += (ty - this.cam.y) * (p.dead ? 0 : 0.12);
    if (L.pw <= VIEW_W) this.cam.x = (L.pw - VIEW_W) / 2;
  }

  // ---- ending --------------------------------------------------------------
  startEnding() {
    this.state = 'ending';
    this.endingT = 0;
    Sound.playMusic('ending');
    let gold = 0, time = 0, deaths = 0;
    for (const def of LEVELS) {
      const r = Save.level(def.id);
      gold += r.golden.filter(Boolean).length;
      time += r.bestTime || 0;
      deaths += r.deaths || 0;
    }
    this.endStats = { gold, time, deaths };
  }
  updateEnding() {
    this.endingT++;
    const ready = this.endingT > ENDING_LINES.length * 150 + 120;
    if ((Input.pressed('confirm') || Input.pressed('jump') || this.tapAdvance)) {
      if (ready) this.go(() => { this.state = 'title'; this.sel = 0; Sound.playMusic('title'); });
      else this.endingT = ENDING_LINES.length * 150 + 120;
    }
  }

  // ------------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    this.clicks = [];
    ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    switch (this.state) {
      case 'title': this.drawTitle(ctx); break;
      case 'intro': this.drawIntro(ctx); break;
      case 'map': this.drawMap(ctx); break;
      case 'play': this.drawPlay(ctx); break;
      case 'paused': this.drawPlay(ctx); this.drawMenuPanel(ctx, 'Paused', this.pauseItems()); break;
      case 'clear': this.drawPlay(ctx); this.drawClear(ctx); break;
      case 'options':
        if (this.optionsFrom === 'paused') this.drawPlay(ctx); else this.drawTitleBg(ctx);
        this.drawMenuPanel(ctx, 'Options', this.optionItems(), true);
        break;
      case 'credits': this.drawCredits(ctx); break;
      case 'ending': this.drawEnding(ctx); break;
    }
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(20,8,24,${this.fade})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  drawTitleBg(ctx) {
    const t = this.t;
    Backdrops.draw(ctx, 'day', t * 1.2, 0, t);
    // a strip of ground with the hero jogging along
    const B = Assets.images.block;
    for (let x = -((t * 1.2 * 1.0) % 32); x < VIEW_W; x += 32) {
      if (B) { ctx.drawImage(B, 64, 0, 32, 32, x, VIEW_H - 64, 32, 32); ctx.drawImage(B, 64, 28, 32, 32, x, VIEW_H - 32, 32, 32); }
    }
  }

  drawTitle(ctx) {
    const t = this.t;
    this.drawTitleBg(ctx);
    // hero running
    const sheet = this.sheet || Assets.images.hero;
    const f = 48 + (Math.floor(t * 0.25) % 16);
    ctx.drawImage(sheet, (f % 8) * 64, Math.floor(f / 8) * 64, 64, 64, 180, VIEW_H - 64 - 60, 64, 64);
    // slime chasing... er, being chased by
    const sl = Assets.images.slime_gold;
    const hop = Math.abs(Math.sin(t * 0.08)) * 26;
    ctx.drawImage(sl, 40, VIEW_H - 64 - 70 - hop, 80, 70);
    drawCrown(ctx, 78, VIEW_H - 64 - 66 - hop, 0.55, -0.1);
    // logo
    const bob = Math.sin(t * 0.04) * 4;
    ctx.save();
    ctx.translate(VIEW_W / 2, 120 + bob);
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 260);
    glow.addColorStop(0, 'rgba(255,230,140,0.55)'); glow.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = glow; ctx.fillRect(-300, -120, 600, 240);
    drawSpoon(ctx, 230, 6, 3.2, 0.5 + Math.sin(t * 0.05) * 0.1, 'special');
    drawSpoon(ctx, -232, 6, 3.2, -0.5 - Math.sin(t * 0.05) * 0.1, 'golden');
    text(ctx, 'SPECIAL', 0, -38, { size: 44, color: '#fff3d0', outline: '#5a1a40', lw: 10 });
    text(ctx, 'SPOON', 0, 30, { size: 96, color: '#ffd24a', outline: '#5a1a40', lw: 16 });
    ctx.restore();
    this.drawMenuList(ctx, this.titleItems(), VIEW_W / 2, 270, 300);
    const hint = Input.device === 'touch' ? 'Tap to choose' : Input.device === 'gamepad' ? 'D-pad + A to choose' : 'Arrows + Enter to choose  ·  F for fullscreen';
    text(ctx, hint, VIEW_W / 2, VIEW_H - 18, { size: 14, color: '#fff', outline: '#5a1a40' });
  }

  drawMenuList(ctx, items, cx, y, w) {
    items.forEach((it, i) => {
      const yy = y + i * 46;
      const selected = i === this.sel;
      ctx.save();
      roundRect(ctx, cx - w / 2, yy - 19, w, 38, 10);
      ctx.fillStyle = selected ? 'rgba(255,210,74,0.95)' : 'rgba(40,20,50,0.7)';
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = selected ? '#5a1a40' : 'rgba(255,255,255,0.25)'; ctx.stroke();
      ctx.restore();
      const label = it.value != null ? `${it.label}:  ${it.value}` : it.label;
      text(ctx, label, cx, yy, { size: 22, color: selected ? '#3a1030' : it.disabled ? '#9a8aa0' : '#fff', outline: selected ? null : '#2a1830' });
      if (selected && it.adjust && it.value != null) {
        text(ctx, '◀', cx - w / 2 + 18, yy, { size: 16, color: '#3a1030', outline: null });
        text(ctx, '▶', cx + w / 2 - 18, yy, { size: 16, color: '#3a1030', outline: null });
      }
      if (selected) {
        drawSpoon(ctx, cx - w / 2 - 22, yy, 1.1, 1.2 + Math.sin(this.t * 0.15) * 0.15, 'golden');
      }
      this.click(cx - w / 2, yy - 19, w, 38, () => {
        if (this.sel === i || !it.adjust) { this.sel = i; this.activate(it); } else { this.sel = i; Sound.play('select'); }
      });
    });
    const it = items[this.sel];
    if (it && it.hint) text(ctx, it.hint, cx, y + items.length * 46, { size: 14, color: '#ffe0a0' });
  }

  drawMenuPanel(ctx, title, items, wide) {
    ctx.fillStyle = 'rgba(20,8,24,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = wide ? 460 : 380;
    const h = 110 + items.length * 46;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H / 2 - h / 2, w, h);
    text(ctx, title, VIEW_W / 2, VIEW_H / 2 - h / 2 + 38, { size: 34, color: '#ffd24a' });
    this.drawMenuList(ctx, items, VIEW_W / 2, VIEW_H / 2 - h / 2 + 92, w - 80);
  }

  drawIntro(ctx) {
    const page = INTRO_PAGES[Math.min(this.introPage, INTRO_PAGES.length - 1)];
    const t = this.t;
    Backdrops.draw(ctx, this.introPage >= 2 ? 'sunset' : 'day', t * 0.4, 0, t);
    ctx.fillStyle = 'rgba(20,8,24,0.35)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const cx = VIEW_W / 2, cy = 210;
    if (page.art === 'pot') {
      drawExit(ctx, { x: cx - 32, y: cy - 10 }, { x: 0, y: 0 }, t);
      for (let i = 0; i < 5; i++) drawSpoon(ctx, cx - 160 + i * 80, cy + 90, 1.2, Math.sin(t * 0.05 + i) * 0.3, 'silver');
    } else if (page.art === 'spoon') {
      const g = ctx.createRadialGradient(cx, cy, 5, cx, cy, 150);
      g.addColorStop(0, 'rgba(255,240,160,0.9)'); g.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - 160, cy - 160, 320, 320);
      drawSpoon(ctx, cx, cy, 5, Math.sin(t * 0.03) * 0.2, 'special');
      for (let i = 0; i < 6; i++) { const a = t * 0.02 + i; drawStar(ctx, cx + Math.cos(a) * 110, cy + Math.sin(a) * 70, 7, '#fff8c0'); }
    } else if (page.art === 'king') {
      const k = Assets.images.slime_gold;
      const hop = Math.abs(Math.sin(t * 0.06)) * 20;
      ctx.drawImage(k, cx - 100, cy - 80 - hop, 200, 176);
      drawCrown(ctx, cx - 6, cy - 72 - hop, 1.2, -0.1);
      drawSpoon(ctx, cx + 70, cy - 70 - hop, 2.2, 0.7, 'special');
      text(ctx, 'SLURRRP!', cx - 150, cy - 90, { size: 34, color: '#a8ff7a', outline: '#1a3010', lw: 8 });
    } else {
      const sheet = this.sheet || Assets.images.hero;
      const f = 48 + (Math.floor(t * 0.25) % 16);
      ctx.drawImage(sheet, (f % 8) * 64, Math.floor(f / 8) * 64, 64, 64, cx - 64, cy - 90, 128, 128);
      for (let i = 0; i < 3; i++) drawSpoon(ctx, cx + 90 + i * 22, cy - 40 + Math.sin(t * 0.1 + i) * 6, 1.4, 0.4, 'silver');
    }
    panel(ctx, 110, 360, VIEW_W - 220, 130);
    const lines = wrapText(ctx, page.text, VIEW_W - 280, 24);
    lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, 400 + i * 32 - (lines.length - 1) * 8, { size: 24 }));
    text(ctx, `${this.introPage + 1} / ${INTRO_PAGES.length}   ·   ${Input.device === 'touch' ? 'tap' : 'Enter'} to continue, ${Input.device === 'touch' ? '' : 'Esc to skip'}`, VIEW_W / 2, 510, { size: 14, color: '#ffe0a0' });
  }

  drawMap(ctx) {
    const t = this.t;
    Backdrops.draw(ctx, WORLDS[LEVELS[this.mapSel].world].theme, t * 0.5, 0, t);
    ctx.fillStyle = 'rgba(20,8,24,0.35)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'World Map', VIEW_W / 2, 40, { size: 38, color: '#ffd24a', outline: '#5a1a40', lw: 9 });
    const total = Save.totalGolden();
    drawSpoon(ctx, VIEW_W - 150, 40, 1.1, 0.5, 'golden');
    text(ctx, `${total} / 24`, VIEW_W - 90, 40, { size: 22 });
    const unlocked = Save.data.unlocked;
    for (let w = 0; w < 3; w++) {
      const y = 120 + w * 120;
      text(ctx, `World ${w + 1}`, 90, y - 6, { size: 20, color: '#ffd24a' });
      text(ctx, WORLDS[w].name, 90, y + 18, { size: 15, color: '#fff' });
      // path
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6; ctx.setLineDash([2, 12]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(280, y + 6); ctx.lineTo(760, y + 6); ctx.stroke(); ctx.setLineDash([]);
      for (let k = 0; k < 3; k++) {
        const i = w * 3 + k;
        const def = LEVELS[i];
        const x = 280 + k * 240, yy = y + 6;
        const rec = Save.data.levels[def.id];
        const open = i < unlocked;
        const sel = i === this.mapSel;
        ctx.save();
        ctx.translate(x, yy);
        if (sel) ctx.scale(1.1 + Math.sin(t * 0.1) * 0.03, 1.1 + Math.sin(t * 0.1) * 0.03);
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fillStyle = !open ? '#4a3a52' : rec && rec.done ? '#ffd24a' : '#ff7aa0';
        ctx.fill();
        ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#fff' : '#2a1830'; ctx.stroke();
        if (def.boss) {
          ctx.drawImage(Assets.images[open ? 'slime_gold' : 'slime_grey'], -24, -24, 48, 42);
        } else text(ctx, open ? def.id : '🔒', 0, 1, { size: open ? 18 : 18, color: open ? '#3a1030' : '#fff', outline: open ? null : '#000' });
        ctx.restore();
        if (!def.boss && open) {
          for (let gi = 0; gi < 3; gi++) {
            const got = rec && rec.golden[gi];
            ctx.globalAlpha = got ? 1 : 0.3;
            drawSpoon(ctx, x - 22 + gi * 22, yy + 46, 0.7, 0.4, got ? 'golden' : 'silver');
            ctx.globalAlpha = 1;
          }
        }
        if (open) this.click(x - 34, yy - 34, 68, 90, () => {
          if (this.mapSel === i) { Sound.play('confirm'); this.go(() => this.startLevel(i)); } else { this.mapSel = i; Sound.play('select'); }
        });
      }
    }
    // info panel
    const def = LEVELS[this.mapSel];
    const rec = Save.data.levels[def.id];
    panel(ctx, 180, 470, 600, 56, { r: 12 });
    text(ctx, `${def.id}  ${def.name}`, 200, 498, { size: 22, align: 'left', color: '#ffd24a' });
    const info = def.boss ? (rec && rec.done ? `Defeated! Best ${fmtTime(rec.bestTime)}` : 'Defeat the Slime King!')
      : rec && rec.done ? `Best time ${fmtTime(rec.bestTime)}` : 'Not cleared yet';
    text(ctx, info, 760, 498, { size: 16, align: 'right' });
    text(ctx, Input.device === 'touch' ? 'Tap a level twice to play' : 'Enter: play   ·   Esc: back', VIEW_W / 2, 455, { size: 13, color: '#ffe0a0' });
    // back button
    roundRect(ctx, 16, 16, 90, 36, 10); ctx.fillStyle = 'rgba(40,20,50,0.8)'; ctx.fill();
    text(ctx, '◀ Back', 61, 34, { size: 16 });
    this.click(16, 16, 90, 36, () => { Sound.play('back'); this.go(() => { this.state = 'title'; this.sel = 0; }); });
  }

  drawPlay(ctx) {
    const L = this.level, p = this.player, t = this.t;
    const theme = WORLDS[L.world].theme;
    let sx = 0, sy = 0;
    if (this.shakeAmt > 0) { sx = (Math.random() - 0.5) * this.shakeAmt; sy = (Math.random() - 0.5) * this.shakeAmt; }
    const cam = { x: Math.round(this.cam.x + sx), y: Math.round(this.cam.y + sy) };
    Backdrops.draw(ctx, theme, this.cam.x, this.cam.y, t, L.ph);

    // terrain (prerendered)
    const srcX = Math.max(0, cam.x), srcY = Math.max(0, cam.y);
    const dx = srcX - cam.x, dy = srcY - cam.y;
    const sw = Math.min(VIEW_W - dx, L.pw - srcX), sh = Math.min(VIEW_H - dy, L.ph - srcY);
    if (sw > 0 && sh > 0) ctx.drawImage(this.terrain, srcX, srcY, sw, sh, dx, dy, sw, sh);
    for (const cr of L.crumbles.values()) {
      if (cr.tx * TILE - cam.x > -40 && cr.tx * TILE - cam.x < VIEW_W + 40) drawCrumble(ctx, cr, cam, t);
    }
    drawGoo(ctx, L, cam, t);
    for (const s of L.signs) drawSign(ctx, s, cam);
    for (const c of L.checkpoints) drawCheckpoint(ctx, c, cam, t);
    if (L.exit) drawExit(ctx, L.exit, cam, t);
    for (const s of L.springs) drawSpring(ctx, s, cam);
    for (const pl of L.platforms) drawPlatform(ctx, pl, cam);

    // pickups
    for (const pk of L.pickups) {
      const x = pk.x - cam.x, y = pk.y - cam.y;
      if (x < -40 || x > VIEW_W + 40) continue;
      pk.t += 1;
      const bob = Math.sin(pk.t * 0.08) * 3;
      if (pk.type === 'spoon') drawSpoon(ctx, x, y + bob, 0.85, -0.5 + Math.sin(pk.t * 0.05) * 0.25, 'silver');
      else if (pk.type === 'golden') {
        const g = ctx.createRadialGradient(x, y, 2, x, y, 26);
        g.addColorStop(0, 'rgba(255,230,120,0.7)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52);
        drawSpoon(ctx, x, y + bob, 1.25, Math.sin(pk.t * 0.06) * 0.5, 'golden');
        if (pk.t % 30 === 0 && L.particles.length < 400) L.particles.push({ x: pk.x + rand(-10, 10), y: pk.y + rand(-12, 12), vx: 0, vy: -0.3, life: 24, max: 24, color: '#fff8c0', size: 3, grav: 0, star: true });
      } else if (pk.type === 'heart') drawHeart(ctx, x, y + bob, 1.2 + Math.sin(pk.t * 0.15) * 0.08);
      else if (pk.type === 'special') {
        const g = ctx.createRadialGradient(x, y, 4, x, y, 60);
        g.addColorStop(0, 'rgba(255,240,160,0.9)'); g.addColorStop(1, 'rgba(255,240,160,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 60, y - 60, 120, 120);
        drawSpoon(ctx, x, y + bob, 2, Math.sin(pk.t * 0.05) * 0.3, 'special');
      }
    }

    for (const e of L.enemies) if (e.x - cam.x > -80 && e.x - cam.x < VIEW_W + 80) e.draw(ctx, cam);
    if (L.boss) L.boss.draw(ctx, cam);
    for (const w of L.waves) {
      const x = w.x - cam.x, y = w.y - cam.y;
      ctx.fillStyle = '#c8e060'; ctx.strokeStyle = '#2a3a10'; ctx.lineWidth = 2;
      if (w.drop) {
        // falling goo droplet, with a warning marker on the floor
        ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.quadraticCurveTo(x + 18, y + 14, x + 8, y + 20); ctx.quadraticCurveTo(x - 2, y + 14, x + 8, y);
        ctx.fill(); ctx.stroke();
        if (w.y < 300) { ctx.fillStyle = 'rgba(168,224,96,0.45)'; ctx.beginPath(); ctx.ellipse(x + 8, 14 * TILE - cam.y - 2, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); }
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(x - 4, y + w.h);
      ctx.quadraticCurveTo(x + w.w / 2 - w.vx, y - 10 + Math.sin(w.t * 0.5) * 3, x + w.w + 4, y + w.h);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    for (const pr of L.projectiles) drawSpoon(ctx, pr.x + pr.w / 2 - cam.x, pr.y + pr.h / 2 - cam.y, 0.8, pr.rot, 'silver');

    p.draw(ctx, cam, this.sheet || Assets.images.hero);

    for (const q of L.particles) {
      const a = clamp(q.life / q.max, 0, 1);
      ctx.globalAlpha = a;
      if (q.star) drawStar(ctx, q.x - cam.x, q.y - cam.y, q.size * 1.6, q.color);
      else { ctx.fillStyle = q.color; ctx.fillRect(q.x - cam.x - q.size / 2, q.y - cam.y - q.size / 2, q.size, q.size); }
    }
    ctx.globalAlpha = 1;

    this.drawHUD(ctx);
  }

  drawHUD(ctx) {
    const p = this.player, L = this.level;
    // hearts
    for (let i = 0; i < p.maxHp; i++) {
      drawHeart(ctx, 30 + i * 34, 30, 1.5, i < p.hp ? '#ff4d6d' : 'rgba(60,30,50,0.6)', '#2a0a18');
    }
    // spoons
    drawSpoon(ctx, 32, 70, 0.9, 0.5, 'silver');
    text(ctx, `${this.stats.spoons}${L.totalSpoons ? ' / ' + L.totalSpoons : ''}`, 50, 71, { size: 20, align: 'left' });
    // golden spoons
    if (!L.def.boss) {
      for (let i = 0; i < 3; i++) {
        const got = this.stats.golden[i];
        const before = this.prevGolden[i];
        ctx.globalAlpha = got ? 1 : before ? 0.55 : 0.25;
        drawSpoon(ctx, VIEW_W - 100 + i * 30, 32, 1.1, 0.45, got || before ? 'golden' : 'silver');
        ctx.globalAlpha = 1;
      }
    }
    text(ctx, fmtTime(this.stats.time), VIEW_W - 18, L.def.boss ? 30 : 70, { size: 18, align: 'right' });
    // boss bar
    const B = L.boss;
    if (B && B.started && !B.gone) {
      const w = 420, x = VIEW_W / 2 - w / 2, y = 26;
      text(ctx, 'SLIME KING', VIEW_W / 2, y - 2, { size: 16, color: '#ffd24a' });
      roundRect(ctx, x, y + 10, w, 16, 8); ctx.fillStyle = 'rgba(30,10,30,0.8)'; ctx.fill();
      const f = Math.max(0, B.hp / B.maxHp);
      if (f > 0) { roundRect(ctx, x + 3, y + 13, (w - 6) * f, 10, 5); ctx.fillStyle = B.phase === 2 ? '#ff5a5a' : '#c8e060'; ctx.fill(); }
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffd24a'; roundRect(ctx, x, y + 10, w, 16, 8); ctx.stroke();
    }
    // banner
    const bd = this.bannerData;
    if (bd) {
      const a = bd.t < 20 ? bd.t / 20 : bd.t > 170 ? (200 - bd.t) / 30 : 1;
      ctx.globalAlpha = clamp(a, 0, 1);
      const y = L.boss && L.boss.started ? 120 : 110;
      text(ctx, bd.title, VIEW_W / 2, y, { size: 40, color: '#ffd24a', outline: '#5a1a40', lw: 9 });
      if (bd.sub) text(ctx, bd.sub, VIEW_W / 2, y + 38, { size: 20 });
      ctx.globalAlpha = 1;
    }
    // sign text
    if (this.signText && !p.dead) {
      const lines = wrapText(ctx, this.signText, 620, 20);
      const h = 26 + lines.length * 26;
      panel(ctx, VIEW_W / 2 - 340, VIEW_H - h - 24, 680, h, { fill: 'rgba(60,30,15,0.9)', stroke: '#e8b070' });
      lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, VIEW_H - h - 24 + 26 + i * 26, { size: 20 }));
    }
    if (p.dead && this.dieT > 20) {
      text(ctx, p.fellOut ? 'Oops!' : 'Ouch!', VIEW_W / 2, VIEW_H / 2 - 20, { size: 44, color: '#ff7a8a', outline: '#3a0a18', lw: 9 });
    }
    // touch pause button handled by DOM overlay
  }

  drawClear(ctx) {
    const L = this.level, s = this.stats;
    ctx.fillStyle = 'rgba(20,8,24,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const items = this.clearItems();
    const w = 520, h = 300 + items.length * 46;
    const x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
    panel(ctx, x, y, w, h);
    text(ctx, 'Level Clear!', VIEW_W / 2, y + 40, { size: 38, color: '#ffd24a' });
    text(ctx, `${L.def.id}  ${L.def.name}`, VIEW_W / 2, y + 78, { size: 18, color: '#ffe0a0' });
    const rows = [
      ['Spoons', `${s.spoons} / ${L.totalSpoons}`],
      ['Time', fmtTime(s.time) + (this.newBest ? '  NEW BEST!' : '')],
      ['Slimes squished', `${s.squished}`],
      ['Tumbles', `${s.deaths}`],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, x + 60, y + 118 + i * 30, { size: 20, align: 'left' });
      text(ctx, v, x + w - 60, y + 118 + i * 30, { size: 20, align: 'right', color: k === 'Time' && this.newBest ? '#a8ff7a' : '#fff' });
    });
    for (let i = 0; i < 3; i++) {
      const got = s.golden[i] || this.prevGolden[i];
      ctx.globalAlpha = got ? 1 : 0.3;
      drawSpoon(ctx, VIEW_W / 2 - 50 + i * 50, y + 254, 1.6, 0.45, got ? 'golden' : 'silver');
      ctx.globalAlpha = 1;
    }
    this.drawMenuList(ctx, items, VIEW_W / 2, y + 310, 300);
  }

  drawCredits(ctx) {
    this.drawTitleBg(ctx);
    panel(ctx, 140, 50, VIEW_W - 280, 440);
    text(ctx, 'Credits', VIEW_W / 2, 92, { size: 36, color: '#ffd24a' });
    const lines = [
      ['Special Spoon', '#ffd24a'],
      ['Originally started as "Our First Unity Game"', '#fff'],
      ['by blowupgames  -  github.com/blowupgames/special-spoon', '#ffe0a0'],
      ['', ''],
      ['Original sprites from that project:', '#fff'],
      ['running hero sheet, slime monster, grass & dirt tiles,', '#ffe0a0'],
      ['sky and mountain backgrounds', '#ffe0a0'],
      ['', ''],
      ['Finished as an HTML5 game with Claude', '#fff'],
      ['All music and sound synthesized live in your browser', '#ffe0a0'],
    ];
    lines.forEach(([l, c], i) => text(ctx, l, VIEW_W / 2, 150 + i * 30, { size: 19, color: c }));
    text(ctx, Input.device === 'touch' ? 'Tap to go back' : 'Press Enter to go back', VIEW_W / 2, 460, { size: 15, color: '#ffe0a0' });
  }

  drawEnding(ctx) {
    const t = this.endingT;
    Backdrops.draw(ctx, 'day', this.t * 0.6, 0, this.t);
    ctx.fillStyle = 'rgba(255,220,160,0.15)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // hero holding the spoon aloft
    const sheet = this.sheet || Assets.images.hero;
    const f = [26, 27][Math.floor(this.t / 20) % 2];
    ctx.drawImage(sheet, (f % 8) * 64, Math.floor(f / 8) * 64, 64, 64, VIEW_W / 2 - 64, 120, 128, 128);
    const g = ctx.createRadialGradient(VIEW_W / 2 + 20, 110, 4, VIEW_W / 2 + 20, 110, 90);
    g.addColorStop(0, 'rgba(255,240,160,0.9)'); g.addColorStop(1, 'rgba(255,240,160,0)');
    ctx.fillStyle = g; ctx.fillRect(VIEW_W / 2 - 80, 20, 200, 200);
    drawSpoon(ctx, VIEW_W / 2 + 22, 104 + Math.sin(this.t * 0.05) * 4, 2.6, 0.3, 'special');
    for (let i = 0; i < 8; i++) {
      const a = this.t * 0.015 + i * 0.8;
      drawStar(ctx, VIEW_W / 2 + Math.cos(a) * 200, 150 + Math.sin(a * 1.3) * 80, 6, '#fff8c0');
    }
    const shown = Math.floor(t / 150);
    ENDING_LINES.forEach((l, i) => {
      if (i > shown) return;
      const a = clamp((t - i * 150) / 40, 0, 1);
      ctx.globalAlpha = a;
      text(ctx, l, VIEW_W / 2, 290 + i * 34, { size: 22 });
    });
    ctx.globalAlpha = 1;
    if (t > ENDING_LINES.length * 150) {
      const a = clamp((t - ENDING_LINES.length * 150) / 40, 0, 1);
      ctx.globalAlpha = a;
      const s = this.endStats;
      text(ctx, 'THE END', VIEW_W / 2, 445, { size: 40, color: '#ffd24a', outline: '#5a1a40', lw: 9 });
      text(ctx, `Golden spoons ${s.gold}/24   ·   Total best time ${fmtTime(s.time)}   ·   Fewest tumbles ${s.deaths}`, VIEW_W / 2, 485, { size: 16 });
      if (s.gold < 24) text(ctx, 'Find every golden spoon to unlock the Golden Hero!', VIEW_W / 2, 512, { size: 14, color: '#ffe0a0' });
      else text(ctx, 'Golden Hero unlocked in Options!', VIEW_W / 2, 512, { size: 14, color: '#a8ff7a' });
      ctx.globalAlpha = 1;
    }
  }
}
