'use strict';
// ============================================================
//  도트 아트 — 스프라이트 기술 + 캐릭터 · 로봇 · 이펙트 · 아이콘
//  (모든 그림은 문자 격자/판금 페인터로 그려서 런타임에 굽는다)
// ============================================================

// ---------- 기본 도구 ----------
function mkc(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
const _rgb = {};
function rgbOf(h) { if (_rgb[h]) return _rgb[h]; const n = parseInt(h.slice(1, 7), 16); return (_rgb[h] = [n >> 16 & 255, n >> 8 & 255, n & 255]); }
function shadeHex(h, f) { // f>0 밝게, f<0 어둡게
  const [r, g, b] = rgbOf(h);
  const m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f));
  return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// 문자 격자 → 캔버스
function fromGrid(rows, pal) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = mkc(w, h), g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
    const col = pal[rows[y][x]]; if (!col) continue;
    const [r, gg, b] = rgbOf(col), i = (y * w + x) * 4;
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0); return c;
}

// 1px 외곽선 (캔버스가 2px 커짐)
function withOutline(src, col = '#0c0b12', diag = false) {
  const w = src.width + 2, h = src.height + 2, c = mkc(w, h), g = c.getContext('2d');
  g.drawImage(src, 1, 1);
  const id = g.getImageData(0, 0, w, h), d = id.data, o = new Uint8ClampedArray(d);
  const [r, gg, b] = rgbOf(col);
  const A = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3]) continue;
    if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1) || (diag && (A(x - 1, y - 1) || A(x + 1, y - 1) || A(x - 1, y + 1) || A(x + 1, y + 1)))) { o[i] = r; o[i + 1] = gg; o[i + 2] = b; o[i + 3] = 255; }
  }
  id.data.set(o); g.putImageData(id, 0, 0); return c;
}

// 단색 실루엣 (피격 번쩍임·홀로그램)
function tinted(src, col, a = 1) {
  const c = mkc(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}

// 판금 셰이딩: 위·왼쪽 모서리 밝게, 아래·오른쪽 어둡게, 아래로 갈수록 디더 그림자
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function bevel(src, o = {}) {
  const hi = o.hi ?? 0.38, lo = o.lo ?? 0.42, grad = o.grad ?? 0.22, rim = o.rim ?? 1;
  const w = src.width, h = src.height, g = src.getContext('2d');
  const id = g.getImageData(0, 0, w, h), d = id.data, s = new Uint8ClampedArray(d);
  const A = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 0;
  let top = h, bot = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A(x, y)) { if (y < top) top = y; if (y > bot) bot = y; }
  const span = Math.max(1, bot - top);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!A(x, y)) continue;
    const i = (y * w + x) * 4;
    let f = 0;
    if (!A(x, y - 1)) f += hi; else if (rim > 1 && !A(x, y - 2)) f += hi * 0.45;
    if (!A(x - 1, y)) f += hi * 0.5;
    if (!A(x, y + 1)) f -= lo; else if (rim > 1 && !A(x, y + 2)) f -= lo * 0.4;
    if (!A(x + 1, y)) f -= lo * 0.45;
    const t = (y - top) / span; // 0..1
    if (t * 16 * grad * 1.6 > BAYER[(y & 3) * 4 + (x & 3)] * 0.5 + 4) f -= grad;
    if (f === 0) continue;
    for (let k = 0; k < 3; k++) { const v = s[i + k]; d[i + k] = f > 0 ? v + (255 - v) * Math.min(1, f) : v * (1 + Math.max(-1, f)); }
  }
  g.putImageData(id, 0, 0); return src;
}

// 페인터: 모양을 그리고 알파를 이진화해서 계단 없는 도트로
function painter(w, h) {
  const c = mkc(w, h), g = c.getContext('2d');
  const P = {
    c, g,
    rect(x, y, ww, hh, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, ww | 0, hh | 0); return P; },
    poly(pts, col) { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); return P; },
    ell(cx, cy, rx, ry, col) { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); return P; },
    px(x, y, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); return P; },
    line(x1, y1, x2, y2, col, wd = 1) { g.fillStyle = col; const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) | 0; for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; g.fillRect(Math.round(x1 + (x2 - x1) * t - (wd - 1) / 2), Math.round(y1 + (y2 - y1) * t - (wd - 1) / 2), wd, wd); } return P; },
    img(src, x, y) { g.drawImage(src, x | 0, y | 0); return P; },
    crisp() { const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 120 ? 255 : 0; g.putImageData(id, 0, 0); return P; },
  };
  return P;
}
// 판금 한 장: 모양 함수를 받아 셰이딩된 캔버스 반환
function plate(w, h, fn, col, o) { const P = painter(w, h); fn(P, col); P.crisp(); return bevel(P.c, o); }

// ---------- 프레임 합성 ----------
//  layers: [[part, x, y], ...]  part = {c(외곽선 포함), } 뒤에서 앞으로
function composeFrame(fw, fh, ax, ay, layers, outerCol = '#0c0b12') {
  const c = mkc(fw, fh), g = c.getContext('2d');
  for (const [p, x, y] of layers) if (p) g.drawImage(p, x - 1, y - 1);
  const oc = withOutline(c, outerCol);
  return { c: oc, ax: ax + 1, ay: ay + 1, w: oc.width, h: oc.height };
}
function part(rows, pal, inner = '#1a1822') { return withOutline(fromGrid(rows, pal), inner); }

