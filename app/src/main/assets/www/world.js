'use strict';
// ============================================================
//  배경 · 소품 · 조명 · 날씨 · 레벨 오브젝트 그림
// ============================================================
function layerCanvas(len, f) { return mkc(Math.ceil(len * f) + 460, 180); }
function neonGlow(g, x, y, w, h, col, r = 10) {
  const gr = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) / 2 + r);
  gr.addColorStop(0, hexA(col, 0.32)); gr.addColorStop(1, hexA(col, 0));
  g.fillStyle = gr; g.fillRect(x - r - w / 2, y - r - h / 2, w * 2 + r * 2, h * 2 + r * 2);
}
function neonText(g, str, x, y, col, font = 'g9') {
  const t = pxText(str, font, col); const w = t.width - 4, h = FONTS[font].h;
  neonGlow(g, x, y, w, h, col, 8);
  const bg = mkc(w + 6, h + 4), bgg = bg.getContext('2d'); bgg.fillStyle = '#0d0a14'; bgg.fillRect(0, 0, w + 6, h + 4);
  g.drawImage(withOutline(bg, shadeHex(col, -0.5)), x - 4, y - 3);
  g.drawImage(t, x - 2, y - 2);
  g.drawImage(pxText(str, font, '#ffffff'), x - 2, y - 3); g.drawImage(t, x - 2, y - 2);
  return w;
}
function windowsGrid(g, rr, x, y, w, h, dens, cols, dark = '#1a1428') {
  for (let wy = y + 3; wy < y + h - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
    if (rr() < dens) { g.fillStyle = pick2(rr, cols); g.fillRect(wx, wy, 2, 2); }
    else if (rr() < 0.4) { g.fillStyle = dark; g.fillRect(wx, wy, 2, 2); }
  }
}
function pick2(rr, a) { return a[(rr() * a.length) | 0]; }
function brickWall(g, x0, y0, w, h, c1, c2, mort) {
  g.fillStyle = mort; g.fillRect(x0, y0, w, h);
  for (let y = y0; y < y0 + h; y += 5) {
    const off = ((y - y0) / 5) % 2 ? 6 : 0;
    for (let x = x0 - off; x < x0 + w; x += 12) { g.fillStyle = ((x * 7 + y * 3) % 5) ? c1 : c2; g.fillRect(Math.max(x0, x), y, Math.min(11, x + 11 - x0), 4); }
  }
}
function grate(g, x0, y0, w, h, c1, c2) {
  g.fillStyle = c1; g.fillRect(x0, y0, w, h);
  g.fillStyle = c2; for (let x = x0; x < x0 + w; x += 4) g.fillRect(x, y0 + 2, 1, h - 2);
  for (let y = y0 + 4; y < y0 + h; y += 6) g.fillRect(x0, y, w, 1);
}

