'use strict';
// ============================================================
//  보스 4종 + 보스 공격(위험 지대)
// ============================================================
const bk = () => G.fx.slow > 0 ? 0.35 : 1;          // 시간 감속
const bmk = () => G.fx.transcend > 0 ? 0.5 : 1;     // 이동 억제

// ---------- 위험 지대 ----------
//  wave: 바닥 충격파 / strike: 낙뢰(예고 후) / beam: 기둥 빔 / hbeam: 가로 레이저 / sweep: 휩쓸기 / debris: 낙석
function addHaz(h) { G.haz.push(Object.assign({ t: 0, done: false }, h)); }
function updHaz() {
  const k = bk();
  for (const h of G.haz) {
    h.t += k;
    if (h.type === 'wave') {
      h.x += h.dir * h.spd * k;
      const [L, R] = bounds(); if (h.x < L - 10 || h.x > R + 10) h.done = true;
      if (!h.hit && enemyStrike({ x: h.x - 4, y: GROUND - h.h, w: 8, h: h.h }, h.dmg, h.x - h.dir * 10, h.src, { special: true }) !== 'miss') h.hit = true;
      if (G.t % 3 === 0) G.parts.push({ type: 'p', x: h.x + rnd(-3, 3), y: GROUND - rnd(0, h.h), vx: 0, vy: -0.6, t: 10, c: h.c || '#c070ff', g: 0 });
    } else if (h.type === 'strike' || h.type === 'beam') {
      if (h.follow && h.t < h.warn - (h.lock || 0)) h.x = lerp(h.x, G.player.x, 0.08);
      if (h.t >= h.warn && h.t < h.warn + h.act) {
        if (!h.fired) { h.fired = true; sfx(h.type === 'beam' ? 'laser' : 'zap'); G.cam.shake = Math.max(G.cam.shake, 3); }
        if (!h.hit && enemyStrike({ x: h.x - h.w / 2, y: 0, w: h.w, h: GROUND }, h.dmg, h.x, h.src, { special: true }) !== 'miss') h.hit = true;
      }
      if (h.t >= h.warn + h.act) h.done = true;
    } else if (h.type === 'hbeam') {
      if (h.t >= h.warn && h.t < h.warn + h.act) {
        if (!h.fired) { h.fired = true; sfx('laser'); }
        if (!h.hit && enemyStrike({ x: h.x1, y: h.y - h.hh / 2, w: h.x2 - h.x1, h: h.hh }, h.dmg, h.x2, h.src, { special: true }) !== 'miss') h.hit = true;
      }
      if (h.t >= h.warn + h.act) h.done = true;
    } else if (h.type === 'sweep') {
      if (h.t >= h.warn) {
        const p = clamp((h.t - h.warn) / h.dur, 0, 1);
        h.x = lerp(h.x1, h.x2, p);
        if (!h.hit && enemyStrike({ x: h.x - 8, y: h.y - 5, w: 16, h: 10 }, h.dmg, h.x1, h.src, { special: false }) !== 'miss') h.hit = true;
        if (p >= 1) h.done = true;
      }
    } else if (h.type === 'debris') {
      if (h.t >= h.warn) {
        h.y += 4 * k;
        if (!h.hit && enemyStrike({ x: h.x - 5, y: h.y - 5, w: 10, h: 10 }, h.dmg, h.x, null, { unparryable: true }) !== 'miss') h.hit = true;
        if (h.y >= GROUND) { h.done = true; dust(h.x, GROUND, 8); sfx('hit'); }
      }
    }
  }
  G.haz = G.haz.filter(h => !h.done);
}
function drawHaz() {
  for (const h of G.haz) {
    const blink = Math.floor(G.t / 4) % 2;
    if (h.type === 'wave') {
      ctx.globalCompositeOperation = 'lighter'; glow(h.x, GROUND - h.h / 2, h.h + 4, 'rgba(192,112,255,A)', 0.5); ctx.globalCompositeOperation = 'source-over';
      rect(h.x - 3, GROUND - h.h, 6, h.h, '#e0b0ff'); rect(h.x - 1, GROUND - h.h - 3, 2, 3, '#fff');
    } else if (h.type === 'strike' || h.type === 'beam') {
      const c = h.c || (h.type === 'beam' ? '#ff3344' : '#c070ff');
      if (h.t < h.warn) {
        ctx.globalAlpha = 0.3 + 0.3 * blink; rect(h.x - h.w / 2, GROUND - 2, h.w, 2, c);
        rect(h.x, 0, 1, GROUND, c); ctx.globalAlpha = 1;
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = hexA(c, 0.5); ctx.fillRect(h.x - h.w / 2 - 3, 0, h.w + 6, GROUND);
        ctx.fillStyle = hexA('#ffffff', 0.8); ctx.fillRect(h.x - h.w / 4, 0, h.w / 2, GROUND);
        ctx.globalCompositeOperation = 'source-over';
        if (h.type === 'strike') bolt(h.x, 0, h.x, GROUND, '#fff', 8, 5);
      }
    } else if (h.type === 'hbeam') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.35 + 0.3 * blink; rect(h.x1, h.y, h.x2 - h.x1, 1, '#ff3344'); ctx.globalAlpha = 1; }
      else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,60,80,0.55)'; ctx.fillRect(h.x1, h.y - h.hh / 2 - 2, h.x2 - h.x1, h.hh + 4);
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(h.x1, h.y - 1, h.x2 - h.x1, 3);
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (h.type === 'sweep') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.25 + 0.3 * blink; rect(Math.min(h.x1, h.x2), h.y, Math.abs(h.x2 - h.x1), 1, '#ff6a7a'); ctx.globalAlpha = 1; }
    } else if (h.type === 'debris') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.5 * blink + 0.2; rect(h.x - 5, GROUND - 1, 10, 1, '#ff9a4a'); ctx.globalAlpha = 1; }
      else { rect(h.x - 5, h.y - 5, 10, 10, '#4a3e3a'); rect(h.x - 5, h.y - 5, 10, 2, '#7a6e68'); rect(h.x - 2, h.y - 1, 3, 2, '#2a2220'); }
    }
  }
}

