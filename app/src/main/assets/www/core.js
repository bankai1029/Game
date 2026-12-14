'use strict';
// ============================================================
//  코어: 화면(정수배 픽셀) · 유틸 · 저장 · 소리 · 픽셀 글꼴 · 입력
// ============================================================
let W = 384, H = 180, OY = 0, SCALE = 6;
const GROUND = 148, GRAV = 0.28, MAXFALL = 6.5, AW = 320; // AW = 전투 구역 폭
const cv = document.getElementById('game');
let ctx = cv.getContext('2d'); const mainCtx = ctx;
const lc = document.createElement('canvas'); const lctx = lc.getContext('2d');

function fit() {
  const iw = innerWidth, ih = innerHeight;
  let k = Math.max(1, Math.round(ih / 180));
  while (k > 1 && iw / k < 320) k--;
  H = Math.max(150, Math.floor(ih / k)); W = Math.min(448, Math.floor(iw / k));
  W -= W % 2;
  OY = H - 180; SCALE = k;
  cv.width = W; cv.height = H; lc.width = W; lc.height = H;
  cv.style.width = (W * k) + 'px'; cv.style.height = (H * k) + 'px';
  ctx.imageSmoothingEnabled = false; lctx.imageSmoothingEnabled = false;
  if (typeof onResize === 'function') onResize();
}
addEventListener('resize', fit);

// ---------- 유틸 ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const approach = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s);
const easeOut = t => 1 - (1 - t) * (1 - t);
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hexA(c, a) { const n = parseInt(c.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }

// ---------- 저장 ----------
const SAVE_KEY = 'baderverse_save_v2';
function loadSave() {
  let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { }
  const d = { cleared: 0, lvl: 1, exp: 0, chips: [], dev: false, bgm: true, sfx: true, flashFx: true, lastSkill: null, best: {}, frags: {}, tips: {} };
  return Object.assign(d, s || {});
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { } }

// ============================================================
//  소리 — 효과음 합성 + 절차적 BGM
// ============================================================
let AC = null, MASTER = null, SFXG = null, BGMG = null, NOISE = null;
function audio() {
  if (AC === null) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      MASTER = AC.createGain(); MASTER.gain.value = 0.9; MASTER.connect(AC.destination);
      const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(MASTER);
      SFXG = AC.createGain(); SFXG.gain.value = 0.55; SFXG.connect(comp);
      BGMG = AC.createGain(); BGMG.gain.value = 0.22; BGMG.connect(comp);
      const len = AC.sampleRate * 1.5, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      NOISE = buf;
    } catch (e) { AC = false; }
  }
  return AC || null;
}
function unlockAudio() { const a = audio(); if (a && a.state === 'suspended') a.resume(); }
addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);