// 프레임 그리기
function drawFrame(f, x, y, face = 1, mode = null, alpha = 1) {
  if (!f) return;
  let img = f.c;
  if (mode === 'white') img = f.wc || (f.wc = tinted(f.c, '#ffffff'));
  else if (mode === 'holo') img = f.hc || (f.hc = tinted(f.c, '#52f2ff', 0.75));
  else if (mode === 'red') img = f.rc || (f.rc = tinted(f.c, '#ff4050', 0.6));
  else if (mode === 'dark') img = f.dc || (f.dc = tinted(f.c, '#05040a', 0.85));
  else if (mode && mode[0] === '#') img = f['t' + mode] || (f['t' + mode] = tinted(f.c, mode, 0.85));
  const X = Math.round(x), Y = Math.round(y);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (face < 0 && f.cl) { // 미리 구운 왼쪽 프레임
    let im = f.cl;
    if (mode === 'white') im = f.wcl || (f.wcl = tinted(f.cl, '#ffffff'));
    else if (mode && mode[0] === '#') im = f['tl' + mode] || (f['tl' + mode] = tinted(f.cl, mode, 0.85));
    ctx.drawImage(im, X - (f.w - f.ax), Y - f.ay);
  } else if (face >= 0) ctx.drawImage(img, X - f.ax, Y - f.ay);
  else { ctx.save(); ctx.translate(X, Y); ctx.scale(-1, 1); ctx.drawImage(img, -(f.w - f.ax), -f.ay); ctx.restore(); }
  if (alpha !== 1) ctx.globalAlpha = 1;
}

// ============================================================
//  A.E. (16x16 급, 오른쪽을 보는 기준)
// ============================================================
const PAL_AE = {
  1: '#f4f7fc', 2: '#c4ccdc', 3: '#7d88a3', 4: '#f5dccd', 5: '#cf9f8f', 6: '#6ff7ff',
  7: '#596179', 8: '#343846', 9: '#1d1f29', a: '#e6eef8', b: '#9aa9c0', c: '#58647e', d: '#38e0ff',
  e: '#383a4f', f: '#222334', g: '#15151d', h: '#4f5266', k: '#6c7896',
};
const AE_PARTS_SRC = {
  head: [
    '....1111..',
    '..221111..',
    '.32211111.',
    '3321111111',
    '.322114441',
    '.32544464.',
    '..3544445.',
    '...5445...',
  ],
  torso: [
    '..7887..',
    '.788887d',
    '.788889d',
    '.788889d',
    '.7kkdkkd',
    '7888899.',
    '788899..',
  ],
  torsoC: [ // 웅크림
    '..7887..',
    '.788889d',
    '.7kkdkk.',
    '788899d.',
    '78899...',
  ],
  armHang: ['78.', '88.', '89.', '89.', 'aab', 'abc', '.cc'],
  armFwd: ['7888aaab', '8889abbd', '....bccc'],
  armBack: ['788.', 'aab.', 'abc.', '.cc.'],
  armUp: ['aab', 'abd', 'bcc', '78.', '88.', '88.', '89.'],
  armDown: ['78.', '88.', '89.', 'aab', 'abc', 'bcd', '.c.'],
  armGuard: ['.aaab.', 'aabbcd', '.cccc.'],
  armSwF: ['78..', '889.', '.aab', '.abc', '..cc'],
  armSwB: ['.87', '.98', 'ab.', 'bc.', 'cc.'],
  barm: ['99', '99', '99', 'cc', 'bc', 'cc'],
  barmUp: ['cbc', 'ccc', '99.', '99.', '99.'],
  barmGuard: ['ccccb', 'cbbcc', '.ccc.'],
  legs: ['.ffee..', '.ff.ee.', '.ff.ee.', '.gg.gg.', 'ghg.ghh'],
  legsW: ['..ffee...', '.ff...ee.', 'ff.....ee', 'gg.....gg', 'gh.....ghh'],
  legsC: ['.ffeeee.', 'ff....ee', 'gg....gg', 'gh....ghh'],
  runA: ['...ffe...', '..ff.ee..', '.ff...ee.', 'gg.....gg', 'g......ghh'],
  runB: ['...ffe...', '...ff.ee.', '...ff.gg.', '...gg....', '...ghh...'],
  runC: ['...eef...', '..ee.ff..', '.ee...ff.', 'gg.....gg', 'g......ghh'],
  runD: ['...eef...', '...ee.ff.', '...ee.gg.', '...gg....', '...ghh...'],
  tuck: ['.ffee..', '.ff.ee.', '..gg.gg', '..gh.gh'],
  fall: ['.ffee..', '.ff.ee.', '.ff..ee', '.gg...g', '.gh...h'],
  dash: ['fffee.ee..', 'gg.....ee.', 'gh......ghh'],
  dead: [
    '...........2111...',
    '9988888887d211111.',
    'gff89999999314461.',
    'ghe.cbb.....35445.',
  ],
};
const AE = {};
function buildAE(pal = PAL_AE, store = AE) {
  const P = {}; for (const k in AE_PARTS_SRC) P[k] = part(AE_PARTS_SRC[k], pal);
  const F = (layers) => composeFrame(26, 25, 13, 23, layers);
  const L = (a, b, c, d, e) => [a, b, c, d, e];
  store.idle = [
    F([[P.barm, 9, 15], [P.legs, 10, 18], [P.torso, 10, 13], [P.head, 10, 6], [P.armHang, 16, 14]]),
    F([[P.barm, 9, 16], [P.legs, 10, 18], [P.torso, 10, 13], [P.head, 10, 7], [P.armHang, 16, 15]]),
  ];
  store.run = [
    F([[P.barm, 9, 16], [P.runA, 8, 18], [P.torso, 11, 14], [P.head, 11, 7], [P.armSwB, 15, 15]]),
    F([[P.barm, 9, 15], [P.runB, 8, 18], [P.torso, 11, 13], [P.head, 11, 6], [P.armHang, 17, 14]]),
    F([[P.barm, 9, 16], [P.runC, 8, 18], [P.torso, 11, 14], [P.head, 11, 7], [P.armSwF, 17, 15]]),
    F([[P.barm, 9, 15], [P.runD, 8, 18], [P.torso, 11, 13], [P.head, 11, 6], [P.armHang, 17, 14]]),
  ];
  store.jump = F([[P.barmUp, 9, 10], [P.tuck, 10, 18], [P.torso, 10, 12], [P.head, 10, 5], [P.armSwF, 16, 13]]);
  store.fall = F([[P.barm, 9, 14], [P.fall, 10, 18], [P.torso, 10, 13], [P.head, 10, 6], [P.armSwB, 15, 13]]);
  store.punch0 = F([[P.barm, 10, 15], [P.legsW, 8, 18], [P.torso, 9, 13], [P.head, 9, 6], [P.armBack, 12, 15]]);
  store.punch1 = F([[P.barm, 10, 14], [P.legsW, 8, 18], [P.torso, 11, 13], [P.head, 11, 6], [P.armFwd, 16, 15]]);
  store.upper0 = F([[P.barm, 9, 17], [P.legsC, 9, 19], [P.torsoC, 10, 15], [P.head, 10, 8], [P.armBack, 14, 17]]);
  store.upper1 = F([[P.barm, 10, 14], [P.legs, 10, 18], [P.torso, 11, 12], [P.head, 11, 5], [P.armUp, 17, 3]]);
  store.slamUp = F([[P.barmUp, 9, 4], [P.tuck, 10, 18], [P.torso, 10, 12], [P.head, 10, 5], [P.armUp, 16, 2]]);
  store.slamDown = F([[P.barm, 10, 16], [P.tuck, 9, 18], [P.torso, 10, 12], [P.head, 10, 6], [P.armDown, 15, 16]]);
  store.land = F([[P.barm, 9, 18], [P.legsC, 9, 19], [P.torsoC, 10, 15], [P.head, 10, 8], [P.armDown, 15, 17]]);
  store.air = F([[P.barm, 10, 14], [P.tuck, 10, 18], [P.torso, 11, 12], [P.head, 11, 5], [P.armFwd, 16, 14]]);
  store.dodge = F([[P.dash, 3, 20], [P.torsoC, 11, 16], [P.head, 12, 9], [P.armSwB, 15, 17]]);
  store.parry = F([[P.barmGuard, 13, 15], [P.legsW, 8, 18], [P.torso, 10, 13], [P.head, 10, 6], [P.armGuard, 14, 13]]);
  store.hurt = F([[P.barm, 8, 14], [P.legs, 10, 18], [P.torso, 9, 13], [P.head, 8, 7], [P.armSwB, 14, 14]]);
  store.shoot = store.punch1;
  store.dead = composeFrame(26, 25, 13, 23, [[P.dead, 4, 19]]);
  return store;
}

