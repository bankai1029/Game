'use strict';
// ============================================================
//  임시 도트 그래픽 (전부 코드로 그림 — 나중에 스프라이트 이미지로 교체 가능)
// ============================================================

function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

// 3x5 픽셀 글꼴 (몸체 프린트용)
const PF = { E: [7, 4, 6, 4, 7], V: [5, 5, 5, 5, 2], '.': [0, 0, 0, 0, 2], B: [6, 5, 6, 5, 6], T: [7, 2, 2, 2, 2], H: [5, 5, 7, 5, 5] };
function ptext(s, x, y, c, sc = 1) {
  ctx.fillStyle = c; let cx = Math.round(x);
  for (const ch of s) {
    const g = PF[ch];
    if (g) for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (g[r] & (4 >> b)) ctx.fillRect(cx + b * sc - (ch === '.' ? sc : 0), Math.round(y) + r * sc, sc, sc);
    cx += (ch === '.' ? 2 : 4) * sc;
  }
}

// ---------- 사람 (16x16) ----------
const PAL = {
  ae:     { hair: '#cfd6e2', hair2: '#8d97aa', skin: '#ead4c6', coat: '#17181f', coat2: '#2c2f3c', pants: '#23242d', boot: '#0b0b10', eye: '#52f2ff', fist: '#8fa3b8', core: '#52f2ff' },
  client: { hair: '#3b2a20', hair2: '#2a1d16', skin: '#d9b49a', coat: '#5d4c3b', coat2: '#46392c', pants: '#2e2a30', boot: '#151216', eye: '#1a1a1a', fist: '#d9b49a' },
  cult:   { hair: '#2a2420', hair2: '#1c1816', skin: '#d8bca8', coat: '#e6e1d6', coat2: '#c9a84a', pants: '#d6d0c2', boot: '#8a8070', eye: '#1a1a1a', fist: '#d8bca8' },
  morris: { hair: '#7b4cff', hair2: '#4b2aa8', skin: '#e2c2ae', coat: '#2b3b2f', coat2: '#1f2b22', pants: '#1c1c22', boot: '#0e0e12', eye: '#9cff6a', fist: '#e2c2ae', glasses: true },
  man:    { hair: '#2a2622', hair2: '#1a1714', skin: '#cfae96', coat: '#8f8a7e', coat2: '#6e6a60', pants: '#4a4740', boot: '#1e1c19', eye: '#1a1a1a', fist: '#cfae96' },
  woman:  { hair: '#5a3a2a', hair2: '#3e2619', skin: '#e4c6b2', coat: '#a9a397', coat2: '#8a8579', pants: '#6a665d', boot: '#2a2723', eye: '#1a1a1a', fist: '#e4c6b2', long: true },
  holo:   { hair: '#52f2ff', hair2: '#2aa8c0', skin: '#7ae8ff', coat: '#1d6f8a', coat2: '#2a9cbc', pants: '#1d6f8a', boot: '#145066', eye: '#ffffff', fist: '#7ae8ff' },
};

