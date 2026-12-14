'use strict';
// ============================================================
//  UI — 메탈 도트 HUD · 조작계 · 스킬 고리 · 배너 · 대사창 · 메뉴 · 메인 루프
// ============================================================

// ---------- 그리기 도구 ----------
function chamfer(x, y, w, h, c, col) {
  ctx.fillStyle = col; x = Math.round(x); y = Math.round(y);
  for (let r = 0; r < h; r++) { const ins = r < c ? c - r : r >= h - c ? r - (h - c - 1) : 0; ctx.fillRect(x + ins, y + r, w - ins * 2, 1); }
}
function metalPanel(x, y, w, h, o = {}) {
  const c = o.c ?? 3, frame = o.frame || '#3d4252', fill = o.fill || 'rgba(9,11,18,0.92)', acc = o.acc || '#52f2ff';
  chamfer(x, y, w, h, c, '#07060b');
  chamfer(x + 1, y + 1, w - 2, h - 2, Math.max(0, c - 1), frame);
  chamfer(x + 1, y + 1, w - 2, 1, 0, shadeHex(frame, 0.45)); rect(x + 1 + c, y + 1, w - 2 - c * 2, 1, shadeHex(frame, 0.55));
  rect(x + 1 + c, y + h - 2, w - 2 - c * 2, 1, shadeHex(frame, -0.45));
  chamfer(x + 3, y + 3, w - 6, h - 6, Math.max(0, c - 2), fill);
  if (!o.noRivet) { rect(x + c + 1, y + 2, 1, 1, '#c8d0e0'); rect(x + w - c - 2, y + 2, 1, 1, '#c8d0e0'); rect(x + c + 1, y + h - 3, 1, 1, '#1a1c24'); rect(x + w - c - 2, y + h - 3, 1, 1, '#1a1c24'); }
  if (acc !== 'none') rect(x + 4, y + h - 4, Math.max(4, (w - 8) * 0.28), 1, acc);
}
function txtS(str, x, y, font, col, sc, align = 'l', outline = null, alpha = 1) {
  const c = pxText(String(str), font, col, outline), w = (c.width - 4) * sc;
  let X = x; if (align === 'c') X = x - w / 2; else if (align === 'r') X = x - w;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(c, Math.round(X - 2 * sc), Math.round(y - 2 * sc), c.width * sc, c.height * sc);
  ctx.globalAlpha = 1; return w;
}
const CIRC = {};
function circSprite(r, kind) {
  const key = r + kind; if (CIRC[key]) return CIRC[key];
  const P = painter(r * 2 + 4, r * 2 + 4), cx = r + 2;
  if (kind === 'btn' || kind === 'btnOn') {
    P.ell(cx, cx, r + 1, r + 1, '#07060b'); P.ell(cx, cx, r, r, kind === 'btnOn' ? '#7ad8ee' : '#4a5062');
    P.ell(cx, cx - 1, r - 1, r - 1, kind === 'btnOn' ? '#c8f6ff' : '#6a7186'); P.ell(cx, cx, r - 2, r - 2, kind === 'btnOn' ? '#1e5a6a' : '#141821');
    P.ell(cx, cx + 1, r - 3, r - 3, kind === 'btnOn' ? '#2a7a8e' : '#1c212d');
  } else if (kind === 'ring') {
    P.ell(cx, cx, r + 1, r + 1, '#07060b'); P.ell(cx, cx, r, r, '#4a5062'); P.ell(cx, cx, r - 2, r - 2, '#07060b');
    P.g.globalCompositeOperation = 'destination-out'; P.ell(cx, cx, r - 3, r - 3, '#000');
  } else if (kind === 'knob') {
    P.ell(cx, cx, r + 1, r + 1, '#07060b'); P.ell(cx, cx, r, r, '#8a92a6'); P.ell(cx - 1, cx - 1, r - 2, r - 2, '#c8d0e0'); P.ell(cx, cx, r - 3, r - 3, '#6a7186');
  } else if (kind === 'slot' || kind === 'slotOn') {
    P.ell(cx, cx, r + 1, r + 1, '#07060b'); P.ell(cx, cx, r, r, kind === 'slotOn' ? '#52f2ff' : '#4a5062'); P.ell(cx, cx, r - 2, r - 2, kind === 'slotOn' ? '#0e3a46' : '#10131b');
  }
  P.crisp(); return (CIRC[key] = P.c);
}
function drawCirc(r, kind, x, y, a = 1) { const c = circSprite(r, kind); ctx.globalAlpha = a; ctx.drawImage(c, Math.round(x) - r - 2, Math.round(y) - r - 2); ctx.globalAlpha = 1; }
function drawIcon(id, x, y, dim, sc = 1) { const im = ICON[id + (dim ? '_dim' : '')]; if (!im) return; ctx.drawImage(im, Math.round(x - im.width * sc / 2), Math.round(y - im.height * sc / 2), im.width * sc, im.height * sc); }
function drawBtnIcon(k, x, y, a = 1) {
  ctx.globalAlpha = a;
  if (k === 'joy') { drawCirc(5, 'ring', x, y); rect(x - 1, y - 1, 3, 3, '#c8d0e0'); }
  else { drawCirc(5, 'btn', x, y); txt({ attack: 'A', jump: 'J', dodge: 'D', parry: 'P', skill: 'S' }[k] || '?', x, y - 4, 'g7', '#c8f6ff', 'c'); }
  ctx.globalAlpha = 1;
}