function tone(t, f0, f1, dur, type, vol, dest = SFXG, delay = 0) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
  g.gain.setValueAtTime(0.0001, t + delay); g.gain.linearRampToValueAtTime(vol, t + delay + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
  o.connect(g); g.connect(dest); o.start(t + delay); o.stop(t + delay + dur + 0.03);
}
function noise(t, dur, vol, f0, f1, type = 'lowpass', dest = SFXG, delay = 0, q = 1) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISE; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t + delay); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + delay + dur);
  g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t + delay, Math.random()); s.stop(t + delay + dur + 0.03);
}
const SFX = {
  punch: t => { noise(t, 0.07, 0.35, 2400, 500); tone(t, 180, 70, 0.07, 'square', 0.12); },
  upper: t => { noise(t, 0.1, 0.3, 1500, 4000, 'bandpass'); tone(t, 220, 520, 0.09, 'square', 0.1); },
  slam: t => { noise(t, 0.35, 0.6, 900, 60); tone(t, 110, 30, 0.35, 'sawtooth', 0.25); },
  hit: t => { noise(t, 0.08, 0.4, 3000, 300); tone(t, 140, 50, 0.08, 'square', 0.16); },
  heavy: t => { noise(t, 0.18, 0.55, 1600, 80); tone(t, 90, 35, 0.2, 'sawtooth', 0.22); },
  block: t => { tone(t, 1300, 900, 0.09, 'triangle', 0.16); tone(t, 2100, 1900, 0.12, 'sine', 0.06); },
  parry: t => { tone(t, 1800, 2600, 0.05, 'square', 0.12); tone(t, 3200, 3000, 0.35, 'sine', 0.14); tone(t, 1600, 1500, 0.4, 'triangle', 0.12); noise(t, 0.12, 0.3, 6000, 2000, 'highpass'); },
  dash: t => { noise(t, 0.14, 0.25, 600, 3000, 'bandpass'); },
  jump: t => { tone(t, 260, 520, 0.07, 'square', 0.06); },
  land: t => { noise(t, 0.06, 0.18, 800, 200); },
  hurt: t => { tone(t, 300, 80, 0.25, 'sawtooth', 0.2); noise(t, 0.2, 0.35, 1200, 200); },
  zap: t => { tone(t, 900, 200, 0.14, 'sawtooth', 0.08); noise(t, 0.1, 0.15, 5000, 1500, 'highpass'); },
  shot: t => { tone(t, 1200, 300, 0.1, 'square', 0.08); },
  boom: t => { noise(t, 0.5, 0.6, 1200, 50); tone(t, 80, 30, 0.45, 'sine', 0.35); },
  bigboom: t => { noise(t, 1.2, 0.8, 1600, 30); tone(t, 60, 25, 1.1, 'sine', 0.5); noise(t, 0.6, 0.4, 300, 40, 'lowpass', SFXG, 0.25); },
  skill: t => { tone(t, 400, 1600, 0.2, 'sawtooth', 0.08); tone(t, 800, 2400, 0.25, 'sine', 0.1, SFXG, 0.05); },
  ring: t => { tone(t, 600, 900, 0.08, 'triangle', 0.08); },
  tick: t => { tone(t, 1400, 1400, 0.03, 'square', 0.04); },
  chip: t => { [0, 0.08, 0.16, 0.28].forEach((d, i) => tone(t, [660, 880, 1100, 1320][i], [660, 880, 1100, 1320][i], 0.18, 'square', 0.07, SFXG, d)); },
  laser: t => { tone(t, 1800, 400, 0.5, 'sawtooth', 0.07); noise(t, 0.5, 0.15, 4000, 1000, 'bandpass'); },
  charge: t => { tone(t, 200, 1200, 0.8, 'sawtooth', 0.06); },
  alarm: t => { [0, 0.25, 0.5, 0.75].forEach(d => tone(t, 880, 660, 0.22, 'square', 0.07, SFXG, d)); },
  ui: t => { tone(t, 900, 900, 0.04, 'square', 0.05); },
  uiok: t => { tone(t, 700, 1400, 0.09, 'square', 0.07); },
  type: t => { tone(t, 1800 + Math.random() * 300, 1800, 0.02, 'square', 0.018); },
  crush: t => { noise(t, 0.4, 0.7, 700, 40); tone(t, 70, 30, 0.4, 'square', 0.25); },
  steam: t => { noise(t, 0.6, 0.25, 3000, 6000, 'highpass'); },
  shatter: t => { noise(t, 0.25, 0.4, 5000, 800, 'highpass'); tone(t, 2000, 600, 0.15, 'triangle', 0.06); },
  servo: t => { tone(t, 120, 180, 0.3, 'sawtooth', 0.06); noise(t, 0.3, 0.1, 400, 800, 'bandpass'); },
  check: t => { [0, 0.1, 0.2].forEach((d, i) => tone(t, [520, 780, 1040][i], [520, 780, 1040][i], 0.25, 'triangle', 0.08, SFXG, d)); },
  glitch: t => { for (let i = 0; i < 6; i++) tone(t, 200 + Math.random() * 1800, 100 + Math.random() * 900, 0.05, 'square', 0.05, SFXG, i * 0.05); },
};
let sfxBudget = 0;
function sfx(name) {
  if (!G.save.sfx) return; const a = audio(); if (!a || !SFX[name]) return;
  if (sfxBudget > 10) return; sfxBudget++;
  try { SFX[name](a.currentTime); } catch (e) { }
}

