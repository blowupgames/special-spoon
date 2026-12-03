'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - engine bits: constants, math, input, save data, assets.
// ---------------------------------------------------------------------------

const VIEW_W = 960;
const VIEW_H = 540;
const TILE = 32;
const STEP = 1 / 60;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

// ---------------------------------------------------------------------------
// Input: keyboard, gamepad and on-screen touch buttons, mapped to actions.
// ---------------------------------------------------------------------------
const Input = (() => {
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', KeyZ: 'jump', KeyK: 'jump',
    KeyX: 'throw', KeyJ: 'throw', ShiftLeft: 'throw', ShiftRight: 'throw',
    Escape: 'pause', KeyP: 'pause',
    Enter: 'confirm', NumpadEnter: 'confirm',
    Backspace: 'back',
  };
  const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'throw', 'pause', 'confirm', 'back'];
  const keyDown = {};   // action -> bool (keyboard)
  const touchDown = {}; // action -> bool (touch)
  const padDown = {};
  const now = {};
  const prev = {};
  let anyPressedFlag = false;
  let lastDevice = 'keyboard';
  let touchActive = null;

  window.addEventListener('keydown', (e) => {
    const a = KEYMAP[e.code];
    if (a) {
      keyDown[a] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
    lastDevice = 'keyboard';
    anyPressedFlag = true;
    Sound.unlock();
  });
  window.addEventListener('keyup', (e) => {
    const a = KEYMAP[e.code];
    if (a) keyDown[a] = false;
  });
  // Browsers only count pointerup/touchend/click as gestures that may start audio.
  for (const ev of ['pointerup', 'touchend', 'click']) window.addEventListener(ev, () => Sound.unlock(), { passive: true });
  window.addEventListener('blur', () => {
    for (const a of ACTIONS) { keyDown[a] = false; touchDown[a] = false; }
  });

  function pollPad() {
    for (const a of ACTIONS) padDown[a] = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0;
      const ay = p.axes[1] || 0;
      const any = b(0) || b(1) || b(2) || b(3) || b(9) || b(12) || b(13) || b(14) || b(15) || Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5;
      if (any) { lastDevice = 'gamepad'; anyPressedFlag = anyPressedFlag || b(0) || b(9); Sound.unlock(); }
      padDown.left ||= b(14) || ax < -0.4;
      padDown.right ||= b(15) || ax > 0.4;
      padDown.up ||= b(12) || ay < -0.5;
      padDown.down ||= b(13) || ay > 0.5;
      padDown.jump ||= b(0);
      padDown.throw ||= b(2) || b(1) || b(5);
      padDown.pause ||= b(9);
      padDown.confirm ||= b(0);
      padDown.back ||= b(1);
    }
  }

  function update() {
    pollPad();
    for (const a of ACTIONS) {
      prev[a] = now[a];
      now[a] = !!(keyDown[a] || touchDown[a] || padDown[a]);
    }
  }

  // --- touch buttons --------------------------------------------------------
  function setupTouch(root) {
    const wrap = document.getElementById('touch');
    const btns = wrap.querySelectorAll('[data-act]');
    const active = new Map(); // pointerId -> action
    touchActive = active;
    const release = (id) => {
      const a = active.get(id);
      if (a) { touchDown[a] = false; active.delete(id); }
      for (const el of btns) el.classList.toggle('on', [...active.values()].includes(el.dataset.act));
    };
    const pick = (x, y) => {
      for (const el of btns) {
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el.dataset.act;
      }
      return null;
    };
    const move = (e) => {
      const a = pick(e.clientX, e.clientY);
      const old = active.get(e.pointerId);
      if (old === a) return;
      if (old) touchDown[old] = false;
      if (a) { touchDown[a] = true; active.set(e.pointerId, a); } else active.delete(e.pointerId);
      for (const el of btns) el.classList.toggle('on', [...active.values()].includes(el.dataset.act));
    };
    wrap.addEventListener('pointerdown', (e) => {
      lastDevice = 'touch';
      Sound.unlock();
      wrap.setPointerCapture?.(e.pointerId);
      move(e);
      e.preventDefault();
    });
    wrap.addEventListener('pointermove', (e) => { if (active.has(e.pointerId) || e.buttons) move(e); });
    wrap.addEventListener('pointerup', (e) => release(e.pointerId));
    wrap.addEventListener('pointercancel', (e) => release(e.pointerId));
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouch) document.body.classList.add('touch');
    root.addEventListener('pointerdown', () => { anyPressedFlag = true; Sound.unlock(); });
  }

  return {
    update,
    setupTouch,
    down: (a) => !!now[a],
    pressed: (a) => !!now[a] && !prev[a],
    released: (a) => !now[a] && !!prev[a],
    consumeAny() { const f = anyPressedFlag; anyPressedFlag = false; return f; },
    clear() { for (const a of ACTIONS) { prev[a] = true; now[a] = true; } anyPressedFlag = false; },
    // Touch buttons are hidden outside gameplay, so their pointerup may never arrive.
    releaseTouch() {
      for (const a of ACTIONS) touchDown[a] = false;
      if (touchActive) touchActive.clear();
      document.querySelectorAll('#touch .on').forEach((el) => el.classList.remove('on'));
    },
    get device() { return lastDevice; },
    tap: (a) => { touchDown[a] = true; setTimeout(() => (touchDown[a] = false), 80); },
  };
})();

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
}

// ---------------------------------------------------------------------------
// Save data (localStorage, with graceful fallback when storage is blocked).
// ---------------------------------------------------------------------------
const Save = (() => {
  const KEY = 'special-spoon-save-v1';
  const blank = () => ({
    unlocked: 1,             // number of levels unlocked (index+1)
    levels: {},              // id -> { done, golden:[b,b,b], bestTime, bestSpoons, deaths }
    settings: { music: 0.6, sfx: 0.8, golden: false, screenshake: true },
    seenIntro: false,
    finished: false,
  });
  let data = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) data = Object.assign(blank(), JSON.parse(raw));
    data.settings = Object.assign(blank().settings, data.settings);
  } catch (e) { /* storage unavailable */ }
  return {
    get data() { return data; },
    write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } },
    reset() { const s = data.settings; data = blank(); data.settings = s; this.write(); },
    level(id) {
      if (!data.levels[id]) data.levels[id] = { done: false, golden: [false, false, false], bestTime: null, bestSpoons: 0, deaths: null };
      return data.levels[id];
    },
    totalGolden() {
      let n = 0;
      for (const id in data.levels) n += data.levels[id].golden.filter(Boolean).length;
      return n;
    },
  };
})();

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------
const Assets = {
  images: {},
  load(list) {
    return Promise.all(list.map(([name, src]) => new Promise((res) => {
      const img = new Image();
      img.onload = () => { this.images[name] = img; res(); };
      img.onerror = () => { console.warn('missing asset', src); res(); };
      img.src = src;
    })));
  },
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Tinted copy of an image (works without reading pixels, so file:// is fine).
function tinted(img, color, alpha) {
  const c = makeCanvas(img.width, img.height);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
