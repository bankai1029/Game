'use strict';
// ============================================================
//  플레이어 · 적 · 투사체 · 파티클
// ============================================================

function hexA(c, a) {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

// ---------- 공통 물리 ----------
function bounds() {
  if (G.lock) return [G.lock.l, G.lock.r];
  let l = 0;
  if (G.chase) l = Math.max(0, G.chase.x - 30);
  return [l, G.sec.len];
}
function physics(e, k = 1) {
  if (!e.fly) { e.vy += GRAV * (e.gmul || 1) * k; if (e.vy > MAXFALL) e.vy = MAXFALL; }
  const oy = e.y;
  e.x += e.vx * k; e.y += e.vy * k;
  e.onG = false;
  if (!e.fly) {
    if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; e.onG = true; }
    else if (e.vy >= 0 && !(e.drop > 0)) {
      for (const p of G.plats) {
        if (e.x + e.w / 2 > p.x && e.x - e.w / 2 < p.x + p.w && oy <= p.y + 0.5 && e.y >= p.y) { e.y = p.y; e.vy = 0; e.onG = true; break; }
      }
    }
  }
  const [L, R] = bounds();
  if (e.x - e.w / 2 < L) { e.x = L + e.w / 2; if (e.vx < 0) e.vx = 0; }
  if (e.x + e.w / 2 > R) { e.x = R - e.w / 2; if (e.vx > 0) e.vx = 0; }
  if (e.drop > 0) e.drop--;
}
function body(e) { return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h }; }

// ---------- 플레이어 ----------
const maxHp = () => PLAYER_BASE.hp + (G.save.lvl - 1) * PLAYER_BASE.hpPerLv;
const playerAtk = () => PLAYER_BASE.atk + (G.save.lvl - 1) * PLAYER_BASE.atkPerLv;

// box = [앞쪽 거리, 발 기준 y, 너비, 높이]
const ATK = {
  1:   { dur: 17, act: [4, 8], cancel: 9, box: [3, -12, 14, 8], dmg: 1.0, kx: 2.2, ky: -0.8, pose: 'punch', sfx: 'punch' },
  2:   { dur: 21, act: [5, 10], cancel: 11, box: [1, -21, 13, 20], dmg: 1.25, kx: 0.9, ky: -3.8, pose: 'upper', sfx: 'upper', type: 'up' },
  air: { dur: 15, act: [3, 8], cancel: 9, box: [2, -14, 14, 10], dmg: 0.9, kx: 1.8, ky: -1.6, pose: 'air', sfx: 'punch' },
};

function makePlayer(x, y = GROUND) {
  return { x, y, vx: 0, vy: 0, w: 8, h: 15, face: 1, onG: true, st: 'normal', stT: 0, atk: null, buf: false, hitIds: new Set(),
    inv: 0, hp: maxHp(), dodgeCd: 0, jumps: 0, anim: 0, slamPh: 0, airN: 0, ghosts: [] };
}
function setSt(p, st) { p.st = st; p.stT = 0; }

function startAtk(p, key) {
  p.atk = key; p.buf = false; p.hitIds = new Set(); setSt(p, 'attack');
  if (key === 'air') { p.airN++; if (p.vy > 0) p.vy *= 0.3; }
  if (Input.down.left) p.face = -1; if (Input.down.right) p.face = 1;
}
function startSlam(p, fromAir) {
  setSt(p, 'slam'); p.hitIds = new Set(); p.buf = false;
  if (fromAir) { p.slamPh = 1; p.vy = 6.5; p.vx = 0; }
  else { p.slamPh = 0; p.vy = G.fx.gravity > 0 ? -5 : -4.2; p.vx = p.face * 0.9; sfx('jump'); }
}