function drawHuman(x, y, face, pose, f, pal, alpha = 1) {
  const L = Math.round(x) - 8, T = Math.round(y) - 16;
  ctx.globalAlpha = alpha;
  const P = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(face > 0 ? L + dx : L + 16 - dx - w, T + dy, w, h); };
  if (pose === 'dead') {
    P(1, 13, 4, 3, pal.hair); P(5, 13, 8, 3, pal.coat); P(13, 14, 3, 2, pal.pants);
    ctx.globalAlpha = 1; return;
  }
  let hx = 0, hy = 0, bx = 0, by = 0;
  let legs = [[6, 12, 2, 4], [8, 12, 2, 4]], armB = [[5, 7, 1, 4]], armF = [[10, 7, 1, 4]], fist = null, extra = null;
  switch (pose) {
    case 'idle': by = hy = (Math.floor(f / 30) % 2); armB = [[5, 7 + by, 1, 4]]; armF = [[10, 7 + by, 1, 4]]; break;
    case 'run': {
      const fr = Math.floor(f / 6) % 4; by = hy = fr % 2;
      legs = [[[5, 12, 2, 4], [9, 12, 2, 3]], [[6, 12, 2, 4], [8, 12, 2, 4]], [[9, 12, 2, 4], [5, 12, 2, 3]], [[7, 12, 2, 4], [7, 12, 2, 4]]][fr];
      armF = fr === 2 ? [[10, 7 + by, 2, 1], [11, 8 + by, 1, 2]] : [[10, 7 + by, 1, 4]];
      armB = fr === 0 ? [[4, 8 + by, 2, 1]] : [[5, 7 + by, 1, 4]];
      bx = 1; hx = 0; break;
    }
    case 'jump': legs = [[6, 12, 2, 3], [9, 11, 2, 3]]; armF = [[10, 5, 1, 4]]; armB = [[5, 6, 1, 4]]; break;
    case 'fall': legs = [[6, 12, 2, 4], [9, 12, 2, 3]]; armF = [[10, 7, 2, 1]]; armB = [[4, 7, 2, 1]]; break;
    case 'punch0': bx = -1; legs = [[4, 12, 2, 4], [9, 12, 2, 4]]; armF = [[8, 8, 2, 2]]; fist = [7, 7, 2, 3]; armB = [[5, 8, 1, 3]]; break;
    case 'punch': bx = 1; hx = 1; legs = [[4, 12, 2, 4], [9, 12, 2, 4]]; armF = [[10, 8, 4, 2]]; fist = [14, 7, 2, 3]; armB = [[6, 8, 1, 3]]; break;
    case 'upper0': by = 2; hy = 2; legs = [[5, 13, 2, 3], [9, 13, 2, 3]]; armF = [[10, 9, 2, 2]]; fist = [11, 10, 2, 2]; break;
    case 'upper': hy = -1; by = -1; legs = [[6, 11, 2, 5], [9, 12, 2, 4]]; armF = [[10, 1, 2, 6]]; fist = [10, -1, 2, 3]; armB = [[5, 7, 1, 3]]; break;
    case 'slamUp': legs = [[6, 12, 2, 3], [8, 12, 2, 3]]; armF = [[10, 1, 1, 6]]; armB = [[5, 1, 1, 6]]; fist = [10, -1, 2, 2]; break;
    case 'slamDown': by = 1; hy = 1; legs = [[5, 11, 2, 3], [9, 11, 2, 3]]; armF = [[10, 10, 2, 4]]; fist = [10, 14, 2, 2]; armB = [[5, 10, 1, 4]]; break;
    case 'air': legs = [[6, 12, 2, 3], [9, 11, 2, 3]]; armF = [[10, 8, 4, 2]]; fist = [14, 7, 2, 3]; armB = [[5, 7, 1, 3]]; break;
    case 'dodge': by = 3; hy = 3; bx = 2; hx = 2; legs = [[1, 14, 6, 2], [9, 13, 2, 3]]; armF = [[11, 10, 2, 1]]; armB = [[3, 11, 3, 1]]; break;
    case 'parry': legs = [[5, 12, 2, 4], [9, 12, 2, 4]]; armF = [[9, 7, 5, 1], [9, 9, 5, 1]]; armB = []; fist = [13, 7, 2, 3]; break;
    case 'hurt': bx = -1; hx = -2; armF = [[11, 5, 1, 3]]; armB = [[4, 5, 1, 3]]; legs = [[5, 12, 2, 4], [9, 12, 2, 4]]; break;
    case 'crouch': by = 3; hy = 3; legs = [[5, 13, 3, 3], [8, 13, 3, 3]]; armF = [[9, 6, 2, 1], [10, 7, 1, 3]]; armB = [[5, 6, 1, 3]]; break;
    case 'sit': by = 3; hy = 3; legs = [[8, 13, 5, 2], [11, 14, 2, 2]]; armF = [[10, 10, 3, 1]]; break;
    case 'aim': armF = [[9, 4, 1, 4]]; extra = [[9, 2, 3, 2, '#333']]; break;
    case 'held': armF = [[9, 9, 2, 1]]; armB = [[4, 7, 1, 4]]; break;
    case 'shoot': legs = [[4, 12, 2, 4], [9, 12, 2, 4]]; armF = [[10, 8, 4, 1]]; extra = [[14, 7, 2, 2, '#666']]; break;
  }
  armB.forEach(a => P(a[0] + bx, a[1] + (pose === 'run' || pose === 'idle' ? 0 : by), a[2], a[3], pal.coat2));
  legs.forEach(l => { P(l[0], l[1], l[2], l[3] - 1, pal.pants); P(l[0], l[1] + l[3] - 1, l[2], 1, pal.boot); });
  // 몸통
  P(6 + bx, 6 + by, 4, 6, pal.coat); P(6 + bx, 6 + by, 4, 1, pal.coat2); P(5 + bx, 11 + by, 6, 2, pal.coat);
  if (pal.core) P(8 + bx, 8 + by, 1, 1, pal.core);
  // 머리
  if (pal.long) P(4 + hx + bx, 3 + hy + by, 2, 6, pal.hair2);
  P(5 + hx + bx, 1 + hy + by, 5, 2, pal.hair); P(6 + hx + bx, 3 + hy + by, 4, 3, pal.skin);
  P(5 + hx + bx, 3 + hy + by, 1, 3, pal.hair2); P(6 + hx + bx, 3 + hy + by, 1, 1, pal.hair);
  P(9 + hx + bx, 4 + hy + by, 1, 1, pal.eye);
  if (pal.glasses) P(8 + hx + bx, 4 + hy + by, 2, 1, '#9cff6a');
  armF.forEach(a => P(a[0] + bx, a[1] + (pose === 'run' || pose === 'idle' ? 0 : by), a[2], a[3], pal.coat));
  if (fist) P(fist[0] + bx, fist[1] + by, fist[2], fist[3], pal.fist);
  if (extra) extra.forEach(e => P(e[0], e[1], e[2], e[3], e[4]));
  ctx.globalAlpha = 1;
}