// ============================================================
//  HUD
// ============================================================
const HUD = { hpTrail: 1, faceC: null };
function drawHUD() {
  const p = G.player; if (!p) return;
  const s = G.save;
  // 초상 박스
  metalPanel(3, 3, 26, 26, { acc: 'none' });
  if (!HUD.faceC) { HUD.faceC = mkc(20, 20); HUD.faceC.getContext('2d').drawImage(PORTRAIT_AE, -8, -6); }
  ctx.drawImage(HUD.faceC, 6, 6);
  if (p.inv > 0 && p.st === 'hurt' && G.t % 4 < 2) { ctx.globalAlpha = 0.5; rect(6, 6, 20, 20, '#ff3344'); ctx.globalAlpha = 1; }
  // 체력
  const mh = maxHp(), frac = clamp(p.hp / mh, 0, 1);
  HUD.hpTrail = frac < HUD.hpTrail ? HUD.hpTrail - 0.006 : frac;
  const bx = 31, bw = Math.min(110, W * 0.3) | 0;
  metalPanel(bx, 3, bw + 8, 15, { acc: 'none', c: 2 });
  rect(bx + 4, 7, bw, 7, '#200a10');
  rect(bx + 4, 7, Math.round(bw * HUD.hpTrail), 7, '#f4e8e8');
  const hc = frac < 0.25 ? (G.t % 20 < 10 ? '#ff2a3c' : '#c01828') : '#e8304a';
  rect(bx + 4, 7, Math.round(bw * frac), 7, hc); rect(bx + 4, 7, Math.round(bw * frac), 2, shadeHex(hc, 0.35)); rect(bx + 4, 12, Math.round(bw * frac), 2, shadeHex(hc, -0.35));
  for (let i = 10; i < bw; i += 10) rect(bx + 4 + i, 7, 1, 7, 'rgba(0,0,0,0.45)');
  txt(`${Math.ceil(p.hp)}/${mh}`, bx + bw + 7, 24, 'g7', '#ffc8d0', 'r', '#0c0b12');
  // 레벨·경험치
  rect(bx, 19, bw + 8, 4, '#07060b'); rect(bx + 1, 20, bw + 6, 2, '#0e2a32'); rect(bx + 1, 20, Math.round((bw + 6) * s.exp / expNeed(s.lvl)), 2, '#52f2ff');
  txt(`A.E.  LV ${s.lvl}`, bx + 1, 24, 'g7', '#8ae8ff', 'l', '#0c0b12');
  // 활성 스킬
  let ix = bx + 56;
  for (const sk of SKILLS) {
    const r = G.fx[sk.id] || 0; if (r <= 0) continue;
    rect(ix - 1, 23, 13, 13, '#07060b'); rect(ix, 24, 11, 11, '#0e2a32'); drawIcon(sk.id, ix + 5.5, 29.5, false);
    rect(ix, 34, Math.round(11 * r / (sk.dur * 60)), 1, '#52f2ff'); ix += 14;
  }
  // 시스템 로그
  let ly = 40;
  for (const m of G.sys) {
    const a = m.t < 10 ? m.t / 10 : m.t > 180 ? (220 - m.t) / 40 : 1;
    const col = m.kind === 'warn' ? '#ffb43a' : m.kind === 'good' ? '#7aff9a' : '#a8e8ff';
    const shown = m.text.slice(0, Math.floor(m.t * 1.5));
    ctx.globalAlpha = a * 0.7; rect(3, ly - 1, textW('▸ ' + m.text, 'g9') + 6, 11, '#05070c'); ctx.globalAlpha = 1;
    txt('▸ ' + shown, 6, ly, 'g9', col, 'l', null, a); ly += 12;
  }
  // 보스 바
  if (G.boss && G.boss.fighting) {
    const b = G.boss, x0 = Math.max(bx + bw + 30, W / 2 - 100), x1 = W - 30, w = x1 - x0;
    let fr = b.hp / b.max; if (b.kind === 'bth' && b.conduits.some(c => c.hp > 0)) fr = 1;
    HUD.bossTrail = fr < (HUD.bossTrail ?? 1) ? HUD.bossTrail - 0.004 : fr;
    metalPanel(x0, 3, w, 20, { frame: '#5a2a38', acc: '#ff5a7a', c: 3 });
    txt(b.name, x0 + 6, 5, 'g9', '#ffc8d4', 'l');
    rect(x0 + 5, 15, w - 10, 4, '#200a10');
    rect(x0 + 5, 15, Math.round((w - 10) * HUD.bossTrail), 4, '#f4e8e8');
    rect(x0 + 5, 15, Math.round((w - 10) * fr), 4, '#b040ff'); rect(x0 + 5, 15, Math.round((w - 10) * fr), 1, '#e0a0ff');
    rect(x0 + 5 + Math.round((w - 10) * 0.5), 14, 1, 6, '#ffd24a');
    if (b.kind === 'bth') { const n = b.conduits.filter(c => c.hp > 0).length; if (n) txt(`외부 동력 연결 ${n}/3 · 본체 무적`, x1 - 2, 24, 'g7', '#ffcf6a', 'r', '#0c0b12'); }
  } else HUD.bossTrail = 1;
  // 콤보
  if (G.combo >= 2) {
    const k = clamp(G.comboT / 100, 0, 1), cx = W - 16, cy = 44;
    const wv = bigWidth(G.combo);
    drawBig(G.combo, cx - wv - 2, cy, G.combo >= 20 ? 'o' : G.combo >= 10 ? 'c' : '');
    txt('HIT', cx, cy + 11, 'g7', '#c8f6ff', 'r', '#0c0b12');
    rect(cx - 30, cy + 20, 30, 1, '#1a1c24'); rect(cx - 30, cy + 20, Math.round(30 * k), 1, '#52f2ff');
    const lab = G.combo >= 30 ? 'MASSACRE' : G.combo >= 20 ? 'BRUTAL' : G.combo >= 10 ? 'GREAT' : G.combo >= 5 ? 'GOOD' : '';
    if (lab) txt(lab, cx, cy + 23, 'g7', G.combo >= 20 ? '#ffb43a' : '#8ae8ff', 'r', '#0c0b12');
  }
}

