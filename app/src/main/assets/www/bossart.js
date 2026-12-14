'use strict';
// ============================================================
//  거대 보스 도트 (판금 페인터로 굽기)
// ============================================================

// 프린트용 도트 글꼴 (가변폭)
const PF = {
  E: ['111', '100', '110', '100', '111'], V: ['10001', '10001', '01010', '01010', '00100'], '.': ['0', '0', '0', '0', '1'],
  B: ['110', '101', '110', '101', '110'], T: ['111', '010', '010', '010', '010'], H: ['101', '101', '111', '101', '101'],
  Y: ['101', '101', '010', '010', '010'], W: ['10001', '10001', '10101', '10101', '01010'],
};
function ptextOn(g, s, x, y, col, sc = 1) {
  g.fillStyle = col; let cx = Math.round(x);
  for (const ch of s) {
    const gl = PF[ch]; if (!gl) { cx += 3 * sc; continue; }
    for (let r = 0; r < 5; r++) for (let b = 0; b < gl[r].length; b++) if (gl[r][b] === '1') g.fillRect(cx + b * sc, Math.round(y) + r * sc, sc, sc);
    cx += (gl[0].length + 1) * sc;
  }
  return cx - x;
}
function ptextW(s, sc = 1) { let w = 0; for (const ch of s) { const gl = PF[ch]; w += ((gl ? gl[0].length : 2) + 1) * sc; } return w - sc; }
function pRect(w, h, col, o) { return plate(w, h, (P, c) => P.rect(0, 0, w, h, c), col, o); }
function pPoly(w, h, pts, col, o) { return plate(w, h, (P, c) => P.poly(pts, c), col, o); }
function pEll(w, h, col, o) { return plate(w, h, (P, c) => P.ell(w / 2, h / 2, w / 2 - 0.2, h / 2 - 0.2, c), col, o); }
function rivet(g, x, y) { g.fillStyle = '#eef3fa'; g.fillRect(x, y, 1, 1); g.fillStyle = '#1c2030'; g.fillRect(x + 1, y + 1, 1, 1); }
function rotCanvas(src, ang) {
  const w = src.width, h = src.height, cs = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang));
  const W2 = Math.ceil(w * cs + h * sn) + 2, H2 = Math.ceil(w * sn + h * cs) + 2;
  const c = mkc(W2, H2), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.translate(W2 / 2, H2 / 2); g.rotate(ang); g.drawImage(src, -w / 2, -h / 2);
  const id = g.getImageData(0, 0, W2, H2), d = id.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 100 ? 255 : 0; g.putImageData(id, 0, 0);
  return c;
}
function stamp(dst, src, x, y) { dst.getContext('2d').drawImage(src, x | 0, y | 0); return dst; }
function ol(c, col = '#0c0b12') { return withOutline(c, col); }

// 원통 빔 (팔·다리): 굵기 w, 3톤 띠
function beamOn(g, x1, y1, x2, y2, w, cols) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const n = Math.ceil(len);
  for (let i = 0; i <= n; i++) {
    const t = i / n, cx = x1 + dx * t, cy = y1 + dy * t;
    for (let k = -w / 2; k <= w / 2; k += 0.5) {
      const f = k / (w / 2); // -1..1 (위쪽 → 밝음)
      const col = Math.abs(f) > 0.85 ? cols[3] : f < -0.35 ? cols[0] : f < 0.35 ? cols[1] : cols[2];
      g.fillStyle = col; g.fillRect(Math.round(cx + nx * k), Math.round(cy + ny * k), 1, 1);
    }
  }
}

const BA = {};