// ---------- BGM 시퀀서 ----------
const N = n => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = {
  title: { bpm: 84, bass: [33, 0, 0, 0, 33, 0, 0, 0, 29, 0, 0, 0, 31, 0, 0, 0], arp: [57, 60, 64, 67, 64, 60, 57, 60, 53, 57, 60, 65, 55, 59, 62, 67], pad: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], drum: 'k.......k.......', bassW: 'triangle', arpV: 0.035 },
  alley: { bpm: 96, bass: [33, 0, 33, 0, 0, 33, 0, 0, 29, 0, 29, 0, 31, 0, 31, 0], arp: [69, 0, 72, 0, 76, 0, 72, 0, 65, 0, 69, 0, 67, 0, 71, 0], pad: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64]], drum: 'k...s..kk...s...', bassW: 'sawtooth', arpV: 0.03 },
  factory: { bpm: 112, bass: [28, 28, 0, 28, 0, 28, 31, 0, 28, 28, 0, 28, 0, 26, 0, 26], arp: [0, 64, 0, 0, 0, 64, 0, 67, 0, 64, 0, 0, 0, 62, 0, 0], pad: [[52, 55, 59], [52, 55, 59], [50, 53, 57], [48, 52, 55]], drum: 'k.hsk.h.k.hsk.hh', bassW: 'square', arpV: 0.03 },
  church: { bpm: 62, bass: [26, 0, 0, 0, 0, 0, 0, 0, 22, 0, 0, 0, 24, 0, 0, 0], arp: [74, 0, 0, 0, 77, 0, 0, 0, 72, 0, 0, 0, 69, 0, 0, 0], pad: [[50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60], [45, 49, 52, 57]], drum: '................', bassW: 'triangle', arpV: 0.04, organ: true },
  boss: { bpm: 148, bass: [33, 33, 45, 33, 33, 45, 33, 43, 29, 29, 41, 29, 31, 31, 43, 31], arp: [69, 72, 76, 72, 81, 76, 72, 76, 65, 69, 72, 77, 67, 71, 74, 79], pad: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], drum: 'k.h.s.hkk.h.s.hs', bassW: 'sawtooth', arpV: 0.028 },
  boss2: { bpm: 132, bass: [26, 26, 38, 26, 0, 26, 38, 26, 22, 22, 34, 22, 24, 24, 36, 25], arp: [62, 65, 69, 74, 69, 65, 62, 65, 58, 62, 65, 70, 60, 64, 67, 72], pad: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [48, 52, 55]], drum: 'k.hsk.h.k.hsk.hs', bassW: 'sawtooth', arpV: 0.03, organ: true },
};
const BGM = { song: null, step: 0, next: 0, timer: null, want: null };
function playBGM(name) {
  BGM.want = name;
  if (!G.save.bgm) { BGM.song = null; return; }
  const a = audio(); if (!a) return;
  if (BGM.song === name) return;
  BGM.song = name; BGM.step = 0; BGM.next = a.currentTime + 0.1;
  if (!BGM.timer) BGM.timer = setInterval(bgmTick, 30);
}
function stopBGM() { BGM.song = null; }
function bgmTick() {
  const a = AC; if (!a || !BGM.song || a.state !== 'running') return;
  const S = SONGS[BGM.song], sp = 60 / S.bpm / 4;
  while (BGM.next < a.currentTime + 0.15) {
    const i = BGM.step % 16, bar = Math.floor(BGM.step / 16) % 4, t = BGM.next;
    try {
      if (S.bass[i]) { tone(t, N(S.bass[i]), N(S.bass[i]) * 0.995, sp * 1.8, S.bassW, 0.16, BGMG); }
      if (S.arp[i]) tone(t, N(S.arp[i]), N(S.arp[i]), sp * 1.4, 'square', S.arpV, BGMG);
      if (i === 0) {
        const len = sp * 16;
        S.pad[bar].forEach(n => {
          const o = a.createOscillator(), g = a.createGain(); o.type = S.organ ? 'square' : 'triangle'; o.frequency.value = N(n) * (S.organ ? 0.5 : 1);
          const o2 = a.createOscillator(); o2.type = 'sine'; o2.frequency.value = N(n) * 1.003;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(S.organ ? 0.022 : 0.03, t + (S.organ ? 0.6 : 0.3)); g.gain.linearRampToValueAtTime(0.0001, t + len);
          o.connect(g); o2.connect(g); g.connect(BGMG); o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
        });
      }
      const dr = S.drum[i];
      if (dr === 'k') { tone(t, 150, 40, 0.18, 'sine', 0.5, BGMG); }
      else if (dr === 's') { noise(t, 0.14, 0.25, 4000, 1500, 'bandpass', BGMG); tone(t, 220, 160, 0.08, 'triangle', 0.12, BGMG); }
      else if (dr === 'h') { noise(t, 0.04, 0.12, 9000, 7000, 'highpass', BGMG); }
    } catch (e) { }
    BGM.step++; BGM.next += sp;
  }
}