function updPlayer() {
  const p = G.player, I = Input.down, Pr = Input.pressed;
  p.anim++; p.stT++;
  if (p.inv > 0) p.inv--; if (p.dodgeCd > 0) p.dodgeCd--;
  p.ghosts = p.ghosts.filter(g => --g.t > 0);
  const gravOn = G.fx.gravity > 0;
  p.gmul = gravOn ? 0.8 : 1;

  if (p.st === 'dead') { p.vx *= 0.9; physics(p); return; }
  if (p.st === 'hurt') { p.vx *= 0.9; physics(p); if (p.stT > 16) setSt(p, 'normal'); return; }
  if (p.st === 'cut') { p.vx = 0; physics(p); return; }

  if (Input.skill >= 0) useSkill(Input.skill);

  const atkDef = p.st === 'attack' ? ATK[p.atk] : null;
  const canCancel = p.st === 'normal' || (atkDef && p.stT > atkDef.act[1]) || (p.st === 'parry' && p.stT > 12);

  if (Pr.dodge && p.dodgeCd <= 0 && canCancel) {
    if (I.left) p.face = -1; if (I.right) p.face = 1;
    setSt(p, 'dodge'); p.dodgeCd = 34; p.inv = Math.max(p.inv, 14); p.vy = Math.min(p.vy, 0) * 0.3; sfx('dash');
  } else if (Pr.parry && canCancel) {
    setSt(p, 'parry'); p.vx = 0;
  }

  if (p.st === 'normal') {
    let mv = 0; if (I.left) mv -= 1; if (I.right) mv += 1;
    if (mv) p.face = mv;
    const spd = 1.65;
    p.vx = lerp(p.vx, mv * spd, p.onG ? 0.35 : 0.15);
    if (p.onG) { p.jumps = 0; p.airN = 0; }
    if (Pr.jump) {
      if (I.down && p.onG && p.y < GROUND) { p.drop = 10; p.y += 1; }
      else if (p.onG || (gravOn && p.jumps < 2) || (p.jumps === 0 && p.coyote > 0)) {
        p.vy = gravOn ? -6.3 : -5.2; p.jumps = p.onG ? 1 : p.jumps + 1; p.onG = false; sfx('jump');
        if (p.jumps > 1) burst(p.x, p.y, 6, '#52f2ff', 1.2);
      }
    }
    if (Pr.attack) {
      if (p.onG) startAtk(p, 1);
      else if (I.down) startSlam(p, true);
      else if (p.airN < 3) startAtk(p, 'air');
    }
  } else if (p.st === 'attack') {
    const a = ATK[p.atk];
    if (Pr.attack) p.buf = true;
    p.vx *= 0.75;
    if (p.atk === 1 && p.stT === a.act[0]) p.vx = p.face * 1.2;
    if (p.atk === 2 && p.stT === a.act[0]) { p.vy = -1.4; }
    if (p.stT === a.act[0]) sfx(a.sfx);
    if (p.stT >= a.act[0] && p.stT <= a.act[1]) {
      const b = a.box, bx = p.face > 0 ? p.x + b[0] : p.x - b[0] - b[2];
      playerHit({ x: bx, y: p.y + b[1], w: b[2], h: b[3] }, a.dmg, a.kx * p.face, a.ky, { type: a.type || 'punch' });
    }
    if (p.stT >= a.cancel && p.buf) {
      if (p.atk === 1 && p.onG) startAtk(p, 2);
      else if (p.atk === 2) startSlam(p, false);
      else if (p.atk === 'air' && !p.onG && p.airN < 3) startAtk(p, Input.down.down ? 'slam' : 'air');
      else if (p.atk === 'air' && p.onG) startAtk(p, 1);
      if (p.atk === 'slam') startSlam(p, true);
    } else if (p.stT >= a.dur) setSt(p, 'normal');
  } else if (p.st === 'slam') {
    if (p.slamPh === 0) {
      if (p.vy >= -0.5 || p.stT > 18) { p.slamPh = 1; p.vy = 6.5; p.vx = 0; p.hitIds = new Set(); }
    } else if (p.slamPh === 1) {
      p.vy = 6.5;
      playerHit({ x: p.x - 8, y: p.y - 10, w: 16, h: 14 }, 0.8, 0, 3, { type: 'slam', noRehit: true });
      if (p.onG) {
        p.slamPh = 2; p.stT = 0; p.hitIds = new Set();
        playerHit({ x: p.x - 24, y: p.y - 14, w: 48, h: 16 }, 1.8, 3.2, -2.4, { type: 'slam', radial: true });
        G.cam.shake = 5; sfx('slam'); dust(p.x, p.y, 14);
        G.parts.push({ type: 'ring', x: p.x, y: p.y, t: 14, max: 14 });
      }
    } else if (p.stT > 14) setSt(p, 'normal');
  } else if (p.st === 'dodge') {
    p.vx = p.face * 4.2; p.vy = Math.min(p.vy, 0.5);
    if (p.stT % 3 === 0) p.ghosts.push({ x: p.x, y: p.y, face: p.face, t: 10 });
    if (p.stT > 13) { setSt(p, 'normal'); p.vx = p.face * 1.4; }
  } else if (p.st === 'parry') {
    p.vx *= 0.6;
    if (p.stT > 22) setSt(p, 'normal');
  }
  p.coyote = p.onG ? 6 : (p.coyote || 0) - 1;
  physics(p);
}