// ---------- 동적 소품 ----------
// p = {f, x, y, kind, ...}  화면 x = x - cam*f
const PROP_DRAW = {
  holo(p, X, Y, t) {
    const fl = (Math.sin(t / 7 + p.x) > -0.85) ? 1 : 0.3, jit = (Math.random() < 0.04) ? rnd(-3, 3) : 0;
    ctx.globalAlpha = 0.55 * fl;
    ctx.fillStyle = hexA(p.col, 0.18); ctx.fillRect(X + jit, Y, p.w, p.h);
    ctx.drawImage(p.img, Math.round(X + jit + p.w / 2 - p.img.width / 2), Math.round(Y + p.h / 2 - p.img.height / 2));
    for (let y = 0; y < p.h; y += 2) { ctx.fillStyle = hexA(p.col, 0.12); ctx.fillRect(X + jit, Y + y, p.w, 1); }
    ctx.globalAlpha = 1;
  },
  blink(p, X, Y, t) { if (Math.floor(t / (p.rate || 30) + p.x) % 2) { ctx.fillStyle = p.col; ctx.fillRect(X, Y, p.w || 1, p.h || 1); } },
  leds(p, X, Y, t) { for (let i = 0; i < p.n; i++) { const on = ((t / 6 | 0) * 7 + i * 13 + p.x) % 5 < 2; ctx.fillStyle = on ? pick([p.col, '#9cff6a']) : '#1a2a1a'; ctx.fillRect(X + (i % 4) * 3, Y + ((i / 4) | 0) * 3, 2, 1); } },
  screen(p, X, Y, t) {
    ctx.fillStyle = '#0a1a16'; ctx.fillRect(X, Y, p.w, p.h);
    const off = (t / 8 | 0);
    for (let r = 0; r < (p.h - 2) / 2; r++) { const len = ((r + off) * 37 + p.x) % (p.w - 4); ctx.fillStyle = r === ((off) % ((p.h - 2) / 2 | 0)) ? '#d8ffe8' : '#4ae09a'; ctx.fillRect(X + 2, Y + 1 + r * 2, Math.max(2, len), 1); }
  },
  gear(p, X, Y, t) { const fr = p.frames[(Math.floor(t / p.spd) % p.frames.length + p.frames.length) % p.frames.length]; ctx.drawImage(fr, Math.round(X - fr.width / 2), Math.round(Y - fr.height / 2)); },
  piston(p, X, Y, t) { const e = (Math.sin(t / 24 + p.x) + 1) / 2 * p.len; ctx.fillStyle = '#5f677c'; ctx.fillRect(X, Y, 4, e); ctx.fillStyle = '#3c414f'; ctx.fillRect(X - 3, Y + e, 10, 6); },
  cars(p, X, Y, t) {
    for (let i = 0; i < 8; i++) {
      const sp = i % 2 ? 1.6 : -1.2, x = ((i * 97 + t * sp) % (p.w + 40) + p.w + 40) % (p.w + 40) - 20;
      ctx.fillStyle = sp > 0 ? '#ffe8b0' : '#ff3a4a'; ctx.fillRect(X + x, Y + (i % 2) * 3, 3, 1); ctx.fillStyle = sp > 0 ? 'rgba(255,232,176,0.25)' : 'rgba(255,58,74,0.25)'; ctx.fillRect(X + x + (sp > 0 ? 3 : -6), Y + (i % 2) * 3, 6, 1);
    }
  },
  beacon(p, X, Y, t) {
    const a = t / 14 + p.x;
    ctx.fillStyle = '#5a1010'; ctx.fillRect(X - 3, Y, 7, 4); ctx.fillStyle = Math.cos(a) > 0 ? '#ff3a3a' : '#a01818'; ctx.fillRect(X - 2, Y - 3, 5, 3);
    ctx.globalCompositeOperation = 'lighter';
    const dir = Math.cos(a), len = 70 * Math.abs(dir);
    const gr = ctx.createLinearGradient(X, Y, X + dir * 70, Y + 30); gr.addColorStop(0, 'rgba(255,40,40,0.35)'); gr.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(X, Y - 1); ctx.lineTo(X + dir * len, Y + 18); ctx.lineTo(X + dir * len, Y + 34); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  },
  steam(p, X, Y, t) {
    for (let i = 0; i < 6; i++) { const k = ((t * 0.6 + i * 17 + p.x) % 60) / 60; ctx.globalAlpha = (1 - k) * 0.35; ctx.fillStyle = '#9aa0b0'; const r = 2 + k * 6; ctx.fillRect(Math.round(X + Math.sin(i + t / 30) * 3 * k - r / 2), Math.round(Y - k * 40), r, r); }
    ctx.globalAlpha = 1;
  },
  rays(p, X, Y, t) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < p.n; i++) {
      const sh = Math.sin(t / 90 + i * 1.7) * 0.5 + 0.5, x0 = X + i * (p.w / p.n);
      const gr = ctx.createLinearGradient(x0, Y, x0 + 60, Y + 150); gr.addColorStop(0, hexA(p.cols[i % p.cols.length], 0.10 + 0.06 * sh)); gr.addColorStop(1, hexA(p.cols[i % p.cols.length], 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x0, Y); ctx.lineTo(x0 + 6, Y); ctx.lineTo(x0 + 80, Y + 150); ctx.lineTo(x0 + 56, Y + 150); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  dust(p, X, Y, t) {
    ctx.fillStyle = 'rgba(255,230,190,0.5)';
    for (let i = 0; i < 14; i++) { const x = (i * 37 + Math.sin(t / 60 + i) * 10) % p.w, y = (i * 23 + t * 0.15) % p.h; ctx.fillRect(Math.round(X + x), Math.round(Y + y), 1, 1); }
  },
  flesh(p, X, Y, t) { const s = Math.sin(t / 20 + p.x) * 0.5 + 0.5; ctx.fillStyle = `rgba(160,40,60,${0.25 + s * 0.2})`; ctx.fillRect(X + 3, Y + 3, p.w - 6, 2); },
  crane(p, X, Y, t) { const x = (Math.sin(t / 300 + p.x) * 0.5 + 0.5) * p.w; ctx.fillStyle = '#2a2c36'; ctx.fillRect(X + x - 4, Y, 9, 5); ctx.fillRect(X + x, Y + 5, 1, 30); ctx.fillStyle = '#3a3e4a'; ctx.fillRect(X + x - 3, Y + 35, 7, 4); },
};

function gearFrames(r, teeth, col, n = 6) {
  const base = plate(r * 2 + 4, r * 2 + 4, (P, c) => {
    const cx = r + 2;
    for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2; P.g.save(); P.g.translate(cx, cx); P.g.rotate(a); P.rect(-2, -r - 1, 5, 5, c); P.g.restore(); }
    P.ell(cx, cx, r - 2, r - 2, c); P.g.globalCompositeOperation = 'destination-out'; P.ell(cx, cx, r * 0.35, r * 0.35, '#000');
  }, col, { hi: 0.3, lo: 0.4 });
  const out = []; for (let i = 0; i < n; i++) out.push(rotCanvas(base, i / n * (Math.PI * 2 / teeth)));
  return out;
}