// ============================================================
//  1. 거대 치안유지 로봇
// ============================================================
function buildGiantCop() {
  const LT = '#c9d3e5', MD = '#7f8ca6', DK = '#4a5268', FR = '#2b3040', JN = '#1a1d28', YL = '#e2b23a', VI = '#c46bff';
  const P = {};
  P.foot = pPoly(28, 11, [3, 0, 22, 0, 28, 6, 28, 11, 0, 11, 0, 4], DK);
  P.shin = (() => { const c = pRect(15, 26, MD); const sp = pPoly(9, 20, [0, 0, 9, 2, 8, 20, 1, 18], LT); stamp(c, sp, 4, 3); return c; })();
  P.knee = pPoly(18, 12, [3, 0, 15, 0, 18, 5, 15, 12, 3, 12, 0, 5], LT);
  P.thigh = (() => { const c = pRect(17, 24, DK); stamp(c, pRect(11, 16, MD), 3, 3); return c; })();
  P.pelvis = (() => { const c = pPoly(46, 15, [2, 0, 44, 0, 46, 8, 40, 15, 6, 15, 0, 8], FR); const g = c.getContext('2d'); g.fillStyle = YL; g.fillRect(4, 4, 38, 2); stamp(c, pRect(10, 7, LT), 18, 6); return c; })();
  let blankPrint = false;
  const mkTorso = () => {
    const c = pPoly(66, 50, [8, 0, 58, 0, 66, 10, 60, 48, 6, 48, 0, 10], MD);
    stamp(c, pPoly(46, 28, [6, 0, 40, 0, 46, 8, 40, 28, 6, 28, 0, 8], LT), 10, 4);
    const g = c.getContext('2d');
    g.fillStyle = YL; g.fillRect(12, 25, 42, 3); g.fillStyle = '#8a6a1a'; g.fillRect(12, 27, 42, 1);
    for (let i = 0; i < 3; i++) stamp(c, pRect(34, 5, DK), 16, 33 + i * 5);
    if (!blankPrint) ptextOn(g, 'E.V.E.', 33 - ptextW('E.V.E.', 2) / 2, 11, '#3a4256', 2);
    g.fillStyle = JN; for (let i = 0; i < 4; i++) { g.fillRect(3, 16 + i * 4, 5, 1); g.fillRect(58, 16 + i * 4, 5, 1); }
    rivet(g, 12, 6); rivet(g, 52, 6); rivet(g, 12, 21); rivet(g, 52, 21);
    return c;
  };
  P.torso = mkTorso(); blankPrint = true; P.torsoB = mkTorso(); blankPrint = false;
  P.core = pEll(8, 8, VI, { hi: 0.6 });
  P.head = (() => {
    const c = mkc(32, 32);
    stamp(c, pPoly(30, 26, [5, 7, 10, 1, 21, 1, 27, 7, 30, 17, 26, 25, 4, 25, 0, 17], LT), 0, 6);
    const g = c.getContext('2d');
    g.fillStyle = JN; g.fillRect(11, 16, 19, 6); g.fillStyle = VI; g.fillRect(13, 17, 16, 3); g.fillStyle = '#f6e6ff'; g.fillRect(25, 17, 3, 1);
    g.fillStyle = DK; g.fillRect(14, 25, 12, 4); g.fillStyle = JN; for (let i = 0; i < 4; i++) g.fillRect(15 + i * 3, 26, 1, 3);
    g.fillStyle = FR; g.fillRect(5, 0, 2, 8); g.fillStyle = '#ff3d50'; g.fillRect(4, 0, 4, 2);
    stamp(c, pRect(10, 4, '#ff3d50', { hi: 0.5 }), 10, 4); g.fillStyle = '#3d8bff'; g.fillRect(15, 5, 5, 3);
    return c;
  })();
  P.paul = (() => {
    const c = pPoly(32, 24, [2, 7, 10, 0, 25, 0, 32, 8, 32, 19, 26, 24, 6, 24, 0, 18], LT);
    const g = c.getContext('2d'); g.fillStyle = YL; g.fillRect(3, 15, 27, 2); rivet(g, 8, 5); rivet(g, 23, 5);
    return c;
  })();
  P.paulB = tinted(P.paul, '#1a1d28', 0.35);
  P.uarm = (() => { const c = pRect(13, 20, DK); stamp(c, pRect(7, 14, MD), 3, 3); return c; })();
  P.farm = (() => { const c = pPoly(17, 24, [2, 0, 15, 0, 17, 22, 0, 22], MD); stamp(c, pRect(6, 18, LT), 9, 2); return c; })();
  P.fist = (() => { const c = pPoly(17, 15, [2, 0, 15, 0, 17, 4, 17, 15, 0, 15, 0, 4], FR); const g = c.getContext('2d'); g.fillStyle = MD; for (let i = 0; i < 4; i++) g.fillRect(2 + i * 4, 2, 3, 3); return c; })();
  P.baton = (() => { const c = mkc(9, 60), g = c.getContext('2d'); g.fillStyle = JN; g.fillRect(2, 0, 5, 60); g.fillStyle = '#9050d0'; g.fillRect(3, 2, 3, 42); g.fillStyle = '#e2c2ff'; for (let y = 4; y < 42; y += 6) g.fillRect(4, y, 1, 3); g.fillStyle = '#3a3e4c'; g.fillRect(1, 44, 7, 14); g.fillStyle = '#5a6070'; g.fillRect(2, 46, 5, 1); g.fillRect(2, 50, 5, 1); g.fillRect(2, 54, 5, 1); return c; })();
  P.batonH = (() => { const c = mkc(60, 9), g = c.getContext('2d'); g.translate(0, 9); g.rotate(-Math.PI / 2); g.drawImage(P.baton, 0, 0); return c; })();
  for (const k in P) if (k !== 'core') P[k] = ol(P[k], '#121019');
  P.batonD = rotCanvas(P.baton, -0.95); // 아래·앞으로 기운 진압봉

  // 포즈 합성 (오른쪽을 봄)  X=중심, B=지면
  const CW = 210, CH = 200, X = 92, B = 196;
  const pose = (o) => {
    const c = mkc(CW, CH), g = c.getContext('2d');
    const d = (im, x, y) => g.drawImage(im, Math.round(x), Math.round(y));
    const kn = o.kneel || 0, lean = o.lean || 0, st = o.step || 0;
    // 뒤 팔
    d(P.paulB, X - 46 + lean, B - 112 + kn);
    d(P.uarm, X - 40 + lean, B - 96 + kn); d(P.farm, X - 42 + lean, B - 80 + kn); d(P.fist, X - 42 + lean, B - 60 + kn);
    // 다리
    d(P.thigh, X - 26, B - 58 + kn); d(P.knee, X - 27, B - 42 + kn * 0.6); d(P.shin, X - 25 - st, B - 34); d(P.foot, X - 31 - st, B - 11);
    d(P.thigh, X + 4, B - 58 + kn); d(P.knee, X + 3, B - 42 + kn * 0.6); d(P.shin, X + 5 + st, B - 34); d(P.foot, X + 3 + st, B - 11);
    d(P.pelvis, X - 23 + lean * 0.5, B - 66 + kn);
    d(o.blank ? P.torsoB : P.torso, X - 33 + lean, B - 112 + kn);
    d(P.head, X - 14 + lean * 1.3, B - 140 + kn);
    // 앞 팔 + 진압봉
    const fa = o.arm || 'down';
    if (fa === 'down') {
      d(P.baton, X + 30 + lean, B - 70 + kn);
      d(P.uarm, X + 26 + lean, B - 96 + kn); d(P.farm, X + 24 + lean, B - 80 + kn); d(P.fist, X + 25 + lean, B - 60 + kn);
    } else if (fa === 'up') {
      d(P.uarm, X + 28 + lean, B - 128 + kn); d(P.farm, X + 26 + lean, B - 150 + kn); d(P.fist, X + 26 + lean, B - 166 + kn);
      d(P.baton, X + 30 + lean, B - 196 + kn);
    } else if (fa === 'slam') {
      d(P.uarm, X + 28 + lean, B - 96 + kn); d(P.farm, X + 31 + lean, B - 78 + kn);
      d(P.batonD, X + 38 + lean, B - 52 + kn); d(P.fist, X + 32 + lean, B - 58 + kn);
    } else if (fa === 'fwd') {
      d(P.uarm, X + 30 + lean, B - 94 + kn); d(P.farm, X + 38 + lean, B - 84 + kn);
      d(P.batonH, X + 50 + lean, B - 78 + kn); d(P.fist, X + 48 + lean, B - 82 + kn);
    }
    d(P.paul, X + 14 + lean, B - 114 + kn);
    const f = { c, ax: X, ay: B, w: CW, h: CH };
    if (!o.blank) { // 왼쪽을 볼 때 글자가 뒤집히지 않도록 따로 굽기
      const src = pose(Object.assign({}, o, { blank: true })).c;
      const cl = mkc(CW, CH), gl = cl.getContext('2d');
      gl.translate(CW, 0); gl.scale(-1, 1); gl.drawImage(src, 0, 0); gl.setTransform(1, 0, 0, 1, 0, 0);
      const tx = CW - (X - 33 + lean + 1 + 33) - ptextW('E.V.E.', 2) / 2;
      ptextOn(gl, 'E.V.E.', tx, B - 112 + kn + 1 + 11, '#3a4256', 2);
      f.cl = cl;
    }
    return f;
  };
  BA.gc = {
    idle: pose({}), walk1: pose({ step: 3 }), walk2: pose({ step: -3 }),
    raise: pose({ arm: 'up', lean: -2 }), slam: pose({ arm: 'slam', lean: 6, kneel: 6 }),
    charge: pose({ arm: 'fwd', lean: 8, kneel: 3 }), stuck: pose({ arm: 'slam', lean: 4, kneel: 12 }),
    stagger: pose({ arm: 'down', lean: -6, kneel: 10 }),
    core: P.core,
  };
  // 눈(바이저) 위치 = 머리 기준
  BA.gc.visor = { x: X - 14 + 13, y: B - 140 + 17 };
}