function playerPose(p) {
  if (p.st === 'dead') return 'dead';
  if (p.st === 'hurt') return 'hurt';
  if (p.st === 'dodge') return 'dodge';
  if (p.st === 'parry') return 'parry';
  if (p.st === 'slam') return p.slamPh === 0 ? 'slamUp' : (p.slamPh === 1 ? 'slamDown' : 'upper0');
  if (p.st === 'attack') {
    const a = ATK[p.atk];
    if (p.stT < a.act[0]) return p.atk === 2 ? 'upper0' : (p.atk === 1 ? 'punch0' : 'jump');
    return a.pose;
  }
  if (p.st === 'cut') return p.cutPose || 'idle';
  if (!p.onG) return p.vy < 0 ? 'jump' : 'fall';
  if (Math.abs(p.vx) > 0.3) return 'run';
  return 'idle';
}

function drawPlayer() {
  const p = G.player;
  p.ghosts.forEach(g => drawHuman(g.x, g.y, g.face, 'dodge', 0, PAL.holo, g.t / 30));
  if (p.inv > 0 && p.st !== 'dodge' && p.st !== 'parry' && Math.floor(p.inv / 3) % 2 && p.st !== 'dead') return;
  if (G.fx.overload > 0) { ctx.globalCompositeOperation = 'lighter'; glow(p.x, p.y - 8, 16, 'rgba(255,90,60,A)', 0.35 + Math.sin(p.anim / 4) * 0.1); ctx.globalCompositeOperation = 'source-over'; }
  if (G.fx.overclock > 0) { ctx.globalCompositeOperation = 'lighter'; glow(p.x, p.y - 8, 14, 'rgba(82,242,255,A)', 0.3); ctx.globalCompositeOperation = 'source-over'; }
  drawHuman(p.x, p.y, p.face, playerPose(p), p.anim, PAL.ae);
  if (p.st === 'parry' && p.stT <= 11) { ctx.globalCompositeOperation = 'lighter'; glow(p.x + p.face * 6, p.y - 9, 10, 'rgba(82,242,255,A)', 0.5); ctx.globalCompositeOperation = 'source-over'; }
}

// ---------- 플레이어 공격 판정 ----------
function playerHit(box, mul, kx, ky, opt = {}) {
  const p = G.player;
  const targets = [];
  G.enemies.forEach(e => { if (e.hp > 0) targets.push({ obj: e, box: body(e) }); });
  if (G.boss && G.boss.alive) G.boss.hurtboxes().forEach(h => targets.push({ obj: G.boss, part: h, box: h }));
  if (G.dbgBoxes) G.dbgBoxes.push(box);
  for (const t of targets) {
    const key = t.part ? 'boss:' + t.part.id : t.obj;
    if (p.hitIds.has(key)) continue;
    if (!overlap(box, t.box)) continue;
    p.hitIds.add(key);
    let dkx = kx;
    if (opt.radial) dkx = Math.sign((t.box.x + t.box.w / 2) - p.x || p.face) * Math.abs(kx);
    const ov = G.fx.overload > 0;
    const dmg = playerAtk() * mul * (ov ? 2 : 1) * rnd(0.92, 1.08);
    const hx = clamp(p.x + p.face * 10, t.box.x, t.box.x + t.box.w), hy = clamp(box.y + box.h / 2, t.box.y, t.box.y + t.box.h);
    if (t.part) {
      const res = G.boss.hit(t.part, dmg, opt);
      if (res === 'immune') { spark(hx, hy, '#7fb8ff', 5); sfx('block'); toastOnce('무효 — 외부 동력 연결 중'); continue; }
      spark(hx, hy, ov ? '#ff7a4a' : '#ffffff', 7);
    } else {
      damageEnemy(t.obj, dmg, dkx * (ov ? 1.8 : 1), ky, opt, hx, hy);
    }
    G.hitstop = Math.max(G.hitstop, opt.type === 'slam' ? 5 : 3);
    addCombo();
    sfx('hit');
  }
}