// ---------- 공통 ----------
function bossBase(o) {
  return Object.assign({ boss: true, alive: true, flash: 0, st: 'idle', t: 60, face: -1, y: GROUND, phase: 1, anim: 0 }, o);
}
function bossDamage(b, dmg) {
  b.hp -= dmg; b.flash = 3;
  if (b.hp <= b.max / 2 && b.phase === 1) { b.phase = 2; toast(b.name + ' — 폭주'); G.flash = 6; G.flashC = '#c070ff'; G.cam.shake = 6; b.onPhase && b.onPhase(); }
  if (b.hp <= 0) { b.hp = 0; b.alive = false; }
}

// ============================================================
//  1. 거대 치안유지 로봇 (128)
// ============================================================
function makeGiantCop(l) {
  const b = bossBase({ name: '거대 치안유지 로봇', kind: 'giantCop', x: l + 240, hp: 820, max: 820, l, r: l + W, vx: 0, summoned: false });
  b.hurtboxes = () => [{ id: 'body', x: b.x - 34, y: GROUND - 116, w: 68, h: 116 }];
  b.hit = (part, dmg) => { const m = (b.st === 'stuck' || b.st === 'stagger' || b.st === 'cstun') ? 1.5 : 1; bossDamage(b, dmg * m); return 'ok'; };
  b.onParry = () => { if (b.st === 'slam' || b.st === 'charge') { b.st = 'stagger'; b.t = 90; b.vx = 0; toast('경직!'); } };
  b.lights = () => [{ x: b.x - b.face * 4, y: GROUND - 100, r: 70, c: '#c070ff', a: 0.25, flicker: true }];
  b.update = () => {
    const k = bk(), mk = bmk(), p = target(); b.anim++;
    if (b.flash > 0) b.flash--;
    const dx = p.x - b.x, adx = Math.abs(dx);
    b.t -= k;
    const sp = b.phase === 2 ? 0.75 : 1;
    switch (b.st) {
      case 'idle':
        b.face = Math.sign(dx) || b.face;
        b.vx = adx > 80 ? b.face * 0.5 * mk : 0;
        if (b.t <= 0) {
          if (b.phase === 2 && !b.summoned) { b.summoned = true; b.st = 'summon'; b.t = 50; break; }
          const r = Math.random();
          if (adx < 110 && r < 0.55) { b.st = 'slamWind'; b.t = 48 * sp; }
          else if (r < 0.8) { b.st = 'chargeWind'; b.t = 42 * sp; }
          else { b.st = 'rainWind'; b.t = 34; }
          b.vx = 0;
        }
        break;
      case 'slamWind':
        if (b.t <= 0) { b.st = 'slam'; b.t = 8; b.struck = false; }
        break;
      case 'slam': {
        const sx = b.x + b.face * 34;
        if (!b.struck) {
          const box = b.face > 0 ? { x: sx, y: GROUND - 34, w: 64, h: 34 } : { x: sx - 64, y: GROUND - 34, w: 64, h: 34 };
          enemyStrike(box, 18, b.x, b);
          b.struck = true;
          G.cam.shake = 7; sfx('slam'); dust(sx + b.face * 40, GROUND, 18);
          addHaz({ type: 'wave', x: sx + b.face * 50, dir: 1, spd: 2.6, h: 10, dmg: 12, src: b });
          addHaz({ type: 'wave', x: sx + b.face * 50, dir: -1, spd: 2.6, h: 10, dmg: 12, src: b });
        }
        if (b.t <= 0 && b.st === 'slam') { b.st = 'stuck'; b.t = 70 * sp; }
        break;
      }
      case 'stuck': if (b.t <= 0) { b.st = 'idle'; b.t = 50 * sp; } break;
      case 'chargeWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) { b.st = 'charge'; b.hitP = false; } break;
      case 'charge': {
        b.vx = b.face * 4 * mk;
        if (!b.hitP && enemyStrike({ x: b.x - 34, y: GROUND - 90, w: 68, h: 90 }, 16, b.x, b) !== 'miss') b.hitP = true;
        if (G.t % 2 === 0) dust(b.x - b.face * 30, GROUND, 2);
        if ((b.face > 0 && b.x + 40 >= b.r - 2) || (b.face < 0 && b.x - 40 <= b.l + 2)) { b.st = 'cstun'; b.t = 55 * sp; b.vx = 0; G.cam.shake = 8; sfx('boom'); }
        break;
      }
      case 'cstun': if (b.t <= 0) { b.st = 'idle'; b.t = 40; } break;
      case 'rainWind':
        if (b.t <= 0) {
          const n = b.phase === 2 ? 7 : 5;
          for (let i = 0; i < n; i++) addHaz({ type: 'strike', x: i === 0 ? G.player.x : rnd(b.l + 10, b.r - 10), w: 12, warn: 46 + i * 6, act: 6, dmg: 12, src: b });
          b.st = 'rain'; b.t = 90;
        }
        break;
      case 'rain': if (b.t <= 0) { b.st = 'idle'; b.t = 40; } break;
      case 'summon':
        if (b.t <= 0) { spawnEnemy('cop', 'l'); spawnEnemy('drone', 'r'); b.st = 'idle'; b.t = 60; }
        break;
      case 'stagger': if (b.t <= 0) { b.st = 'idle'; b.t = 30; } break;
    }
    b.x += b.vx * k;
    b.x = clamp(b.x, b.l + 38, b.r - 38);
  };
  b.draw = () => {
    const L = Math.round(b.x) - 64, T = GROUND - 128, f = b.face;
    const P = (dx, dy, w, h, c) => { ctx.fillStyle = b.flash > 1 ? '#fff' : c; ctx.fillRect(f > 0 ? L + dx : L + 128 - dx - w, T + dy, w, h); };
    const kneel = (b.st === 'stuck' || b.st === 'cstun' || b.st === 'stagger') ? 6 : 0;
    const step = Math.abs(b.vx) > 0.1 ? (Math.floor(b.anim / 12) % 2) * 3 : 0;
    P(34, 92 + kneel, 18, 36 - kneel - step, '#2b3040'); P(78, 92 + kneel, 18, 36 - kneel - (3 - step), '#2b3040');
    P(32, 100 + kneel, 22, 6, '#4a5368'); P(76, 100 + kneel, 22, 6, '#4a5368');
    P(28, 84 + kneel, 72, 12, '#3a4152');
    P(22, 36 + kneel, 84, 52, '#5b6478'); P(32, 44 + kneel, 64, 30, '#6e788e'); P(22, 36 + kneel, 84, 3, '#7a85a0');
    if (b.flash <= 0) ptext('E.V.E.', f > 0 ? L + 44 : L + 128 - 44 - 40, T + 54 + kneel, '#dfe3ee', 2);
    P(44, 8 + kneel, 40, 30, '#3c4354'); P(44, 8 + kneel, 40, 3, '#525b70');
    const vis = (b.st.endsWith('Wind') && b.anim % 6 < 3) ? '#ffffff' : '#c070ff';
    P(56, 18 + kneel, 26, 7, vis);
    P(10, 34 + kneel, 22, 18, '#4a5368'); P(96, 34 + kneel, 22, 18, '#4a5368');
    P(12, 52 + kneel, 14, 36, '#3a4152');
    // 앞팔 + 진압봉
    if (b.st === 'slamWind' || b.st === 'rainWind') { P(100, 10 + kneel, 14, 40, '#3a4152'); P(103, -40, 8, 56, '#d6a0ff'); }
    else if (b.st === 'slam' || b.st === 'stuck') { P(100, 52 + kneel, 14, 30, '#3a4152'); P(108, 116, 70, 8, '#d6a0ff'); }
    else if (b.st === 'charge' || b.st === 'chargeWind') { P(100, 52, 14, 20, '#3a4152'); P(110, 58, 40, 7, '#d6a0ff'); }
    else { P(100, 52 + kneel, 14, 34, '#3a4152'); P(104, 72 + kneel, 7, 52, '#9050d0'); }
    // 전류
    if (b.anim % 3 === 0 || b.st.endsWith('Wind')) {
      const cx = b.x, cy = T + 60;
      for (let i = 0; i < 2; i++) bolt(cx + rnd(-40, 40), cy + rnd(-20, 30), cx + rnd(-40, 40), cy + rnd(-20, 30), '#e0b0ff', 4, 4);
    }
    if (b.st === 'stagger' || b.st === 'cstun') for (let i = 0; i < 4; i++) rect(b.x - 12 + i * 8, T - 4 - ((b.anim / 4 + i) % 4), 2, 2, '#ffe36a');
  };
  return b;
}

// ============================================================
//  2. 공장의 거대한 생성시설 (128, 고정형)
// ============================================================
function makeGenerator(l) {
  const b = bossBase({ name: '거대 생성시설', kind: 'generator', x: l + 258, hp: 960, max: 960, l, r: l + W, open: 0, armI: 0 });
  b.arms = [0, 1].map(i => ({ sx: b.x - 56, sy: GROUND - 88 + i * 22, hx: b.x - 70 - i * 10, hy: GROUND - 100 + i * 20, st: 'rest', t: 0, tx: 0 }));
  const coreY = GROUND - 24;
  b.hurtboxes = () => [
    { id: 'body', x: b.x - 58, y: GROUND - 120, w: 116, h: 82 },
    { id: 'core', x: b.x - 12, y: coreY - 12, w: 24, h: 24 },
  ];
  b.hit = (part, dmg) => {
    if (part.id === 'core') { if (b.open > 0) { bossDamage(b, dmg * 1.7); return 'ok'; } bossDamage(b, dmg * 0.25); return 'ok'; }
    bossDamage(b, dmg * 0.25); return 'ok';
  };
  b.onParry = () => { const a = b.arms.find(a => a.st === 'drop'); if (a) { a.st = 'down'; a.t = 130; b.open = Math.max(b.open, 160); toast('기계팔 경직 — 코어 노출!'); } };
  b.lights = () => [{ x: b.x, y: coreY, r: b.open > 0 ? 80 : 50, c: '#c070ff', a: b.open > 0 ? 0.35 : 0.2, flicker: true }];
  b.update = () => {
    const k = bk(), p = G.player; b.anim++;
    if (b.flash > 0) b.flash--;
    if (b.open > 0) b.open -= k;
    b.t -= k;
    const sp = b.phase === 2 ? 0.7 : 1;
    // 팔
    b.arms.forEach((a, i) => {
      a.t -= k;
      const restX = b.x - 70 - i * 12, restY = GROUND - 104 + i * 18;
      if (a.st === 'rest') { a.hx = lerp(a.hx, restX + Math.sin(b.anim / 30 + i) * 4, 0.1); a.hy = lerp(a.hy, restY, 0.1); }
      else if (a.st === 'aim') {
        a.tx = lerp(a.tx, clamp(p.x, b.l + 16, b.x - 76), 0.06 * k);
        a.hx = lerp(a.hx, a.tx, 0.15); a.hy = lerp(a.hy, GROUND - 120, 0.1);
        if (a.t <= 0) { a.st = 'drop'; a.t = 7; a.hit = false; }
      } else if (a.st === 'drop') {
        a.hy = lerp(a.hy, GROUND - 8, 0.5);
        if (!a.hit && enemyStrike({ x: a.hx - 11, y: a.hy - 10, w: 22, h: 18 }, 16, a.hx, b) !== 'miss') a.hit = true;
        if (a.t <= 0 && a.st === 'drop') { a.st = 'down'; a.t = 70 * sp; G.cam.shake = 6; sfx('slam'); dust(a.hx, GROUND, 14); b.open = Math.max(b.open, 110 * (b.phase === 2 ? 0.8 : 1)); }
      } else if (a.st === 'down') { a.hy = GROUND - 8; if (a.t <= 0) a.st = 'rest'; }
    });
    switch (b.st) {
      case 'idle':
        if (b.t <= 0) {
          const r = Math.random();
          const alive = G.enemies.filter(e => e.hp > 0).length;
          if (r < 0.5) { const n = b.phase === 2 ? 2 : 1; for (let i = 0; i < n; i++) { const a = b.arms[(b.armI + i) % 2]; a.st = 'aim'; a.t = (54 + i * 26) * sp; a.tx = p.x; } b.armI++; b.st = 'wait'; b.t = 150 * sp; }
          else if (r < 0.75 || alive >= 3) { b.st = 'laserWind'; b.t = 10; }
          else { b.st = 'spawn'; b.t = 40; }
        }
        break;
      case 'wait': if (b.t <= 0) { b.st = 'idle'; b.t = 30; } break;
      case 'laserWind': {
        const high = Math.random() < 0.5;
        addHaz({ type: 'hbeam', x1: b.l, x2: b.x - 12, y: high ? GROUND - 26 : GROUND - 6, hh: high ? 8 : 9, warn: 48 * sp, act: 26, dmg: 14, src: b });
        if (b.phase === 2) addHaz({ type: 'hbeam', x1: b.l, x2: b.x - 12, y: high ? GROUND - 6 : GROUND - 26, hh: 8, warn: 48 * sp + 60, act: 22, dmg: 14, src: b });
        b.st = 'laser'; b.t = 48 * sp + (b.phase === 2 ? 90 : 30);
        break;
      }
      case 'laser': if (b.t <= 0) { b.st = 'idle'; b.t = 40; b.open = Math.max(b.open, 60); } break;
      case 'spawn':
        if (b.t <= 0) { spawnEnemy(Math.random() < 0.5 ? 'cop' : 'drone', b.x - 80); if (b.phase === 2) spawnEnemy('shield', b.x - 90); b.st = 'idle'; b.t = 50; }
        break;
    }
  };
  b.draw = () => {
    const L = Math.round(b.x) - 64, T = GROUND - 128;
    const P = (dx, dy, w, h, c) => { ctx.fillStyle = b.flash > 0 && c !== '#c070ff' ? '#fff' : c; ctx.fillRect(L + dx, T + dy, w, h); };
    P(92, -14, 16, 30, '#23252f'); P(94, -14, 12, 2, '#3a3e4a');
    if (b.anim % 20 < 10) { G.parts.push({ type: 'p', x: L + 100, y: T - 16, vx: rnd(-0.2, 0.2), vy: -0.4, t: 30, c: '#4a4a55', g: -0.005 }); }
    P(4, 8, 120, 112, '#22242d'); P(4, 8, 120, 3, '#3a3e4a');
    P(12, 16, 104, 56, '#2c2f3a'); for (let i = 0; i < 6; i++) P(16 + i * 17, 20, 14, 48, '#262833');
    ptext('E.V.E.', L + 28, T + 30, b.flash > 0 ? '#fff' : '#d8dbe6', 2);
    P(0, 120, 128, 8, '#16171e');
    for (let s = 0; s < 120; s += 8) { P(4 + s, 116, 4, 4, '#e0b030'); P(8 + s, 116, 4, 4, '#111'); }
    // 배출구
    P(-14, 92, 22, 28, '#16171e'); P(-12, 94, 18, 24, '#0a0a0e');
    // 전류 라인
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { const yy = T + 76 + i * 9; ctx.fillStyle = `rgba(180,107,255,${0.3 + 0.3 * Math.sin(b.anim / 6 + i)})`; ctx.fillRect(L + 10, yy, 108, 1); }
    ctx.globalCompositeOperation = 'source-over';
    // 코어 + 셔터
    const cx = b.x, cy = coreY;
    ctx.globalCompositeOperation = 'lighter'; glow(cx, cy, b.open > 0 ? 26 : 16, 'rgba(192,112,255,A)', 0.7); ctx.globalCompositeOperation = 'source-over';
    rect(cx - 10, cy - 10, 20, 20, '#c070ff'); rect(cx - 6, cy - 6, 12, 12, '#f0d8ff'); rect(cx - 2, cy - 2, 4, 4, '#fff');
    const shut = b.open > 0 ? (b.open < 12 ? 12 - b.open : 1) : 12;
    rect(cx - 13, cy - 13, 26, shut, '#3a3e4a'); rect(cx - 13, cy + 13 - shut, 26, shut, '#3a3e4a');
    if (shut > 0) { rect(cx - 13, cy - 13 + shut - 1, 26, 1, '#5a5e6a'); }
    // 팔
    b.arms.forEach(a => {
      const mx = (a.sx + a.hx) / 2, my = Math.min(a.sy, a.hy) - 20;
      thick(a.sx, a.sy, mx, my, 7, '#3a3e4a'); thick(mx, my, a.hx, a.hy - 8, 6, '#4a4f5c');
      rect(mx - 4, my - 4, 8, 8, '#2a2d36');
      const warn = a.st === 'aim';
      rect(a.hx - 10, a.hy - 10, 20, 10, warn && b.anim % 6 < 3 ? '#fff' : '#5a5f6c');
      rect(a.hx - 10, a.hy, 4, 8, '#6a707e'); rect(a.hx + 6, a.hy, 4, 8, '#6a707e'); rect(a.hx - 2, a.hy, 4, 6, '#6a707e');
      if (warn) { ctx.globalAlpha = 0.5; rect(a.tx - 11, GROUND - 2, 22, 2, '#ff3344'); ctx.globalAlpha = 1; }
      if (a.st === 'down' && b.anim % 4 === 0) bolt(a.hx, a.hy, a.sx, a.sy, '#c070ff', 6, 3);
    });
  };
  return b;
}

// ============================================================
//  3. 기계와 인간의 융합체 (32)
// ============================================================
function makeFusion(l) {
  const b = bossBase({ name: '기계와 인간의 융합체', kind: 'fusion', x: l + 250, y: GROUND - 140, vx: 0, vy: 0, w: 20, h: 28, hp: 780, max: 780, l, r: l + W, onG: false, poise: 0, enter: true });
  b.hurtboxes = () => [{ id: 'body', x: b.x - 10, y: b.y - 28, w: 20, h: 28 }];
  b.hit = (part, dmg) => {
    bossDamage(b, dmg * (b.st === 'stagger' ? 1.4 : 1));
    b.poise++;
    if (b.poise >= 12 && (b.st === 'idle' || b.st === 'swipe')) { b.poise = 0; b.st = 'flinch'; b.t = 26; b.vx = -b.face * 2; }
    return 'ok';
  };
  b.onParry = () => { b.st = 'stagger'; b.t = 75; b.vx = -b.face * 1.5; toast('경직!'); };
  b.lights = () => [{ x: b.x + b.face * 4, y: b.y - 22, r: 40, c: '#ff3344', a: 0.25 }];
  b.update = () => {
    const k = bk(), mk = bmk(), p = target(); b.anim++;
    if (b.flash > 0) b.flash--;
    b.t -= k;
    const dx = p.x - b.x, adx = Math.abs(dx);
    const sp = b.phase === 2 ? 0.72 : 1;
    const spd = (b.phase === 2 ? 1.3 : 1) * mk;
    switch (b.st) {
      case 'idle':
        b.face = Math.sign(dx) || b.face;
        if (b.enter) { if (b.onG) { b.enter = false; G.cam.shake = 8; sfx('boom'); dust(b.x, GROUND, 20); b.t = 40; } break; }
        b.vx = adx > 26 ? b.face * spd : b.vx * 0.7;
        if (b.t <= 0) {
          const r = Math.random();
          if (adx < 34 && r < 0.6) { b.st = 'swipeWind'; b.t = 18 * sp; b.n = 0; }
          else if (r < 0.4) { b.st = 'leapWind'; b.t = 24 * sp; }
          else if (r < 0.7) { b.st = 'throwWind'; b.t = 30 * sp; }
          else { b.st = 'poundWind'; b.t = 26 * sp; }
          b.vx = 0;
        }
        break;
      case 'swipeWind': b.vx *= 0.7; if (b.t <= 0) { b.st = 'swipe'; b.t = 8; b.hitP = false; b.vx = b.face * 2; sfx('punch'); } break;
      case 'swipe': {
        b.vx *= 0.85;
        const bx = b.face > 0 ? b.x + 4 : b.x - 30;
        if (!b.hitP && enemyStrike({ x: bx, y: b.y - 26, w: 26, h: 22 }, 13, b.x, b) !== 'miss') b.hitP = true;
        if (b.t <= 0 && b.st === 'swipe') { b.n++; if (b.n < (b.phase === 2 ? 3 : 2)) { b.st = 'swipeWind'; b.t = 11 * sp; b.face = Math.sign(dx) || b.face; } else { b.st = 'rec'; b.t = 34 * sp; } }
        break;
      }
      case 'leapWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) { b.st = 'leap'; b.vy = -5.4; b.vx = clamp(dx / 42, -3.6, 3.6) * mk; b.onG = false; b.y -= 1; sfx('jump'); } break;
      case 'leap':
        if (b.onG) {
          b.st = 'rec'; b.t = 40 * sp; b.vx = 0; G.cam.shake = 5; sfx('slam'); dust(b.x, GROUND, 12);
          enemyStrike({ x: b.x - 22, y: GROUND - 14, w: 44, h: 14 }, 15, b.x, b);
        }
        break;
      case 'throwWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) {
        for (let i = 0; i < 3; i++) { const tt = 40 + i * 6, vx = (dx + rnd(-30, 30)) / tt; G.projs.push({ x: b.x, y: b.y - 26, vx, vy: -(0.15 * tt) / 2 - rnd(0, 0.6), grav: 0.15, r: 3, dmg: 10, from: 'e', life: 200, c: '#c070ff', rock: true, src: b }); }
        sfx('punch'); b.st = 'rec'; b.t = 30 * sp; }
        break;
      case 'poundWind': if (b.t <= 0) { b.st = 'pound'; b.vy = -7; b.onG = false; b.y -= 1; sfx('jump'); } break;
      case 'pound':
        b.vx = clamp((p.x - b.x) * 0.05, -2.4, 2.4) * mk;
        if (b.vy > 0) b.vy += 0.25;
        if (b.onG) {
          b.st = 'rec'; b.t = 50 * sp; b.vx = 0; G.cam.shake = 7; sfx('slam'); dust(b.x, GROUND, 16);
          enemyStrike({ x: b.x - 16, y: GROUND - 16, w: 32, h: 16 }, 16, b.x, b);
          addHaz({ type: 'wave', x: b.x + 14, dir: 1, spd: 2.2, h: 8, dmg: 10, src: b, c: '#ff6a7a' });
          addHaz({ type: 'wave', x: b.x - 14, dir: -1, spd: 2.2, h: 8, dmg: 10, src: b, c: '#ff6a7a' });
        }
        break;
      case 'rec': b.vx *= 0.8; if (b.t <= 0) { b.st = 'idle'; b.t = 26 * sp; } break;
      case 'flinch': b.vx *= 0.85; if (b.t <= 0) { b.st = 'idle'; b.t = 10; } break;
      case 'stagger': b.vx *= 0.85; if (b.t <= 0) { b.st = 'idle'; b.t = 20; } break;
    }
    physics(b, k);
  };
  b.draw = () => {
    const L = Math.round(b.x) - 16, T = Math.round(b.y) - 32, f = b.face;
    const P = (dx, dy, w, h, c) => { ctx.fillStyle = b.flash > 0 ? '#fff' : c; ctx.fillRect(f > 0 ? L + dx : L + 32 - dx - w, T + dy, w, h); };
    const crouch = (b.st.endsWith('Wind') || b.st === 'rec') ? 2 : 0;
    const wk = Math.abs(b.vx) > 0.2 ? (Math.floor(b.anim / 7) % 2) * 2 : 0;
    const fl = '#b07a78', fl2 = '#8a5a5a', mt = '#6a7080', mt2 = '#454a58';
    P(10, 24 + crouch, 4, 8 - crouch - wk, fl2); P(18, 24 + crouch, 5, 8 - crouch - (2 - wk), mt2); P(18, 30, 6, 2, mt);
    P(8, 10 + crouch, 16, 15, fl); P(14, 10 + crouch, 10, 15, mt); P(14, 12 + crouch, 10, 2, '#8a90a0');
    P(11, 14 + crouch, 2, 1, fl2); P(9, 18 + crouch, 3, 1, fl2);
    P(12, 2 + crouch, 10, 9, fl); P(17, 2 + crouch, 5, 9, mt); P(18, 8 + crouch, 5, 3, mt2);
    P(19, 5 + crouch, 2, 1, b.st.endsWith('Wind') && b.anim % 6 < 3 ? '#fff' : '#ff3344'); P(14, 5 + crouch, 1, 1, '#2a1414');
    P(5, 12 + crouch, 3, 9, fl2);
    if (b.st === 'swipe') { P(22, 10, 10, 5, mt); P(28, 8, 4, 10, '#b8c0d0'); }
    else if (b.st === 'throwWind') { P(20, 0, 5, 12, mt); P(19, -4, 7, 5, '#5a4e4a'); }
    else if (b.st === 'leap' || b.st === 'pound') { P(22, 4, 5, 10, mt); P(24, 0, 5, 5, '#b8c0d0'); }
    else { P(22, 12 + crouch, 6, 12, mt); P(24, 22 + crouch, 6, 5, '#b8c0d0'); }
    if (b.phase === 2) { ctx.globalCompositeOperation = 'lighter'; glow(b.x, b.y - 16, 22, 'rgba(255,50,60,A)', 0.15 + 0.1 * Math.sin(b.anim / 5)); ctx.globalCompositeOperation = 'source-over'; }
    if (b.st === 'stagger') for (let i = 0; i < 3; i++) rect(b.x - 6 + i * 6, T - 4 - ((b.anim / 4 + i) % 3), 1, 1, '#ffe36a');
  };
  return b;
}

// ============================================================
//  4. 침입자 제거 기구 B.T.H. (128, 어두운 교회)
// ============================================================
function makeBTH(l) {
  const b = bossBase({ name: '침입자 제거 기구 B.T.H.', kind: 'bth', x: l + 262, hp: 820, max: 820, l, r: l + W, st: 'dormant', t: 0, kneel: 0, flashCharge: 0 });
  b.conduits = [l + 58, l + 128, l + 192].map((x, i) => ({ x, hp: 150, max: 150, id: 'c' + i }));
  const live = () => b.conduits.filter(c => c.hp > 0);
  const coreY = () => GROUND - 70 + b.kneel * 44;
  b.hurtboxes = () => {
    if (b.st === 'dormant' || b.st === 'wake') return [];
    const hb = live().map(c => ({ id: c.id, x: c.x - 6, y: GROUND - 40, w: 12, h: 40 }));
    if (live().length) hb.push({ id: 'body', x: b.x - 40, y: GROUND - 110, w: 80, h: 110 });
    else hb.push({ id: 'core', x: b.x - 15, y: coreY() - 15, w: 30, h: 30 });
    return hb;
  };
  b.hit = (part, dmg) => {
    if (part.id[0] === 'c' && part.id !== 'core') {
      const c = b.conduits.find(c => c.id === part.id);
      c.hp -= dmg; c.flash = 5;
      if (c.hp <= 0) {
        burst(c.x, GROUND - 30, 24, '#ffcf6a', 2.5); sfx('boom'); G.cam.shake = 6;
        const n = live().length;
        toast(n ? `외부 동력 연결 차단 (${3 - n}/3)` : '외부 동력 완전 차단!');
        if (!n) { b.st = 'kneelAnim'; b.t = 70; haltHaz(); }
      }
      return 'ok';
    }
    if (part.id === 'body') return 'immune';
    bossDamage(b, dmg * (b.st === 'stagger' ? 1.5 : 1));
    return 'ok';
  };
  function haltHaz() { G.haz = G.haz.filter(h => h.src !== b); }
  b.onParry = () => { if (b.st === 'flash' || b.st === 'flashWind') { b.st = 'stagger'; b.t = 80; toast('반사! 코어 과열'); } };
  b.lights = () => {
    if (b.st === 'dormant') return [{ x: b.x, y: coreY(), r: 46, c: '#ffd8a0', a: 0.3 }];
    const charge = b.st === 'flashWind' ? (1 - b.t / b.ft) : 0;
    const ls = [{ x: b.x, y: coreY(), r: 110 + charge * 120, c: '#ff3344', a: 0.32 + charge * 0.4 }];
    live().forEach(c => ls.push({ x: c.x, y: GROUND - 42, r: 28, c: '#ffcf6a', a: 0.25, flicker: true }));
    return ls;
  };
  b.update = () => {
    const k = bk(), p = G.player; b.anim++;
    if (b.flash > 0) b.flash--;
    b.conduits.forEach(c => c.flash > 0 && c.flash--);
    b.t -= k;
    const sp = (live().length ? 1 : 0.75) * (b.phase === 2 ? 0.85 : 1);
    switch (b.st) {
      case 'dormant': case 'wake': return;
      case 'idle':
        if (b.t <= 0) {
          const near = live().find(c => Math.abs(c.x - p.x) < 28);
          const r = Math.random();
          if (near && r < 0.6) { addHaz({ type: 'beam', x: p.x, w: 14, warn: 40, act: 18, dmg: 14, src: b }); b.st = 'cool'; b.t = 70; }
          else if (r < 0.38) { b.st = 'sweepWind'; b.t = 4; }
          else if (r < 0.66) { for (let i = 0; i < (live().length ? 1 : 2); i++) addHaz({ type: 'beam', x: p.x, follow: true, lock: 18, w: 14, warn: (62 + i * 34) * sp, act: 18, dmg: 14, src: b }); b.st = 'cool'; b.t = 110 * sp; }
          else { b.st = 'flashWind'; b.ft = b.t = 72 * sp; sfx('skill'); }
        }
        break;
      case 'sweepWind': {
        const high = Math.random() < 0.5;
        addHaz({ type: 'sweep', x1: b.x - 40, x2: b.l + 2, y: high ? GROUND - 28 : GROUND - 6, warn: 46 * sp, dur: 30 * sp, dmg: 14, src: b, high });
        b.sweepH = high; b.st = 'sweep'; b.t = 46 * sp + 30 * sp + 20;
        break;
      }
      case 'sweep': if (b.t <= 0) { b.st = 'idle'; b.t = 30 * sp; } break;
      case 'cool': if (b.t <= 0) { b.st = 'idle'; b.t = 26 * sp; } break;
      case 'flashWind':
        if (b.t <= 0) {
          b.st = 'flash'; b.t = 18;
          G.flash = 14; G.flashC = '#ff2a3a'; sfx('boom');
          const r = hurtPlayer(16, b.x, { attacker: b, special: true });
          if (r === 'hit') { G.blind = 160; toast('시야 상실'); }
        }
        break;
      case 'flash': if (b.t <= 0 && b.st === 'flash') { b.st = 'idle'; b.t = 50 * sp; } break;
      case 'stagger': if (b.t <= 0) { b.st = 'idle'; b.t = 20; } break;
      case 'kneelAnim':
        b.kneel = Math.min(1, b.kneel + 0.02 * k); G.cam.shake = Math.max(G.cam.shake, 2);
        if (b.t <= 0) { b.kneel = 1; b.st = 'idle'; b.t = 40; toast('코어 노출 — 지금!'); }
        break;
    }
  };
  b.wake = () => { b.st = 'idle'; b.t = 70; };
  b.draw = () => {
    const kn = Math.round(b.kneel * 44);
    const L = Math.round(b.x) - 64, T = GROUND - 128 + kn;
    const P = (dx, dy, w, h, c) => { ctx.fillStyle = b.flash > 0 ? '#ddd' : c; ctx.fillRect(L + dx, T + dy, w, h); };
    const cy = coreY();
    // 케이블
    live().forEach(c => {
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, GROUND - 40);
      ctx.quadraticCurveTo((c.x + b.x) / 2, GROUND - 4, b.x - 30, T + 90); ctx.stroke();
      ctx.strokeStyle = `rgba(255,207,106,${0.3 + 0.25 * Math.sin(b.anim / 5 + c.x)})`; ctx.lineWidth = 1; ctx.stroke();
    });
    if (b.st !== 'dormant') {
      // 다리
      const legs = [[6, 60], [26, 52], [96, 52], [116, 60]];
      legs.forEach(([lx, ly], i) => { thick(L + 64 + (lx - 64) * 0.4, T + ly, L + lx, GROUND, 5, '#1c1a22'); rect(L + lx - 4, GROUND - 3, 8, 3, '#2a2630'); });
      P(24, 20, 80, 96, '#1a1820'); P(24, 20, 80, 3, '#2e2a36');
      for (let i = 0; i < 5; i++) P(30 + i * 14, 6 - (i % 2) * 6, 8, 20, '#22202a');
      P(30, 96, 68, 18, '#15131a');
      if (b.flash <= 0) ptext('B.T.H.', L + 42, T + 100, '#6a6070', 2);
      // 팔
      const sw = G.haz.find(h => h.type === 'sweep' && h.src === b);
      const armY = sw ? sw.y : T + 70;
      const armX = sw && sw.t >= sw.warn ? sw.x : L + 6;
      thick(L + 28, T + 50, armX + 10, armY, 5, '#26232e');
      rect(armX - 6, armY - 4, 16, 8, sw && sw.t < sw.warn && b.anim % 6 < 3 ? '#ff6a7a' : '#3a3542');
    }
    // 코어
    const charge = b.st === 'flashWind' ? (1 - b.t / b.ft) : 0;
    const cc = b.st === 'dormant' ? 'rgba(255,216,160,A)' : 'rgba(255,40,60,A)';
    ctx.globalCompositeOperation = 'lighter'; glow(b.x, cy, 22 + charge * 30, cc, 0.7 + charge * 0.3); ctx.globalCompositeOperation = 'source-over';
    if (b.st !== 'dormant') { rect(b.x - 16, cy - 16, 32, 32, '#2a2028'); }
    rect(b.x - 12, cy - 12, 24, 24, b.st === 'dormant' ? '#ffd8a0' : '#ff3344');
    rect(b.x - 7, cy - 7, 14, 14, b.st === 'dormant' ? '#fff2d8' : '#ff9aa4'); rect(b.x - 3, cy - 3, 6, 6, '#fff');
    // 도관
    b.conduits.forEach(c => {
      if (c.hp <= 0) { rect(c.x - 6, GROUND - 12, 12, 12, '#1a1618'); rect(c.x - 4, GROUND - 16, 3, 4, '#2a2224'); return; }
      const fc = c.flash > 0 ? '#fff' : '#3a3036';
      rect(c.x - 6, GROUND - 40, 12, 40, fc); rect(c.x - 7, GROUND - 42, 14, 4, '#4a4048');
      rect(c.x - 2, GROUND - 36, 4, 30, `rgba(255,207,106,${0.6 + 0.3 * Math.sin(b.anim / 4 + c.x)})`);
      rect(c.x - 6, GROUND - 46, 12 * c.hp / c.max, 2, '#ffcf6a');
    });
  };
  return b;
}

const BOSS_MAKERS = { giantCop: makeGiantCop, generator: makeGenerator, fusion: makeFusion, bth: makeBTH };