// ============================================================
//  2. 거대 생성시설
// ============================================================
function buildGenerator() {
  const ST = '#3c414f', ST2 = '#4d5466', ST3 = '#5f677c', DK = '#24272f', JN = '#16181e', YL = '#d8a82a';
  const CW = 160, CH = 150;
  const c = mkc(CW, CH), g = c.getContext('2d');
  // 굴뚝
  const stack = ol(pRect(14, 36, ST2), '#0e0d12');
  stamp(c, stack, 96, 0); stamp(c, stack, 116, 8);
  stamp(c, ol(pRect(18, 5, ST3), '#0e0d12'), 94, 0); stamp(c, ol(pRect(18, 5, ST3), '#0e0d12'), 114, 8);
  // 본체
  const body = pPoly(124, 100, [0, 10, 10, 0, 114, 0, 124, 10, 124, 100, 0, 100], ST);
  const bg = body.getContext('2d');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) stamp(body, pRect(34, 26, ST2), 8 + i * 38, 8 + j * 30);
  ptextOn(bg, 'E.V.E.', 16, 14, '#d8dce8', 3);
  bg.fillStyle = JN; for (let i = 0; i < 6; i++) bg.fillRect(86, 44 + i * 4, 26, 1);
  for (let x = 6; x < 120; x += 22) { rivet(bg, x, 4); rivet(bg, x, 94); }
  // 위험 줄무늬
  for (let x = 0; x < 124; x += 8) { bg.fillStyle = YL; bg.fillRect(x, 88, 4, 5); bg.fillStyle = JN; bg.fillRect(x + 4, 88, 4, 5); }
  stamp(c, ol(body, '#0e0d12'), 22, 34);
  // 파이프
  const pipe = ol(pRect(130, 7, ST3, { hi: 0.5 }), '#0e0d12');
  stamp(c, pipe, 18, 64);
  for (let x = 30; x < 140; x += 30) stamp(c, ol(pRect(6, 11, ST2), '#0e0d12'), x, 62);
  // 코어 하우징 (아래 가운데)
  const ring = plate(40, 40, (P, col) => { P.ell(20, 20, 19.5, 19.5, col); P.g.globalCompositeOperation = 'destination-out'; P.ell(20, 20, 12, 12, '#000'); }, ST3, { hi: 0.5 });
  stamp(c, ol(ring, '#0e0d12'), 64, 100);
  // 배출구 (왼쪽 아래)
  const out = ol(pPoly(30, 34, [4, 0, 30, 0, 30, 34, 0, 34, 0, 4], DK), '#0e0d12');
  stamp(c, out, 0, 112);
  g.fillStyle = '#07070a'; g.fillRect(4, 118, 22, 26);
  g.fillStyle = '#2a2d36'; for (let y = 120; y < 144; y += 5) g.fillRect(5, y, 20, 2);
  // 받침
  stamp(c, ol(pRect(160, 8, DK), '#0e0d12'), 0, 141);
  BA.gen = { body: c, ax: 80, ay: 149, coreX: 84 - 80, coreY: 120 - 149 };
  // 팔 부품
  BA.gen.joint = ol(pEll(12, 12, ST3, { hi: 0.55 }), '#0e0d12');
  BA.gen.claw = ol(plate(24, 18, (P, col) => { P.poly([2, 0, 22, 0, 24, 8, 20, 10, 4, 10, 0, 8], col); P.poly([1, 9, 6, 9, 5, 18, 2, 16], col); P.poly([18, 9, 23, 9, 22, 16, 19, 18], col); P.poly([10, 9, 14, 9, 13, 15, 11, 15], col); }, ST3, { hi: 0.5 }), '#0e0d12');
  BA.gen.clawHot = tinted(BA.gen.claw, '#ff3344', 0.45);
  BA.gen.armCols = ['#7a8296', '#5f677c', '#454b5c', '#2a2d36'];
}