function damageEnemy(e, dmg, kx, ky, opt, hx, hy) {
  const d = ENEMY[e.type];
  const fromFront = Math.sign(G.player.x - e.x) === e.face;
  if (d.shield && !e.shieldOff && !(G.fx.jam > 0) && fromFront && opt.type === 'punch' && e.st !== 'stun') {
    dmg *= 0.1; kx *= 0.3; spark(hx, hy, '#9cc8ff', 5); sfx('block');
    e.guardHits = (e.guardHits || 0) + 1;
    if (e.guardHits >= 4) { e.guardHits = 0; e.st = 'stun'; e.t = 60; toast('가드 붕괴'); }
  } else {
    spark(hx, hy, G.fx.overload > 0 ? '#ff7a4a' : '#ffffff', 7);
  }
  if (opt.type === 'up' || opt.type === 'slam') { if (d.shield && !e.shieldOff) { e.shieldOff = true; spark(e.x, e.y - 10, '#9cc8ff', 10); } }
  e.hp -= dmg; e.flash = 4;
  e.hitstun = d.heavy ? 10 : 16;
  e.vx = kx * (d.heavy ? 0.5 : 1);
  if (!d.fly) e.vy = ky * (d.heavy ? 0.6 : 1); else e.vy = ky * 0.4;
  if (e.st === 'wind' || e.st === 'atk') { e.st = 'idle'; e.t = 20; }
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  e.hp = 0; e.dead = 40; sfx('boom');
  burst(e.x, e.y - 10, 16, '#c070ff', 2.2); burst(e.x, e.y - 10, 8, '#ffffff', 1.5);
  gainExp(ENEMY[e.type].exp);
  if (Math.random() < 0.2) G.pickups.push({ kind: 'heal', x: e.x, y: e.y - 6, vy: -2, t: 0 });
}

let comboTimer = null;
function addCombo() {
  G.combo++; G.comboT = 90;
}

// ---------- 플레이어 피격 ----------
function hurtPlayer(dmg, srcX, opt = {}) {
  const p = G.player;
  if (!p || p.st === 'dead' || p.st === 'cut') return 'miss';
  const parrying = (p.st === 'parry' && p.stT <= 11) || G.fx.overclock > 0;
  if (parrying && !opt.unparryable) {
    if (p.st === 'parry') p.stT = 12;
    p.inv = Math.max(p.inv, 20);
    G.hitstop = 8; G.flash = 4; G.flashC = '#52f2ff';
    spark(p.x + p.face * 6, p.y - 9, '#52f2ff', 14); sfx('parry');
    if (opt.attacker) {
      if (opt.attacker.boss) opt.attacker.onParry && opt.attacker.onParry();
      else { opt.attacker.st = 'stun'; opt.attacker.t = 70; opt.attacker.vx = -opt.attacker.face * 1.5; }
    }
    toastOnce('패링!');
    return 'parry';
  }
  if (p.inv > 0) return 'miss';
  if (opt.special && G.fx.jam > 0) dmg *= 0.5;
  p.hp -= dmg; p.inv = 50; setSt(p, 'hurt');
  p.vx = Math.sign(p.x - srcX || -p.face) * 2.2; p.vy = -2;
  G.cam.shake = 4; G.flash = 5; G.flashC = '#ff3344'; sfx('hurt');
  G.combo = 0;
  if (p.hp <= 0) { p.hp = 0; setSt(p, 'dead'); p.vy = -3; onPlayerDead(); }
  return 'hit';
}

// 적의 공격 박스 → 디코이 또는 플레이어
function enemyStrike(box, dmg, srcX, attacker, opt = {}) {
  if (G.decoy && G.decoy.hp > 0 && overlap(box, body(G.decoy))) { G.decoy.hp -= dmg; spark(G.decoy.x, G.decoy.y - 8, '#52f2ff', 6); return 'decoy'; }
  if (overlap(box, body(G.player))) return hurtPlayer(dmg, srcX, Object.assign({ attacker }, opt));
  return 'miss';
}
function target() { return (G.decoy && G.decoy.hp > 0) ? G.decoy : G.player; }