// ============================================================
//  구역 배경 굽기
// ============================================================
function buildWorld(sec) {
  const rr = seeded(sec.len * 13 + sec.bg.length * 977 + 5);
  const W0 = { layers: [], props: [], fprops: [], lights: [], sky: ['#06040c', '#160c26'], floor: '#110e17', rain: false, haze: null };
  const len = sec.len;
  const L = (f, fn) => { const c = layerCanvas(len, f); const g = c.getContext('2d'); fn(g, c.width); W0.layers.push({ c, f }); return c; };
  const prop = (o) => W0.props.push(o);
  const light = (o) => W0.lights.push(o);

  if (sec.bg === 'alley' || sec.bg === 'city') {
    const city = sec.bg === 'city';
    W0.rain = !city || true; W0.sky = city ? ['#0b0820', '#3a1a4a'] : ['#040309', '#1a0c28'];
    W0.haze = city ? '#ff5aa0' : '#7a3aa0';
    // 먼 빌딩숲
    L(0.1, (g, w) => {
      const hz = g.createLinearGradient(0, 80, 0, 160); hz.addColorStop(0, hexA(W0.haze, 0)); hz.addColorStop(1, hexA(W0.haze, city ? 0.28 : 0.16)); g.fillStyle = hz; g.fillRect(0, 80, w, 80);
      let x = 0; while (x < w) {
        const bw = 20 + rr() * 40, top = (city ? 10 : 30) + rr() * 70;
        g.fillStyle = city ? '#140f2a' : '#0f0a1a'; g.fillRect(x, top, bw, 160 - top);
        if (rr() < 0.4) { g.fillRect(x + bw / 2 - 1, top - 14, 2, 14); prop({ f: 0.1, x: x + bw / 2 - 1, y: top - 15, kind: 'blink', col: '#ff3a4a', rate: 40 }); }
        windowsGrid(g, rr, x, top, bw, 160 - top, city ? 0.22 : 0.07, city ? ['#ffd27a', '#7ae8ff', '#ff9ad8', '#fff2c8'] : ['#ffcf6a', '#62e6ff', '#ff6ab8']);
        x += bw + rr() * 3;
      }
      // 거대 홀로그램 광고
      for (let hx = 60; hx < w - 80; hx += 260 + rr() * 200) {
        const txt2 = pick2(rr, city ? ['E.V.E. 인더스트리', '당신의 내일을 설계합니다', 'Y.H.W.H. 생명공학', '종언의 목소리'] : ['종언의 목소리', 'E.V.E.', '구원은 가까이에', '24시 수리']);
        const col = pick2(rr, ['#ff5ab8', '#5af2ff', '#b46bff']);
        prop({ f: 0.1, x: hx, y: 34 + rr() * 30, kind: 'holo', w: 70, h: 26, col, img: pxText(txt2, 'g9', col) });
      }
    });
    // 중간 건물 + 네온 간판
    L(0.35, (g, w) => {
      let x = 0; while (x < w) {
        const bw = 36 + rr() * 50, top = 40 + rr() * 50;
        g.fillStyle = city ? '#1e1836' : '#17112a'; g.fillRect(x, top, bw, 160 - top);
        g.fillStyle = city ? '#2a2246' : '#201838'; g.fillRect(x, top, bw, 2);
        windowsGrid(g, rr, x, top + 4, bw, 150 - top, city ? 0.16 : 0.05, ['#ffcf6a', '#62e6ff'], city ? '#241c3c' : '#1c1530');
        if (rr() < 0.6) { g.fillStyle = '#2c2440'; g.fillRect(x + 4, top + 10 + rr() * 20, 10, 6); g.fillStyle = '#3a3050'; g.fillRect(x + 5, top + 11 + rr() * 20, 8, 1); }
        if (rr() < 0.5) { g.fillStyle = '#251d38'; for (let y = top + 12; y < 150; y += 14) { g.fillRect(x + bw - 14, y, 12, 1); g.fillRect(x + bw - 14 + ((y / 14) % 2 ? 10 : 0), y, 1, 14); } }
        x += bw + 2 + rr() * 8;
      }
      for (let nx = 30; nx < w - 40; nx += 70 + rr() * 90) {
        const word = pick2(rr, city ? ['HOTEL', '카페', '백화점', '은행', 'BAR', '24H'] : ['수리', '국밥', 'PC방', '24시', '노래방', '전당포', '약국', '세탁']);
        neonText(g, word, nx, 50 + rr() * 50, pick2(rr, ['#ff3e9a', '#39f0ff', '#b46bff', '#ffd23e', '#5aff8a']));
      }
      // 전선
      g.strokeStyle = '#0d0a14'; g.lineWidth = 1;
      for (let cx = 0; cx < w; cx += 90 + rr() * 60) { g.beginPath(); g.moveTo(cx, 40 + rr() * 30); g.quadraticCurveTo(cx + 45, 80 + rr() * 20, cx + 100, 40 + rr() * 30); g.stroke(); }
    });
    if (city) L(0.6, (g, w) => {
      // 고가도로
      g.fillStyle = '#1a1530'; g.fillRect(0, 96, w, 8); g.fillStyle = '#2e2650'; g.fillRect(0, 96, w, 1); g.fillStyle = '#120e22'; g.fillRect(0, 104, w, 2);
      for (let x = 20; x < w; x += 80) { g.fillStyle = '#16122a'; g.fillRect(x, 106, 8, 50); }
      prop({ f: 0.6, x: 0, y: 98, kind: 'cars', w: Math.ceil(len * 0.6) + 460 });
    });
    // 가까운 벽 (월드)
    L(1, (g, w) => {
      if (!city) brickWall(g, 0, 44, w, GROUND - 44, '#211a2c', '#251d31', '#160f20');
      else { g.fillStyle = '#1c1830'; g.fillRect(0, 50, w, GROUND - 50); for (let x = 0; x < w; x += 40) { g.fillStyle = '#231e3a'; g.fillRect(x, 50, 38, GROUND - 50); } }
      let x = 20;
      while (x < w) {
        const k = rr();
        if (k < 0.2) { // 문
          g.fillStyle = '#0c0910'; g.fillRect(x, 106, 22, 42); g.fillStyle = city ? '#3a3a5a' : '#2a2034'; g.fillRect(x + 2, 108, 18, 40); g.fillStyle = '#ffcc66'; g.fillRect(x + 16, 128, 2, 2);
          g.fillStyle = '#2a2232'; g.fillRect(x - 2, 104, 26, 3);
          if (city) { g.fillStyle = '#ffe8b0'; g.globalAlpha = 0.5; g.fillRect(x + 3, 110, 16, 18); g.globalAlpha = 1; light({ x: x + 11, y: 118, r: 40, c: '#ffe0a0', a: 0.18 }); }
        } else if (k < 0.36) { // 배관
          g.fillStyle = '#2b2635'; g.fillRect(x, 30, 4, GROUND - 30); g.fillStyle = '#3e3850'; g.fillRect(x + 1, 30, 1, GROUND - 30);
          for (let y = 60; y < GROUND; y += 30) { g.fillStyle = '#3a3448'; g.fillRect(x - 1, y, 6, 3); }
        } else if (k < 0.52) { // 쓰레기통 + 봉투
          g.fillStyle = '#1e2e2c'; g.fillRect(x, 130, 24, 18); g.fillStyle = '#2a403c'; g.fillRect(x, 128, 24, 4); g.fillStyle = '#16221f'; g.fillRect(x + 2, 134, 20, 1);
          g.fillStyle = '#1a1a22'; g.fillRect(x + 26, 140, 10, 8); g.fillRect(x + 28, 137, 6, 4);
        } else if (k < 0.7) { // 네온 간판 (벽)
          const col = pick2(rr, ['#ff3e9a', '#39f0ff', '#b46bff', '#ff8a3e']);
          const word = pick2(rr, city ? ['OPEN', '편의점', '24H', 'CAFE'] : ['영업중', '수리', 'OPEN', '술', '여관']);
          const ww = neonText(g, word, x, 72 + rr() * 16, col, 'g9');
          light({ x: x + ww / 2, y: 84, r: 60, c: col, a: 0.2, flicker: rr() < 0.4 });
        } else if (k < 0.86) { // 가로등
          g.fillStyle = '#2a2632'; g.fillRect(x, 58, 2, GROUND - 58); g.fillRect(x, 58, 12, 2); g.fillStyle = '#ffe3a0'; g.fillRect(x + 9, 60, 5, 2);
          light({ x: x + 11, y: 64, r: 78, c: '#ffd8a0', a: 0.16, cone: true });
        } else { // 포스터
          g.fillStyle = '#c9c0a8'; g.fillRect(x, 96, 12, 16); g.fillStyle = '#7a1a2a'; g.fillRect(x + 1, 97, 10, 5); g.fillStyle = '#2a2a2a'; for (let i = 0; i < 4; i++) g.fillRect(x + 2, 104 + i * 2, 8, 1);
          g.fillStyle = '#d9b04a'; g.fillRect(x + 5, 98, 2, 3);
        }
        x += 36 + rr() * 52;
      }
      // 바닥: 젖은 아스팔트
      g.fillStyle = city ? '#161226' : '#0f0c16'; g.fillRect(0, GROUND, w, 180 - GROUND);
      g.fillStyle = city ? '#2a2440' : '#221c2e'; g.fillRect(0, GROUND, w, 1);
      g.fillStyle = city ? '#1c1730' : '#14101c'; g.fillRect(0, GROUND + 1, w, 2);
      if (city) for (let x2 = 0; x2 < w; x2 += 32) { g.fillStyle = '#4a4260'; g.fillRect(x2, 164, 16, 1); }
      for (let i = 0; i < w / 50; i++) { const px = rr() * w, py = 154 + rr() * 20, pw = 10 + rr() * 24; g.fillStyle = city ? '#2a2246' : '#1d1830'; g.fillRect(px, py, pw, 1); g.fillStyle = hexA(pick2(rr, ['#ff3e9a', '#39f0ff', '#ffd8a0']), 0.25); g.fillRect(px + 2, py, pw / 3, 1); }
      for (let x2 = 30; x2 < w; x2 += 200 + rr() * 200) { g.fillStyle = '#0a080e'; g.fillRect(x2, 158, 14, 3); g.fillStyle = '#2a2436'; for (let i = 0; i < 14; i += 3) g.fillRect(x2 + i, 158, 1, 3); if (!city) prop({ f: 1, x: x2 + 7, y: 156, kind: 'steam' }); }
    });
    W0.floor = city ? '#161226' : '#0f0c16';
  }

  else if (sec.bg === 'hideout') {
    W0.sky = ['#0b0c12', '#12131c'];
    L(1, (g, w) => {
      g.fillStyle = '#151722'; g.fillRect(0, 0, w, GROUND);
      for (let x = 0; x < w; x += 28) { g.fillStyle = '#1b1e2b'; g.fillRect(x, 16, 26, GROUND - 16); g.fillStyle = '#20243a'; g.fillRect(x, 16, 26, 1); }
      g.fillStyle = '#0c0d13'; g.fillRect(0, 8, w, 8);
      // 창문 (밖 도시)
      g.fillStyle = '#0a0812'; g.fillRect(30, 40, 70, 50); g.fillStyle = '#1c1430'; g.fillRect(32, 42, 66, 46);
      for (let i = 0; i < 9; i++) { g.fillStyle = '#120c22'; const bh = 10 + ((i * 37) % 30); g.fillRect(32 + i * 8, 88 - bh, 7, bh); }
      for (let i = 0; i < 30; i++) { g.fillStyle = pick2(rr, ['#ffcf6a', '#62e6ff']); g.fillRect(33 + rr() * 64, 60 + rr() * 26, 1, 1); }
      g.fillStyle = '#2a2a38'; g.fillRect(64, 40, 2, 50); g.fillRect(30, 64, 70, 2);
      // 서버 랙
      for (const rx of [260, 290]) { g.fillStyle = '#0e1016'; g.fillRect(rx, 70, 24, 78); g.fillStyle = '#1e2230'; for (let y = 74; y < 146; y += 8) g.fillRect(rx + 2, y, 20, 6); prop({ f: 1, x: rx + 4, y: 76, kind: 'leds', n: 24, col: '#52f2ff' }); }
      // 책상 + 모니터
      g.fillStyle = '#2a2420'; g.fillRect(140, 120, 96, 5); g.fillRect(144, 125, 3, 23); g.fillRect(229, 125, 3, 23);
      [[146, 94, 26, 18], [176, 86, 30, 22], [210, 94, 24, 18]].forEach(([mx, my, mw, mh]) => {
        g.fillStyle = '#08080c'; g.fillRect(mx - 1, my - 1, mw + 2, mh + 2); g.fillRect(mx + mw / 2 - 1, my + mh, 2, 120 - my - mh);
        prop({ f: 1, x: mx, y: my, kind: 'screen', w: mw, h: mh });
        light({ x: mx + mw / 2, y: my + mh / 2, r: 46, c: '#4ae09a', a: 0.18 });
      });
      // 포스터·케이블
      g.fillStyle = '#3a1a4a'; g.fillRect(110, 50, 18, 24); g.fillStyle = '#9cff6a'; g.fillRect(113, 54, 12, 2); g.fillRect(113, 60, 8, 1);
      g.strokeStyle = '#0a0a10'; g.beginPath(); g.moveTo(150, 16); g.quadraticCurveTo(190, 60, 230, 16); g.stroke();
      g.fillStyle = '#0f1016'; g.fillRect(0, GROUND, w, 180 - GROUND); g.fillStyle = '#262a38'; g.fillRect(0, GROUND, w, 1);
      for (let x = 0; x < w; x += 18) { g.fillStyle = '#14151c'; g.fillRect(x, GROUND + 2, 17, 10); }
    });
    light({ x: len - 48, y: 110, r: 30, c: '#52f2ff', a: 0.14 });
    W0.floor = '#0f1016';
  }

  else if (sec.bg === 'factory' || sec.bg === 'factory2') {
    const red = sec.bg === 'factory2';
    W0.sky = red ? ['#0e0507', '#200a0e'] : ['#08080c', '#14141c'];
    const C = red ? { w0: '#1e0e13', w1: '#28151c', w2: '#331a22', p: '#44262e', p2: '#603844', fl: '#140b0e' } : { w0: '#161822', w1: '#1d2029', w2: '#262a37', p: '#343846', p2: '#4a5062', fl: '#101118' };
    W0.floor = C.fl;
    L(0.15, (g, w) => {
      g.fillStyle = C.w0; g.fillRect(0, 0, w, 180);
      for (let x = 0; x < w; x += 46) { g.fillStyle = C.w1; g.fillRect(x, 0, 6, 180); for (let y = 10; y < 170; y += 24) { g.fillRect(x, y, 46, 2); g.fillRect(x + 6, y, 2, 24); } }
      for (let x = 20; x < w; x += 120 + rr() * 90) { const th = 60 + rr() * 50; g.fillStyle = C.w1; g.fillRect(x, 160 - th, 34, th); g.beginPath(); g.ellipse(x + 17, 160 - th, 17, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = red ? '#ff5a3a' : '#ffb04a'; g.globalAlpha = 0.35; g.fillRect(x + 6, 166 - th, 22, 2); g.globalAlpha = 1; }
      g.fillStyle = C.w2; g.fillRect(0, 20, w, 5);
      prop({ f: 0.15, x: 0, y: 25, kind: 'crane', w: Math.min(300, w) });
    });
    const gears = gearFrames(16, 10, red ? '#3a2228' : '#2a2d38'), gears2 = gearFrames(10, 8, red ? '#44262e' : '#323644');
    L(0.4, (g, w) => {
      for (let x = 0; x < w; x += 70 + rr() * 60) {
        g.fillStyle = C.w1; g.fillRect(x, 40 + rr() * 30, 3, 130);
        if (rr() < 0.5) { prop({ f: 0.4, x: x + 20, y: 70 + rr() * 30, kind: 'gear', frames: gears, spd: 6 }); prop({ f: 0.4, x: x + 41, y: 86 + rr() * 20, kind: 'gear', frames: gears2, spd: -4 }); }
        if (rr() < 0.4) prop({ f: 0.4, x: x + 50, y: 40, kind: 'piston', len: 30 + rr() * 30 });
      }
      for (let y = 30; y < 60; y += 12) { g.fillStyle = C.p; g.fillRect(0, y, w, 4); g.fillStyle = C.p2; g.fillRect(0, y, w, 1); }
    });
    L(1, (g, w) => {
      g.fillStyle = C.w1; g.fillRect(0, 32, w, GROUND - 32);
      for (let x = 0; x < w; x += 48) { g.fillStyle = C.w2; g.fillRect(x + 1, 34, 46, GROUND - 36); g.fillStyle = C.w1; g.fillRect(x + 1, 90, 46, 2); }
      for (let y = 36; y < 64; y += 13) { g.fillStyle = C.p; g.fillRect(0, y, w, 5); g.fillStyle = C.p2; g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 60) g.fillRect(x, y - 1, 4, 7); }
      g.strokeStyle = C.p; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 68); g.lineTo(x + 12, 82); g.lineTo(x + 24, 68); g.stroke(); }
      g.fillStyle = C.p; g.fillRect(0, 67, w, 2); g.fillRect(0, 82, w, 2);
      let x = 40;
      while (x < w) {
        const k = rr();
        if (k < 0.25) { // 전력 도관
          g.fillStyle = '#221c30'; g.fillRect(x, 88, 10, GROUND - 88); g.fillStyle = '#b46bff'; g.fillRect(x + 4, 90, 2, GROUND - 92);
          light({ x: x + 5, y: 118, r: 46, c: '#b46bff', a: 0.2, flicker: true });
        } else if (k < 0.45) { // 제어반
          g.fillStyle = C.p; g.fillRect(x, 104, 30, 44); g.fillStyle = '#0a0c10'; g.fillRect(x + 3, 108, 24, 12);
          prop({ f: 1, x: x + 5, y: 110, kind: 'leds', n: 16, col: red ? '#ff5a3a' : '#ffd24a' });
          g.fillStyle = '#e0b030'; for (let s = 0; s < 30; s += 6) g.fillRect(x + s, 142, 3, 4); g.fillStyle = '#111'; for (let s = 3; s < 30; s += 6) g.fillRect(x + s, 142, 3, 4);
        } else if (k < 0.62) { // 표지
          const word = pick2(rr, red ? ['비상', '격리 구역', '위험', '출입 금지'] : ['고압 주의', 'E.V.E. 제3라인', '안전 제일', '출입 통제']);
          const t2 = pxText(word, 'g9', red ? '#ffb0a0' : '#f0d070'); g.fillStyle = red ? '#3a0c12' : '#2a2410'; g.fillRect(x - 3, 96, t2.width + 2, 13); g.drawImage(t2, x - 2, 97);
        } else if (k < 0.8) { // 램프
          g.fillStyle = '#333'; g.fillRect(x, 32, 1, 34); g.fillStyle = red ? '#ff5a3a' : '#ffb04a'; g.fillRect(x - 4, 66, 9, 3);
          light({ x, y: 70, r: 80, c: red ? '#ff6a4a' : '#ffbe6a', a: 0.15, cone: true });
          if (red && rr() < 0.6) prop({ f: 1, x: x + 20, y: 34, kind: 'beacon' });
        } else { // 화로/살덩이
          if (red && rr() < 0.6) { g.fillStyle = '#4a1a24'; g.beginPath(); g.ellipse(x + 14, 120, 16, 22, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6a2a34'; g.beginPath(); g.ellipse(x + 11, 116, 9, 13, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a0a12'; g.beginPath(); g.moveTo(x + 4, 110); g.lineTo(x + 18, 128); g.stroke(); prop({ f: 1, x, y: 112, kind: 'flesh', w: 28 }); }
          else { g.fillStyle = '#2a1a14'; g.fillRect(x, 116, 32, 32); g.fillStyle = '#ff7a2a'; g.fillRect(x + 6, 126, 20, 8); light({ x: x + 16, y: 130, r: 56, c: '#ff7a2a', a: 0.22, flicker: true }); }
        }
        x += 56 + rr() * 70;
      }
      grate(g, 0, GROUND, w, 180 - GROUND, C.fl, red ? '#1e1014' : '#191a22');
      g.fillStyle = C.p2; g.fillRect(0, GROUND, w, 1);
    });
  }

  else if (sec.bg === 'church') {
    W0.sky = ['#030206', '#0a070e'];
    W0.floor = '#09080b';
    L(0.25, (g, w) => {
      g.fillStyle = '#08070b'; g.fillRect(0, 0, w, 180);
      for (let x = 10; x < w; x += 54) { g.fillStyle = '#0e0c13'; g.fillRect(x, 0, 12, 160); g.beginPath(); g.moveTo(x - 10, 50); g.quadraticCurveTo(x + 6, 10, x + 22, 50); g.lineTo(x + 18, 50); g.quadraticCurveTo(x + 6, 18, x - 6, 50); g.fill(); }
    });
    L(0.55, (g, w) => {
      for (let x = 30; x < w; x += 150) {
        // 거대한 스테인드글라스
        const cs = ['#5a1a2a', '#1a2a5a', '#5a4a1a', '#3a1a5a', '#1a4a3a'];
        g.fillStyle = '#060508'; g.fillRect(x, 20, 46, 100); g.beginPath(); g.arc(x + 23, 20, 23, Math.PI, 0); g.fill();
        for (let yy = 6; yy < 118; yy += 5) for (let xx = x + 2; xx < x + 44; xx += 5) { if (yy < 20 && Math.hypot(xx + 2 - x - 23, yy - 20) > 21) continue; g.fillStyle = cs[((xx * 3 + yy * 7) / 5 | 0) % cs.length]; g.fillRect(xx, yy, 4, 4); }
        g.fillStyle = '#060508'; g.fillRect(x + 22, 0, 2, 120); g.fillRect(x, 60, 46, 2);
        prop({ f: 0.55, x: x + 4, y: 20, kind: 'rays', n: 3, w: 40, cols: ['#a04a6a', '#4a6aa0', '#a08a4a'] });
        // 오르간 파이프
        for (let i = 0; i < 7; i++) { const ph = 30 + Math.abs(3 - i) * -6 + 20; g.fillStyle = '#3a2e1e'; g.fillRect(x + 60 + i * 6, 130 - ph, 5, ph); g.fillStyle = '#6a5430'; g.fillRect(x + 60 + i * 6, 130 - ph, 1, ph); }
      }
    });
    L(1, (g, w) => {
      g.fillStyle = '#0d0b11'; g.fillRect(0, 0, w, GROUND);
      for (let x = 60; x < w; x += 120) {
        g.fillStyle = '#17141d'; g.fillRect(x - 9, 0, 18, GROUND); g.fillStyle = '#211d29'; g.fillRect(x - 9, 0, 3, GROUND); g.fillStyle = '#0f0d14'; g.fillRect(x + 6, 0, 3, GROUND);
        g.fillStyle = '#25212e'; g.fillRect(x - 13, GROUND - 10, 26, 10); g.fillRect(x - 13, 20, 26, 6);
        // 촛대
        g.fillStyle = '#3a3020'; g.fillRect(x + 22, 120, 2, 28); g.fillRect(x + 18, 120, 10, 2); g.fillStyle = '#e8dcc0'; g.fillRect(x + 18, 116, 2, 4); g.fillRect(x + 26, 116, 2, 4); g.fillRect(x + 22, 115, 2, 5);
        light({ x: x + 23, y: 114, r: 34, c: '#ffcf6a', a: 0.26, flicker: true });
        // 교단 깃발 (닫히는 눈)
        g.fillStyle = '#3a0c14'; g.fillRect(x - 40, 40, 20, 36); g.beginPath(); g.moveTo(x - 40, 76); g.lineTo(x - 30, 70); g.lineTo(x - 20, 76); g.fill();
        g.fillStyle = '#d9b04a'; g.fillRect(x - 36, 54, 12, 1); g.fillRect(x - 34, 52, 8, 1); g.fillRect(x - 31, 48, 2, 4);
      }
      g.fillStyle = '#09080b'; g.fillRect(0, GROUND, w, 180 - GROUND); g.fillStyle = '#1c1822'; g.fillRect(0, GROUND, w, 1);
      for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#100e14' : '#0c0a10'; g.fillRect(x, GROUND + 2, 15, 12); }
      prop({ f: 1, x: 0, y: 20, kind: 'dust', w: w, h: 120 });
    });
  }
  return W0;
}