// ============================================================
//  NPC (같은 뼈대, 팔레트·머리 모양 교체)
// ============================================================
const NPC_PAL = {
  client: { 1: '#7a5a44', 2: '#5c4232', 3: '#3a2a20', 4: '#e2bfa6', 5: '#b98d78', 6: '#1a1418', 7: '#9a7b5c', 8: '#6e5640', 9: '#4a3a2c', a: '#e2bfa6', b: '#b98d78', c: '#8a6858', d: '#c9a35a', e: '#3a3640', f: '#2a2630', g: '#191519', h: '#4a4350', k: '#c9a35a' },
  civ: { 1: '#3a3a44', 2: '#2a2a32', 3: '#1a1a20', 4: '#e8c8b4', 5: '#bf9a88', 6: '#1a1418', 7: '#5a7a8a', 8: '#3e5866', 9: '#2a3c46', a: '#e8c8b4', b: '#bf9a88', c: '#8f6e60', d: '#7ab8d0', e: '#3a3640', f: '#2a2630', g: '#191519', h: '#4a4350', k: '#7ab8d0' },
  morris: { 1: '#b48cff', 2: '#7d55e6', 3: '#4c2fa0', 4: '#e6c7b3', 5: '#bb937f', 6: '#9cff6a', 7: '#3e5a46', 8: '#2a4032', 9: '#1b2a21', a: '#e6c7b3', b: '#bb937f', c: '#8e6a5a', d: '#9cff6a', e: '#2a2a34', f: '#1c1c24', g: '#111116', h: '#3a3a48', k: '#9cff6a' },
  man: { 1: '#4a4038', 2: '#3a322c', 3: '#241f1b', 4: '#d6b49c', 5: '#ab8774', 6: '#1a1418', 7: '#b4ae9e', 8: '#8f8a7c', 9: '#6a665c', a: '#d6b49c', b: '#ab8774', c: '#7e6152', d: '#d8d0b8', e: '#55524a', f: '#403e38', g: '#24221e', h: '#5a574e', k: '#d8d0b8' },
  woman: { 1: '#8a5a3e', 2: '#6a422c', 3: '#43291a', 4: '#ecd0bc', 5: '#c3a08c', 6: '#1a1418', 7: '#bdb7a8', 8: '#9a9486', 9: '#757064', a: '#ecd0bc', b: '#c3a08c', c: '#94705e', d: '#e4dcc6', e: '#6a665c', f: '#55524a', g: '#2e2c27', h: '#6a675e', k: '#e4dcc6' },
  cult: { 1: '#f2eee4', 2: '#d6d0c0', 3: '#a89f88', 4: '#e2c6b2', 5: '#b8957f', 6: '#1a1418', 7: '#f4f0e6', 8: '#d8d2c2', 9: '#aea68f', a: '#e2c6b2', b: '#b8957f', c: '#8a6a5a', d: '#d9b04a', e: '#d8d2c2', f: '#aea68f', g: '#7a725f', h: '#c8c0aa', k: '#d9b04a' },
};
const NPC_HEADS = {
  short: ['..2111....', '.221111...', '3221111...', '3221111...', '.32144441.', '.3254464..', '..354445..', '...5445...'],
  long: ['...2111...', '..221111..', '.3221111..', '.322114441', '.3254464..', '.3354444..', '.33544445.', '.33.445...'],
  hood: ['...7777...', '..788887..', '.78888887.', '.7889444..', '.7894464..', '.789444...', '..99445...', '...9445...'],
  glasses: ['..2111....', '.2211111..', '3221111...', '3221111111', '.32144441.', '.325dd6d..', '..354445..', '...5445...'],
};
const NPC_TORSO = {
  coat: ['...7887...', '..788887..', '.7888888..', '.78888889.', '.788k8889.', '.7888889..', '.788889...'],
  robe: ['...7d87...', '..78d887..', '.788d8887.', '.788d8889.', '.788d8889.', '.788d8889.', '.788d8889.', '.78889989.', '7788d99999'],
};
const NPC_SPR = {};
function buildNPC(id, headK, torsoK) {
  const pal = NPC_PAL[id];
  const hd = part(NPC_HEADS[headK], pal), tr = part(NPC_TORSO[torsoK], pal);
  const robe = torsoK === 'robe';
  const S = {}, P = {};
  for (const k of ['armHang', 'armSwF', 'armSwB', 'barm', 'legs', 'legsC', 'runA', 'runB', 'runC', 'runD']) P[k] = part(AE_PARTS_SRC[k], pal);
  P.armAim = part(['78.', '88d', '.ab', '.b.', '...'], pal); // 총구를 머리로
  P.gun = part(['ggh', 'g..'], { g: '#2a2a30', h: '#6a6a74' });
  P.armHeld = part(['788aa', '889ab'], pal);
  P.sit = part(['fee....', 'ffeeeee', '....ggh'], pal);
  const F = (layers) => composeFrame(26, 25, 13, 23, layers);
  const legs = robe ? null : P.legs; // 5줄 다리
  S.idle = [F([[P.barm, 8, 15], [legs, 10, 18], [tr, 9, 13], [hd, 10, 6], [P.armHang, 16, 14]]), F([[P.barm, 8, 16], [legs, 10, 18], [tr, 9, 13], [hd, 10, 7], [P.armHang, 16, 15]])];
  S.run = [
    F([[P.barm, 8, 16], [robe ? null : P.runA, 8, 18], [tr, 10, 14], [hd, 11, 7], [P.armSwB, 15, 15]]),
    F([[P.barm, 8, 15], [robe ? null : P.runB, 8, 18], [tr, 10, 13], [hd, 11, 6], [P.armHang, 16, 14]]),
    F([[P.barm, 8, 16], [robe ? null : P.runC, 8, 18], [tr, 10, 14], [hd, 11, 7], [P.armSwF, 16, 15]]),
    F([[P.barm, 8, 15], [robe ? null : P.runD, 8, 18], [tr, 10, 13], [hd, 11, 6], [P.armHang, 16, 14]]),
  ];
  S.crouch = F([[P.barm, 8, 18], [P.legsC, 9, 19], [tr, 9, 16], [hd, 9, 10], [P.armSwF, 15, 15]]);
  S.sit = F([[P.sit, 9, 20], [tr, 8, 14], [hd, 9, 7], [P.armHeld, 14, 17]]);
  S.aim = F([[P.barm, 8, 15], [legs, 10, 18], [tr, 9, 13], [hd, 10, 6], [P.armAim, 16, 9], [P.gun, 17, 8]]);
  S.held = F([[P.barm, 8, 15], [legs, 10, 18], [tr, 9, 13], [hd, 9, 6], [P.armHeld, 15, 15]]);
  S.talk = S.idle;
  NPC_SPR[id] = S;
}