// ---------- 로봇 (20x20) ----------
function drawRobot(e, f) {
  const L = Math.round(e.x) - 10, T = Math.round(e.y) - 20, face = e.face;
  const P = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(face > 0 ? L + dx : L + 20 - dx - w, T + dy, w, h); };
  const fl = e.flash > 0;
  const wind = e.st === 'wind';
  const walk = Math.abs(e.vx) > 0.1 ? Math.floor(f / 8) % 2 : 0;
  if (e.type === 'drone') {
    const by = Math.round(Math.sin(f / 10) * 1.5) + 6;
    P(4, by, 12, 7, fl ? '#fff' : '#3a3f50'); P(5, by + 1, 10, 2, fl ? '#fff' : '#596178');
    P(11, by + 3, 3, 2, wind && f % 6 < 3 ? '#fff' : '#c070ff');
    P(2, by - 2, 16, 1, f % 4 < 2 ? '#8890a8' : '#4a5064'); P(9, by - 1, 2, 1, '#2a2e3a');
    P(8, by + 7, 4, 1, '#2a2e3a');
    return;
  }
  if (e.type === 'sec') {
    const bodyC = fl ? '#fff' : '#cfd6e0', dk = '#5a6070';
    P(6, 14, 3, 6 - walk, dk); P(11, 14, 3, 6 - (1 - walk), dk);
    P(5, 6, 10, 9, bodyC); P(5, 6, 10, 2, '#e8edf4');
    P(6, 0, 8, 6, bodyC); P(9, 2, 5, 2, wind && f % 6 < 3 ? '#fff' : '#ff3344');
    if (e.st === 'atk') { P(15, 8, 5, 2, '#e8edf4'); P(19, 7, 1, 4, '#ff3344'); }
    else P(14, 8, 2, 5, dk);
    P(4, 8, 2, 5, dk);
    return;
  }
  const body = fl ? '#fff' : (e.type === 'shield' ? '#4e5a6e' : '#5b6478');
  P(6, 15, 3, 5 - walk, '#2b3040'); P(11, 15, 3, 5 - (1 - walk), '#2b3040');
  P(4, 6, 12, 10, body); P(4, 6, 12, 2, fl ? '#fff' : '#7a85a0');
  P(6, 0, 8, 6, fl ? '#fff' : '#3c4354'); P(8, 2, 6, 2, wind && f % 6 < 3 ? '#fff' : '#c070ff');
  P(3, 8, 2, 5, '#3c4354');
  if (e.type === 'shield') {
    const sc = e.shieldOff ? '#3a3a44' : '#7f9bb8';
    if (e.st === 'atk') P(17, 1, 3, 18, sc); else P(15, 2, 3, 17, sc);
    if (!e.shieldOff) P(e.st === 'atk' ? 17 : 15, 2, 1, 17, '#c8dcf0');
  } else {
    if (e.st === 'atk') { P(15, 8, 3, 2, '#3c4354'); P(17, 4, 2, 2, '#3c4354'); P(18, 2, 2, 12, '#d6a0ff'); }
    else if (wind) { P(14, 3, 2, 6, '#3c4354'); P(13, -6, 2, 10, f % 4 < 2 ? '#fff' : '#c070ff'); }
    else { P(15, 8, 2, 5, '#3c4354'); P(16, 11, 2, 9, '#9050d0'); }
  }
}