// ============================================================
//  픽셀 글꼴 (Galmuri, 이진화해서 또렷하게)
// ============================================================
const FONTS = {
  g11: { css: '12px Galmuri11', h: 12, base: 10 },
  g11b: { css: 'bold 12px Galmuri11', h: 12, base: 10 },
  g9: { css: '10px Galmuri9', h: 10, base: 8 },
  g7: { css: '8px Galmuri7', h: 8, base: 7 },
};
let fontsReady = false;
async function loadFonts() {
  try {
    await Promise.race([
      Promise.all(Object.values(FONTS).map(f => document.fonts.load(f.css, '가A1'))),
      new Promise(r => setTimeout(r, 2500)),
    ]);
  } catch (e) { }
  fontsReady = true; TXT_CACHE.clear();
}
const TXT_CACHE = new Map();
const tmc = mkc(8, 8), tmg = tmc.getContext('2d');
function textW(str, font = 'g11') { tmg.font = FONTS[font].css; return Math.ceil(tmg.measureText(str).width); }
// 이진화된 글자 캔버스 (외곽선 옵션)
function pxText(str, font = 'g11', col = '#ffffff', outline = null) {
  const key = font + '|' + col + '|' + outline + '|' + str;
  let c = TXT_CACHE.get(key); if (c) return c;
  const F = FONTS[font], w = textW(str, font) + 4, h = F.h + 4;
  c = mkc(w, h); const g = c.getContext('2d');
  g.font = F.css; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(str, 2, 2 + F.base);
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0; g.putImageData(id, 0, 0);
  if (outline) c = withOutline(c, outline, true);
  if (TXT_CACHE.size > 600) TXT_CACHE.clear();
  TXT_CACHE.set(key, c); return c;
}
// 화면에 글자: align l/c/r, x,y = 글자 왼쪽 위
function txt(str, x, y, font = 'g11', col = '#ffffff', align = 'l', outline = null, alpha = 1) {
  if (str === '' || str == null) return 0;
  const c = pxText(String(str), font, col, outline);
  const off = outline ? 1 : 0;
  let X = Math.round(x) - 2 - off; if (align === 'c') X = Math.round(x - (c.width - 4 - off * 2) / 2) - 2 - off; else if (align === 'r') X = Math.round(x - (c.width - 4 - off * 2)) - 2 - off;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(c, X, Math.round(y) - 2 - off);
  if (alpha !== 1) ctx.globalAlpha = 1;
  return c.width - 4;
}
function wrapText(str, font, maxW) {
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const ch of para) {
      if (textW(line + ch, font) > maxW && line) { out.push(line); line = ch === ' ' ? '' : ch; }
      else line += ch;
    }
    out.push(line);
  }
  return out;
}

// ============================================================
//  입력 — 키보드 + 터치(플로팅 조이스틱 · 버튼 · 스킬 고리)
// ============================================================
const Input = { down: {}, pressed: {}, skillCast: -1, ax: 0 };
function press(k) { if (!Input.down[k]) Input.pressed[k] = true; Input.down[k] = true; }
function release(k) { Input.down[k] = false; }
function clearPressed() { Input.pressed = {}; Input.skillCast = -1; }
const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyS: 'down', KeyW: 'up',
  KeyZ: 'attack', KeyJ: 'attack', KeyX: 'jump', KeyK: 'jump', Space: 'jump', KeyC: 'dodge', KeyL: 'dodge', KeyV: 'parry', KeyI: 'parry',
  Enter: 'ok', Escape: 'pause', KeyR: 'skill' };
addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = KEYMAP[e.code];
  if (k) { press(k); e.preventDefault(); }
  const m = /^Digit([1-8])$/.exec(e.code);
  if (m) Input.skillCast = +m[1] - 1;
  if (typeof onKeyUI === 'function') onKeyUI(e.code);
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) release(k); });