// ---------- 적 ----------
function spawnEnemy(type, side) {
  const d = ENEMY[type];
  const [L, R] = bounds();
  let x = side === 'l' ? L + 14 : side === 'r' ? R - 14 : side;
  x += rnd(-8, 8);
  const e = { type, x, y: d.fly ? GROUND - 50 - rnd(0, 20) : GROUND - 60, vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, max: d.hp, face: -1,
    st: 'idle', t: 30 + rnd(0, 30), flash: 0, hitstun: 0, fly: !!d.fly, cd: rnd(40, 90) };
  if (d.fly) e.hoverY = e.y;
  G.enemies.push(e);
  burst(x, e.y - 8, 8, '#c070ff', 1.5);
  return e;
}

function updEnemy(e) {
  const d = ENEMY[e.type];
  if (e.hp <= 0) { e.dead--; if (!e.fly) physics(e); return; }
  const k = G.fx.slow > 0 ? 0.35 : 1;
  const mk = G.fx.transcend > 0 ? 0.4 : 1;
  if (e.flash > 0) e.flash--;
  if (e.hitstun > 0) {
    e.hitstun -= k; e.vx *= 0.92;
    if (e.fly) { e.vy *= 0.9; e.y += e.vy * k; e.x += e.vx * k; const [L, R] = bounds(); e.x = clamp(e.x, L + 6, R - 6); e.y = Math.min(e.y, GROUND - 6); }
    else physics(e, k);
    return;
  }
  const tg = target();
  const dx = tg.x - e.x, adx = Math.abs(dx);
  e.t -= k; e.cd -= k;
  if (e.st === 'stun') {
    e.vx *= 0.9; if (e.fly) { e.y += 0.3 * k; } else physics(e, k);
    if (e.t <= 0) { e.st = 'idle'; e.t = 20; }
    return;
  }
  if (e.fly) {
    // 드론: 거리 유지 + 사격
    if (e.st === 'idle') {
      e.face = Math.sign(dx) || e.face;
      const want = tg.x - e.face * 70;
      e.vx = lerp(e.vx, clamp((want - e.x) * 0.03, -d.spd, d.spd) * mk, 0.1);
      e.hoverY = lerp(e.hoverY, GROUND - 46 + Math.sin(G.t / 40 + e.x) * 8, 0.05);
      e.vy = (e.hoverY - e.y) * 0.08;
      if (e.cd <= 0 && adx < 170) { e.st = 'wind'; e.t = 32; }
    } else if (e.st === 'wind') {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.t <= 0) {
        const ang = Math.atan2((tg.y - 8) - (e.y - 2), tg.x - e.x), s = 2.2;
        G.projs.push({ x: e.x, y: e.y - 2, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 2, dmg: d.dmg, from: 'e', life: 200, c: '#c070ff', src: e, special: true });
        sfx('zap'); e.st = 'idle'; e.cd = rnd(110, 160);
      }
    }
    e.x += e.vx * k; e.y += e.vy * k;
    const [L, R] = bounds(); e.x = clamp(e.x, L + 6, R - 6);
    return;
  }
  // 지상형
  const reach = e.type === 'shield' ? 20 : 18;
  if (e.st === 'idle') {
    e.face = Math.sign(dx) || e.face;
    if (adx > reach - 2) e.vx = e.face * d.spd * mk * (e.onG ? 1 : 0.5);
    else e.vx *= 0.7;
    if (adx < reach + 4 && e.cd <= 0 && Math.abs(tg.y - e.y) < 20) { e.st = 'wind'; e.t = e.type === 'sec' ? 16 : 24; e.vx = 0; }
  } else if (e.st === 'wind') {
    e.vx *= 0.7;
    if (e.t <= 0) {
      e.st = 'atk'; e.t = 10; e.struck = false;
      if (e.type === 'shield') e.vx = e.face * 3;
      if (e.type === 'sec') e.vx = e.face * 2;
    }
  } else if (e.st === 'atk') {
    e.vx *= 0.85;
    if (!e.struck) {
      const bx = e.face > 0 ? e.x + 2 : e.x - 2 - 18;
      const r = enemyStrike({ x: bx, y: e.y - 16, w: 18, h: 13 }, d.dmg, e.x, e);
      if (r !== 'miss') e.struck = true;
      if (e.type !== 'shield' && e.t === 9) sfx('zap');
    }
    if (e.t <= 0 && e.st === 'atk') { e.st = 'idle'; e.cd = rnd(50, 90); e.t = 10; }
  }
  physics(e, k);
}