// ============================================================
//  로봇 (20x20 급)
// ============================================================
const PAL_BOT = {
  a: '#d4ddeb', b: '#8d98b0', c: '#525c74', d: '#2b3040', k: '#1a1d27',
  v: '#c46bff', w: '#f6e6ff', r: '#ff3d50', u: '#3d8bff', p: '#8f45e6', q: '#e7c9ff', y: '#e8c040', o: '#ff8a2a',
  s: '#eef2f7', t: '#a9b3c4', z: '#5e6678', x: '#ff2a3c',
};
const BOT_SRC = {
  // 치안 로봇
  copHead: ['..bbbbb.', '.baaaaab', 'baaaaaab', 'bcwvvvvv', 'bccvvvvv', '.ccccccd', '..dddd..'],
  copBody: ['..yyy.....', '.cbaaab...', 'cbaaaaabc.', 'cbayyyabc.', 'cbaaaaabc.', 'ccbbbbbcc.', '.cdddddc..', '..ckkkc...'],
  copSiren: ['ru'],
  copLegs: ['.cc..cc.', '.dc..dc.', '.dd..dd.', 'cdd.cdd.', 'kkk.kkk.'],
  copLegs2: ['.cc..cc.', '.dc.dc..', '.dd.dd..', '.cddcdd.', '.kkkkk..'],
  copArm: ['cb.', 'cb.', 'dc.', 'bbb', 'ccc'],
  baton: ['q', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'd', 'd'],
  batonH: ['ddppppppppq'],
  // 드론
  drone: ['......bb......', '...ccbaab cc...'.replace(' ', ''), '..cbaaaaaabc..', '.cbaaaaaaaabc.', '.cbbavvwvabbc.', '.ccbbvvvvbbcc.', '..ccbbbbbbcc..', '...cddddddc...', '....d....d....'],
  rotorA: ['zzzzzz..zzzzzz'],
  rotorB: ['..zzzz..zzzz..'],
  bomber: ['......bb......', '...oobaaboo...', '..oyokyokyoo..', '.oyokyokyokyo.', '.ooxxwwxxwooo.', '.oooxxxxxoooo.', '..oookkkkooo..', '...oddddddo...', '....d....d....'],
  // 방패 로봇
  shHead: ['..ccccc.', '.cbbbbbc', 'cbbbbbbc', 'cbwvvvvv', 'cccccccc', '.dddddd.'],
  shBody: ['.cbbbbbbc..', 'cbaaaaaabc.', 'cbayyyyabc.', 'cbaaaaaabc.', 'cbbbbbbbcc.', 'ccccccccc..', '.cdddddc...', '..ckkkc....'],
  shield: ['.zt.', 'ztss', 'ztss', 'ztss', 'zt.s', 'ztss', 'ztss', 'ztss', 'ztss', 'ztss', 'ztss', 'zt.s', 'ztss', 'ztss', 'ztss', 'ztss', '.zt.'],
  shieldOff: ['.zz.', 'zddz', 'zd.z', '.dzz', 'z.dz', 'zdd.', '.z..'],
  // 보안 로봇
  secHead: ['..ssss..', '.sssssst', 'sssssxxx', 'tssssxxx', '.ttttttt', '..zzzz..'],
  secBody: ['.tssssst.', 'tssssssst', 'tsssttsst', 'tssssssst', '.tttsttt.', '..tzzzt..', '..zkkkz..'],
  secLegs: ['.zt..zt.', '.zt..zt.', '.zz..zz.', 'zzs.zzs.', 'kkk.kkk.'],
  secLegs2: ['.zt..zt.', '.zt.zt..', '.zzzz...', '.zzszzs.', '.kkkkk..'],
  secArm: ['ts.', 'tz.', 'zz.', 'tss', '.xx'],
  blade: ['xxxxxxxs'],
  // 포탑
  turret: ['..cccccc..', '.cbbbbbbc.', 'cbaaaaaabc', 'cbavvvwabc', 'cbaaaaaabc', 'ccbbbbbbcc', '.dddddddd.'],
  barrel: ['ddddddd', 'cbbbbbq', 'ddddddd'],
};
const BOT = {};
function buildBots() {
  const P = {}; for (const k in BOT_SRC) P[k] = part(BOT_SRC[k], PAL_BOT);
  const F = (layers) => composeFrame(30, 26, 14, 24, layers);
  // 치안 로봇: idle 2, walk 2, wind, atk, stun
  const cop = (legs, armL, extra = [], bodyY = 9, headY = 3) => F([[legs, 10, 19], [P.copBody, 9, bodyY + 3], ...armL, [P.copHead, 11, headY + 2], [P.copSiren, 12, headY + 1], ...extra]);
  BOT.cop = {
    idle: [cop(P.copLegs, [[P.copArm, 17, 14], [P.baton, 18, 16]]), cop(P.copLegs, [[P.copArm, 17, 15], [P.baton, 18, 17]], [], 10, 4)],
    walk: [cop(P.copLegs, [[P.copArm, 17, 14], [P.baton, 18, 16]]), cop(P.copLegs2, [[P.copArm, 17, 15], [P.baton, 18, 17]], [], 10, 4)],
    wind: cop(P.copLegs, [[P.copArm, 15, 8], [P.baton, 16, 0]], [], 9, 3),
    atk: cop(P.copLegs, [[P.copArm, 18, 14], [P.batonH, 19, 15]], [], 10, 4),
    stun: cop(P.copLegs2, [[P.copArm, 16, 16], [P.baton, 17, 18]], [], 11, 6),
  };
  const sh = (legs, sp, bodyY = 9, headY = 3) => F([[legs, 9, 19], [P.shBody, 8, bodyY + 3], [P.shHead, 10, headY + 2], [sp, 20, 6]]);
  BOT.shield = {
    idle: [sh(P.copLegs, P.shield), sh(P.copLegs, P.shield, 10, 4)],
    walk: [sh(P.copLegs, P.shield), sh(P.copLegs2, P.shield, 10, 4)],
    wind: sh(P.copLegs, P.shield, 10, 5),
    atk: F([[P.copLegs, 10, 19], [P.shBody, 10, 12], [P.shHead, 12, 5], [P.shield, 23, 6]]),
    stun: F([[P.copLegs2, 9, 19], [P.shBody, 8, 13], [P.shHead, 9, 7], [P.shieldOff, 18, 15]]),
    broken: [sh(P.copLegs, P.shieldOff), sh(P.copLegs2, P.shieldOff, 10, 4)],
  };
  const sec = (legs, armL, bodyY = 10, headY = 3) => F([[legs, 10, 19], [P.secBody, 10, bodyY + 3], ...armL, [P.secHead, 11, headY + 2]]);
  BOT.sec = {
    idle: [sec(P.secLegs, [[P.secArm, 17, 14]]), sec(P.secLegs, [[P.secArm, 17, 15]], 11, 4)],
    walk: [sec(P.secLegs, [[P.secArm, 17, 14]]), sec(P.secLegs2, [[P.secArm, 17, 15]], 11, 4)],
    wind: sec(P.secLegs2, [[P.secArm, 14, 13], [P.blade, 6, 16]], 11, 5),
    atk: sec(P.secLegs, [[P.secArm, 18, 13], [P.blade, 20, 16]], 10, 3),
    stun: sec(P.secLegs2, [[P.secArm, 16, 16]], 12, 7),
  };
  const D = (body, rotor) => composeFrame(20, 14, 10, 10, [[rotor, 3, 1], [body, 3, 3]]);
  BOT.drone = { idle: [D(P.drone, P.rotorA), D(P.drone, P.rotorB)] };
  BOT.bomber = { idle: [D(P.bomber, P.rotorA), D(P.bomber, P.rotorB)] };
  BOT.turret = { body: composeFrame(14, 10, 7, 9, [[P.turret, 2, 2]]), barrel: composeFrame(10, 5, 1, 2, [[P.barrel, 1, 1]]) };
}