// 화면에 배경
function drawWorldBack(Wd, camx, oy) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, Wd.sky[0]); g.addColorStop(1, Wd.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const L of Wd.layers) {
    const sx = Math.round(camx * L.f);
    ctx.drawImage(L.c, sx, 0, W, 180, 0, oy, W, 180);
    for (const p of Wd.props) if (p.f === L.f) {
      const X = Math.round(p.x - camx * p.f);
      if (X < -120 || X > W + 120) continue;
      PROP_DRAW[p.kind](p, X, p.y + oy, G.t);
    }
  }
  if (oy < 0) return;
  ctx.fillStyle = Wd.floor; ctx.fillRect(0, 180 + oy, W, H - 180 - oy);
}

// 비
const RAIN = [];
function drawRain(Wd, camx, oy) {
  if (!Wd.rain) return;
  if (!RAIN.length) for (let i = 0; i < 90; i++) RAIN.push({ x: Math.random() * 500, y: Math.random() * 200, s: 3 + Math.random() * 3, l: 3 + Math.random() * 4 });
  ctx.fillStyle = 'rgba(170,180,230,0.35)';
  for (const r of RAIN) {
    r.y += r.s; r.x -= r.s * 0.25;
    if (r.y > H) { r.y = -10; r.x = Math.random() * (W + 60); if (G.state === 'play' && Math.random() < 0.5) G.parts.push({ type: 'p', x: camx + r.x, y: GROUND, vx: rnd(-0.4, 0.4), vy: -0.6, t: 8, c: '#8a90c0', g: 0.08 }); }
    if (r.x < -10) r.x += W + 20;
    ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, r.l);
  }
}