function drawEnemy(e) {
  if (e.hp <= 0) {
    if (e.dead % 4 < 2) { ctx.globalAlpha = e.dead / 40; drawRobot(e, G.t); ctx.globalAlpha = 1; }
    return;
  }
  if (e.st === 'wind' && e.type !== 'drone') { ctx.globalCompositeOperation = 'lighter'; glow(e.x + e.face * 6, e.y - 12, 10, e.type === 'sec' ? 'rgba(255,51,68,A)' : 'rgba(192,112,255,A)', 0.5); ctx.globalCompositeOperation = 'source-over'; }
  drawRobot(e, G.t);
  if (e.st === 'stun') { for (let i = 0; i < 3; i++) rect(e.x - 5 + i * 5, e.y - 24 - ((G.t / 4 + i) % 3), 1, 1, '#ffe36a'); }
  if (e.hp < e.max) { rect(e.x - 8, e.y - e.h - 6, 16, 2, '#200'); rect(e.x - 8, e.y - e.h - 6, 16 * e.hp / e.max, 2, '#ff5a6e'); }
}

// ---------- 투사체 ----------
function updProjs() {
  const k = G.fx.slow > 0 ? 0.35 : 1;
  for (const b of G.projs) {
    const kk = k * (b.from === 'e' && G.fx.jam > 0 ? 0.5 : 1);
    if (b.grav) b.vy += b.grav * kk;
    b.x += b.vx * kk; b.y += b.vy * kk; b.life -= kk;
    if (b.y > GROUND - 1 && b.grav) { b.life = 0; burst(b.x, GROUND, 6, '#998', 1); }
    if (b.from === 'e') {
      const box = { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 };
      if (G.decoy && G.decoy.hp > 0 && overlap(box, body(G.decoy))) { G.decoy.hp -= b.dmg; b.life = 0; continue; }
      if (overlap(box, body(G.player))) {
        const r = hurtPlayer(b.dmg * (G.fx.jam > 0 ? 0.5 : 1), b.x, { proj: true });
        if (r === 'parry') { b.from = 'p'; b.vx = -b.vx * 1.6; b.vy = -Math.abs(b.vy) * 0.3; b.c = '#52f2ff'; b.life = 120; b.grav = 0; }
        else if (r === 'hit') b.life = 0;
      }
    } else if (b.from === 'p') {
      const box = { x: b.x - 3, y: b.y - 3, w: 6, h: 6 };
      for (const e of G.enemies) if (e.hp > 0 && overlap(box, body(e))) { damageEnemy(e, 25, Math.sign(b.vx) * 2, -1.5, { type: 'proj' }, b.x, b.y); b.life = 0; addCombo(); break; }
      if (b.life > 0 && G.boss && G.boss.alive) for (const h of G.boss.hurtboxes()) if (overlap(box, h)) { const r = G.boss.hit(h, 25, { type: 'proj' }); spark(b.x, b.y, r === 'immune' ? '#7fb8ff' : '#52f2ff', 8); b.life = 0; break; }
    }
  }
  G.projs = G.projs.filter(b => b.life > 0 && b.x > G.cam.x - 40 && b.x < G.cam.x + W + 40);
}
function drawProjs() {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of G.projs) { glow(b.x, b.y, b.r * 4, b.c === '#52f2ff' ? 'rgba(82,242,255,A)' : 'rgba(192,112,255,A)', 0.6); }
  ctx.globalCompositeOperation = 'source-over';
  for (const b of G.projs) { if (b.rock) { rect(b.x - 3, b.y - 3, 6, 6, '#5a4e4a'); rect(b.x - 3, b.y - 3, 6, 1, '#8a7e78'); } else rect(b.x - 1, b.y - 1, 3, 3, '#fff'); }
}