// ============================================================
//  융합체 (32x32)
// ============================================================
const PAL_FU = {
  1: '#c98a82', 2: '#9a5e5c', 3: '#6b3a40', 4: '#40222a', // 살
  a: '#aab4c6', b: '#6d778c', c: '#434a5c', d: '#272b36', // 금속
  r: '#ff2a3c', w: '#ffd0d4', y: '#d6b25a', k: '#16141b', g: '#7a3a5a', v: '#b46bff',
};
const FU_SRC = {
  head: ['..2111.....', '.2111112...', '21111111aa.', '2111r1bbab.', '21111bbabb.', '.211bbccbb.', '..22cccc...', '...3ccc....'],
  torso: ['...2111abbb.', '..21111abbbb', '.211111abcbb', '2111g11abbcb', '21311g1abcbc', '21132111abcc', '.2112111bccc', '.2211221bcc.', '..321112cc..', '...3333dd...'],
  torsoC: ['..2111abbb..', '.21111abbbb.', '2111g1abcbb.', '2131g1abbcb.', '2113211abcc.', '.21121bccc..', '..3333dd....'],
  legF: ['bbc', 'bcc', 'bcd', 'ccd', 'cd.', 'cd.', 'cdd', 'ddd', 'kkk'], // 기계 다리
  legB: ['21.', '22.', '22.', '23.', '33.', '33.', '33.', '334', '44.'], // 살 다리
  clawIdle: ['abbb..', 'abcbb.', '.bccb.', '.bccd.', 'aab.d.', 'abbaa.', 'a..ab.', 'b...b.'],
  clawUp: ['a..a..', 'ab.ab.', 'abbbb.', '.abcb.', '.bccb.', '.bccd.', '..cd..', '..cd..'],
  clawFwd: ['..bbbbbaa', 'abbcccbbaa', 'abccddcb..', '.cdd..aab.', '......a..b'],
  armS: ['21', '22', '32', '3.', '43'],
  rock: ['.cbc.', 'cbbbc', 'bcccd', '.ddd.'],
};
const FU = {};
function buildFusion() {
  const P = {}; for (const k in FU_SRC) P[k] = part(FU_SRC[k], PAL_FU);
  const F = (layers) => composeFrame(40, 38, 20, 36, layers);
  const base = (dy, claw, cx, cy, legs = 0) => F([
    [P.armS, 9, 17 + dy], [P.legB, 14 - legs, 27], [P.legF, 21 + legs, 27],
    [P.torso, 12, 18 + dy], [P.head, 16, 11 + dy], [claw, cx, cy + 3 + dy],
  ]);
  FU.idle = [base(0, P.clawIdle, 24, 17), base(1, P.clawIdle, 24, 17)];
  FU.walk = [base(0, P.clawIdle, 24, 17, 1), base(1, P.clawIdle, 24, 17, -1)];
  FU.wind = F([[P.armS, 10, 21], [P.legB, 14, 27], [P.legF, 22, 27], [P.torsoC, 13, 22], [P.head, 15, 16], [P.clawUp, 22, 10]]);
  FU.swipe = F([[P.armS, 9, 17], [P.legB, 13, 27], [P.legF, 22, 27], [P.torso, 12, 18], [P.head, 17, 11], [P.clawFwd, 24, 22]]);
  FU.air = F([[P.armS, 9, 12], [P.legB, 15, 24], [P.legF, 21, 24], [P.torso, 12, 14], [P.head, 16, 7], [P.clawUp, 24, 4]]);
  FU.throw = F([[P.armS, 9, 17], [P.legB, 14, 27], [P.legF, 21, 27], [P.torso, 12, 18], [P.head, 15, 11], [P.clawUp, 21, 4], [P.rock, 21, 2]]);
  FU.rock = composeFrame(8, 7, 3, 3, [[P.rock, 1, 1]]);
}