// ---------- 효과 ----------
function glow(x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function bolt(x1, y1, x2, y2, c, seg = 6, amp = 4) {
  ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1);
  for (let i = 1; i < seg; i++) { const t = i / seg; ctx.lineTo(lerp(x1, x2, t) + rnd(-amp, amp), lerp(y1, y2, t) + rnd(-amp, amp)); }
  ctx.lineTo(x2, y2); ctx.stroke();
}
function thick(x1, y1, x2, y2, w, c) {
  ctx.fillStyle = c; const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / 2));
  for (let i = 0; i <= n; i++) { const t = i / n; ctx.fillRect(Math.round(lerp(x1, x2, t) - w / 2), Math.round(lerp(y1, y2, t) - w / 2), w, w); }
}

// ============================================================
//  배경 (구역마다 한 번 생성)
// ============================================================
function makeLayer(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = h; return c; }

function buildBG(sec) {
  const rr = seeded(sec.len * 7 + sec.bg.length * 131);
  const lights = [];
  const layers = [];
  const len = sec.len;
  const L = (f, fn) => { const c = makeLayer(len * f + W + 4, H); const g = c.getContext('2d'); fn(g, c.width); layers.push({ c, f }); };
  let sky = ['#07040f', '#1a0f2a'];

  const skyline = (g, w, base, hMin, hMax, col, winA, winCols, bright) => {
    let x = 0;
    while (x < w) {
      const bw = 18 + rr() * 34, bh = hMin + rr() * (hMax - hMin);
      g.fillStyle = col; g.fillRect(x, base - bh, bw, bh + 40);
      if (rr() < 0.25) g.fillRect(x + bw / 2 - 1, base - bh - 10, 2, 10);
      for (let wy = base - bh + 4; wy < base - 4; wy += 4) for (let wx = x + 2; wx < x + bw - 2; wx += 3)
        if (rr() < winA) { g.fillStyle = pick(winCols); g.globalAlpha = bright ? 0.9 : 0.5 + rr() * 0.4; g.fillRect(wx, wy, 1, 1); g.globalAlpha = 1; }
      x += bw + rr() * 4;
    }
  };
  const neon = (g, x, y, w, h, c) => {
    const gr = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w);
    gr.addColorStop(0, c + '55'); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(x - w, y - w, w * 3, h + w * 2);
    g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = '#ffffffaa'; g.fillRect(x + 1, y + 1, w - 2, 1);
  };

  if (sec.bg === 'alley' || sec.bg === 'city') {
    const city = sec.bg === 'city';
    sky = city ? ['#0a0718', '#2a1640'] : ['#05030a', '#140b22'];
    L(0.15, (g, w) => skyline(g, w, 150, 70, 150, city ? '#1a1530' : '#0e0a18', city ? 0.35 : 0.08, ['#ffd27a', '#7ae8ff', '#ff7ac8'], city));
    L(0.4, (g, w) => {
      skyline(g, w, 160, 40, 110, city ? '#211a38' : '#140f20', city ? 0.25 : 0.06, ['#ffcf6a', '#62e6ff'], false);
      for (let x = 30; x < w; x += 70 + rr() * 90) neon(g, x, 40 + rr() * 60, 10 + rr() * 14, 3 + rr() * 4, pick(['#ff3e9a', '#39f0ff', '#b46bff', '#ffd23e']));
    });
    // 가까운 벽 (월드 좌표)
    L(1, (g, w) => {
      for (let x = 0; x < w; x += 4) { g.fillStyle = (x / 4) % 2 ? '#1a1522' : '#1d1826'; }
      g.fillStyle = city ? '#1c1828' : '#171320'; g.fillRect(0, 54, w, GROUND - 54);
      g.fillStyle = city ? '#221d30' : '#1c1726';
      for (let y = 58; y < GROUND; y += 6) for (let x = ((y / 6) % 2) * 6; x < w; x += 12) g.fillRect(x, y, 11, 5);
      let x = 20;
      while (x < w) {
        const k = rr();
        if (k < 0.25) { g.fillStyle = '#0d0b12'; g.fillRect(x, 96, 20, 60); g.fillStyle = '#2a2436'; g.fillRect(x + 2, 98, 16, 56); g.fillStyle = '#ffcc66'; g.fillRect(x + 15, 124, 2, 2); }
        else if (k < 0.45) { g.fillStyle = '#2b2635'; g.fillRect(x, 40, 3, 116); g.fillRect(x - 6, 80, 15, 2); g.fillStyle = '#3a3448'; g.fillRect(x + 1, 40, 1, 116); }
        else if (k < 0.65) {
          g.fillStyle = '#1b2a2a'; g.fillRect(x, 136, 22, 20); g.fillStyle = '#243838'; g.fillRect(x, 134, 22, 4);
          if (rr() < 0.5) { g.fillStyle = '#2a2a1e'; g.fillRect(x + 24, 146, 10, 10); }
        } else if (k < 0.85) {
          const c = pick(['#ff3e9a', '#39f0ff', '#b46bff', '#ff8a3e']); const nw = 18 + rr() * 20;
          neon(g, x, 70 + rr() * 20, nw, 5, c);
          lights.push({ x: x + nw / 2, y: 82, r: 55 + rr() * 20, c: c, a: 0.18 });
        } else {
          g.fillStyle = '#2a2632'; g.fillRect(x, 64, 2, 92); g.fillRect(x, 64, 10, 2); g.fillStyle = '#ffe3a0'; g.fillRect(x + 8, 66, 4, 2);
          lights.push({ x: x + 10, y: 70, r: 70, c: '#ffd8a0', a: 0.14, cone: true });
        }
        x += 40 + rr() * 60;
      }
      // 바닥
      g.fillStyle = city ? '#17131f' : '#110e17'; g.fillRect(0, GROUND, w, H - GROUND);
      g.fillStyle = city ? '#2a2438' : '#1f1a29'; g.fillRect(0, GROUND, w, 1);
      if (city) for (let x2 = 0; x2 < w; x2 += 30) { g.fillStyle = '#4a4258'; g.fillRect(x2, 168, 14, 1); }
      for (let i = 0; i < w / 60; i++) { g.fillStyle = '#2a2540'; g.fillRect(rr() * w, 160 + rr() * 16, 10 + rr() * 16, 1); }
    });
  } else if (sec.bg === 'hideout') {
    sky = ['#0b0c12', '#12131c'];
    L(1, (g, w) => {
      g.fillStyle = '#161822'; g.fillRect(0, 0, w, GROUND);
      g.fillStyle = '#1c1f2b'; for (let x = 0; x < w; x += 24) g.fillRect(x, 20, 22, 130);
      g.fillStyle = '#0d0e14'; g.fillRect(0, 10, w, 6);
      for (let i = 0; i < 6; i++) { g.fillStyle = '#242836'; g.fillRect(20 + i * 18, 30 + (i % 2) * 6, 2, 110); }
      // 책상 + 모니터
      g.fillStyle = '#2a2420'; g.fillRect(120, 130, 80, 5); g.fillRect(124, 135, 3, 21); g.fillRect(193, 135, 3, 21);
      [[126, 104], [150, 96], [174, 104]].forEach(([mx, my]) => {
        g.fillStyle = '#0a0a0e'; g.fillRect(mx, my, 22, 16); g.fillStyle = '#123c3a'; g.fillRect(mx + 1, my + 1, 20, 14);
        g.fillStyle = '#5cffb0'; for (let r = 0; r < 5; r++) g.fillRect(mx + 3, my + 3 + r * 2, 4 + ((r * 7) % 12), 1);
        g.fillStyle = '#0a0a0e'; g.fillRect(mx + 10, my + 16, 2, 14);
        lights.push({ x: mx + 11, y: my + 8, r: 50, c: '#5cffb0', a: 0.16 });
      });
      // 문
      g.fillStyle = '#0a0a0e'; g.fillRect(290, 108, 24, 48); g.fillStyle = '#2a2e3c'; g.fillRect(292, 110, 20, 46);
      g.fillStyle = '#52f2ff'; g.fillRect(294, 128, 2, 4);
      lights.push({ x: 300, y: 112, r: 30, c: '#52f2ff', a: 0.12 });
      g.fillStyle = '#0f1016'; g.fillRect(0, GROUND, w, H - GROUND); g.fillStyle = '#262a38'; g.fillRect(0, GROUND, w, 1);
    });
  } else if (sec.bg === 'factory' || sec.bg === 'factory2') {
    const red = sec.bg === 'factory2';
    sky = red ? ['#120708', '#1e0e10'] : ['#0a0a0e', '#14141c'];
    L(0.35, (g, w) => {
      g.fillStyle = red ? '#1a0f12' : '#14151c'; g.fillRect(0, 0, w, H);
      for (let x = 0; x < w; x += 40) { g.fillStyle = red ? '#23151a' : '#1b1d26'; g.fillRect(x, 0, 4, H); for (let y = 0; y < H; y += 20) { g.fillRect(x, y, 40, 2); } }
      for (let x = 10; x < w; x += 90 + rr() * 60) { g.fillStyle = red ? '#2a1418' : '#20222c'; const ch = 60 + rr() * 60; g.fillRect(x, H - ch, 26, ch); g.fillStyle = '#ff9a4a'; g.globalAlpha = 0.4; g.fillRect(x + 4, H - ch + 6, 18, 2); g.globalAlpha = 1; }
    });
    L(1, (g, w) => {
      g.fillStyle = red ? '#1b1013' : '#16171e'; g.fillRect(0, 30, w, GROUND - 30);
      // 파이프
      for (let y = 36; y < 70; y += 14) { g.fillStyle = red ? '#3a2226' : '#2c2f3a'; g.fillRect(0, y, w, 5); g.fillStyle = red ? '#55333a' : '#3e4352'; g.fillRect(0, y, w, 1); }
      // 트러스
      g.strokeStyle = red ? '#2e1a1e' : '#262934'; g.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 74); g.lineTo(x + 12, 90); g.lineTo(x + 24, 74); g.stroke(); }
      g.fillStyle = red ? '#2e1a1e' : '#262934'; g.fillRect(0, 73, w, 2); g.fillRect(0, 90, w, 2);
      let x = 30;
      while (x < w) {
        const k = rr();
        if (k < 0.3) { // 전류 도관
          g.fillStyle = '#2a2438'; g.fillRect(x, 92, 8, 64); g.fillStyle = '#b46bff'; g.fillRect(x + 3, 94, 2, 60);
          lights.push({ x: x + 4, y: 120, r: 45, c: '#b46bff', a: 0.2, flicker: true });
        } else if (k < 0.55) { // 기계
          g.fillStyle = red ? '#2a1a1c' : '#23252f'; g.fillRect(x, 112, 40, 44); g.fillStyle = red ? '#3a2428' : '#30343f'; g.fillRect(x + 2, 114, 36, 6);
          g.fillStyle = '#e0b030'; for (let s = 0; s < 36; s += 6) g.fillRect(x + 2 + s, 150, 3, 4);
          g.fillStyle = '#111'; for (let s = 3; s < 36; s += 6) g.fillRect(x + 2 + s, 150, 3, 4);
        } else if (k < 0.75) { // 램프
          g.fillStyle = '#333'; g.fillRect(x, 30, 1, 30); g.fillStyle = red ? '#ff5a3a' : '#ffb04a'; g.fillRect(x - 3, 60, 7, 3);
          lights.push({ x: x, y: 64, r: 70, c: red ? '#ff6a4a' : '#ffbe6a', a: 0.15, cone: true });
        } else { // 화로
          g.fillStyle = '#2a1a14'; g.fillRect(x, 120, 30, 36); g.fillStyle = '#ff7a2a'; g.fillRect(x + 6, 130, 18, 8);
          lights.push({ x: x + 15, y: 134, r: 55, c: '#ff7a2a', a: 0.22, flicker: true });
        }
        x += 60 + rr() * 70;
      }
      g.fillStyle = red ? '#120b0d' : '#0f1015'; g.fillRect(0, GROUND, w, H - GROUND);
      g.fillStyle = red ? '#3a2226' : '#2c2f3a'; g.fillRect(0, GROUND, w, 2);
      for (let x2 = 0; x2 < w; x2 += 16) { g.fillStyle = red ? '#1c1114' : '#16171e'; g.fillRect(x2, GROUND + 3, 14, 1); }
    });
  } else if (sec.bg === 'church') {
    sky = ['#050407', '#0a080d'];
    L(1, (g, w) => {
      g.fillStyle = '#0f0d13'; g.fillRect(0, 0, w, GROUND);
      for (let x = 40; x < w; x += 120) {
        // 스테인드글라스
        const cs = ['#6a2030', '#203a6a', '#6a5a20', '#3a206a'];
        g.fillStyle = '#08070a'; g.fillRect(x + 30, 20, 30, 70); g.beginPath(); g.arc(x + 45, 20, 15, Math.PI, 0); g.fill();
        for (let yy = 22; yy < 88; yy += 6) for (let xx = x + 32; xx < x + 58; xx += 6) { g.fillStyle = cs[((xx + yy) / 6 | 0) % 4]; g.fillRect(xx, yy, 5, 5); }
        lights.push({ x: x + 45, y: 50, r: 40, c: '#6a4aa0', a: 0.08 });
        // 기둥
        g.fillStyle = '#1a1720'; g.fillRect(x - 8, 0, 16, GROUND); g.fillStyle = '#221e2a'; g.fillRect(x - 8, 0, 3, GROUND);
        g.fillStyle = '#25212e'; g.fillRect(x - 11, GROUND - 8, 22, 8); g.fillRect(x - 11, 0, 22, 6);
        // 촛대
        g.fillStyle = '#3a3020'; g.fillRect(x + 12, 132, 2, 24); g.fillStyle = '#ffcf6a'; g.fillRect(x + 12, 129, 2, 3);
        lights.push({ x: x + 13, y: 130, r: 22, c: '#ffcf6a', a: 0.2, flicker: true });
      }
      // 신도석
      for (let x = 70; x < w - 20; x += 30) { g.fillStyle = '#17131a'; g.fillRect(x, 140, 22, 16); g.fillStyle = '#211b24'; g.fillRect(x, 136, 22, 4); }
      g.fillStyle = '#0a090c'; g.fillRect(0, GROUND, w, H - GROUND); g.fillStyle = '#1e1a24'; g.fillRect(0, GROUND, w, 1);
      for (let x = 0; x < w; x += 20) { g.fillStyle = '#131017'; g.fillRect(x, GROUND + 2, 19, 10); }
    });
  }
  const floor = { alley: '#110e17', city: '#17131f', hideout: '#0f1016', factory: '#0f1015', factory2: '#120b0d', church: '#0a090c' }[sec.bg];
  return { layers, lights, sky, floor };
}

function drawPlatform(p, style) {
  const x = Math.round(p.x), y = Math.round(p.y);
  if (style === 'factory' || style === 'factory2') {
    rect(x, y, p.w, 3, '#3e4352'); rect(x, y, p.w, 1, '#6a7184');
    for (let i = 2; i < p.w; i += 6) rect(x + i, y + 3, 1, 3, '#2a2d38');
    rect(x + 2, y + 3, 2, GROUND - y - 3, '#1f2129'); rect(x + p.w - 4, y + 3, 2, GROUND - y - 3, '#1f2129');
  } else if (style === 'church') {
    rect(x, y, p.w, 4, '#2a2430'); rect(x, y, p.w, 1, '#3a3442'); rect(x + 4, y + 4, p.w - 8, GROUND - y - 4, '#16131b');
  } else {
    rect(x, y, p.w, 2, '#3a3346'); rect(x, y, p.w, 1, '#56506a');
    for (let i = 0; i < p.w; i += 4) rect(x + i, y + 2, 1, 3, '#2a2534');
    rect(x, y + 5, p.w, 1, '#2a2534');
  }
}
