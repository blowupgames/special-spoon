'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - drawing helpers: backgrounds, terrain, props, text.
// ---------------------------------------------------------------------------

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function text(ctx, str, x, y, { size = 20, color = '#fff', align = 'center', outline = '#2a1830', weight = 'bold', lw = null, baseline = 'middle' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw || Math.max(3, size / 5);
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxW, size) {
  ctx.font = `bold ${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, { fill = 'rgba(40,20,50,0.85)', stroke = '#ffd24a', r = 14 } = {}) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = stroke; ctx.stroke();
}

// A spoon, centred on (x,y), pointing up-right by default.
function drawSpoon(ctx, x, y, scale = 1, rot = -0.6, kind = 'silver') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const pal = {
    silver: ['#ffffff', '#c8cede', '#7c8398', '#2a2a3a'],
    golden: ['#fff6c0', '#ffd24a', '#c98a10', '#4a2a00'],
    special: ['#ffffff', '#ffe27a', '#e09a20', '#3a1a00'],
  }[kind];
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal[3];
  // handle
  const gh = ctx.createLinearGradient(-3, 0, 3, 0);
  gh.addColorStop(0, pal[1]); gh.addColorStop(0.5, pal[0]); gh.addColorStop(1, pal[2]);
  ctx.fillStyle = gh;
  roundRect(ctx, -2.5, -2, 5, 20, 2.5);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 18, 4, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // bowl
  const gb = ctx.createRadialGradient(-2, -10, 1, 0, -8, 9);
  gb.addColorStop(0, pal[0]); gb.addColorStop(0.6, pal[1]); gb.addColorStop(1, pal[2]);
  ctx.fillStyle = gb;
  ctx.beginPath(); ctx.ellipse(0, -9, 6.5, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.ellipse(-2, -12, 1.6, 3.2, -0.3, 0, Math.PI * 2); ctx.fill();
  if (kind === 'special') {
    ctx.fillStyle = '#e83a5a';
    ctx.beginPath(); ctx.arc(0, 8, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal[3]; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, s, fill = '#ff4d6d', stroke = '#3a0a18') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-12, -2, -8, -12, 0, -6);
  ctx.bezierCurveTo(8, -12, 12, -2, 0, 6);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 2 / s * 1.2; ctx.strokeStyle = stroke; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.ellipse(-4, -5, 2, 1.4, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------
const Backdrops = {
  built: false,
  build() {
    const I = Assets.images;
    this.sky = {};
    // day: the original sky layer
    let c = makeCanvas(VIEW_W, VIEW_H), g = c.getContext('2d');
    if (I.sky) g.drawImage(I.sky, 0, 0, VIEW_W, VIEW_H);
    this.sky.day = c;
    // sunset
    c = makeCanvas(VIEW_W, VIEW_H); g = c.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    gr.addColorStop(0, '#3a2160'); gr.addColorStop(0.45, '#d85a7a'); gr.addColorStop(0.8, '#ffb070'); gr.addColorStop(1, '#ffd890');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    const sun = g.createRadialGradient(640, 330, 10, 640, 330, 160);
    sun.addColorStop(0, 'rgba(255,250,200,1)'); sun.addColorStop(0.35, 'rgba(255,220,140,0.9)'); sun.addColorStop(1, 'rgba(255,180,120,0)');
    g.fillStyle = sun; g.fillRect(0, 0, VIEW_W, VIEW_H);
    this.sky.sunset = c;
    // night
    c = makeCanvas(VIEW_W, VIEW_H); g = c.getContext('2d');
    gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    gr.addColorStop(0, '#05061a'); gr.addColorStop(0.6, '#1b1c48'); gr.addColorStop(1, '#3b2b62');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 180; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7 + 0.2})`;
      const r = Math.random() < 0.1 ? 1.6 : 0.9;
      g.beginPath(); g.arc(Math.random() * VIEW_W, Math.random() * VIEW_H * 0.7, r, 0, Math.PI * 2); g.fill();
    }
    const moon = g.createRadialGradient(720, 110, 5, 720, 110, 120);
    moon.addColorStop(0, 'rgba(255,255,230,0.5)'); moon.addColorStop(1, 'rgba(255,255,230,0)');
    g.fillStyle = moon; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(720, 110, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(200,195,170,0.5)';
    g.beginPath(); g.arc(708, 100, 8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(732, 122, 5, 0, Math.PI * 2); g.fill();
    this.sky.night = c;

    this.mountains = {
      day: I.mountains,
      sunset: I.mountains ? tinted(I.mountains, '#ff7a50', 0.3) : null,
      night: I.mountains ? tinted(I.mountains, '#16163a', 0.68) : null,
    };
    this.clouds = [];
    for (let i = 0; i < 9; i++) this.clouds.push({ x: Math.random() * 1400, y: 30 + Math.random() * 180, s: 0.6 + Math.random() * 0.9, v: 0.1 + Math.random() * 0.2 });
    this.fireflies = [];
    for (let i = 0; i < 26; i++) this.fireflies.push({ x: Math.random() * VIEW_W, y: 200 + Math.random() * 320, p: Math.random() * 10 });
    this.built = true;
  },
  hills: {
    day: ['#e48aa8', '#c96a8e'],
    sunset: ['#a8507a', '#7c3c66'],
    night: ['#2c2558', '#1e1a40'],
  },
  draw(ctx, theme, camX, camY, t, levelH = 544) {
    if (!this.built) this.build();
    ctx.drawImage(this.sky[theme], 0, 0);
    const vOff = clamp((levelH - VIEW_H - camY) * 0.06, 0, 120);
    // clouds
    if (theme !== 'night') {
      ctx.fillStyle = theme === 'day' ? 'rgba(255,255,255,0.85)' : 'rgba(255,210,220,0.55)';
      for (const c of this.clouds) {
        const x = ((c.x - camX * 0.05 - t * c.v) % 1500 + 1500) % 1500 - 200;
        const y = c.y + vOff * 0.5;
        ctx.beginPath();
        ctx.ellipse(x, y, 60 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
        ctx.ellipse(x - 35 * c.s, y + 5, 34 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 30 * c.s, y - 8 * c.s, 38 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // mountains (original art layer)
    const m = this.mountains[theme];
    if (m) {
      const mw = 1152, mh = 576;
      const off = -((camX * 0.15) % mw);
      const y = VIEW_H - mh + 70 + vOff;
      for (let x = off; x < VIEW_W; x += mw) ctx.drawImage(m, x, y, mw + 1, mh);
    }
    // procedural rolling hills, two layers
    const [h1, h2] = this.hills[theme];
    this.hillLayer(ctx, camX * 0.32, VIEW_H - 120 + vOff * 1.5, 46, 0.006, h1);
    this.hillLayer(ctx, camX * 0.5, VIEW_H - 60 + vOff * 2.2, 38, 0.009, h2);
    if (theme === 'night') {
      for (const f of this.fireflies) {
        const a = 0.5 + 0.5 * Math.sin(t * 0.05 + f.p);
        const x = ((f.x - camX * 0.4 + Math.sin(t * 0.01 + f.p) * 30) % VIEW_W + VIEW_W) % VIEW_W;
        ctx.fillStyle = `rgba(220,255,140,${a * 0.8})`;
        ctx.beginPath(); ctx.arc(x, f.y + Math.cos(t * 0.013 + f.p) * 20, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  },
  hillLayer(ctx, off, base, amp, freq, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) {
      const wx = x + off;
      const y = base - amp * (0.6 * Math.sin(wx * freq) + 0.4 * Math.sin(wx * freq * 2.3 + 1.3));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  },
};

// ---------------------------------------------------------------------------
// Terrain prerender
// ---------------------------------------------------------------------------
function buildTerrain(level) {
  const c = makeCanvas(level.pw, level.ph);
  const g = c.getContext('2d');
  const B = Assets.images.block;
  const isG = (tx, ty) => level.tile(tx, ty) === '#';
  for (let ty = 0; ty < level.h; ty++) {
    for (let tx = 0; tx < level.w; tx++) {
      const ch = level.grid[ty][tx];
      const x = tx * TILE, y = ty * TILE;
      if (ch === '#') {
        const up = ty > 0 && isG(tx, ty - 1);
        const lft = isG(tx - 1, ty), rgt = isG(tx + 1, ty);
        const sx = !lft ? 0 : !rgt ? 144 : 32 + ((tx * 7 + ty * 3) % 3) * 32;
        const sy = up ? 28 : 0;
        if (B) g.drawImage(B, sx, sy, 32, 32, x, y, 32, 32);
        else { g.fillStyle = up ? '#5a1020' : '#9bd420'; g.fillRect(x, y, 32, 32); }
        let depth = 0;
        for (let k = 1; k <= 5 && isG(tx, ty - k); k++) depth++;
        if (depth >= 2) { g.fillStyle = `rgba(25,0,15,${Math.min(0.5, 0.12 * (depth - 1))})`; g.fillRect(x, y, 32, 32); }
        if (ty < level.h - 1 && !isG(tx, ty + 1)) {
          g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + 28, 32, 4);
        }
      } else if (ch === '=') {
        if (B) g.drawImage(B, 32 + (tx % 3) * 32, 0, 32, 18, x, y, 32, 18);
        g.fillStyle = 'rgba(40,0,10,0.55)'; g.fillRect(x, y + 16, 32, 3);
      } else if (ch === '^') {
        for (let i = 0; i < 3; i++) {
          const bx = x + 2 + i * 10;
          const gr = g.createLinearGradient(bx, 0, bx + 10, 0);
          gr.addColorStop(0, '#9aa0b4'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#6a7088');
          g.fillStyle = gr;
          g.beginPath(); g.moveTo(bx, y + 32); g.lineTo(bx + 5, y + 12); g.lineTo(bx + 10, y + 32); g.closePath(); g.fill();
          g.strokeStyle = '#2a2a3a'; g.lineWidth = 1.5; g.stroke();
        }
      }
    }
  }
  return c;
}

function drawCrumble(ctx, cr, cam, t) {
  const B = Assets.images.block;
  if (cr.state === 2) {
    if (cr.t > 200) { ctx.globalAlpha = 0.25; } else return;
  }
  let x = cr.tx * TILE - cam.x, y = cr.ty * TILE - cam.y;
  if (cr.state === 1) { x += (Math.random() - 0.5) * 3; y += (Math.random() - 0.5) * 2; }
  if (B) ctx.drawImage(B, 64, 4, 32, 32, x, y, 32, 32);
  ctx.fillStyle = 'rgba(70,30,20,0.35)'; ctx.fillRect(x, y, 32, 32);
  ctx.strokeStyle = '#1a0806'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 4); ctx.lineTo(x + 13, y + 14); ctx.lineTo(x + 9, y + 24); ctx.lineTo(x + 15, y + 31);
  ctx.moveTo(x + 13, y + 14); ctx.lineTo(x + 24, y + 12); ctx.lineTo(x + 28, y + 22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,180,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 31, 31);
  ctx.globalAlpha = 1;
}

function drawGoo(ctx, level, cam, t) {
  const x0 = Math.floor(cam.x / TILE) - 1, x1 = x0 + VIEW_W / TILE + 2;
  for (const g of level.gooTiles) {
    if (g.tx < x0 || g.tx > x1) continue;
    const x = g.tx * TILE - cam.x, y = g.ty * TILE - cam.y;
    if (g.top) {
      const grd = ctx.createLinearGradient(0, y, 0, y + 32);
      grd.addColorStop(0, '#9cff6a'); grd.addColorStop(1, '#3aa83a');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(x, y + 32);
      for (let i = 0; i <= 32; i += 4) {
        const wx = g.tx * TILE + i;
        ctx.lineTo(x + i, y + 8 + Math.sin(wx * 0.15 + t * 0.08) * 3);
      }
      ctx.lineTo(x + 32, y + 32);
      ctx.closePath(); ctx.fill();
      if (level.particles.length < 400 && Math.random() < 0.004) level.particles.push({ x: g.tx * TILE + Math.random() * 32, y: g.ty * TILE + 10, vx: 0, vy: -0.6, life: 30, max: 30, color: '#c8ff9a', size: 3, grav: -0.01 });
    } else {
      ctx.fillStyle = '#2f8a2f'; ctx.fillRect(x, y, 32, 32);
    }
  }
}

function drawSpring(ctx, s, cam) {
  const x = s.x - cam.x, y = s.y - cam.y;
  const k = s.anim > 0 ? Math.sin((s.anim / 14) * Math.PI) : 0;
  const top = y + 14 - k * 10;
  ctx.strokeStyle = '#d0d6e0'; ctx.lineWidth = 3;
  ctx.beginPath();
  const coils = 4;
  for (let i = 0; i <= coils * 2; i++) {
    const yy = y + 30 - ((y + 30 - (top + 4)) * i) / (coils * 2);
    ctx.lineTo(x + (i % 2 ? 8 : 24), yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#e8424a'; ctx.strokeStyle = '#3a0a10'; ctx.lineWidth = 2;
  roundRect(ctx, x + 2, top - 2, 28, 7, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#555'; ctx.fillRect(x + 4, y + 29, 24, 3);
}

function drawCheckpoint(ctx, c, cam, t) {
  const x = c.x - cam.x + 10, y = c.y - cam.y + 32;
  ctx.fillStyle = '#6a4020'; ctx.fillRect(x, y - 52, 4, 52);
  ctx.fillStyle = '#3a2010'; ctx.fillRect(x - 4, y - 4, 12, 4);
  const wave = Math.sin(t * 0.12) * 3;
  ctx.fillStyle = c.active ? '#ffd24a' : '#9a9aa8';
  ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 4, y - 52);
  ctx.quadraticCurveTo(x + 18, y - 52 + wave, x + 30, y - 46 + wave);
  ctx.lineTo(x + 4, y - 36);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (c.active) drawSpoon(ctx, x + 15, y - 46 + wave / 2, 0.45, 0.5, 'silver');
}

function drawExit(ctx, e, cam, t) {
  const x = e.x - cam.x, y = e.y - cam.y;
  // flag pole
  ctx.fillStyle = '#6a4020'; ctx.fillRect(x + 58, y - 70, 4, 126);
  const wave = Math.sin(t * 0.1) * 4;
  ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 62, y - 70); ctx.quadraticCurveTo(x + 82, y - 66 + wave, x + 100, y - 58 + wave); ctx.lineTo(x + 62, y - 46); ctx.closePath(); ctx.fill(); ctx.stroke();
  text(ctx, 'GOAL', x + 78, y - 60 + wave / 2, { size: 11, outline: null, color: '#fff' });
  // soup pot
  ctx.fillStyle = '#2a2a34'; ctx.strokeStyle = '#0a0a10'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x + 32, y + 30, 32, 26, 0, 0, Math.PI); ctx.lineTo(x, y + 18); ctx.ellipse(x + 32, y + 18, 32, 8, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.ellipse(x + 32, y + 18, 28, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.ellipse(x + 26, y + 17, 8, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#44444f'; ctx.fillRect(x - 6, y + 22, 8, 5); ctx.fillRect(x + 62, y + 22, 8, 5);
  // steam
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.6 + i * 20) % 60;
    ctx.globalAlpha = 0.6 * (1 - p / 60);
    ctx.beginPath(); ctx.arc(x + 18 + i * 14 + Math.sin((t + i * 30) * 0.05) * 5, y + 10 - p, 6 + p * 0.15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSign(ctx, s, cam) {
  const x = s.x - cam.x, y = s.y - cam.y;
  ctx.fillStyle = '#7a4a22'; ctx.fillRect(x + 14, y + 12, 4, 20);
  ctx.fillStyle = '#c8894a'; ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 2;
  roundRect(ctx, x + 2, y - 2, 28, 18, 3); ctx.fill(); ctx.stroke();
  text(ctx, '?', x + 16, y + 7, { size: 13, color: '#fff3d0', outline: '#4a2a10', lw: 3 });
}

function drawPlatform(ctx, p, cam) {
  const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
  const B = Assets.images.block;
  for (let i = 0; i < 3; i++) {
    if (B) ctx.drawImage(B, i === 0 ? 0 : i === 2 ? 144 : 64, 0, 32, 18, x + i * 32, y, 32, 18);
  }
  ctx.fillStyle = '#5a3a5a'; ctx.fillRect(x + 4, y + 16, p.w - 8, 4);
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.arc(x + p.w / 2, y + 22, 3, 0, Math.PI * 2); ctx.fill();
}