// ============================================================
//  4. 침입자 제거 기구 B.T.H. (교회 오르간 기계)
// ============================================================
function buildBTH() {
  const IR = '#2b2733', IR2 = '#3a3544', IR3 = '#4c4658', BR = '#b48c48', BR2 = '#e0bf72', DK = '#16131b';
  const CW = 170, CH = 140;
  const c = mkc(CW, CH), g = c.getContext('2d');
  // 오르간 파이프
  const hs = [34, 44, 54, 62, 70, 62, 54, 44, 34];
  hs.forEach((h, i) => {
    const pc = pRect(9, h, BR, { hi: 0.55, lo: 0.5 });
    const pg = pc.getContext('2d'); pg.fillStyle = DK; pg.fillRect(2, h - 14, 5, 3); pg.fillStyle = BR2; pg.fillRect(1, 1, 1, h - 3);
    stamp(c, ol(pc, '#0c0a10'), 40 + i * 10, 72 - h);
  });
  // 고딕 아치 본체
  const arch = pPoly(120, 92, [0, 92, 0, 40, 20, 14, 60, 0, 100, 14, 120, 40, 120, 92], IR);
  const ag = arch.getContext('2d');
  stamp(arch, pPoly(100, 76, [0, 76, 0, 34, 16, 12, 50, 0, 84, 12, 100, 34, 100, 76], IR2), 10, 14);
  ag.fillStyle = BR; ag.fillRect(4, 86, 112, 2);
  for (let x = 8; x < 116; x += 14) rivet(ag, x, 80);
  ptextOn(ag, 'B.T.H.', 34, 70, '#8a7a9a', 2);
  stamp(c, ol(arch, '#0c0a10'), 25, 40);
  // 장미창 테 (코어는 런타임)
  const rose = plate(56, 56, (P, col) => { P.ell(28, 28, 27.5, 27.5, col); P.g.globalCompositeOperation = 'destination-out'; P.ell(28, 28, 22, 22, '#000'); }, BR, { hi: 0.5 });
  stamp(c, ol(rose, '#0c0a10'), 57, 46);
  // 하부 섀시
  const ch = pPoly(100, 22, [6, 0, 94, 0, 100, 10, 92, 22, 8, 22, 0, 10], IR3);
  const cg = ch.getContext('2d'); cg.fillStyle = DK; for (let i = 0; i < 8; i++) cg.fillRect(14 + i * 10, 7, 6, 2);
  stamp(c, ol(ch, '#0c0a10'), 35, 118);
  BA.bth = { body: c, ax: 85, ay: 140, roseX: 85 - 85, roseY: 74 - 140 };
  BA.bth.legCols = ['#4c4658', '#3a3544', '#2b2733', '#16131b'];
  BA.bth.armCols = ['#5c566a', '#443f50', '#2f2a38', '#16131b'];
  BA.bth.joint = ol(pEll(12, 12, IR3, { hi: 0.55 }), '#0c0a10');
  BA.bth.foot = ol(pPoly(14, 8, [3, 0, 11, 0, 14, 8, 0, 8], IR2), '#0c0a10');
  BA.bth.blade = ol(pPoly(30, 9, [0, 2, 24, 0, 30, 4, 24, 9, 0, 7], '#8a8498', { hi: 0.7 }), '#0c0a10');
  BA.bth.conduit = (() => {
    const cc = mkc(16, 44);
    stamp(cc, ol(pRect(12, 38, IR2), '#0c0a10'), 1, 5);
    stamp(cc, ol(pRect(14, 5, IR3), '#0c0a10'), 0, 0);
    return cc;
  })();
}

// ============================================================
//  보스 공통: 경고판 등은 UI에서
// ============================================================
function buildBossArt() { buildGiantCop(); buildGenerator(); buildBTH(); }
