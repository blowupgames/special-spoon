'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - synthesized sound effects and a tiny chiptune sequencer.
// Everything is generated with WebAudio, so the game ships no audio files.
// ---------------------------------------------------------------------------

const Sound = (() => {
  let ctx = null;
  let master, sfxBus, musicBus, noiseBuf;
  let musicVol = 0.6;
  let sfxVol = 0.8;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = sfxVol;
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = musicVol * 0.55;
      musicBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      if (pendingSong) { const s = pendingSong; pendingSong = null; playMusic(s, true); }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, { type = 'square', vol = 0.2, slide = null, when = 0, bus = null, attack = 0.005 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, { vol = 0.2, freq = 2000, q = 1, type = 'bandpass', when = 0, bus = null, sweep = null } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * Math.max(0, 0.95 - dur)); s.stop(t + dur + 0.02);
  }

  const SFX = {
    jump: () => tone(300, 0.16, { type: 'square', vol: 0.12, slide: 640 }),
    doublejump: () => tone(420, 0.16, { type: 'square', vol: 0.1, slide: 900 }),
    land: () => noise(0.06, { vol: 0.08, freq: 400, type: 'lowpass' }),
    stomp: () => { tone(260, 0.14, { type: 'square', vol: 0.16, slide: 70 }); noise(0.1, { vol: 0.14, freq: 700 }); },
    squish: () => { tone(180, 0.2, { type: 'sine', vol: 0.2, slide: 60 }); noise(0.15, { vol: 0.1, freq: 500, type: 'lowpass' }); },
    spoon: () => { tone(1318, 0.06, { type: 'triangle', vol: 0.14 }); tone(1975, 0.14, { type: 'triangle', vol: 0.14, when: 0.05 }); },
    golden: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.08, when: i * 0.06 })),
    heart: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.16, when: i * 0.07 })),
    hurt: () => { tone(320, 0.3, { type: 'sawtooth', vol: 0.14, slide: 90 }); noise(0.15, { vol: 0.1, freq: 1200 }); },
    throw: () => { noise(0.09, { vol: 0.12, freq: 3000, sweep: 800 }); tone(900, 0.08, { type: 'triangle', vol: 0.06, slide: 500 }); },
    clink: () => { tone(2600, 0.08, { type: 'square', vol: 0.05 }); tone(3300, 0.1, { type: 'triangle', vol: 0.05, when: 0.02 }); },
    die: () => { tone(500, 0.7, { type: 'square', vol: 0.12, slide: 50 }); noise(0.4, { vol: 0.1, freq: 600, type: 'lowpass' }); },
    checkpoint: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, { type: 'triangle', vol: 0.16, when: i * 0.08 })),
    spring: () => tone(180, 0.3, { type: 'sine', vol: 0.25, slide: 900 }),
    crumble: () => noise(0.25, { vol: 0.15, freq: 300, type: 'lowpass' }),
    crack: () => noise(0.05, { vol: 0.1, freq: 1500 }),
    bosshit: () => { tone(140, 0.25, { type: 'square', vol: 0.18, slide: 60 }); noise(0.2, { vol: 0.15, freq: 900 }); },
    boom: () => { noise(0.9, { vol: 0.35, freq: 900, type: 'lowpass', sweep: 60 }); tone(90, 0.8, { type: 'sine', vol: 0.3, slide: 30 }); },
    thud: () => { tone(90, 0.3, { type: 'sine', vol: 0.3, slide: 40 }); noise(0.25, { vol: 0.15, freq: 250, type: 'lowpass' }); },
    roar: () => { tone(110, 0.8, { type: 'sawtooth', vol: 0.12, slide: 70 }); tone(116, 0.8, { type: 'sawtooth', vol: 0.12, slide: 60 }); },
    select: () => tone(880, 0.05, { type: 'square', vol: 0.07 }),
    confirm: () => { tone(660, 0.07, { type: 'square', vol: 0.08 }); tone(990, 0.12, { type: 'square', vol: 0.08, when: 0.06 }); },
    back: () => tone(440, 0.08, { type: 'square', vol: 0.07, slide: 330 }),
    pause: () => { tone(988, 0.06, { type: 'square', vol: 0.07 }); tone(740, 0.1, { type: 'square', vol: 0.07, when: 0.07 }); },
    error: () => tone(160, 0.15, { type: 'square', vol: 0.08 }),
  };

  function play(name) { if (ctx && SFX[name]) SFX[name](); }

  // ---------------------------------------------------------------------------
  // Music: each song is a set of 16th-note tracks. Tokens: note (C5, F#4, Bb3),
  // '.' = rest, '-' = hold previous note. Drums: k kick, s snare, h hat.
  // ---------------------------------------------------------------------------
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(tok) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(tok);
    if (!m) return null;
    let n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return n + (parseInt(m[3], 10) + 1) * 12;
  }
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function parse(str) {
    const toks = str.trim().split(/\s+/);
    const out = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t === '.' || t === '-') { out.push(null); continue; }
      let len = 1;
      while (toks[i + len] === '-') len++;
      out.push({ n: midi(t), len, raw: t });
    }
    return out;
  }
  // Bass helper: roots per bar + a 16-step pattern (R root, O octave, F fifth).
  function bassLine(roots, pattern) {
    const p = pattern.trim().split(/\s+/);
    const toks = [];
    for (const r of roots) {
      const base = midi(r);
      for (const c of p) {
        if (c === '.') toks.push('.');
        else if (c === '-') toks.push('-');
        else {
          const n = base + (c === 'O' ? 12 : c === 'F' ? 7 : 0);
          toks.push('N' + n);
        }
      }
    }
    return toks.map((t) => (t[0] === 'N' ? { n: +t.slice(1), len: 1 } : null));
  }

  const SONGS = {
    title: {
      bpm: 100,
      lead: parse(`
        C5 . F5 . A5 . G5 . F5 - - . C5 . . .   D5 . F5 . Bb5 . A5 . G5 - - - . . . .
        C5 . F5 . A5 . C6 . D6 . C6 . A5 . F5 .  G5 . A5 . G5 . E5 . F5 - - - . . . .`),
      bass: bassLine(['F2', 'Bb2', 'F2', 'C3'], 'R . . . F . . . O . . . F . . .'),
      drums: 'k . . . h . . . s . . . h . . . k . . . h . . . s . . . h . h .',
      leadType: 'triangle',
    },
    w1: {
      bpm: 132,
      lead: parse(`
        E5 . G5 . C6 . G5 . E5 . D5 . C5 . D5 .   E5 . G5 . A5 . G5 . E5 . D5 . E5 - - .
        F5 . A5 . C6 . A5 . G5 . E5 . C5 . E5 .   D5 . E5 . F5 . D5 . C5 - - - . . G4 .
        C5 . E5 . G5 . E5 . A5 . G5 . E5 . C5 .   D5 . F5 . A5 . F5 . E5 . D5 . C5 . D5 .
        E5 . . . C5 . . . F5 . E5 . D5 . . .      C5 - - - G4 . . . C5 - - - . . . .`),
      bass: bassLine(['C3', 'C3', 'F2', 'G2', 'A2', 'D3', 'F2', 'C3'], 'R . O . R . O . R . O . R O F O'),
      drums: 'k . h . s . h . k k h . s . h h',
    },
    w2: {
      bpm: 118,
      lead: parse(`
        A4 . C5 . E5 . A5 . G5 . E5 . C5 . D5 .   E5 - - . D5 . C5 . B4 - - . G4 . . .
        F4 . A4 . C5 . F5 . E5 . C5 . A4 . C5 .   B4 - - . C5 . D5 . E5 - - - . . . .
        A5 . G5 . E5 . C5 . D5 . E5 . G5 . E5 .   C5 - - . B4 . A4 . G4 - - . E4 . . .
        F4 . A4 . C5 . E5 . D5 . C5 . B4 . G4 .   A4 - - - - - . . E4 . A4 . C5 . E5 .`),
      bass: bassLine(['A2', 'E2', 'F2', 'E2', 'A2', 'C3', 'D3', 'E2'], 'R . . R . . O . R . . F . . O .'),
      drums: 'k . h h s . h . k . h k s . h .',
      leadType: 'square',
    },
    w3: {
      bpm: 108,
      lead: parse(`
        D5 . . F5 . . A5 . G5 . F5 . E5 . . .   F5 . . E5 . . D5 . C5 - - . A4 . . .
        Bb4 . . D5 . . F5 . E5 . D5 . C5 . . .  A4 . . C#5 . . E5 . A5 - - - . . . .
        D6 . . C6 . . A5 . Bb5 . A5 . G5 . . .   F5 . . G5 . . A5 . D5 - - . . . . .
        Bb4 . D5 . F5 . Bb5 . A5 . E5 . C#5 . A4 .  D5 - - - - - - - . . . . . . . .`),
      bass: bassLine(['D3', 'C3', 'Bb2', 'A2', 'D3', 'F2', 'Bb2', 'A2'], 'R . . . R . F . . . R . O . F .'),
      drums: 'k . . h . . s . . h k . s . h .',
      leadType: 'triangle',
    },
    boss: {
      bpm: 160,
      lead: parse(`
        E5 E5 . E5 . D5 E5 . G5 . E5 . D5 . B4 .   C5 C5 . C5 . B4 C5 . E5 . C5 . B4 . A4 .
        A4 A4 . A4 . G4 A4 . C5 . A4 . B4 . D#5 .  E5 . . . B4 . . . E5 . F#5 . G5 . A5 .
        B5 - - . A5 . G5 . F#5 - - . E5 . D5 .     C5 - - . D5 . E5 . A4 - - - . . . .
        B4 . . B4 . . C5 . D5 . . D#5 . . E5 .     F#5 . G5 . F#5 . D#5 . B4 - - - . . . .`),
      bass: bassLine(['E2', 'C3', 'A2', 'B2', 'G2', 'A2', 'B2', 'B2'], 'R R O R R R O R R R O R R O R O'),
      drums: 'k h s h k k s h k h s h k k s s',
    },
    ending: {
      bpm: 96,
      lead: parse(`
        G5 . E5 . C5 . E5 . G5 - - . A5 . G5 .   F5 . D5 . B4 . D5 . F5 - - - . . . .
        E5 . C5 . A4 . C5 . E5 - - . F5 . E5 .   D5 . . . G5 . . . C5 - - - . . . .`),
      bass: bassLine(['C3', 'G2', 'A2', 'G2'], 'R . . . F . . . O . . . F . . .'),
      drums: 'k . . . h . . . s . . . h . . h',
      leadType: 'triangle',
    },
  };

  let current = null;
  let pendingSong = null;
  let step = 0;
  let nextTime = 0;
  let timer = null;

  function scheduleStep(song, i, t) {
    const dur = 60 / song.bpm / 4;
    const L = song.lead.length;
    const ln = song.lead[i % L];
    if (ln && ln.n != null) {
      tone(hz(ln.n), dur * ln.len * 0.95, { type: song.leadType || 'square', vol: 0.07, when: t - ctx.currentTime, bus: musicBus });
    }
    const bn = song.bass[i % song.bass.length];
    if (bn) tone(hz(bn.n), dur * 0.9, { type: 'triangle', vol: 0.16, when: t - ctx.currentTime, bus: musicBus });
    const dr = song.drumToks || (song.drumToks = song.drums.trim().split(/\s+/));
    const d = dr[i % dr.length];
    const w = t - ctx.currentTime;
    if (d === 'k') tone(150, 0.12, { type: 'sine', vol: 0.35, slide: 45, when: w, bus: musicBus });
    else if (d === 's') noise(0.12, { vol: 0.12, freq: 1800, q: 0.7, when: w, bus: musicBus });
    else if (d === 'h') noise(0.03, { vol: 0.05, freq: 8000, type: 'highpass', when: w, bus: musicBus });
  }

  function tick() {
    if (!ctx || !current) return;
    const song = SONGS[current];
    const dur = 60 / song.bpm / 4;
    // after the tab was hidden (timers throttled), skip missed steps instead of playing them all at once
    if (nextTime < ctx.currentTime - 0.05) {
      step += Math.ceil((ctx.currentTime - nextTime) / dur);
      nextTime = ctx.currentTime + 0.05;
    }
    while (nextTime < ctx.currentTime + 0.12) {
      scheduleStep(song, step, nextTime);
      nextTime += dur;
      step++;
    }
  }

  function playMusic(name, force) {
    if (!force && current === name) return;
    if (!ctx) { pendingSong = name; current = null; return; }
    current = name;
    step = 0;
    nextTime = ctx.currentTime + 0.05;
    if (!timer) timer = setInterval(tick, 25);
  }
  function stopMusic() { current = null; pendingSong = null; }

  // A short one-shot jingle on the music bus (level clear, game over...).
  function jingle(name) {
    if (!ctx) return;
    stopMusic();
    const J = {
      clear: [['C5', 0], ['E5', 0.1], ['G5', 0.2], ['C6', 0.3], ['G5', 0.5], ['C6', 0.6]],
      fanfare: [['G4', 0], ['C5', 0.12], ['E5', 0.24], ['G5', 0.36], ['E5', 0.6], ['G5', 0.72], ['C6', 0.96]],
    }[name];
    J.forEach(([n, w], i) => {
      tone(hz(midi(n)), i === J.length - 1 ? 0.7 : 0.18, { type: 'square', vol: 0.09, when: w, bus: musicBus });
      tone(hz(midi(n) - 12), i === J.length - 1 ? 0.7 : 0.18, { type: 'triangle', vol: 0.14, when: w, bus: musicBus });
    });
  }

  function setVolumes(m, s) {
    musicVol = m; sfxVol = s;
    if (ctx) {
      musicBus.gain.setTargetAtTime(m * 0.55, ctx.currentTime, 0.05);
      sfxBus.gain.setTargetAtTime(s, ctx.currentTime, 0.05);
    }
  }

  return { unlock, play, playMusic, stopMusic, jingle, setVolumes, get music() { return current || pendingSong; } };
})();