// 터치 컨트롤 배치 (캔버스 픽셀 좌표)
const TC = { joy: null, btn: {}, skill: null, ring: null, ptrs: new Map(), layout: {} };
function layoutControls() {
  const L = TC.layout;
  L.attack = { x: W - 30, y: H - 30, r: 16, k: 'attack', label: '공격' };
  L.jump = { x: W - 66, y: H - 17, r: 12, k: 'jump', label: '점프' };
  L.dodge = { x: W - 70, y: H - 50, r: 10, k: 'dodge', label: '회피' };
  L.parry = { x: W - 36, y: H - 66, r: 10, k: 'parry', label: '패링' };
  L.skill = { x: W - 74, y: H - 92, r: 12, k: 'skill', label: '스킬' };
  L.pause = { x: W - 13, y: 13, r: 9, k: 'pause' };
}
function canvasPt(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
const RING_R = 40, RING_HOLD = 200;
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); unlockAudio();
  const p = canvasPt(e);
  if (G.state !== 'play') { if (typeof uiTap === 'function') uiTap(p.x, p.y); return; }
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  const L = TC.layout;
  const hit = (b, pad = 5) => Math.hypot(p.x - b.x, p.y - b.y) <= b.r + pad;
  if (hit(L.pause, 4)) { if (typeof pauseGame === 'function') pauseGame(); return; }
  if (hit(L.skill, 6)) {
    TC.skill = { id: e.pointerId, t0: performance.now(), x0: p.x, y0: p.y, x: p.x, y: p.y };
    TC.ptrs.set(e.pointerId, 'skill'); return;
  }
  for (const k of ['attack', 'jump', 'dodge', 'parry']) {
    if (hit(L[k], k === 'attack' ? 7 : 5)) { press(L[k].k); TC.btn[k] = e.pointerId; TC.ptrs.set(e.pointerId, k); return; }
  }
  if (p.x < W * 0.5 && !TC.joy) {
    const bx = clamp(p.x, 24, W * 0.5), by = clamp(p.y, 40, H - 24);
    TC.joy = { id: e.pointerId, bx, by, x: p.x, y: p.y };
    TC.ptrs.set(e.pointerId, 'joy'); updJoy(); return;
  }
}, { passive: false });
cv.addEventListener('pointermove', e => {
  const what = TC.ptrs.get(e.pointerId); if (!what) return;
  const p = canvasPt(e);
  if (what === 'joy' && TC.joy) { TC.joy.x = p.x; TC.joy.y = p.y; updJoy(); }
  else if (what === 'skill' && TC.skill) { TC.skill.x = p.x; TC.skill.y = p.y; if (!TC.ring && Math.hypot(p.x - TC.skill.x0, p.y - TC.skill.y0) > 9) openRing(); }
  else if (TC.btn[what] === e.pointerId) { // 버튼에서 미끄러져 나가면 해제
    const b = TC.layout[what]; if (Math.hypot(p.x - b.x, p.y - b.y) > b.r + 14) { release(b.k); delete TC.btn[what]; TC.ptrs.delete(e.pointerId); }
  }
});
function endPtr(e) {
  const what = TC.ptrs.get(e.pointerId); if (!what) return;
  TC.ptrs.delete(e.pointerId);
  if (what === 'joy') { TC.joy = null; release('left'); release('right'); release('down'); release('up'); Input.ax = 0; }
  else if (what === 'skill') {
    if (TC.ring) { const sel = ringSel(); closeRing(); if (sel >= 0) Input.skillCast = sel; }
    else Input.skillCast = -2; // 짧게 탭 → 마지막 스킬
    TC.skill = null;
  } else if (TC.btn[what] === e.pointerId) { release(TC.layout[what].k); delete TC.btn[what]; }
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
function updJoy() {
  const j = TC.joy; let dx = j.x - j.bx, dy = j.y - j.by; const R = 18, d = Math.hypot(dx, dy);
  if (d > R) { // 손가락을 따라 받침도 끌려옴
    j.bx += dx * (1 - R / d); j.by += dy * (1 - R / d); dx = j.x - j.bx; dy = j.y - j.by;
  }
  const nx = dx / R, ny = dy / R;
  Input.ax = Math.abs(nx) > 0.28 ? Math.sign(nx) : 0;
  (nx < -0.28 ? press : release)('left'); (nx > 0.28 ? press : release)('right');
  (ny > 0.62 && Math.abs(nx) < 0.75 ? press : release)('down'); (ny < -0.7 && Math.abs(nx) < 0.75 ? press : release)('up');
}
function openRing() { if (TC.ring || !TC.skill) return; TC.ring = { t: 0 }; sfx('ring'); if (typeof onRingOpen === 'function') onRingOpen(); }
function closeRing() { TC.ring = null; if (typeof onRingClose === 'function') onRingClose(); }
// 고리 선택: 끌어당긴 방향 → 8칸 (위=0부터 시계방향)
function ringSel() {
  const s = TC.skill; if (!s) return -1;
  const dx = s.x - s.x0, dy = s.y - s.y0; if (Math.hypot(dx, dy) < 10) return -1;
  let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2;
  return Math.round(a / (Math.PI / 4)) % 8;
}
function ringCheckHold() { if (TC.skill && !TC.ring && performance.now() - TC.skill.t0 > RING_HOLD) openRing(); }