// ============================================================
//  조작계 그리기
// ============================================================
function drawControls() {
  const L = TC.layout;
  const hidden = G.cine || G.state !== 'play';
  // 일시정지
  drawCirc(L.pause.r, 'btn', L.pause.x, L.pause.y, 0.8); drawIcon('pause', L.pause.x, L.pause.y);
  if (hidden) return;
  const a = 0.62;
  // 조이스틱
  if (TC.joy) {
    drawCirc(18, 'ring', TC.joy.bx, TC.joy.by, 0.75);
    const dx = clamp(TC.joy.x - TC.joy.bx, -18, 18), dy = clamp(TC.joy.y - TC.joy.by, -18, 18);
    drawCirc(8, 'knob', TC.joy.bx + dx, TC.joy.by + dy, 0.9);
  } else {
    drawCirc(18, 'ring', 38, H - 36, 0.22);
    txt('◀ ▶', 38, H - 40, 'g7', '#8a92a6', 'c', null, 0.5);
  }
  // 버튼
  for (const k of ['attack', 'jump', 'dodge', 'parry']) {
    const b = L[k], on = Input.down[b.k];
    const hl = G.tipNow && TIPS[G.tipNow.id].btn === k;
    drawCirc(b.r, on ? 'btnOn' : 'btn', b.x, b.y + (on ? 1 : 0), hl ? 1 : a);
    txt(b.label, b.x, b.y - 5 + (on ? 1 : 0), k === 'attack' ? 'g9' : 'g7', on ? '#ffffff' : '#c8d8e8', 'c', null, hl ? 1 : 0.85);
    if (hl) pulseRing(b.x, b.y, b.r);
    if (k === 'dodge' && G.player.dodgeCd > 0) { ctx.globalAlpha = 0.6; rect(b.x - b.r + 2, b.y + b.r - 3, Math.round((b.r * 2 - 4) * G.player.dodgeCd / 30), 1, '#52f2ff'); ctx.globalAlpha = 1; }
  }
  // 스킬 버튼
  const sb = L.skill, any = SKILLS.some(s => unlocked(s.id));
  if (any) {
    const last = G.save.lastSkill && unlocked(G.save.lastSkill) ? SKILL_BY_ID[G.save.lastSkill] : null;
    const held = !!TC.skill;
    drawCirc(sb.r, held ? 'btnOn' : 'btn', sb.x, sb.y, a + 0.1);
    if (last) {
      const cd = G.cds[last.idx] || 0;
      drawIcon(last.id, sb.x, sb.y - 1, cd > 0);
      if (cd > 0) txt(String(Math.ceil(cd / 60)), sb.x, sb.y - 4, 'g7', '#ffffff', 'c', '#0c0b12');
    } else txt('스킬', sb.x, sb.y - 5, 'g7', '#c8d8e8', 'c');
    if (held && !TC.ring) { const k = clamp((performance.now() - TC.skill.t0) / RING_HOLD, 0, 1); ctx.strokeStyle = '#52f2ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sb.x, sb.y, sb.r + 3, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke(); }
    if (G.tipNow && G.tipNow.id === 'ring') pulseRing(sb.x, sb.y, sb.r);
  }
  if (TC.ring) drawRing();
}
function pulseRing(x, y, r) { const k = (G.t % 30) / 30; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffe36a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, r + 2 + k * 8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }

function ringCenter() {
  const sb = TC.layout.skill, R = RING_R;
  return { x: clamp(sb.x, R + 14, W - R - 14), y: clamp(sb.y, R + 16, H - R - 12) };
}
function drawRing() {
  const c = ringCenter(), R = RING_R, sel = ringSel();
  TC.ring.t = Math.min(1, (TC.ring.t || 0) + 0.2);
  const k = easeOut(TC.ring.t), r = R * (0.6 + 0.4 * k);
  ctx.globalAlpha = 0.85 * k; ctx.strokeStyle = '#2a2e3a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#5a6278'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x + 0.5, c.y + 0.5, r + 2, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(c.x + 0.5, c.y + 0.5, r - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  if (sel >= 0) {
    const a = sel * Math.PI / 4, sx = c.x + Math.sin(a) * r, sy = c.y - Math.cos(a) * r;
    ctx.strokeStyle = '#52f2ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c.x + 0.5, c.y + 0.5); ctx.lineTo(sx + 0.5, sy + 0.5); ctx.stroke();
  }
  for (const s of SKILLS) {
    const a = s.ring * Math.PI / 4, sx = c.x + Math.sin(a) * r, sy = c.y - Math.cos(a) * r;
    const un = unlocked(s.id), cd = G.cds[s.idx] || 0, on = sel === s.ring;
    if (on) { ctx.globalCompositeOperation = 'lighter'; glowDot(sx, sy, 16, '#52f2ff', 0.5); ctx.globalCompositeOperation = 'source-over'; }
    drawCirc(on ? 11 : 9, on ? 'slotOn' : 'slot', sx, sy, k);
    if (!un) drawIcon('lock', sx, sy, true);
    else { drawIcon(s.id, sx, sy, cd > 0); if (cd > 0) txt(String(Math.ceil(cd / 60)), sx, sy + 3, 'g7', '#ffffff', 'c', '#0c0b12'); }
  }
  // 손가락 노브
  if (TC.skill) { const dx = clamp(TC.skill.x - TC.skill.x0, -R, R), dy = clamp(TC.skill.y - TC.skill.y0, -R, R); drawCirc(7, 'knob', c.x + dx * 0.6, c.y + dy * 0.6, 0.9); }
  // 정보판
  const s = sel >= 0 ? SKILLS.find(q => q.ring === sel) : null;
  const pw = 128, px = clamp(c.x - pw / 2, 4, W - pw - 4), py = clamp(c.y - R - 46, 26, H - 40);
  metalPanel(px, py, pw, 30, { acc: '#52f2ff' });
  if (s) {
    const un = unlocked(s.id), cd = G.cds[s.idx] || 0;
    txt(un ? s.name : '미해금', px + pw / 2, py + 4, 'g9', un ? (cd > 0 ? '#8a92a6' : '#c8f6ff') : '#5a6274', 'c');
    txt(un ? (cd > 0 ? `재사용 대기 ${Math.ceil(cd / 60)}초` : s.desc) : '데이터 칩을 찾아라', px + pw / 2, py + 16, 'g7', '#a8b8c8', 'c');
  } else { txt('방향으로 당겨 선택', px + pw / 2, py + 6, 'g9', '#a8b8c8', 'c'); txt('가운데서 놓으면 취소', px + pw / 2, py + 18, 'g7', '#6a7488', 'c'); }
}
function onRingOpen() { }
function onRingClose() { }

// ============================================================
//  배너 · 컷인 · 튜토리얼
// ============================================================
function bannerDur(b) { return { mission: 230, warning: 130, plate: 150, destroyed: 170, wave: 70, cleared: 60, chip: 260, seal: 200, levelup: 130, cutin: 46 }[b.kind] || 120; }
function letterbox(k) { if (k <= 0) return; const h = Math.round(20 * easeOut(k)); rect(0, 0, W, h, '#000'); rect(0, H - h, W, h, '#000'); }
function hazard(y, h, off, a) {
  ctx.globalAlpha = a; rect(0, y, W, h, '#1a1206');
  ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip(); ctx.fillStyle = '#e0a020';
  for (let x = -h * 2 + (off % (h * 2)); x < W + h; x += h * 2) { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + h, y); ctx.lineTo(x + h * 1.6, y); ctx.lineTo(x + h * 0.6, y + h); ctx.fill(); }
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawBanners() {
  for (const b of G.banners) {
    const t = b.t, D = bannerDur(b), fin = Math.min(1, t / 12), fout = Math.min(1, (D - t) / 14), a = Math.min(fin, fout);
    switch (b.kind) {
      case 'mission': {
        const cy = H / 2 - 18;
        ctx.globalAlpha = a * 0.75; rect(0, cy - 6, W, 44, '#05070c'); ctx.globalAlpha = a;
        rect(0, cy - 6, W, 1, '#52f2ff'); rect(0, cy + 37, W, 1, '#52f2ff');
        const sw = Math.min(1, t / 30);
        rect(W / 2 - 80 * sw, cy - 6, 160 * sw, 1, '#ffffff');
        txtS(`MISSION ${String(b.a).padStart(2, '0')}`, W / 2, cy - 2, 'g9', '#52f2ff', 1, 'c');
        txtS(b.b, W / 2, cy + 8, 'g11b', '#ffffff', 2, 'c', '#05070c', a);
        const kx = W / 2 + textW(b.b, 'g11b') + 8;
        if (kx + textW(`[ ${b.c} ]`, 'g9') < W - 4) txt(`[ ${b.c} ]`, kx, cy + 18, 'g9', '#ffd24a', 'l');
        else txt(`[ ${b.c} ]`, W / 2, cy + 40, 'g9', '#ffd24a', 'c', '#05070c');
        ctx.globalAlpha = 1; break;
      }
      case 'warning': {
        const k = Math.min(1, t / 10) * fout;
        hazard(24, 9, t * 2, k); hazard(H - 33, 9, -t * 2, k);
        if (Math.floor(t / 8) % 2 || t > 60) { ctx.globalAlpha = k; txtS(b.a, W / 2, H / 2 - 22, 'g11b', '#ff3a4a', 3, 'c', '#200008'); }
        ctx.globalAlpha = k; txt(b.b, W / 2, H / 2 + 14, 'g9', '#ffb0b8', 'c', '#0c0b12'); ctx.globalAlpha = 1;
        if (t % 30 === 0) sfx('alarm');
        break;
      }
      case 'plate': {
        const sl = easeOut(Math.min(1, t / 16)), x = W - (W * 0.62) * sl, y = H / 2 - 22;
        ctx.globalAlpha = fout;
        metalPanel(x, y, W * 0.62 + 10, 44, { frame: '#5a2a38', acc: '#ff5a7a', c: 4 });
        txt('TARGET', x + 8, y + 5, 'g7', '#ff8a9a'); txt(b.b, x + 46, y + 5, 'g7', '#c8a8b0');
        const big = textW(b.a, 'g11b') * 2 < W * 0.62 - 20;
        txtS(b.a, x + 8, y + (big ? 15 : 20), 'g11b', '#ffffff', big ? 2 : 1, 'l', '#05070c', fout);
        for (let i = 0; i < 5; i++) rect(x + W * 0.62 - 50 + i * 8, y + 6, 6, 4, i < b.c ? '#ff3a4a' : '#3a1a22');
        ctx.globalAlpha = 1; break;
      }
      case 'destroyed': {
        ctx.globalAlpha = a; rect(0, H / 2 - 20, W, 42, 'rgba(5,7,12,0.8)'); rect(0, H / 2 - 20, W, 1, '#ffd24a'); rect(0, H / 2 + 21, W, 1, '#ffd24a');
        const sw = Math.min(1, t / 20); rect(W / 2 - W * 0.4 * sw, H / 2 - 20, W * 0.8 * sw, 1, '#ffffff');
        txtS('TARGET DESTROYED', W / 2, H / 2 - 16, 'g11b', '#ffd24a', 2, 'c', '#05070c', a);
        txt(b.a + ' 격파', W / 2, H / 2 + 9, 'g9', '#ffffff', 'c', '#05070c'); ctx.globalAlpha = 1; break;
      }
      case 'wave': txt(`WAVE ${b.a}/${b.b}`, W / 2, 34, 'g11b', '#ffb43a', 'c', '#0c0b12', a); break;
      case 'cleared': txt('CLEAR', W / 2, 34, 'g11b', '#7aff9a', 'c', '#0c0b12', a); break;
      case 'levelup': txt(`SYSTEM UPGRADE · LV ${b.a}`, W / 2, 50, 'g9', '#7aff9a', 'c', '#0c0b12', a); break;
      case 'cutin': {
        const k = t < 8 ? t / 8 : 1, y = 58, hh = 26;
        ctx.globalAlpha = Math.min(1, (46 - t) / 10) * 0.9;
        const x0 = -W + W * easeOut(k);
        rect(x0, y, W, hh, '#06101a'); rect(x0, y, W, 1, '#52f2ff'); rect(x0, y + hh - 1, W, 1, '#52f2ff');
        ctx.save(); ctx.beginPath(); ctx.rect(x0 + 10, y + 1, 70, hh - 2); ctx.clip(); ctx.drawImage(PORTRAIT_AE, x0 + 10, y - 26, 64, 64); ctx.restore();
        txtS(b.a, x0 + 90, y + 7, 'g11b', '#c8f6ff', 1, 'l', '#05070c');
        txt('MODULE ACTIVE', x0 + W - 8, y + 9, 'g7', '#52f2ff', 'r');
        ctx.globalAlpha = 1; break;
      }
      case 'chip': {
        const s = SKILL_BY_ID[b.a], k = easeOut(Math.min(1, t / 14));
        const pw = 200, ph = 74, px = W / 2 - pw / 2, py = H / 2 - ph / 2 - 6;
        ctx.globalAlpha = fout; metalPanel(px, py + (1 - k) * 10, pw, ph, { acc: '#52f2ff', c: 4 });
        txt(b.b ? 'LIMITER RELEASE' : 'DATA CHIP ACQUIRED', W / 2, py + 6, 'g9', '#52f2ff', 'c');
        rect(px + 12, py + 22, 34, 34, '#07060b'); rect(px + 13, py + 23, 32, 32, '#0e2a32');
        drawIcon(s.id, px + 29, py + 39, false, 2);
        txtS(s.name, px + 54, py + 22, 'g11b', '#ffffff', 1, 'l');
        txt(s.desc, px + 54, py + 37, 'g7', '#a8c8d8');
        txt(`스킬 고리 ${RING_DIR[s.ring]} 방향`, px + 54, py + 48, 'g7', '#ffd24a');
        ctx.globalAlpha = 1; break;
      }
      case 'seal': {
        ctx.globalAlpha = a; rect(0, 30, W, 30, 'rgba(0,20,30,0.7)');
        const lines = ['> LIMITER ... RELEASE', '> 봉인 모듈 해제', `> ${b.a} — 활성`];
        lines.forEach((l, i) => txt(l.slice(0, Math.max(0, Math.floor((t - i * 20) * 0.8))), 10, 32 + i * 9, 'g7', '#52f2ff'));
        ctx.globalAlpha = 1; break;
      }
      default: { // PHASE 2 / CORE EXPOSED 등
        ctx.globalAlpha = a; rect(0, H / 2 - 30, W, 22, 'rgba(5,7,12,0.75)');
        txtS(b.kind, W / 2, H / 2 - 28, 'g11b', b.b || '#ff5a7a', 1, 'c', '#05070c', a);
        txt(b.a, W / 2, H / 2 - 16, 'g7', '#ffffff', 'c'); ctx.globalAlpha = 1;
      }
    }
  }
}
function drawTip() {
  const tp = G.tipNow; if (!tp) return;
  const T = TIPS[tp.id], a = Math.min(1, tp.t / 8);
  const w = Math.max(textW(T.text, 'g11b'), textW(T.sub, 'g7')) + 24, x = W / 2 - w / 2, y = 52;
  ctx.globalAlpha = a; metalPanel(x, y, w, 32, { frame: '#5a4a1a', acc: '#ffd24a' });
  txt(T.text, W / 2, y + 5, 'g11b', '#ffe36a', 'c'); txt(T.sub, W / 2, y + 19, 'g7', '#e8e0c8', 'c'); ctx.globalAlpha = 1;
}

// ============================================================
//  대사
// ============================================================
const D = { lines: [], i: 0, cb: null, shown: 0, full: '', wrapped: [] };
function playDialog(id, cb) {
  G.seen.add(id);
  const lines = (DIALOGUE[id] || []).filter(l => l && typeof l.text === 'string' && l.text.trim() !== '');
  if (!lines.length) { sysMsg(`[대사 칸: ${id}]`, 'info'); cb && cb(); return; }
  D.lines = lines; D.i = 0; D.cb = cb; G.state = 'dialog'; releaseAll(); showLine();
}
function playDialogs(ids, cb) {
  const list = ids.slice();
  const next = () => { if (!list.length) { cb && cb(); return; } playDialog(list.shift(), next); };
  next();
}
function showLine() { const l = D.lines[D.i]; D.full = l.text; D.shown = 0; D.who = l.who || ''; D.wrapped = wrapText(l.text, 'g11', dialogTextW()); }
function dialogTextW() { return W - 24 - (isAE(D.who) ? 40 : 0) - 16; }
const isAE = w => /A\.?E/i.test(w || '');
function advanceDialog() {
  if (D.shown < D.full.length) { D.shown = D.full.length; return; }
  D.i++; sfx('ui');
  if (D.i < D.lines.length) { showLine(); return; }
  G.state = 'play';
  const cb = D.cb; D.cb = null; cb && cb();
}
function dialogStep() {
  if (D.shown < D.full.length) { const prev = Math.floor(D.shown); D.shown += 0.7; if (Math.floor(D.shown) > prev && G.t % 3 === 0) sfx('type'); }
  if (Input.pressed.ok || Input.pressed.attack || Input.pressed.jump) advanceDialog();
}
function drawDialog() {
  const x = 8, h = 52, y = H - h - 6, w = W - 16, ae = isAE(D.who);
  metalPanel(x, y, w, h, { acc: '#52f2ff', c: 4 });
  if (D.who) { const nw = textW(D.who, 'g9') + 14; metalPanel(x + 8, y - 12, nw, 15, { c: 2, acc: 'none', frame: '#2a5a6a' }); txt(D.who, x + 15, y - 9, 'g9', '#c8f6ff'); }
  let tx = x + 10;
  if (ae) { rect(x + 7, y + 8, 34, 34, '#07060b'); ctx.drawImage(PORTRAIT_AE, x + 8, y + 9); tx += 40; }
  let left = Math.floor(D.shown);
  D.wrapped.slice(0, 3).forEach((ln, i) => { const s = ln.slice(0, Math.max(0, left)); left -= ln.length; txt(s, tx, y + 9 + i * 13, 'g11', '#f0f4f8'); });
  if (D.shown >= D.full.length && Math.floor(G.t / 20) % 2) txt('▼', x + w - 12, y + h - 14, 'g9', '#52f2ff');
}

// ============================================================
//  메뉴 (캔버스)
// ============================================================
G.menu = null; G.menuT = 0; G.uiBtns = []; G.menuSel = 0;
const TITLE = { wd: null, x: 0, logo: null };
function makeLogo() {
  const t = pxText('바더유니버스', 'g11b', '#ffffff');
  const c = mkc(t.width, t.height), g = c.getContext('2d');
  g.drawImage(t, 0, 0); g.globalCompositeOperation = 'source-in';
  const gr = g.createLinearGradient(0, 0, 0, t.height); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#c8d4e8'); gr.addColorStop(0.55, '#6a7a98'); gr.addColorStop(1, '#a8b8d0');
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  return withOutline(withOutline(c, '#0c0b12', true), '#52f2ff');
}
function renderTitleBG() {
  if (!TITLE.wd) TITLE.wd = buildWorld({ bg: 'alley', len: 1700, dark: 0.5 });
  TITLE.x = (TITLE.x + 0.12) % 1150;
  drawWorldBack(TITLE.wd, Math.round(TITLE.x), OY);
  ctx.fillStyle = 'rgba(3,2,8,0.45)'; ctx.fillRect(0, 0, W, H);
  drawRain(TITLE.wd, TITLE.x, OY);
  const g = ctx.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 주인공 실루엣 (크게)
  const f = AE.idle[Math.floor(G.t / 40) % 2];
  ctx.save(); ctx.translate(Math.round(W * 0.76), GROUND + OY); ctx.scale(-3, 3); ctx.drawImage(f.c, -f.ax, -f.ay); ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; glowDot(W * 0.76 - 10, GROUND + OY - 34, 30, '#52f2ff', 0.18); ctx.globalCompositeOperation = 'source-over';
}
function btn(x, y, w, h, label, act, o = {}) { G.uiBtns.push({ x, y, w, h, act, lock: o.lock }); const sel = G.uiBtns.length - 1 === G.menuSel;
  metalPanel(x, y, w, h, { frame: o.lock ? '#2a2d36' : sel ? '#3a6a7a' : '#3d4252', acc: o.lock ? 'none' : sel ? '#52f2ff' : '#2a6a7a', c: 3 });
  txt(label, x + (o.center ? w / 2 : 10), y + (h - 12) / 2, o.font || 'g11', o.lock ? '#4a5060' : '#e8f4ff', o.center ? 'c' : 'l');
  if (o.sub) txt(o.sub, x + w - 8, y + (h - 8) / 2, 'g7', o.lock ? '#3a4050' : '#8ab8c8', 'r');
}
function stageLabel(st) { return `${st.no}. ${st.title} [${st.key}]`; }
function drawMenu() {
  G.uiBtns = []; G.menuT++;
  const s = G.save, m = G.menu;
  if (m === 'title') {
    if (!TITLE.logo) TITLE.logo = makeLogo();
    const lx = W * 0.36;
    txt('PROJECT Y.H.W.H.', lx, 26, 'g9', '#52f2ff', 'c');
    ctx.drawImage(TITLE.logo, Math.round(lx - TITLE.logo.width * 1.5), 36, TITLE.logo.width * 3, TITLE.logo.height * 3);
    txt('(임시 제목)', lx, 90, 'g7', '#8a92a6', 'c');
    const bw = 170, bx = lx - bw / 2; let y = 102;
    const contStage = Math.min(s.cleared, STAGES.length - 1);
    btn(bx, y, bw, 18, s.cleared > 0 ? '이어하기' : '새로 시작', () => go(contStage), { sub: s.cleared > 0 ? `STAGE ${contStage + 1}` : '' }); y += 21;
    btn(bx, y, bw, 18, '스테이지 선택', () => { G.menu = 'select'; G.menuSel = 0; }); y += 21;
    btn(bx, y, bw, 18, '설정', () => { G.menu = 'settings'; G.menuSel = 0; G.menuFrom = 'title'; });
    txt(`LV ${s.lvl} · 데이터 칩 ${s.chips.length}/8`, lx, y + 24, 'g7', '#8a92a6', 'c');
  } else if (m === 'select') {
    metalPanel(W / 2 - 140, 14, 280, H - 28, { c: 5 });
    txt('MISSION SELECT', W / 2, 22, 'g9', '#52f2ff', 'c');
    STAGES.forEach((st, i) => {
      const ok = s.dev || i <= s.cleared, y = 38 + i * 26;
      const fr = (s.frags[st.no] || []).length, ft = fragTotal(st.no), rk = s.best[st.no];
      btn(W / 2 - 128, y, 256, 22, (ok ? '' : '■ ') + stageLabel(st), ok ? () => go(i) : null, { lock: !ok, sub: ok ? `${rk ? '랭크 ' + rk + ' · ' : ''}조각 ${fr}/${ft}` : '잠김' });
    });
    btn(W / 2 - 128, H - 38, 80, 16, '← 뒤로', () => { G.menu = 'title'; G.menuSel = 0; }, { center: true, font: 'g9' });
  } else if (m === 'pause') {
    ctx.fillStyle = 'rgba(3,4,8,0.6)'; ctx.fillRect(0, 0, W, H);
    metalPanel(W / 2 - 110, 14, 220, H - 28, { c: 5 });
    txt('PAUSE', W / 2, 22, 'g11b', '#52f2ff', 'c');
    let y = 40;
    btn(W / 2 - 90, y, 180, 18, '계속하기', resume, { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '체크포인트부터', () => { G.menu = null; retry(); }, { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '스테이지 처음부터', () => go(G.stageIdx), { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '설정', () => { G.menu = 'settings'; G.menuFrom = 'pause'; G.menuSel = 0; }, { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '타이틀로', toTitle, { center: true });
    txt('조이스틱 이동 · 공격 3연타 · 공중 ▼+공격 = 내려찍기 · 발판 ▼+점프 = 내려가기', W / 2, H - 26, 'g7', '#8a92a6', 'c');
  } else if (m === 'settings') {
    ctx.fillStyle = 'rgba(3,4,8,0.6)'; ctx.fillRect(0, 0, W, H);
    metalPanel(W / 2 - 110, 20, 220, 142, { c: 5 });
    txt('SETTINGS', W / 2, 28, 'g11b', '#52f2ff', 'c');
    let y = 44;
    btn(W / 2 - 90, y, 180, 18, '배경음악', () => { s.bgm = !s.bgm; writeSave(); if (s.bgm) { BGM.song = null; playBGM(BGM.want || 'title'); } else stopBGM(); }, { sub: s.bgm ? 'ON' : 'OFF' }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '효과음', () => { s.sfx = !s.sfx; writeSave(); }, { sub: s.sfx ? 'ON' : 'OFF' }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '임팩트 프레임', () => { s.flashFx = !s.flashFx; writeSave(); }, { sub: s.flashFx !== false ? 'ON' : 'OFF (번쩍임 끄기)' }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '개발자 모드', () => { s.dev = !s.dev; writeSave(); }, { sub: s.dev ? 'ON · 전부 해금' : 'OFF' }); y += 21;
    btn(W / 2 - 90, y, 86, 16, '← 뒤로', () => { G.menu = G.menuFrom || 'title'; G.menuSel = 0; }, { center: true, font: 'g9' });
    btn(W / 2 + 4, y, 86, 16, '세이브 초기화', () => { if (confirm('레벨·칩·진행도를 초기화할까요?')) { G.save = Object.assign(loadSave(), { cleared: 0, lvl: 1, exp: 0, chips: [], best: {}, frags: {}, tips: {}, lastSkill: null }); writeSave(); } }, { center: true, font: 'g9' });
  } else if (m === 'over') {
    ctx.fillStyle = 'rgba(20,0,4,0.55)'; ctx.fillRect(0, 0, W, H);
    if (G.menuT % 40 < 30) txtS('SYSTEM DOWN', W / 2, 40, 'g11b', '#ff3a4a', 3, 'c', '#200008');
    txt('A.E. 기능 정지 — 재기동 대기', W / 2, 82, 'g9', '#ffb0b8', 'c');
    let y = 98;
    btn(W / 2 - 90, y, 180, 18, '체크포인트부터 재기동', () => { G.menu = null; retry(); }, { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '스테이지 처음부터', () => go(G.stageIdx), { center: true }); y += 21;
    btn(W / 2 - 90, y, 180, 18, '타이틀로', toTitle, { center: true });
  } else if (m === 'clear') {
    ctx.fillStyle = 'rgba(3,4,8,0.55)'; ctx.fillRect(0, 0, W, H);
    const st = G.stats, k = Math.min(1, G.menuT / 30);
    metalPanel(W / 2 - 140, 12, 280, H - 24, { c: 5, acc: '#ffd24a' });
    txt('MISSION COMPLETE', W / 2, 20, 'g11b', '#ffd24a', 'c');
    txt(stageLabel(G.stage), W / 2, 36, 'g9', '#ffffff', 'c');
    const rows = [['클리어 시간', fmtTime(st.time)], ['받은 피해', st.dmg], ['최대 콤보', st.maxCombo], ['패링 성공', st.parries], ['다운', st.deaths], ['데이터 조각', `${(G.save.frags[G.stage.no] || []).length}/${fragTotal(G.stage.no)}`]];
    rows.forEach(([a, b], i) => { if (G.menuT > 10 + i * 8) { txt(a, W / 2 - 110, 52 + i * 12, 'g9', '#a8b8c8'); txt(String(b), W / 2 + 20, 52 + i * 12, 'g9', '#ffffff', 'r'); } });
    if (G.menuT > 70) { const rc = { S: '#ffd24a', A: '#7aff9a', B: '#52f2ff', C: '#a8b8c8' }[st.rank]; txt('RANK', W / 2 + 76, 52, 'g9', '#a8b8c8', 'c'); txtS(st.rank, W / 2 + 76, 64, 'g11b', rc, 4, 'c', '#05070c'); }
    const no = G.stage.no; let y = H - 44;
    if (no < STAGES.length) btn(W / 2 - 120, y, 240, 18, `▶ 다음: ${stageLabel(STAGES[no])}`, () => go(no), { center: true });
    else txt('4스테이지까지 구현 완료 — 5스테이지 [경이]는 기획 중', W / 2, y + 4, 'g9', '#ffd24a', 'c');
    btn(W / 2 - 50, H - 24, 100, 14, '타이틀로', toTitle, { center: true, font: 'g9' });
  }
}
function fmtTime(f) { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function go(i) { G.menu = null; G.state = 'play'; startStage(i); }
function resume() { G.menu = null; G.state = 'play'; }
function toTitle() { G.menu = 'title'; G.state = 'menu'; G.sec = null; G.menuSel = 0; playBGM('title'); }
function pauseGame() { if (G.state !== 'play') return; releaseAll(); G.state = 'pause'; G.menu = 'pause'; G.menuSel = 0; sfx('ui'); }
function uiTap(x, y) {
  if (G.state === 'dialog') { advanceDialog(); return; }
  if (G.state === 'play') return;
  for (const b of G.uiBtns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { if (b.act && !b.lock) { sfx('uiok'); b.act(); } return; }
}
function onKeyUI(code) {
  if (!G.menu) return;
  const n = G.uiBtns.length;
  if (code === 'ArrowDown' || code === 'KeyS') { G.menuSel = (G.menuSel + 1) % Math.max(1, n); sfx('ui'); }
  else if (code === 'ArrowUp' || code === 'KeyW') { G.menuSel = (G.menuSel - 1 + n) % Math.max(1, n); sfx('ui'); }
  else if (code === 'Enter' || code === 'KeyZ') { const b = G.uiBtns[G.menuSel]; if (b && b.act && !b.lock) { sfx('uiok'); b.act(); } }
  else if (code === 'Escape' && G.menu === 'pause') resume();
}
window.onBackPressed = () => {
  if (G.state === 'play') { pauseGame(); return true; }
  if (G.state === 'pause') { if (G.menu === 'settings') G.menu = 'pause'; else resume(); return true; }
  if (G.menu === 'select' || G.menu === 'settings') { G.menu = G.menuFrom === 'pause' ? 'pause' : 'title'; return true; }
  return false;
};
function onResize() { layoutControls(); HUD.faceC = null; }

// ============================================================
//  메인 루프
// ============================================================
let lastT = performance.now(), acc = 0;
const STEP = 1000 / 60;
function frame(now) {
  acc += Math.min(100, now - lastT); lastT = now;
  let n = 0;
  while (acc >= STEP && n < 4) { step(); acc -= STEP; n++; }
  if (n >= 4) acc = 0;
  try { draw(); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function step() {
  if (G.state === 'play') update();
  else if (G.state === 'dialog') { dialogStep(); G.t++; for (const s of G.sys) s.t++; }
  else { G.t++; }
  clearPressed();
}
function draw() {
  if (G.state === 'boot') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); txt('LOADING', W / 2, H / 2 - 6, 'g9', '#52f2ff', 'c'); return; }
  if (G.menu === 'title' || G.menu === 'select' || ((G.menu === 'settings') && G.menuFrom !== 'pause')) renderTitleBG();
  else render();
  if (G.sec && G.menu !== 'title' && G.menu !== 'select' && !(G.menu === 'settings' && G.menuFrom !== 'pause')) {
    letterbox(G.lbox);
    if (G.state !== 'clear') { if (!G.cine) drawHUD(); drawBanners(); drawTip(); }
    if (G.state === 'dialog') drawDialog();
    if (G.state === 'play' || G.state === 'dialog') drawControls();
  }
  if (G.menu) drawMenu();
}

// ---------- 부팅 ----------
async function boot() {
  fit(); layoutControls();
  requestAnimationFrame(frame);
  await loadFonts();
  buildArt(); buildBossArt();
  G.state = 'menu'; G.menu = 'title';
  playBGM('title');
}
boot();
