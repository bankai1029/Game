'use strict';
// ===== 화면 =====
const W = 320, H = 180, GROUND = 156, VIEW_OY = -20, GRAV = 0.28, MAXFALL = 6.5;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
cv.width = W; cv.height = H;
ctx.imageSmoothingEnabled = false;
const lc = document.createElement('canvas'); lc.width = W; lc.height = H;
const lctx = lc.getContext('2d');

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = (W * s) + 'px';
  cv.style.height = (H * s) + 'px';
}
addEventListener('resize', fit); fit();

// ===== 유틸 =====
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ===== 입력 =====
const Input = { down: {}, pressed: {}, skill: -1 };
function press(k) { if (!Input.down[k]) Input.pressed[k] = true; Input.down[k] = true; }
function release(k) { Input.down[k] = false; }
function clearPressed() { Input.pressed = {}; Input.skill = -1; }
const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyS: 'down',
  KeyZ: 'attack', KeyJ: 'attack', KeyX: 'jump', KeyK: 'jump', Space: 'jump', KeyC: 'dodge', KeyL: 'dodge', KeyV: 'parry', KeyI: 'parry',
  Enter: 'ok', Escape: 'pause' };
addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = KEYMAP[e.code];
  if (k) { press(k); e.preventDefault(); }
  const m = /^Digit([1-8])$/.exec(e.code);
  if (m) Input.skill = +m[1] - 1;
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) release(k); });

// ===== 효과음 (간단 합성) =====
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = false; } }
  return AC || null;
}
addEventListener('pointerdown', () => { const a = audio(); if (a && a.state === 'suspended') a.resume(); });
const SFX = {
  punch: [220, 90, 0.06, 'square', 0.12],
  upper: [300, 120, 0.09, 'square', 0.12],
  slam: [120, 40, 0.22, 'sawtooth', 0.18],
  hit: [160, 60, 0.07, 'square', 0.14],
  block: [900, 600, 0.05, 'triangle', 0.08],
  parry: [1200, 1800, 0.12, 'triangle', 0.14],
  dash: [500, 200, 0.08, 'sine', 0.08],
  jump: [300, 500, 0.06, 'sine', 0.06],
  hurt: [200, 70, 0.18, 'sawtooth', 0.16],
  zap: [700, 200, 0.12, 'sawtooth', 0.07],
  boom: [90, 30, 0.4, 'sawtooth', 0.2],
  skill: [400, 1200, 0.18, 'triangle', 0.1],
  chip: [600, 1400, 0.3, 'triangle', 0.12],
  laser: [1400, 900, 0.3, 'sawtooth', 0.05],
};
function sfx(name) {
  const a = audio(); const d = SFX[name]; if (!a || !d) return;
  try {
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = d[3]; o.frequency.setValueAtTime(d[0], t); o.frequency.exponentialRampToValueAtTime(Math.max(20, d[1]), t + d[2]);
    g.gain.setValueAtTime(d[4], t); g.gain.exponentialRampToValueAtTime(0.001, t + d[2]);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d[2] + 0.02);
  } catch (e) { }
}

// ===== 저장 =====
const SAVE_KEY = 'baderverse_save_v1';
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { }
  return Object.assign({ cleared: 0, lvl: 1, exp: 0, chips: [], dev: false }, s || {});
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { } }
