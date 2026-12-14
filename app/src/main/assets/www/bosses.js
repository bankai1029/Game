'use strict';
// ============================================================
//  보스 4종 + 보스 공격(위험 지대)
// ============================================================

// ---------- 위험 지대 ----------
function addHaz(h) { G.haz.push(Object.assign({ t: 0, done: false }, h)); }
function updHaz(dt) {
  for (const h of G.haz) {
    h.t += dt;
    if (h.type === 'wave') {
      h.x += h.dir * h.spd * dt;
      const [L, R] = bounds(); if (h.x < L - 10 || h.x > R + 10) h.done = true;
      if (!h.hit && enemyStrike({ x: h.x - 4, y: GROUND - h.h, w: 8, h: h.h }, h.dmg, h.x - h.dir * 10, h.src, { special: true }) !== 'miss') h.hit = true;
      if (G.t % 3 === 0) G.parts.push({ type: 'p', x: h.x + rnd(-3, 3), y: GROUND - rnd(0, h.h), vx: 0, vy: -0.6, t: 10, c: h.c || '#c070ff', g: 0 });
    } else if (h.type === 'strike' || h.type === 'beam') {
      if (h.follow && h.t < h.warn - (h.lock || 0)) h.x = lerp(h.x, G.player.x, 0.08 * dt);
      if (h.t >= h.warn && h.t < h.warn + h.act) {
        if (!h.fired) { h.fired = true; sfx(h.type === 'beam' ? 'laser' : 'zap'); G.cam.shake = Math.max(G.cam.shake, 3); }
        if (!h.hit && enemyStrike({ x: h.x - h.w / 2, y: 0, w: h.w, h: GROUND }, h.dmg, h.x, h.src, { special: true }) !== 'miss') h.hit = true;
      }
      if (h.t >= h.warn + h.act) h.done = true;
    } else if (h.type === 'hbeam') {
      if (h.t >= h.warn && h.t < h.warn + h.act) {
        if (!h.fired) { h.fired = true; sfx('laser'); G.cam.shake = Math.max(G.cam.shake, 2); }
        if (!h.hit && enemyStrike({ x: h.x1, y: h.y - h.hh / 2, w: h.x2 - h.x1, h: h.hh }, h.dmg, h.x2, h.src, { special: true }) !== 'miss') h.hit = true;
      }
      if (h.t >= h.warn + h.act) h.done = true;
    } else if (h.type === 'sweep') {
      if (h.t >= h.warn) {
        const p = clamp((h.t - h.warn) / h.dur, 0, 1);
        h.x = lerp(h.x1, h.x2, easeInOut(p));
        if (!h.hit && enemyStrike({ x: h.x - 10, y: h.y - 5, w: 20, h: 10 }, h.dmg, h.x1, h.src) !== 'miss') h.hit = true;
        if (p >= 1) h.done = true;
      }
    } else if (h.type === 'debris') {
      if (h.t >= h.warn) {
        h.y += 4.2 * dt;
        if (!h.hit && enemyStrike({ x: h.x - 6, y: h.y - 6, w: 12, h: 12 }, h.dmg, h.x, null, { unparryable: true }) !== 'miss') h.hit = true;
        if (h.y >= GROUND) { h.done = true; dust(h.x, GROUND, 6); scrap(h.x, GROUND - 4, 3, '#5a4e4a'); sfx('land'); }
      }
    }
  }
  G.haz = G.haz.filter(h => !h.done);
}
function drawHaz() {
  for (const h of G.haz) {
    const blink = Math.floor(G.t / 4) % 2;
    if (h.type === 'wave') {
      ctx.globalCompositeOperation = 'lighter'; glowDot(h.x, GROUND - h.h / 2, h.h + 6, h.c || '#c070ff', 0.6); ctx.globalCompositeOperation = 'source-over';
      rect(h.x - 3, GROUND - h.h, 6, h.h, '#e8c8ff'); rect(h.x - 1, GROUND - h.h - 3, 2, 3, '#fff');
      for (let i = 0; i < 3; i++) rect(h.x - h.dir * (4 + i * 3), GROUND - h.h * (0.7 - i * 0.2), 2, h.h * (0.7 - i * 0.2), hexA(h.c || '#c070ff', 0.6 - i * 0.15));
    } else if (h.type === 'strike' || h.type === 'beam') {
      const c = h.c || (h.type === 'beam' ? '#ff3344' : '#c070ff');
      if (h.t < h.warn) {
        const k = h.t / h.warn;
        ctx.globalAlpha = 0.35 + 0.35 * blink; rect(h.x - h.w / 2, GROUND - 2, h.w, 2, c);
        rect(h.x, 0, 1, GROUND, c); ctx.globalAlpha = 0.18 * k; rect(h.x - h.w / 2 * k, 0, h.w * k, GROUND, c); ctx.globalAlpha = 1;
        rect(h.x - 5, GROUND - 12, 3, 1, c); rect(h.x + 3, GROUND - 12, 3, 1, c); rect(h.x - 5, GROUND - 6, 3, 1, c); rect(h.x + 3, GROUND - 6, 3, 1, c);
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = hexA(c, 0.55); ctx.fillRect(h.x - h.w / 2 - 3, 0, h.w + 6, GROUND);
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(h.x - h.w / 4, 0, h.w / 2, GROUND);
        ctx.globalCompositeOperation = 'source-over';
        if (h.type === 'strike') bolt(h.x, -10, h.x, GROUND, '#ffffff', 10, 5);
        if (G.t % 3 === 0) dust(h.x, GROUND, 1);
      }
    } else if (h.type === 'hbeam') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.35 + 0.35 * blink; rect(h.x1, h.y, h.x2 - h.x1, 1, '#ff3344'); ctx.globalAlpha = 0.15; rect(h.x1, h.y - h.hh / 2, h.x2 - h.x1, h.hh, '#ff3344'); ctx.globalAlpha = 1; }
      else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,60,80,0.55)'; ctx.fillRect(h.x1, h.y - h.hh / 2 - 2, h.x2 - h.x1, h.hh + 4);
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(h.x1, h.y - 1, h.x2 - h.x1, 3);
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (h.type === 'sweep') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.3 + 0.35 * blink; rect(Math.min(h.x1, h.x2), h.y, Math.abs(h.x2 - h.x1), 1, '#ff6a7a'); ctx.globalAlpha = 1; txt(h.high ? '▼ 그대로 ▼' : '▲ 점프 ▲', (h.x1 + h.x2) / 2, h.y + (h.high ? -14 : -16), 'g7', '#ff8a9a', 'c', '#0c0b12'); }
    } else if (h.type === 'debris') {
      if (h.t < h.warn) { ctx.globalAlpha = 0.5 * blink + 0.2; rect(h.x - 6, GROUND - 1, 12, 1, '#ff9a4a'); ctx.globalAlpha = 1; }
      else { rect(h.x - 7, h.y - 7, 14, 14, '#0c0b12'); rect(h.x - 6, h.y - 6, 12, 12, '#4a3e3a'); rect(h.x - 6, h.y - 6, 12, 2, '#7a6e68'); rect(h.x - 2, h.y - 2, 4, 3, '#2a2220'); }
    }
  }
}

// ---------- 공통 ----------
function bossBase(o) { return Object.assign({ boss: true, alive: true, flash: 0, st: 'idle', t: 60, face: -1, y: GROUND, phase: 1, anim: 0, fighting: false }, o); }
function bossDamage(b, dmg) {
  b.hp -= dmg; b.flash = 3;
  if (b.hp <= b.max / 2 && b.phase === 1) { b.phase = 2; G.flash = 8; G.flashC = '#c070ff'; G.cam.shake = 7; sfx('alarm'); banner('PHASE 2', b.name + ' — 출력 상승', '#ff5a7a'); b.onPhase && b.onPhase(); }
  if (b.hp <= 0) { b.hp = 0; b.alive = false; }
}
const bossDmgMode = b => b.flash > 1 ? 'white' : null;
function beamOnCtx(x1, y1, x2, y2, w, cols) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, n = Math.ceil(len);
  for (let k = -w / 2; k <= w / 2; k += 1) {
    const f = k / (w / 2);
    ctx.fillStyle = Math.abs(f) > 0.8 ? cols[3] : f < -0.3 ? cols[0] : f < 0.35 ? cols[1] : cols[2];
    for (let i = 0; i <= n; i++) { const t = i / n; ctx.fillRect(Math.round(x1 + dx * t + nx * k), Math.round(y1 + dy * t + ny * k), 1, 1); }
  }
}

// ============================================================
//  1. 거대 치안유지 로봇
// ============================================================
function makeGiantCop(l) {
  const b = bossBase({ name: '거대 치안유지 로봇', tag: '치안유지 기구 · 대형', threat: 2, kind: 'giantCop', x: l + 236, hp: 900, max: 900, l, r: l + AW, vx: 0, summoned: false, y: -60, vy: 0, entering: true });
  b.hurtboxes = () => [{ id: 'body', x: b.x - 30, y: b.y - 124, w: 60, h: 124 }];
  b.hit = (part, dmg) => { const weak = (b.st === 'stuck' || b.st === 'stagger' || b.st === 'cstun'); bossDamage(b, dmg * (weak ? 1.5 : 1)); return weak ? 'weak' : 'ok'; };
  b.onParry = () => { if (b.st === 'slam' || b.st === 'charge') { b.st = 'stagger'; b.t = 100; b.vx = 0; bigText('BREAK', b.x, GROUND - 140, '#ffd24a'); sfx('heavy'); } };
  b.lights = () => [{ x: b.x + b.face * 2, y: b.y - 120, r: 80, c: '#c070ff', a: 0.28, flicker: true }];
  b.focus = () => ({ x: b.x, y: GROUND - 70 });
  b.intro = (dt) => {
    if (!b.entering) return true;
    b.vy += 0.35 * dt; b.y += b.vy * dt;
    if (b.y >= GROUND) { b.y = GROUND; b.entering = false; G.cam.shake = 10; sfx('bigboom'); dust(b.x - 20, GROUND, 12); dust(b.x + 20, GROUND, 12); G.parts.push({ type: 'ring', x: b.x, y: GROUND, t: 20, max: 20, r: 80, c: '#ffffff' }); }
    return false;
  };
  b.update = (dt) => {
    const mk = G.fx.transcend > 0 ? 0.5 : 1, p = target(); b.anim += dt;
    if (b.flash > 0) b.flash -= dt;
    const dx = p.x - b.x, adx = Math.abs(dx);
    b.t -= dt;
    const sp = b.phase === 2 ? 0.75 : 1;
    switch (b.st) {
      case 'idle':
        b.face = Math.sign(dx) || b.face;
        b.vx = adx > 84 ? b.face * 0.55 * mk : 0;
        if (b.t <= 0) {
          if (b.phase === 2 && !b.summoned) { b.summoned = true; b.st = 'summon'; b.t = 50; sfx('alarm'); break; }
          const r = Math.random();
          if (adx < 110 && r < 0.55) { b.st = 'slamWind'; b.t = 50 * sp; sfx('servo'); }
          else if (r < 0.8) { b.st = 'chargeWind'; b.t = 44 * sp; sfx('charge'); }
          else { b.st = 'rainWind'; b.t = 36; sfx('charge'); }
          b.vx = 0;
        }
        break;
      case 'slamWind': if (b.t <= 0) { b.st = 'slam'; b.t = 8; b.struck = false; } break;
      case 'slam': {
        const sx = b.x + b.face * 34;
        if (!b.struck) {
          const box = b.face > 0 ? { x: sx, y: GROUND - 36, w: 62, h: 36 } : { x: sx - 62, y: GROUND - 36, w: 62, h: 36 };
          b.struck = true;
          if (enemyStrike(box, 18, b.x, b) === 'parry') break;
          G.cam.shake = 8; sfx('slam'); dust(sx + b.face * 40, GROUND, 18);
          G.parts.push({ type: 'crack', x: sx + b.face * 40, y: GROUND, t: 120, max: 120 });
          addHaz({ type: 'wave', x: sx + b.face * 50, dir: 1, spd: 2.6, h: 10, dmg: 12, src: b });
          addHaz({ type: 'wave', x: sx + b.face * 50, dir: -1, spd: 2.6, h: 10, dmg: 12, src: b });
          if (b.phase === 2) for (let i = 0; i < 3; i++) addHaz({ type: 'strike', x: G.player.x + (i - 1) * 46, w: 12, warn: 40 + i * 8, act: 6, dmg: 12, src: b });
        }
        if (b.t <= 0 && b.st === 'slam') { b.st = 'stuck'; b.t = 70 * sp; }
        break;
      }
      case 'stuck': if (b.t <= 0) { b.st = 'idle'; b.t = 50 * sp; } break;
      case 'chargeWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) { b.st = 'charge'; b.hitP = false; sfx('dash'); } break;
      case 'charge': {
        b.vx = b.face * 4.2 * mk;
        if (!b.hitP && enemyStrike({ x: b.x - 30, y: GROUND - 96, w: 60, h: 96 }, 16, b.x, b) !== 'miss') b.hitP = true;
        if (G.t % 2 === 0) dust(b.x - b.face * 26, GROUND, 2);
        if ((b.face > 0 && b.x + 38 >= b.r - 2) || (b.face < 0 && b.x - 38 <= b.l + 2)) { b.st = 'cstun'; b.t = 60 * sp; b.vx = 0; G.cam.shake = 9; sfx('bigboom'); scrap(b.x + b.face * 34, GROUND - 60, 10); }
        break;
      }
      case 'cstun': if (b.t <= 0) { b.st = 'idle'; b.t = 40; } break;
      case 'rainWind':
        if (b.t <= 0) {
          const n = b.phase === 2 ? 7 : 5;
          for (let i = 0; i < n; i++) addHaz({ type: 'strike', x: i === 0 ? G.player.x : rnd(b.l + 10, b.r - 10), w: 12, warn: 48 + i * 6, act: 6, dmg: 12, src: b });
          b.st = 'rain'; b.t = 96;
        }
        break;
      case 'rain': if (b.t <= 0) { b.st = 'idle'; b.t = 40; } break;
      case 'summon': if (b.t <= 0) { spawnEnemy('cop', 'l'); spawnEnemy('drone', 'r'); b.st = 'idle'; b.t = 60; } break;
      case 'stagger': if (b.t <= 0) { b.st = 'idle'; b.t = 30; } break;
    }
    b.x += b.vx * dt;
    b.x = clamp(b.x, b.l + 36, b.r - 36);
  };
  b.draw = () => {
    const A = BA.gc;
    let f = A.idle;
    if (b.st === 'slamWind' || b.st === 'rainWind' || b.st === 'summon') f = A.raise;
    else if (b.st === 'slam') f = A.slam;
    else if (b.st === 'stuck' || b.st === 'cstun') f = A.stuck;
    else if (b.st === 'chargeWind' || b.st === 'charge') f = A.charge;
    else if (b.st === 'stagger') f = A.stagger;
    else if (Math.abs(b.vx) > 0.1) f = Math.floor(b.anim / 14) % 2 ? A.walk1 : A.walk2;
    if (b.entering) f = A.stagger;
    drawFrame(f, b.x, b.y, b.face, bossDmgMode(b));
    const vx = b.x + b.face * (f === A.charge ? 7 : f === A.slam ? 6 : 1), vy = b.y - (f === A.stuck ? 112 : f === A.slam || f === A.stagger ? 118 : 123);
    ctx.globalCompositeOperation = 'lighter';
    glowDot(vx + b.face * 6, vy, b.st.endsWith('Wind') ? 22 : 12, b.st.endsWith('Wind') ? '#ff5aff' : '#c070ff', 0.6);
    ctx.globalCompositeOperation = 'source-over';
    if (b.anim % 4 < 1 || b.st.endsWith('Wind')) for (let i = 0; i < 2; i++) bolt(b.x + rnd(-30, 30), b.y - rnd(40, 110), b.x + rnd(-30, 30), b.y - rnd(40, 110), '#e8c8ff', 4, 4);
    if (b.st === 'stagger' || b.st === 'cstun' || b.st === 'stuck') for (let i = 0; i < 4; i++) rect(b.x - 12 + i * 8, b.y - 146 - ((b.anim / 4 + i) % 4), 2, 2, '#ffe36a');
    if (b.st === 'slamWind' && b.t < 22) { ctx.globalAlpha = 0.45; rect(b.face > 0 ? b.x + 34 : b.x - 96, GROUND - 2, 62, 2, '#ff3344'); ctx.globalAlpha = 1; }
  };
  return b;
}

// ============================================================
//  2. 거대 생성시설
// ============================================================
function makeGenerator(l) {
  const b = bossBase({ name: '거대 생성시설', tag: '자율 생산 기구 · 고정형', threat: 3, kind: 'generator', x: l + 252, hp: 1000, max: 1000, l, r: l + AW, open: 0, armI: 0, power: 0 });
  const A = BA.gen;
  b.arms = [0, 1].map(i => ({ sx: b.x - 56, sy: GROUND - 92 + i * 20, hx: b.x - 76 - i * 10, hy: GROUND - 106 + i * 18, st: 'rest', t: 0, tx: 0 }));
  const coreX = () => b.x + A.coreX, coreY = () => GROUND + A.coreY;
  b.hurtboxes = () => [
    { id: 'body', x: b.x - 58, y: GROUND - 118, w: 124, h: 70 },
    { id: 'core', x: coreX() - 12, y: coreY() - 12, w: 24, h: 24 },
  ];
  b.hit = (part, dmg) => {
    if (part.id === 'core' && b.open > 0) { bossDamage(b, dmg * 1.7); return 'weak'; }
    bossDamage(b, dmg * 0.2); return 'ok';
  };
  b.onParry = () => { const a = b.arms.find(a => a.st === 'drop'); if (a) { a.st = 'down'; a.t = 140; b.open = Math.max(b.open, 170); bigText('BREAK', a.hx, a.hy - 20, '#ffd24a'); sysMsg('기계팔 경직 — 코어 노출!', 'good'); } };
  b.lights = () => [{ x: coreX(), y: coreY(), r: b.open > 0 ? 90 : 56, c: '#c070ff', a: (b.open > 0 ? 0.4 : 0.22) * (0.3 + b.power * 0.7), flicker: true }];
  b.focus = () => ({ x: b.x - 40, y: GROUND - 70 });
  b.intro = (dt) => { b.power = Math.min(1, b.power + 0.012 * dt); if (b.power < 1 && G.t % 12 === 0) sfx('servo'); return b.power >= 1; };
  b.update = (dt) => {
    const p = G.player; b.anim += dt;
    if (b.flash > 0) b.flash -= dt;
    if (b.open > 0) b.open -= dt;
    b.t -= dt;
    const sp = b.phase === 2 ? 0.7 : 1;
    b.arms.forEach((a, i) => {
      a.t -= dt;
      const restX = b.x - 76 - i * 12, restY = GROUND - 108 + i * 18;
      if (a.st === 'rest') { a.hx = lerp(a.hx, restX + Math.sin(b.anim / 30 + i) * 4, 0.1); a.hy = lerp(a.hy, restY, 0.1); }
      else if (a.st === 'aim') {
        a.tx = lerp(a.tx, clamp(p.x, b.l + 16, b.x - 76), 0.06 * dt);
        a.hx = lerp(a.hx, a.tx, 0.15); a.hy = lerp(a.hy, GROUND - 124, 0.1);
        if (a.t <= 0) { a.st = 'drop'; a.t = 7; a.hit = false; }
      } else if (a.st === 'drop') {
        a.hy = lerp(a.hy, GROUND - 10, 0.5);
        if (!a.hit) { const r = enemyStrike({ x: a.hx - 12, y: a.hy - 10, w: 24, h: 20 }, 16, a.hx, b); if (r !== 'miss') a.hit = true; }
        if (a.t <= 0 && a.st === 'drop') { a.st = 'down'; a.t = 70 * sp; G.cam.shake = 6; sfx('crush'); dust(a.hx, GROUND, 14); G.parts.push({ type: 'crack', x: a.hx, y: GROUND, t: 100, max: 100 }); b.open = Math.max(b.open, 110 * (b.phase === 2 ? 0.8 : 1)); }
      } else if (a.st === 'down') { a.hy = GROUND - 10; if (a.t <= 0) a.st = 'rest'; }
    });
    switch (b.st) {
      case 'idle':
        if (b.t <= 0) {
          const r = Math.random(), alive = G.enemies.filter(e => e.hp > 0).length;
          if (r < 0.5) { const n = b.phase === 2 ? 2 : 1; for (let i = 0; i < n; i++) { const a = b.arms[(b.armI + i) % 2]; a.st = 'aim'; a.t = (56 + i * 28) * sp; a.tx = p.x; } b.armI++; b.st = 'wait'; b.t = 150 * sp; sfx('servo'); }
          else if (r < 0.78 || alive >= 3) { b.st = 'laserWind'; b.t = 10; sfx('charge'); }
          else { b.st = 'spawn'; b.t = 40; }
        }
        break;
      case 'wait': if (b.t <= 0) { b.st = 'idle'; b.t = 30; } break;
      case 'laserWind': {
        const high = Math.random() < 0.5;
        addHaz({ type: 'hbeam', x1: b.l, x2: coreX() - 12, y: high ? GROUND - 26 : GROUND - 6, hh: 9, warn: 50 * sp, act: 26, dmg: 14, src: b });
        if (b.phase === 2) addHaz({ type: 'hbeam', x1: b.l, x2: coreX() - 12, y: high ? GROUND - 6 : GROUND - 26, hh: 9, warn: 50 * sp + 62, act: 22, dmg: 14, src: b });
        b.st = 'laser'; b.t = 50 * sp + (b.phase === 2 ? 92 : 32);
        break;
      }
      case 'laser': if (b.t <= 0) { b.st = 'idle'; b.t = 40; b.open = Math.max(b.open, 70); sysMsg('코어 과열 — 개방', 'good', true); } break;
      case 'spawn': if (b.t <= 0) { spawnEnemy(Math.random() < 0.5 ? 'cop' : 'drone', b.x - 90); if (b.phase === 2) spawnEnemy('shield', b.x - 100); b.st = 'idle'; b.t = 50; } break;
    }
  };
  b.draw = () => {
    const X = Math.round(b.x), cx = coreX(), cy = coreY();
    ctx.drawImage(A.body, X - A.ax, GROUND - A.ay + 1);
    if (b.flash > 1) { ctx.globalAlpha = 0.4; ctx.drawImage(A.bodyW || (A.bodyW = tinted(A.body, '#ffffff')), X - A.ax, GROUND - A.ay + 1); ctx.globalAlpha = 1; }
    if (G.t % 8 === 0) G.parts.push({ type: 'dust', x: X - A.ax + 103 + rnd(-2, 2), y: GROUND - A.ay - 2, vx: rnd(-0.2, 0.2), vy: -0.5, t: 0, f: FX.smoke, spd: 0.06 });
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(180,107,255,${Math.max(0, 0.2 + 0.35 * Math.sin(b.anim / 6 + i)) * b.power})`; ctx.fillRect(X - 56, GROUND - 46 - i * 9, 120, 1); }
    const op = b.open > 0;
    glowDot(cx, cy, op ? 28 : 16, '#c070ff', (op ? 0.8 : 0.5) * b.power);
    ctx.globalCompositeOperation = 'source-over';
    rect(cx - 10, cy - 10, 20, 20, '#7a30c0'); rect(cx - 8, cy - 8, 16, 16, '#c070ff'); rect(cx - 5, cy - 5, 10, 10, '#f0d8ff'); rect(cx - 2, cy - 2, 4, 4, '#ffffff');
    const shut = op ? (b.open < 12 ? 12 - b.open : 1) : 11;
    rect(cx - 12, cy - 12, 24, shut, '#4d5466'); rect(cx - 12, cy + 12 - shut, 24, shut, '#4d5466');
    if (shut > 1) { rect(cx - 12, cy - 12 + shut - 1, 24, 1, '#7a8296'); rect(cx - 12, cy + 12 - shut, 24, 1, '#2a2d36'); }
    b.arms.forEach(a => {
      const mx = (a.sx + a.hx) / 2 - 6, my = Math.min(a.sy, a.hy) - 22;
      beamOnCtx(a.sx, a.sy, mx, my, 8, A.armCols); beamOnCtx(mx, my, a.hx, a.hy - 8, 7, A.armCols);
      ctx.drawImage(A.joint, Math.round(mx) - 7, Math.round(my) - 7); ctx.drawImage(A.joint, Math.round(a.sx) - 7, Math.round(a.sy) - 7);
      const hot = a.st === 'aim' && Math.floor(b.anim / 3) % 2;
      ctx.drawImage(hot ? A.clawHot : A.claw, Math.round(a.hx) - 13, Math.round(a.hy) - 12);
      if (a.st === 'aim') { ctx.globalAlpha = 0.55; rect(a.tx - 12, GROUND - 2, 24, 2, '#ff3344'); rect(a.tx, GROUND - 40, 1, 38, '#ff3344'); ctx.globalAlpha = 1; }
      if (a.st === 'down' && b.anim % 4 < 1) bolt(a.hx, a.hy, a.sx, a.sy, '#c070ff', 6, 3);
    });
    if (b.power < 1 && Math.random() < 0.3) bolt(cx, cy, cx + rnd(-40, 40), cy - rnd(20, 80), '#c070ff', 5, 4);
  };
  return b;
}

// ============================================================
//  3. 기계와 인간의 융합체
// ============================================================
function makeFusion(l) {
  const b = bossBase({ name: '기계와 인간의 융합체', tag: '분류 불명 · 생체 융합', threat: 3, kind: 'fusion', x: l + 250, y: -40, vx: 0, vy: 0, w: 20, h: 30, hp: 880, max: 880, l, r: l + AW, onG: false, poise: 0, entering: true });
  b.hurtboxes = () => [{ id: 'body', x: b.x - 10, y: b.y - 30, w: 20, h: 30 }];
  b.hit = (part, dmg) => {
    const weak = b.st === 'stagger'; bossDamage(b, dmg * (weak ? 1.4 : 1));
    b.poise++;
    if (b.poise >= 12 && (b.st === 'idle' || b.st === 'swipe')) { b.poise = 0; b.st = 'flinch'; b.t = 26; b.vx = -b.face * 2; }
    return weak ? 'weak' : 'ok';
  };
  b.onParry = () => { b.st = 'stagger'; b.t = 80; b.vx = -b.face * 1.5; bigText('BREAK', b.x, b.y - 40, '#ffd24a'); };
  b.lights = () => [{ x: b.x + b.face * 4, y: b.y - 24, r: 46, c: '#ff3344', a: 0.3 }];
  b.focus = () => ({ x: b.x, y: GROUND - 40 });
  b.intro = (dt) => {
    if (!b.entering) return true;
    b.vy += 0.3 * dt; b.y += b.vy * dt;
    if (b.y >= GROUND) { b.y = GROUND; b.vy = 0; b.onG = true; b.entering = false; G.cam.shake = 9; sfx('bigboom'); dust(b.x, GROUND, 20); scrap(b.x, GROUND - 20, 14); }
    return false;
  };
  b.update = (dt) => {
    const mk = G.fx.transcend > 0 ? 0.5 : 1, p = target(); b.anim += dt;
    if (b.flash > 0) b.flash -= dt;
    b.t -= dt;
    const dx = p.x - b.x, adx = Math.abs(dx);
    const sp = b.phase === 2 ? 0.72 : 1, spd = (b.phase === 2 ? 1.3 : 1) * mk;
    switch (b.st) {
      case 'idle':
        b.face = Math.sign(dx) || b.face;
        b.vx = adx > 26 ? b.face * spd : b.vx * 0.7;
        if (b.t <= 0) {
          const r = Math.random();
          if (adx < 36 && r < 0.6) { b.st = 'swipeWind'; b.t = 18 * sp; b.n = 0; }
          else if (r < 0.4) { b.st = 'leapWind'; b.t = 24 * sp; }
          else if (r < 0.7) { b.st = 'throwWind'; b.t = 30 * sp; }
          else { b.st = 'poundWind'; b.t = 26 * sp; }
          b.vx = 0;
        }
        break;
      case 'swipeWind': b.vx *= 0.7; if (b.t <= 0) { b.st = 'swipe'; b.t = 8; b.hitP = false; b.vx = b.face * 2; sfx('punch'); } break;
      case 'swipe': {
        b.vx *= 0.85;
        const bx = b.face > 0 ? b.x + 4 : b.x - 32;
        if (!b.hitP && enemyStrike({ x: bx, y: b.y - 28, w: 28, h: 24 }, 13, b.x, b) !== 'miss') b.hitP = true;
        if (b.t <= 0 && b.st === 'swipe') { b.n++; if (b.n < (b.phase === 2 ? 3 : 2)) { b.st = 'swipeWind'; b.t = 11 * sp; b.face = Math.sign(dx) || b.face; } else { b.st = 'rec'; b.t = 34 * sp; } }
        break;
      }
      case 'leapWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) { b.st = 'leap'; b.vy = -5.6; b.vx = clamp(dx / 42, -3.6, 3.6) * mk; b.onG = false; b.y -= 1; sfx('jump'); } break;
      case 'leap':
        if (b.onG) { b.st = 'rec'; b.t = 40 * sp; b.vx = 0; G.cam.shake = 5; sfx('slam'); dust(b.x, GROUND, 12); enemyStrike({ x: b.x - 22, y: GROUND - 14, w: 44, h: 14 }, 15, b.x, b); }
        break;
      case 'throwWind': b.face = Math.sign(dx) || b.face; if (b.t <= 0) {
        for (let i = 0; i < 3; i++) { const tt = 40 + i * 6, vx = (dx + rnd(-30, 30)) / tt; G.projs.push({ x: b.x, y: b.y - 28, vx, vy: -(0.15 * tt) / 2 - rnd(0, 0.6), grav: 0.15, r: 3, dmg: 10, from: 'e', life: 200, c: '#c070ff', rock: true }); }
        sfx('punch'); b.st = 'rec'; b.t = 30 * sp; }
        break;
      case 'poundWind': if (b.t <= 0) { b.st = 'pound'; b.vy = -7; b.onG = false; b.y -= 1; sfx('jump'); } break;
      case 'pound':
        b.vx = clamp((p.x - b.x) * 0.05, -2.4, 2.4) * mk;
        if (b.vy > 0) b.vy += 0.25 * dt;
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
    physics(b, dt);
  };
  b.draw = () => {
    let f = FU.idle[Math.floor(b.anim / 24) % 2];
    if (b.st.endsWith('Wind') && b.st !== 'throwWind') f = FU.wind;
    else if (b.st === 'throwWind') f = FU.throw;
    else if (b.st === 'swipe') f = FU.swipe;
    else if (b.st === 'leap' || b.st === 'pound' || !b.onG) f = FU.air;
    else if (Math.abs(b.vx) > 0.2) f = FU.walk[Math.floor(b.anim / 8) % 2];
    if (b.phase === 2) { ctx.globalCompositeOperation = 'lighter'; glowDot(b.x, b.y - 18, 26, '#ff3344', 0.18 + 0.1 * Math.sin(b.anim / 5)); ctx.globalCompositeOperation = 'source-over'; }
    drawFrame(f, b.x, b.y, b.face, bossDmgMode(b));
    if (b.st === 'stagger') for (let i = 0; i < 3; i++) rect(b.x - 6 + i * 6, b.y - 40 - ((b.anim / 4 + i) % 3), 1, 1, '#ffe36a');
    if (b.st.endsWith('Wind') && Math.floor(b.anim / 3) % 2) { ctx.globalCompositeOperation = 'lighter'; glowDot(b.x + b.face * 5, b.y - 24, 10, '#ff3344', 0.7); ctx.globalCompositeOperation = 'source-over'; }
  };
  return b;
}

// ============================================================
//  4. 침입자 제거 기구 B.T.H.
// ============================================================
function makeBTH(l) {
  const b = bossBase({ name: '침입자 제거 기구 B.T.H.', tag: '교단 방위 기구 · 요새형', threat: 4, kind: 'bth', x: l + 254, hp: 900, max: 900, l, r: l + AW, st: 'dormant', t: 0, kneel: 0, ft: 1 });
  const A = BA.bth;
  b.conduits = [l + 54, l + 124, l + 190].map((x, i) => ({ x, hp: 150, max: 150, id: 'c' + i, flash: 0 }));
  const live = () => b.conduits.filter(c => c.hp > 0);
  const coreY = () => GROUND - 66 + b.kneel * 42;
  b.hurtboxes = () => {
    if (b.st === 'dormant' || b.st === 'wake') return [];
    const hb = live().map(c => ({ id: c.id, x: c.x - 7, y: GROUND - 42, w: 14, h: 42 }));
    if (live().length) hb.push({ id: 'body', x: b.x - 44, y: GROUND - 132, w: 88, h: 132 });
    else hb.push({ id: 'core', x: b.x - 18, y: coreY() - 18, w: 36, h: 36 });
    return hb;
  };
  b.hit = (part, dmg) => {
    if (part.id[0] === 'c' && part.id !== 'core') {
      const c = b.conduits.find(c => c.id === part.id);
      c.hp -= dmg; c.flash = 4;
      if (c.hp <= 0) {
        fxAt(FX.boom, c.x, GROUND - 30); burst(c.x, GROUND - 30, 24, '#ffcf6a', 2.5); sfx('boom'); G.cam.shake = 6; scrap(c.x, GROUND - 30, 8);
        const n = live().length;
        sysMsg(n ? `외부 동력 차단 ${3 - n}/3` : '외부 동력 완전 차단!', 'good');
        if (!n) { b.st = 'kneelAnim'; b.t = 80; G.haz = G.haz.filter(h => h.src !== b); sfx('servo'); }
      }
      return 'ok';
    }
    if (part.id === 'body') return 'immune';
    const weak = b.st === 'stagger'; bossDamage(b, dmg * (weak ? 1.5 : 1)); return weak ? 'weak' : 'ok';
  };
  b.onParry = () => { if (b.st === 'flash' || b.st === 'flashWind') { b.st = 'stagger'; b.t = 90; bigText('REFLECT', b.x, coreY() - 30, '#ffd24a'); } };
  b.lights = () => {
    if (b.st === 'dormant') return [{ x: b.x, y: coreY(), r: 50, c: '#ffd8a0', a: 0.34 }];
    const charge = b.st === 'flashWind' ? (1 - b.t / b.ft) : 0;
    const ls = [{ x: b.x, y: coreY(), r: 120 + charge * 140, c: '#ff3344', a: 0.32 + charge * 0.45 }];
    live().forEach(c => ls.push({ x: c.x, y: GROUND - 44, r: 30, c: '#ffcf6a', a: 0.28, flicker: true }));
    return ls;
  };
  b.focus = () => ({ x: b.x, y: GROUND - 70 });
  b.intro = () => true;
  b.wake = () => { b.st = 'idle'; b.t = 70; };
  b.update = (dt) => {
    const p = G.player; b.anim += dt;
    if (b.flash > 0) b.flash -= dt;
    b.conduits.forEach(c => { if (c.flash > 0) c.flash -= dt; });
    b.t -= dt;
    const sp = (live().length ? 1 : 0.78) * (b.phase === 2 ? 0.86 : 1);
    switch (b.st) {
      case 'dormant': case 'wake': return;
      case 'idle':
        if (b.t <= 0) {
          const near = live().find(c => Math.abs(c.x - p.x) < 30), r = Math.random();
          if (near && r < 0.55) { addHaz({ type: 'beam', x: p.x, w: 14, warn: 42, act: 18, dmg: 14, src: b }); b.st = 'cool'; b.t = 74; }
          else if (r < 0.38) { b.st = 'sweepWind'; b.t = 4; }
          else if (r < 0.66) { for (let i = 0; i < (live().length ? 1 : 2); i++) addHaz({ type: 'beam', x: p.x, follow: true, lock: 18, w: 14, warn: (64 + i * 34) * sp, act: 18, dmg: 14, src: b }); b.st = 'cool'; b.t = 112 * sp; }
          else { b.st = 'flashWind'; b.ft = b.t = 74 * sp; sfx('charge'); }
        }
        break;
      case 'sweepWind': {
        const high = Math.random() < 0.5;
        addHaz({ type: 'sweep', x1: b.x - 40, x2: b.l + 2, y: high ? GROUND - 26 : GROUND - 6, warn: 48 * sp, dur: 32 * sp, dmg: 14, src: b, high });
        b.st = 'sweep'; b.t = 48 * sp + 32 * sp + 22; sfx('servo');
        break;
      }
      case 'sweep': case 'cool': if (b.t <= 0) { b.st = 'idle'; b.t = 26 * sp; } break;
      case 'flashWind':
        if (b.t <= 0) {
          b.st = 'flash'; b.t = 18; G.flash = 14; G.flashC = '#ff2a3a'; sfx('bigboom');
          const r = hurtPlayer(16, b.x, { attacker: b, special: true });
          if (r === 'hit') { G.blind = 170; sysMsg('시야 상실', 'warn'); }
        }
        break;
      case 'flash': if (b.t <= 0 && b.st === 'flash') { b.st = 'idle'; b.t = 50 * sp; } break;
      case 'stagger': if (b.t <= 0) { b.st = 'idle'; b.t = 20; } break;
      case 'kneelAnim':
        b.kneel = Math.min(1, b.kneel + 0.018 * dt); G.cam.shake = Math.max(G.cam.shake, 2);
        if (b.t <= 0) { b.kneel = 1; b.st = 'idle'; b.t = 40; banner('CORE EXPOSED', '코어 노출 — 지금!', '#ffd24a'); }
        break;
    }
  };
  b.draw = () => {
    const kn = Math.round(b.kneel * 42), X = Math.round(b.x), cy = coreY();
    const dorm = b.st === 'dormant';
    live().forEach(c => {
      ctx.strokeStyle = '#2a1e18'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, GROUND - 40);
      ctx.quadraticCurveTo((c.x + b.x) / 2, GROUND - 4, b.x - 40, GROUND - 40 + kn); ctx.stroke();
      ctx.strokeStyle = `rgba(255,207,106,${0.35 + 0.25 * Math.sin(b.anim / 5 + c.x)})`; ctx.lineWidth = 1; ctx.stroke();
    });
    if (!dorm) {
      const legs = [[-40, -66, -62], [-26, -40, -44], [26, 40, 44], [40, 66, 62]];
      for (const [hx, kx, fx] of legs) {
        const hy = GROUND - 36 + kn, ky = GROUND - 62 + kn * 0.6;
        beamOnCtx(X + hx, hy, X + kx, ky, 6, A.legCols); beamOnCtx(X + kx, ky, X + fx, GROUND - 4, 5, A.legCols);
        ctx.drawImage(A.joint, X + kx - 7, Math.round(ky) - 7); ctx.drawImage(A.foot, X + fx - 8, GROUND - 9);
      }
      ctx.save(); ctx.beginPath(); ctx.rect(X - 130, -400, 260, GROUND + 400 + 1); ctx.clip();
      ctx.drawImage(A.body, X - A.ax, GROUND - A.ay + kn);
      if (b.flash > 1) { ctx.globalAlpha = 0.4; ctx.drawImage(A.bodyW || (A.bodyW = tinted(A.body, '#ffffff')), X - A.ax, GROUND - A.ay + kn); ctx.globalAlpha = 1; }
      ctx.restore();
      const sw = G.haz.find(h => h.type === 'sweep' && h.src === b);
      const hx = sw && sw.t >= sw.warn ? sw.x : X - 70, hy = sw ? sw.y : GROUND - 70 + kn;
      const ex = (X - 44 + hx) / 2, ey = Math.min(GROUND - 104 + kn, hy - 20);
      beamOnCtx(X - 44, GROUND - 100 + kn, ex, ey, 6, A.armCols); beamOnCtx(ex, ey, hx + 8, hy, 5, A.armCols);
      ctx.drawImage(A.joint, Math.round(ex) - 7, Math.round(ey) - 7);
      if (sw && sw.t < sw.warn && Math.floor(b.anim / 3) % 2) ctx.globalAlpha = 0.5;
      ctx.drawImage(A.blade, Math.round(hx) - 22, Math.round(hy) - 5); ctx.globalAlpha = 1;
      beamOnCtx(X + 44, GROUND - 100 + kn, X + 66, GROUND - 74 + kn, 6, A.armCols);
    }
    const charge = b.st === 'flashWind' ? (1 - b.t / b.ft) : 0;
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a0 = i / segs * Math.PI * 2 + b.anim / 120, col = dorm ? ['#5a4a2a', '#4a3a24'][i % 2] : ['#a01828', '#6a1a6a', '#b08a2a'][i % 3];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X, cy); ctx.arc(X, cy, 22, a0, a0 + Math.PI * 2 / segs - 0.08); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter'; glowDot(X, cy, 26 + charge * 40, dorm ? '#ffd8a0' : '#ff3344', 0.55 + charge * 0.4); ctx.globalCompositeOperation = 'source-over';
    rect(X - 10, cy - 10, 20, 20, dorm ? '#ffd8a0' : '#ff3344'); rect(X - 7, cy - 7, 14, 14, dorm ? '#fff2d8' : '#ff9aa4'); rect(X - 3, cy - 3, 6, 6, '#ffffff');
    if (b.st === 'flashWind' && charge > 0.5 && G.t % 4 < 2) { ctx.globalAlpha = (charge - 0.5) * 1.6; rect(X - 14, cy - 14, 28, 28, '#ffffff'); ctx.globalAlpha = 1; }
    b.conduits.forEach(c => {
      if (c.hp <= 0) { rect(c.x - 7, GROUND - 12, 14, 12, '#1a1618'); rect(c.x - 5, GROUND - 16, 3, 4, '#2a2224'); if (G.t % 30 < 1) spark(c.x, GROUND - 14, '#ffcf6a', 2); return; }
      ctx.drawImage(A.conduit, c.x - 8, GROUND - 44);
      if (c.flash > 0) { ctx.globalAlpha = 0.6; rect(c.x - 7, GROUND - 42, 14, 42, '#ffffff'); ctx.globalAlpha = 1; }
      rect(c.x - 2, GROUND - 36, 4, 30, `rgba(255,207,106,${0.6 + 0.3 * Math.sin(b.anim / 4 + c.x)})`);
      rect(c.x - 7, GROUND - 49, 14, 3, '#0c0b12'); rect(c.x - 6, GROUND - 48, 12 * c.hp / c.max, 1, '#ffcf6a');
    });
  };
  return b;
}

const BOSS_MAKERS = { giantCop: makeGiantCop, generator: makeGenerator, fusion: makeFusion, bth: makeBTH };