// ============================================================
//  초상화 (대사창·컷인용 32x32)
// ============================================================
const PORTRAIT_AE_SRC = [
  '..........1111111...............',
  '.......11111111111111...........',
  '.....1111122111111111111........',
  '....111122221111111111111.......',
  '...11122222211111111111111......',
  '..1112222322211111111111111.....',
  '..112223333221111111111111111...',
  '.11222333322211111111211111111..',
  '.12223333222111112111121111111..',
  '.1223333322211112211112211111...',
  '12233333222111122211112221111...',
  '1223333322211112224444222111....',
  '123333332211112244444442221.....',
  '12333332221112244444444421......',
  '1233333222112444444444444.......',
  '1233335522114446644444664.......',
  '123335555224444d64444446d.......',
  '.23355445524444444444444........',
  '.2335544552444444444444.........',
  '..33554455244444444544..........',
  '..3355555524444444554...........',
  '...335555524444445544...........',
  '....3555555544444554............',
  '.....99555555544554.............',
  '....79999555555554..............',
  '...7888999955555...dd...........',
  '..788888999999.....d............',
  '.78888888899999...dd............',
  '788888888889999.ddd.............',
  '7888888888888999dd..............',
  '78888888888888899d..............',
  '78888888888888889d..............',
];
let PORTRAIT_AE = null;
function buildPortrait() { PORTRAIT_AE = withOutline(fromGrid(PORTRAIT_AE_SRC, PAL_AE)); }