// ---------- 파티클 ----------
function spark(x, y, c, n) {
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(1, 3.2); G.parts.push({ type: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rnd(8, 16), c, g: 0.05 }); }
}
function burst(x, y, n, c, s) {
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(0.3, s); G.parts.push({ type: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, t: rnd(14, 30), c, g: 0.06 }); }
}
function dust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ type: 'p', x: x + rnd(-6, 6), y, vx: rnd(-2.5, 2.5), vy: rnd(-1.2, -0.2), t: rnd(12, 24), c: '#6a6478', g: 0.03 }); }
function updParts() {
  for (const p of G.parts) { p.t--; if (p.type === 'p') { p.vy += p.g; p.x += p.vx; p.y += p.vy; if (p.y > GROUND + 2) { p.y = GROUND + 2; p.vy *= -0.3; } } }
  G.parts = G.parts.filter(p => p.t > 0);
}
function drawParts() {
  for (const p of G.parts) {
    if (p.type === 'p') { ctx.globalAlpha = Math.min(1, p.t / 10); rect(p.x, p.y, 1, 1, p.c); }
    else if (p.type === 'ring') { const r = (1 - p.t / p.max) * 30; ctx.globalAlpha = p.t / p.max; ctx.strokeStyle = '#c8f6ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1, r, r * 0.25, 0, 0, Math.PI * 2); ctx.stroke(); }
    else if (p.type === 'line') { ctx.globalAlpha = p.t / p.max; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.w, p.h); }
  }
  ctx.globalAlpha = 1;
}

// ---------- 줍는 것 ----------
function updPickups() {
  const p = G.player;
  for (const it of G.pickups) {
    it.t++;
    if (it.kind === 'heal') { it.vy = (it.vy || 0) + 0.15; it.y = Math.min(GROUND - 4, it.y + it.vy); }
    const box = { x: it.x - 5, y: it.y - 6, w: 10, h: 12 };
    if (p.st !== 'dead' && overlap(box, body(p))) {
      it.got = true;
      if (it.kind === 'heal') { p.hp = Math.min(maxHp(), p.hp + 15); spark(it.x, it.y, '#7aff9a', 8); }
      else if (it.kind === 'chip') gainChip(it.skill);
    }
  }
  G.pickups = G.pickups.filter(i => !i.got);
}
function drawPickups() {
  for (const it of G.pickups) {
    const by = Math.round(Math.sin(it.t / 12) * 2);
    if (it.kind === 'heal') { rect(it.x - 2, it.y - 4 + by, 5, 5, '#2a5a3a'); rect(it.x - 1, it.y - 4 + by, 3, 5, '#7aff9a'); rect(it.x - 2, it.y - 3 + by, 5, 3, '#7aff9a'); }
    else {
      ctx.globalCompositeOperation = 'lighter'; glow(it.x, it.y + by, 14, 'rgba(82,242,255,A)', 0.45 + Math.sin(it.t / 8) * 0.15); ctx.globalCompositeOperation = 'source-over';
      rect(it.x - 4, it.y - 3 + by, 8, 6, '#0c2a36'); rect(it.x - 3, it.y - 2 + by, 6, 4, '#52f2ff'); rect(it.x - 1, it.y - 1 + by, 2, 2, '#e8ffff');
      for (let i = -3; i <= 3; i += 2) { rect(it.x + i, it.y - 5 + by, 1, 2, '#9aa'); rect(it.x + i, it.y + 3 + by, 1, 2, '#9aa'); }
    }
  }
}

// ---------- NPC ----------
function updNpcs() {
  const p = G.player;
  G.npcs.forEach((n, i) => {
    if (n.follow) {
      const tx = p.x - p.face * (22 + i * 12);
      const dx = tx - n.x;
      const scared = G.enemies.some(e => e.hp > 0 && Math.abs(e.x - n.x) < 60) || (G.boss && G.boss.alive);
      n.pose = scared ? 'crouch' : (Math.abs(dx) > 3 ? 'run' : 'idle');
      if (!scared) { n.x += clamp(dx * 0.08, -2, 2); if (Math.abs(dx) > 3) n.face = Math.sign(dx); }
      const [L, R] = bounds(); n.x = clamp(n.x, L + 6, R - 6);
    }
  });
}
function drawNpcs() { G.npcs.forEach(n => drawHuman(n.x, GROUND, n.face, n.pose || 'idle', G.t, PAL[n.pal])); }

// ---------- 디코이 ----------
function drawDecoy() {
  const d = G.decoy; if (!d || d.hp <= 0) return;
  const a = 0.45 + Math.sin(G.t / 3) * 0.15;
  drawHuman(d.x, d.y, d.face, 'idle', G.t, PAL.holo, a);
  if (G.t % 6 < 3) rect(d.x - 8, d.y - 10 + (G.t % 16), 16, 1, 'rgba(82,242,255,0.5)');
}