// ============================================================
//  레벨 오브젝트 그림
// ============================================================
function drawPlat(p, style) {
  const x = Math.round(p.x), y = Math.round(p.y), w = p.w;
  if (style === 'factory' || style === 'factory2' || p.kind === 'catwalk') {
    rect(x, y, w, 3, '#4a5062'); rect(x, y, w, 1, '#7a8296'); rect(x, y + 3, w, 1, '#1c1e26');
    for (let i = 2; i < w; i += 6) rect(x + i, y + 4, 1, 4, '#2a2d38');
    rect(x, y + 7, w, 1, '#2a2d38');
    if (!p.float) { rect(x + 3, y + 8, 2, GROUND - y - 8, '#1c1e26'); rect(x + w - 5, y + 8, 2, GROUND - y - 8, '#1c1e26'); }
  } else if (style === 'church') {
    rect(x, y, w, 5, '#2e2834'); rect(x, y, w, 1, '#4a4252'); rect(x + 3, y + 5, w - 6, GROUND - y - 5, '#14111a'); rect(x + 3, y + 5, 1, GROUND - y - 5, '#221d2a');
  } else if (style === 'hideout') {
    rect(x, y, w, 3, '#3a3446'); rect(x, y, w, 1, '#5a5268');
  } else { // 화재 비상계단 / 차양
    rect(x, y, w, 2, '#3e3650'); rect(x, y, w, 1, '#665c80');
    for (let i = 0; i < w; i += 4) rect(x + i, y + 2, 1, 4, '#2a2436');
    rect(x, y + 6, w, 1, '#2a2436');
    if (!p.float) { rect(x + 1, y + 7, 1, GROUND - y - 7, '#211c2c'); rect(x + w - 2, y + 7, 1, GROUND - y - 7, '#211c2c'); }
  }
}
const SOLID_PAINT = {};
function solidImg(s) {
  const key = s.kind + s.w + 'x' + s.h;
  if (SOLID_PAINT[key]) return SOLID_PAINT[key];
  let c;
  if (s.kind === 'crate') c = plate(s.w, s.h, (P, col) => { P.rect(0, 0, s.w, s.h, col); P.rect(2, 2, s.w - 4, s.h - 4, '#6a5034'); P.line(2, 2, s.w - 3, s.h - 3, col, 2); }, '#8a6a44', { hi: 0.3 });
  else if (s.kind === 'barricade') c = plate(s.w, s.h, (P, col) => { P.rect(0, 0, s.w, s.h, col); for (let x = 0; x < s.w; x += 8) { P.rect(x, 2, 4, s.h - 4, '#e0b030'); } }, '#3a3e4a', { hi: 0.35 });
  else if (s.kind === 'car') c = plate(s.w, s.h, (P, col) => { P.poly([0, s.h, 0, 8, 8, 6, 14, 0, s.w - 12, 0, s.w - 4, 6, s.w, 8, s.w, s.h], col); P.rect(15, 2, 10, 5, '#7ac8e8'); P.rect(s.w - 22, 2, 8, 5, '#7ac8e8'); }, pick(['#7a2a3a', '#2a4a7a', '#4a4a52']), { hi: 0.4 });
  else if (s.kind === 'pew') c = plate(s.w, s.h, (P, col) => { P.rect(0, 0, s.w, 4, col); P.rect(0, 4, 3, s.h - 4, col); P.rect(s.w - 3, 4, 3, s.h - 4, col); P.rect(0, s.h - 6, s.w, 3, col); }, '#3a2a22', { hi: 0.3 });
  else if (s.kind === 'machine') c = plate(s.w, s.h, (P, col) => { P.rect(0, 0, s.w, s.h, col); P.rect(3, 3, s.w - 6, 6, '#5f677c'); for (let x = 2; x < s.w - 2; x += 6) P.rect(x, s.h - 5, 3, 3, '#e0b030'); }, '#3c414f', { hi: 0.35 });
  else c = plate(s.w, s.h, (P, col) => P.rect(0, 0, s.w, s.h, col), '#3a3e4a');
  return (SOLID_PAINT[key] = withOutline(c, '#0c0b12'));
}
function drawSolid(s) { ctx.drawImage(solidImg(s), Math.round(s.x) - 1, Math.round(s.y) - 1); }