// ============================================================
//  이펙트 스프라이트
// ============================================================
const FX = {};
function buildFX() {
  // 타격 불꽃 4프레임 (흰/청록/주황)
  const star = (n, col, core) => {
    const P = painter(17, 17), c = 8;
    const L = [0, 4, 7, 8][n], l2 = [0, 2, 4, 5][n];
    if (n === 0) { P.rect(c - 2, c - 2, 5, 5, core); }
    else {
      P.line(c - L, c, c + L, c, col).line(c, c - L, c, c + L, col);
      P.line(c - l2, c - l2, c + l2, c + l2, col).line(c - l2, c + l2, c + l2, c - l2, col);
      if (n < 3) P.rect(c - 1, c - 1, 3, 3, core);
    }
    return { c: P.c, ax: 8, ay: 8, w: 17, h: 17 };
  };
  FX.hit = [0, 1, 2, 3].map(n => star(n, '#ffffff', '#fff6c8'));
  FX.hitC = [0, 1, 2, 3].map(n => star(n, '#52f2ff', '#e8ffff'));
  FX.hitO = [0, 1, 2, 3].map(n => star(n, '#ff9a3a', '#fff0c8'));
  // 폭발 6프레임 (덩어리 여러 개)
  FX.boom = [];
  const blobs = [[0, 0, 1], [-5, -3, 0.7], [5, -2, 0.65], [-3, 5, 0.6], [4, 4, 0.55], [0, -6, 0.5]];
  for (let i = 0; i < 6; i++) {
    const P = painter(36, 36), r = [5, 9, 12, 13, 12, 10][i];
    const cols = [['#ffffff', '#fff6c8', '#ffe27a'], ['#fff6c8', '#ffd24a', '#ff9a2a'], ['#ffd24a', '#ff8a2a', '#d84a2a'], ['#ff8a2a', '#c8402a', '#7a2a2a'], ['#6a4448', '#4a3638', '#33282c'], ['#3a3038', '#2a242c', '#211c22']][i];
    for (const [bx, by, br] of blobs) P.ell(18 + bx * (0.4 + i * 0.15), 18 + by * (0.4 + i * 0.15) - i, r * br, r * br, cols[2]);
    for (const [bx, by, br] of blobs) P.ell(18 + bx * (0.4 + i * 0.15) - 1, 18 + by * (0.4 + i * 0.15) - i - 1, r * br * 0.72, r * br * 0.72, cols[1]);
    if (i < 4) P.ell(17, 17 - i, r * 0.42, r * 0.42, cols[0]);
    P.crisp();
    FX.boom.push({ c: P.c, ax: 18, ay: 18, w: 36, h: 36 });
  }
  // 연기 4프레임
  FX.smoke = [6, 8, 9, 9].map((r, i) => { const P = painter(20, 20); P.ell(10, 10, r, r * 0.85, ['#4a4452', '#3e3946', '#332f3a', '#2a2731'][i]); P.ell(8, 8, r * 0.5, r * 0.4, ['#5c5666', '#4e4858', '#423d4c', '#35313e'][i]); P.crisp(); return { c: P.c, ax: 10, ay: 10, w: 20, h: 20 }; });
  // 금속 파편
  FX.scrap = ['#8d98b0', '#525c74', '#d4ddeb', '#c46bff'].map(col => { const P = painter(3, 3); P.rect(0, 0, 3, 2, col).px(0, 2, shadeHex(col, -0.4)); return { c: P.c, ax: 1, ay: 1, w: 3, h: 3 }; });
  // 데이터 칩 / 에너지 셀 / 데이터 조각
  FX.chip = composeFrame(12, 12, 6, 6, [[part(['..k..k..', '.dddddd.', 'kd6666dk', '.d6aa6d.', 'kd6aa6dk', '.d6666d.', '.dddddd.', '..k..k..'], { k: '#8d98b0', d: '#1d6f8a', 6: '#52f2ff', a: '#e8ffff' }), 2, 2]]);
  FX.cell = composeFrame(10, 12, 5, 6, [[part(['.kk.', 'kggk', 'kGGk', 'kGgk', 'kGgk', 'kggk', '.kk.'], { k: '#2a5a3a', g: '#4aff8a', G: '#c8ffd8' }), 3, 2]]);
  FX.frag = composeFrame(10, 10, 5, 5, [[part(['..a..', '.aba.', 'abcba', '.aba.', '..a..'], { a: '#ffd24a', b: '#fff0a0', c: '#ffffff' }), 2, 2]]);
}

// ============================================================
//  아이콘 (스킬 8 + 버튼)
// ============================================================
const ICON = {};
const ICON_SRC = {
  slow: ['...aaaaa...', '..a.....a..', '.a...b...a.', 'a....b....a', 'a....b....a', 'a....bbb..a', 'a.........a', '.a.......a.', '..a.....a..', '...aaaaa...', '.....a.....'],
  heat: ['...ooooo...', '..o.....o..', '.o..rrr..o.', 'o..rryrr..o', 'o.rryyyrr.o', 'o..rryrr..o', '.o..rrr..o.', '..o.....o..', '...ooooo...'],
  overload: ['.....a.....', '....aa.....', '...aaa.....', '..aaaaaaa..', '.....aaa...', '.....aa....', '....aa.....', '...a.......', '..a........'],
  gravity: ['....a....', '...aaa...', '..a.a.a..', '....a....', 'aaaaaaaaa', '....a....', '..a.a.a..', '...aaa...', '....a....'],
  transcend: ['a...a...a', '.a..a..a.', '..a.a.a..', '...aaa...', 'aaaa.aaaa', '...aaa...', '..a.a.a..', '.a..a..a.', 'a...a...a'],
  overclock: ['..aaaaa..', '.a..a..a.', 'a...a...a', 'a...aaa.a', 'a.......a', '.a.....a.', '..aaaaa..', 'a.......a', '.a.....a.'],
  jam: ['a.......a', '.a.....a.', '..a.a.a..', '...aaa...', 'aaaa.aaaa', '...aaa...', '..a.a.a..', '.a.....a.', 'a.......a'],
  decoy: ['...aaa....', '..a...a...', '..a...a...', '...aaa....', '..aaaaa.b.', '.a.aaa.abb', '...a.a..b.', '..a...a...'],
  lock: ['..aaa..', '.a...a.', '.a...a.', 'aaaaaaa', 'aaa.aaa', 'aaa.aaa', 'aaaaaaa'],
  pause: ['aa.aa', 'aa.aa', 'aa.aa', 'aa.aa', 'aa.aa'],
};
function buildIcons() {
  for (const k in ICON_SRC) {
    ICON[k] = fromGrid(ICON_SRC[k], { a: '#e8f6ff', b: '#52f2ff', o: '#ff9a2a', r: '#ff5a3a', y: '#ffe36a' });
    ICON[k + '_dim'] = tinted(ICON[k], '#5a6274');
  }
}

// ============================================================
//  큰 숫자 (콤보·카드용 7x9)
// ============================================================
const BIGD_SRC = {
  0: ['.aaaaa.', 'aabbbaa', 'aa...aa', 'aa..baa', 'aa.b.aa', 'aab..aa', 'aa...aa', 'aabbbaa', '.aaaaa.'],
  1: ['...aa..', '..aaa..', '.a.aa..', '...aa..', '...aa..', '...aa..', '...aa..', '...aa..', '.aaaaaa'],
  2: ['.aaaaa.', 'aa...aa', '.....aa', '....aa.', '...aa..', '..aa...', '.aa....', 'aa.....', 'aaaaaaa'],
  3: ['.aaaaa.', 'aa...aa', '.....aa', '..aaaa.', '.....aa', '.....aa', '.....aa', 'aa...aa', '.aaaaa.'],
  4: ['....aa.', '...aaa.', '..a.aa.', '.a..aa.', 'a...aa.', 'aaaaaaa', '....aa.', '....aa.', '....aa.'],
  5: ['aaaaaaa', 'aa.....', 'aa.....', 'aaaaaa.', '.....aa', '.....aa', '.....aa', 'aa...aa', '.aaaaa.'],
  6: ['..aaaa.', '.aa....', 'aa.....', 'aaaaaa.', 'aa...aa', 'aa...aa', 'aa...aa', 'aa...aa', '.aaaaa.'],
  7: ['aaaaaaa', '.....aa', '....aa.', '....aa.', '...aa..', '...aa..', '..aa...', '..aa...', '..aa...'],
  8: ['.aaaaa.', 'aa...aa', 'aa...aa', '.aaaaa.', 'aa...aa', 'aa...aa', 'aa...aa', 'aa...aa', '.aaaaa.'],
  9: ['.aaaaa.', 'aa...aa', 'aa...aa', 'aa...aa', '.aaaaaa', '.....aa', '.....aa', '....aa.', '.aaaa..'],
};
const BIGD = {};
function buildDigits() {
  for (const k in BIGD_SRC) {
    BIGD[k] = withOutline(fromGrid(BIGD_SRC[k], { a: '#ffffff', b: '#c8f6ff' }));
    BIGD['c' + k] = withOutline(fromGrid(BIGD_SRC[k], { a: '#6ff7ff', b: '#e8ffff' }));
    BIGD['o' + k] = withOutline(fromGrid(BIGD_SRC[k], { a: '#ffb43a', b: '#fff0c8' }));
  }
}
function drawBig(str, x, y, col = '', sp = 1) {
  let cx = Math.round(x);
  for (const ch of String(str)) { const im = BIGD[col + ch]; if (im) { ctx.drawImage(im, cx, Math.round(y)); cx += im.width - 2 + sp; } }
  return cx - x;
}
function bigWidth(str, sp = 1) { return String(str).length * (9 - 2 + sp); }

// ============================================================
//  전부 굽기
// ============================================================
function buildArt() {
  buildAE();
  buildNPC('client', 'short', 'coat'); buildNPC('civ', 'short', 'coat'); buildNPC('morris', 'glasses', 'coat');
  buildNPC('man', 'short', 'coat'); buildNPC('woman', 'long', 'coat'); buildNPC('cult', 'hood', 'robe');
  buildBots(); buildFusion(); buildPortrait(); buildFX(); buildIcons(); buildDigits();
}