function drawObj(o, t) {
  const x = Math.round(o.x);
  switch (o.t) {
    case 'conveyor': {
      const y = o.y; rect(x, y - 3, o.w, 6, '#2a2d38'); rect(x, y - 3, o.w, 1, '#5f677c');
      const off = ((t * o.spd) % 6 + 6) % 6;
      for (let i = -6; i < o.w; i += 6) { const xx = x + i + (o.dir > 0 ? off : 6 - off); if (xx >= x && xx < x + o.w - 2) rect(xx, y - 2, 3, 1, '#7a8296'); }
      for (let i = 4; i < o.w; i += 10) { rect(x + i, y + 1, 3, 3, '#14161c'); }
      const ar = pxText(o.dir > 0 ? '▶' : '◀', 'g7', '#e0b030'); ctx.globalAlpha = 0.6; for (let i = 10; i < o.w - 10; i += 40) ctx.drawImage(ar, x + i, y + 4); ctx.globalAlpha = 1;
      break;
    }
    case 'epanel': {
      const ph = o.phase, warn = ph === 'warn', on = ph === 'on';
      rect(x, GROUND - 2, o.w, 3, on ? '#d8b4ff' : warn ? '#6a3a9a' : '#2a2438');
      for (let i = 0; i < o.w; i += 8) rect(x + i, GROUND - 2, 4, 1, on ? '#ffffff' : warn ? (t % 8 < 4 ? '#b46bff' : '#4a2a6a') : '#3a3448');
      rect(x - 3, GROUND - 8, 3, 8, '#3c414f'); rect(x + o.w, GROUND - 8, 3, 8, '#3c414f');
      rect(x - 2, GROUND - 7, 1, 2, on ? '#ff5a8a' : warn ? '#ffd24a' : '#4ae09a'); rect(x + o.w + 1, GROUND - 7, 1, 2, on ? '#ff5a8a' : warn ? '#ffd24a' : '#4ae09a');
      if (on) for (let i = 0; i < 3; i++) bolt(x + rnd(0, o.w), GROUND - 1, x + rnd(0, o.w), GROUND - rnd(6, 14), '#e0c0ff', 3, 2);
      break;
    }
    case 'crusher': {
      const ext = o.ext; // 0 = 올라감, 1 = 바닥
      const top = 20, headY = lerp(top + 10, GROUND - 18, ext);
      rect(x + o.w / 2 - 3, top, 6, headY - top, '#5f677c'); rect(x + o.w / 2 - 3, top, 2, headY - top, '#8a92a6');
      rect(x - 2, top - 8, o.w + 4, 10, '#2a2d38'); rect(x - 2, top - 8, o.w + 4, 1, '#4a5062');
      const head = solidImg({ kind: 'machine', w: o.w, h: 18 }); ctx.drawImage(head, x - 1, Math.round(headY) - 1);
      for (let i = 0; i < o.w; i += 6) rect(x + i, Math.round(headY) + 15, 3, 2, i % 12 ? '#111' : '#e0b030');
      if (o.phase === 'warn') { ctx.globalAlpha = t % 8 < 4 ? 0.6 : 0.25; rect(x, GROUND - 2, o.w, 2, '#ff3344'); ctx.globalAlpha = 1; }
      break;
    }
    case 'vent': {
      rect(x - 7, GROUND - 3, 14, 3, '#2a2d38'); rect(x - 6, GROUND - 3, 12, 1, '#7a8296');
      for (let i = -5; i < 6; i += 3) rect(x + i, GROUND - 2, 1, 2, '#0a0b0e');
      if (o.phase === 'warn') { for (let i = 0; i < 2; i++) rect(x + rnd(-5, 5), GROUND - 4 - rnd(0, 4), 1, 1, '#c8ccd8'); }
      if (o.phase === 'on') {
        for (let i = 0; i < 10; i++) { const k = (t * 0.5 + i * 9) % 70 / 70; ctx.globalAlpha = (1 - k) * 0.55; rect(x - 4 - k * 8 + Math.sin(i + t / 5) * 3, GROUND - 6 - k * o.h, 8 + k * 14, 4 + k * 5, '#d8dce8'); }
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'terminal': {
      const on = o.on;
      rect(x - 7, GROUND - 30, 14, 30, '#2a2d38'); rect(x - 7, GROUND - 30, 14, 1, '#5f677c'); rect(x - 8, GROUND - 3, 16, 3, '#3c414f');
      rect(x - 5, GROUND - 26, 10, 9, '#0a0e12');
      const c = on ? '#4aff8a' : '#ffb43a';
      rect(x - 4, GROUND - 25, 8, 7, hexA(c, 0.3 + 0.2 * Math.sin(t / 10))); rect(x - 2, GROUND - 23, 4, 3, c);
      rect(x - 6, GROUND - 14, 12, 2, on ? '#4aff8a' : '#3a4050');
      ctx.globalCompositeOperation = 'lighter'; glowDot(x, GROUND - 22, 14, c, 0.35); ctx.globalCompositeOperation = 'source-over';
      if (on) { const k = (t % 60) / 60; ctx.globalAlpha = 1 - k; rect(x - 7, GROUND - 32 - k * 20, 14, 1, '#4aff8a'); ctx.globalAlpha = 1; }
      break;
    }
    case 'sign': {
      const a = o.a || 0; if (a <= 0.02) break;
      const tw = o.img.width - 4 + (o.icon ? 14 : 0), bw = tw + 10, bx = x - bw / 2, by = Math.round(o.y);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = 'rgba(10,30,40,0.8)'; ctx.fillRect(bx, by, bw, 15);
      ctx.fillStyle = '#52f2ff'; ctx.fillRect(bx, by, bw, 1); ctx.fillRect(bx, by + 14, bw, 1); ctx.fillRect(bx, by, 1, 3); ctx.fillRect(bx + bw - 1, by, 1, 3); ctx.fillRect(bx, by + 12, 1, 3); ctx.fillRect(bx + bw - 1, by + 12, 1, 3);
      let tx = bx + 5;
      if (o.icon) { drawBtnIcon(o.icon, tx + 5, by + 7, a); tx += 14; }
      ctx.globalAlpha = a; ctx.drawImage(o.img, tx - 2, by + 1); ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { ctx.globalAlpha = a * 0.3; rect(x, by + 15 + i * 3, 1, 2, '#52f2ff'); }
      ctx.globalAlpha = 1;
      break;
    }
    case 'crateB': case 'barrel': {
      if (o.dead) break;
      if (o.t === 'barrel') { rect(x - 6, GROUND - 16, 12, 16, '#7a2a1e'); rect(x - 6, GROUND - 16, 12, 2, '#a04a2a'); rect(x - 6, GROUND - 9, 12, 1, '#4a1a12'); rect(x - 2, GROUND - 13, 4, 3, '#e0b030'); }
      else ctx.drawImage(solidImg({ kind: 'crate', w: 14, h: 14 }), x - 8, GROUND - 15);
      if (o.flash > 0) { ctx.globalAlpha = 0.6; rect(x - 7, GROUND - 16, 14, 16, '#fff'); ctx.globalAlpha = 1; }
      break;
    }
    case 'door': {
      rect(x - 12, GROUND - 46, 24, 46, '#0a0a0e'); rect(x - 10, GROUND - 44, 20, 44, '#2a2e3c');
      rect(x - 1, GROUND - 44, 2, 44, '#16181f'); rect(x - 8, GROUND - 24, 2, 4, '#52f2ff'); rect(x + 6, GROUND - 24, 2, 4, '#52f2ff');
      const pulse = 0.4 + 0.3 * Math.sin(t / 10); ctx.globalAlpha = pulse; rect(x - 12, GROUND - 48, 24, 2, '#52f2ff'); ctx.globalAlpha = 1;
      break;
    }
  }
}
function glowDot(x, y, r, col, a) {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function bolt(x1, y1, x2, y2, c, seg = 6, amp = 4) {
  ctx.fillStyle = c; let px = x1, py = y1;
  for (let i = 1; i <= seg; i++) {
    const t = i / seg, nx = i === seg ? x2 : lerp(x1, x2, t) + rnd(-amp, amp), ny = i === seg ? y2 : lerp(y1, y2, t) + rnd(-amp, amp);
    const n = Math.max(Math.abs(nx - px), Math.abs(ny - py)) | 0;
    for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(lerp(px, nx, n ? k / n : 0)), Math.round(lerp(py, ny, n ? k / n : 0)), 1, 1);
    px = nx; py = ny;
  }
}
