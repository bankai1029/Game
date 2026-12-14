'use strict';
// ============================================================
//  플레이어 · 적 · 투사체 · 이펙트 · 줍는 것 · NPC
//  모든 갱신은 dt(시간 배율)를 받는다
// ============================================================

// ---------- 공통 물리 ----------
function bounds() {
  if (G.lock) return [G.lock.l, G.lock.r];
  let l = 0; if (G.chase) l = Math.max(0, G.chase.x - 30);
  return [l, G.sec.len];
}
function physics(e, dt) {
  if (!e.fly) { e.vy += GRAV * (e.gmul || 1) * dt; if (e.vy > MAXFALL) e.vy = MAXFALL; }
  const ox = e.x, oy = e.y, hw = e.w / 2;
  e.x += (e.vx + (e.belt || 0)) * dt;
  e.hitWall = false;
  for (const s of G.solids) {
    if (e.y > s.y + 1 && e.y - e.h < s.y + s.h && e.x + hw > s.x && e.x - hw < s.x + s.w) {
      e.x = ox <= s.x + s.w / 2 ? s.x - hw : s.x + s.w + hw; e.hitWall = true;
    }
  }
  e.y += e.vy * dt; e.onG = false; e.belt = 0;
  if (!e.fly) {
    if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; e.onG = true; }
    else if (e.vy >= 0) {
      for (const s of G.solids) if (e.x + hw > s.x + 1 && e.x - hw < s.x + s.w - 1 && oy <= s.y + 0.5 && e.y >= s.y) { e.y = s.y; e.vy = 0; e.onG = true; break; }
      if (!e.onG && !(e.drop > 0)) for (const p of G.plats) if (e.x + hw > p.x && e.x - hw < p.x + p.w && oy <= p.y + 0.5 && e.y >= p.y) { e.y = p.y; e.vy = 0; e.onG = true; break; }
    } else {
      for (const s of G.solids) if (e.x + hw > s.x && e.x - hw < s.x + s.w && e.y - e.h < s.y + s.h && oy - e.h >= s.y + s.h - 0.5) { e.y = s.y + s.h + e.h; e.vy = 0; }
    }
  }
  if (e === G.player && e.y < 18) { e.y = 18; if (e.vy < 0) e.vy = 0; }
  const [L, R] = bounds();
  if (e.x - hw < L) { e.x = L + hw; if (e.vx < 0) e.vx = 0; e.hitWall = true; }
  if (e.x + hw > R) { e.x = R - hw; if (e.vx > 0) e.vx = 0; e.hitWall = true; }
  if (e.drop > 0) e.drop -= dt;
  if (e.onG) for (const o of G.convs) if (Math.abs(e.y - o.y) < 1 && e.x > o.x && e.x < o.x + o.w) e.belt = o.dir * o.spd;
}
function body(e) { return e.fly ? { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h } : { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h }; }

// ============================================================
//  플레이어 A.E.
// ============================================================
const JUMP_V = -6.5; // 기본 점프 속도 (예전 -5.2의 1.25배)
const maxHp = () => PLAYER_BASE.hp + (G.save.lvl - 1) * PLAYER_BASE.hpPerLv;
const playerAtk = () => PLAYER_BASE.atk + (G.save.lvl - 1) * PLAYER_BASE.atkPerLv;
// box = [앞 거리, 발 기준 y, 폭, 높이]
const ATK = {
  1: { dur: 16, act: [4, 8], cancel: 9, box: [2, -12, 15, 9], dmg: 1.0, kx: 2.2, ky: -0.8, pose: 'punch1', pre: 'punch0', sfx: 'punch', lunge: 1.4 },
  2: { dur: 21, act: [5, 10], cancel: 11, box: [0, -22, 14, 21], dmg: 1.25, kx: 0.9, ky: -3.9, pose: 'upper1', pre: 'upper0', sfx: 'upper', type: 'up' },
  3: { dur: 27, act: [10, 12], cancel: 19, box: [-20, -28, 52, 30], dmg: 1.8, kx: 3.2, ky: -2.8, pose: 'land', pre: 'slamUp', sfx: 'slam', type: 'slam', radial: true, big: true },
  air: { dur: 15, act: [3, 8], cancel: 9, box: [1, -14, 15, 11], dmg: 0.9, kx: 1.8, ky: -1.6, pose: 'air', pre: 'jump', sfx: 'punch' },
};
function makePlayer(x, y = GROUND) {
  return { x, y, vx: 0, vy: 0, w: 8, h: 15, face: 1, onG: true, st: 'normal', stT: 0, atk: null, buf: 0, hitIds: new Set(),
    inv: 0, hp: maxHp(), dodgeCd: 0, jumps: 0, anim: 0, slamPh: 0, airN: 0, ghosts: [], coyote: 0, jbuf: 0, fired: false, lastHurt: 0 };
}
function setSt(p, st) { p.st = st; p.stT = 0; p.fired = false; }
function startAtk(p, key) {
  p.atk = key; p.buf = 0; p.hitIds = new Set(); setSt(p, 'attack');
  if (key === 'air') { p.airN++; if (p.vy > 0) p.vy *= 0.25; }
  if (Input.down.left) p.face = -1; if (Input.down.right) p.face = 1;
}
function startSlam(p, fromAir) {
  setSt(p, 'slam'); p.hitIds = new Set(); p.buf = 0;
  if (fromAir) { p.slamPh = 1; p.vy = 6.5; p.vx = 0; }
  else { p.slamPh = 0; p.vy = -5.4; p.vx = p.face * 0.9; sfx('jump'); }
}

function updPlayer(dt) {
  const p = G.player, I = Input.down, Pr = Input.pressed;
  p.anim += dt; p.stT += dt;
  if (p.inv > 0) p.inv -= dt; if (p.dodgeCd > 0) p.dodgeCd -= dt;
  for (const g of p.ghosts) g.t -= dt; p.ghosts = p.ghosts.filter(g => g.t > 0);
  const gravOn = G.fx.gravity > 0;
  p.gmul = gravOn ? 0.8 : 1;
  if (Pr.jump) p.jbuf = 7; else if (p.jbuf > 0) p.jbuf -= dt;

  if (p.st === 'dead') { p.vx *= 0.9; physics(p, dt); return; }
  if (p.st === 'hurt') { p.vx *= Math.pow(0.9, dt); physics(p, dt); if (p.stT > 16) setSt(p, 'normal'); return; }
  if (p.st === 'cut') { p.vx = 0; physics(p, dt); return; }

  const a = p.st === 'attack' ? ATK[p.atk] : null;
  const canCancel = p.st === 'normal' || (a && p.stT > a.act[1]) || (p.st === 'parry' && p.stT > 13) || (p.st === 'slam' && p.slamPh === 2 && p.stT > 6);
  if (Pr.dodge && p.dodgeCd <= 0 && canCancel) {
    if (I.left) p.face = -1; if (I.right) p.face = 1;
    setSt(p, 'dodge'); p.dodgeCd = 30; p.inv = Math.max(p.inv, 14); p.vy = Math.min(p.vy, 0) * 0.3; sfx('dash');
    G.parts.push({ type: 'line', x: p.x - p.face * 4, y: p.y - 7, w: 10, dir: -p.face, t: 8, max: 8, c: '#52f2ff' });
  } else if (Pr.parry && canCancel) {
    setSt(p, 'parry'); p.vx = 0; if (Input.down.left) p.face = -1; if (Input.down.right) p.face = 1;
  }

  if (p.st === 'normal') {
    let mv = 0; if (I.left) mv -= 1; if (I.right) mv += 1;
    if (mv) p.face = mv;
    p.vx = lerp(p.vx, mv * 1.65, 1 - Math.pow(1 - (p.onG ? 0.35 : 0.15), dt));
    if (p.onG) { p.jumps = 0; p.airN = 0; p.coyote = 6; } else p.coyote -= dt;
    if (p.jbuf > 0) {
      if (I.down && p.onG && p.y < GROUND && G.plats.some(q => Math.abs(q.y - p.y) < 1 && p.x > q.x && p.x < q.x + q.w)) { p.drop = 10; p.y += 1; p.jbuf = 0; }
      else if (p.onG || p.coyote > 0 || (gravOn && p.jumps < 2)) {
        p.vy = JUMP_V; p.jumps = (p.onG || p.coyote > 0) ? 1 : p.jumps + 1; p.onG = false; p.coyote = 0; p.jbuf = 0; sfx('jump');
        if (p.jumps > 1) { burst(p.x, p.y, 8, '#52f2ff', 1.4); G.parts.push({ type: 'ring', x: p.x, y: p.y, t: 10, max: 10, r: 10, c: '#52f2ff' }); }
      }
    }
    if (Pr.attack) {
      if (p.onG) startAtk(p, 1);
      else if (I.down) startSlam(p, true);
      else if (p.airN < 3) startAtk(p, 'air');
    }
    const wasG = p.wasG; p.wasG = p.onG;
    if (p.onG && !wasG && p.vy >= 0 && p.fallV > 3) { dust(p.x, p.y, 4); sfx('land'); }
    p.fallV = p.vy;
  } else if (p.st === 'attack') {
    if (Pr.attack) p.buf = 1;
    p.vx *= Math.pow(0.75, dt);
    if (!p.fired && p.stT >= a.act[0]) {
      p.fired = true; sfx(a.sfx);
      if (a.lunge) p.vx = p.face * a.lunge;
      if (a.hop) p.vy = a.hop;
      if (p.atk === 3) { // 제자리 내려찍기
        G.cam.shake = Math.max(G.cam.shake, 5); dust(p.x + p.face * 6, p.y, 16);
        G.parts.push({ type: 'ring', x: p.x + p.face * 6, y: p.y, t: 14, max: 14, r: 36, c: '#c8f6ff' });
        G.parts.push({ type: 'crack', x: p.x + p.face * 6, y: p.y, t: 90, max: 90 });
        G.hitstop = Math.max(G.hitstop, 3);
      }
      G.parts.push({ type: 'swish', x: p.x + p.face * 8, y: p.y + a.box[1] + a.box[3] / 2, face: p.face, kind: p.atk, t: 6, max: 6 });
    }
    if (p.stT >= a.act[0] && p.stT <= a.act[1]) {
      const b = a.box, bx = p.face > 0 ? p.x + b[0] : p.x - b[0] - b[2];
      playerHit({ x: bx, y: p.y + b[1], w: b[2], h: b[3] }, a.dmg, a.kx * p.face, a.ky, { type: a.type || 'punch', radial: a.radial, big: a.big });
    }
    if (p.stT >= a.cancel && p.buf) {
      if (p.atk === 1 && p.onG) startAtk(p, 2);
      else if (p.atk === 2 && p.onG) startAtk(p, 3);
      else if (p.atk === 3 && p.onG) startAtk(p, 1);
      else if (p.atk === 'air' && !p.onG) { if (Input.down.down) startSlam(p, true); else if (p.airN < 3) startAtk(p, 'air'); }
      else if (p.atk === 'air' && p.onG) startAtk(p, 1);
    }
    if (p.st === 'attack' && p.stT >= ATK[p.atk].dur) setSt(p, 'normal');
  } else if (p.st === 'slam') {
    if (p.slamPh === 0) {
      if (p.vy >= -0.5 || p.stT > 18) { p.slamPh = 1; p.vy = 6.5; p.vx = 0; p.hitIds = new Set(); }
    } else if (p.slamPh === 1) {
      p.vy = 6.5;
      if (G.t % 2 === 0) p.ghosts.push({ x: p.x, y: p.y, face: p.face, t: 6, f: AE.slamDown });
      playerHit({ x: p.x - 8, y: p.y - 10, w: 16, h: 14 }, 0.8, 0, 3, { type: 'slam' });
      if (p.onG) {
        p.slamPh = 2; p.stT = 0; p.hitIds = new Set();
        playerHit({ x: p.x - 26, y: p.y - 16, w: 52, h: 18 }, 1.8, 3.2, -2.6, { type: 'slam', radial: true, big: true });
        G.cam.shake = Math.max(G.cam.shake, 5); sfx('slam'); dust(p.x, p.y, 16);
        G.parts.push({ type: 'ring', x: p.x, y: p.y, t: 14, max: 14, r: 34, c: '#c8f6ff' });
        G.parts.push({ type: 'crack', x: p.x, y: p.y, t: 90, max: 90 });
        G.hitstop = Math.max(G.hitstop, 3);
      }
    } else if (p.stT > 15) setSt(p, 'normal');
  } else if (p.st === 'dodge') {
    p.vx = p.face * 4.2; p.vy = Math.min(p.vy, 0.5);
    if (Math.floor(p.stT) % 2 === 0) p.ghosts.push({ x: p.x, y: p.y, face: p.face, t: 9, f: AE.dodge });
    if (p.stT > 13) { setSt(p, 'normal'); p.vx = p.face * 1.4; }
  } else if (p.st === 'parry') {
    p.vx *= Math.pow(0.6, dt);
    if (p.stT > 22) setSt(p, 'normal');
  }
  physics(p, dt);
}

function playerFrame(p) {
  if (p.st === 'dead') return AE.dead;
  if (p.st === 'hurt') return AE.hurt;
  if (p.st === 'dodge') return AE.dodge;
  if (p.st === 'parry') return AE.parry;
  if (p.st === 'slam') return p.slamPh === 0 ? AE.slamUp : p.slamPh === 1 ? AE.slamDown : AE.land;
  if (p.st === 'attack') { const a = ATK[p.atk]; return AE[p.stT < a.act[0] ? a.pre : a.pose]; }
  if (p.st === 'cut') return p.cutPose ? AE[p.cutPose] : AE.idle[0];
  if (!p.onG) return p.vy < 0 ? AE.jump : AE.fall;
  if (Math.abs(p.vx) > 0.3) return AE.run[Math.floor(p.anim / 6) % 4];
  return AE.idle[Math.floor(p.anim / 32) % 2];
}
function drawPlayer() {
  const p = G.player;
  for (const g of p.ghosts) drawFrame(g.f, g.x, g.y, g.face, 'holo', g.t / 14);
  const blink = p.inv > 0 && p.st !== 'dodge' && p.st !== 'parry' && p.st !== 'dead' && Math.floor(p.inv / 3) % 2;
  if (G.fx.overload > 0) { ctx.globalCompositeOperation = 'lighter'; glowDot(p.x, p.y - 8, 18, '#ff6a3a', 0.3 + Math.sin(p.anim / 4) * 0.08); ctx.globalCompositeOperation = 'source-over'; }
  if (G.fx.overclock > 0) { ctx.globalCompositeOperation = 'lighter'; glowDot(p.x, p.y - 8, 16, '#52f2ff', 0.25); ctx.globalCompositeOperation = 'source-over'; }
  drawFrame(playerFrame(p), p.x, p.y, p.face, blink ? 'white' : null, blink ? 0.7 : 1);
  if (p.st === 'parry' && p.stT <= 11) { ctx.globalCompositeOperation = 'lighter'; glowDot(p.x + p.face * 7, p.y - 9, 11, '#52f2ff', 0.55); ctx.globalCompositeOperation = 'source-over'; }
  if (G.fx.overload > 0 && G.t % 4 === 0) G.parts.push({ type: 'p', x: p.x + rnd(-4, 4), y: p.y - rnd(2, 14), vx: 0, vy: -0.6, t: 14, c: pick(['#ff6a3a', '#ffd24a']), g: 0 });
}

// ---------- 플레이어 공격 판정 ----------
function playerHit(box, mul, kx, ky, opt = {}) {
  const p = G.player, ov = G.fx.overload > 0;
  const targets = [];
  for (const e of G.enemies) if (e.hp > 0) targets.push({ obj: e, box: body(e) });
  if (G.boss && G.boss.alive && G.boss.fighting) G.boss.hurtboxes().forEach(h => targets.push({ obj: G.boss, part: h, box: h }));
  for (const o of G.breakables) if (!o.dead) targets.push({ brk: o, box: { x: o.x - 7, y: GROUND - 16, w: 14, h: 16 } });
  for (const t of targets) {
    const key = t.part ? 'b:' + t.part.id : (t.obj || t.brk);
    if (p.hitIds.has(key) || !overlap(box, t.box)) continue;
    p.hitIds.add(key);
    const hx = clamp(p.x + p.face * 9, t.box.x, t.box.x + t.box.w), hy = clamp(box.y + box.h / 2, t.box.y, t.box.y + t.box.h);
    if (t.brk) { breakObj(t.brk); continue; }
    let dkx = kx; if (opt.radial) dkx = Math.sign((t.box.x + t.box.w / 2) - p.x || p.face) * Math.abs(kx);
    const dmg = playerAtk() * mul * (ov ? 2 : 1) * rnd(0.92, 1.08);
    if (t.part) {
      const res = G.boss.hit(t.part, dmg, opt);
      if (res === 'immune') { fxAt(FX.hitC, hx, hy); sfx('block'); sysMsg('무효 — 외부 동력 연결 중', 'warn', true); continue; }
      fxAt(ov ? FX.hitO : FX.hit, hx, hy); dmgNum(hx, hy - 6, res === 'weak' ? dmg * 1.7 : dmg, res === 'weak');
      spark(hx, hy, '#ffffff', 5);
    } else damageEnemy(t.obj, dmg, dkx * (ov ? 1.8 : 1), ky, opt, hx, hy);
    G.hitstop = Math.max(G.hitstop, opt.big ? 6 : opt.type === 'up' ? 4 : 3);
    G.cam.shake = Math.max(G.cam.shake, opt.big ? 4 : 1.5);
    addCombo(); sfx(opt.big ? 'heavy' : 'hit');
  }
}

function damageEnemy(e, dmg, kx, ky, opt, hx, hy) {
  const d = ENEMY[e.type];
  const fromFront = Math.sign(G.player.x - e.x) === e.face;
  if (d.shield && !e.shieldOff && !(G.fx.jam > 0) && fromFront && (opt.type === 'punch') && e.st !== 'stun') {
    dmg *= 0.1; kx *= 0.3; fxAt(FX.hitC, hx, hy); sfx('block'); tip('shield');
    e.guardHits = (e.guardHits || 0) + 1;
    if (e.guardHits >= 4) { e.guardHits = 0; e.st = 'stun'; e.t = 60; sysMsg('가드 붕괴', 'good'); }
  } else fxAt(G.fx.overload > 0 ? FX.hitO : FX.hit, hx, hy);
  if ((opt.type === 'up' || opt.type === 'slam') && d.shield && !e.shieldOff) { e.shieldOff = true; spark(e.x, e.y - 10, '#9cc8ff', 12); sfx('shatter'); sysMsg('방패 파괴', 'good'); }
  e.hp -= dmg; e.flash = 4;
  dmgNum(hx, hy - 6, dmg, false);
  if (!d.fixed) {
    e.hitstun = d.heavy ? 10 : 16;
    e.vx = kx * (d.heavy ? 0.5 : 1);
    if (!d.fly) e.vy = ky * (d.heavy ? 0.6 : 1); else e.vy = ky * 0.4;
    if (e.st === 'wind' || e.st === 'atk') { e.st = 'idle'; e.t = 20; }
  }
  if (e.type === 'bomber' && e.hp <= 0) { explodeBomber(e, true); return; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.hp = 0; e.dead = 30; sfx('boom');
  impact('kill', e.x, e.fly ? e.y : e.y - 10, 2); G.hitstop = Math.max(G.hitstop, 5);
  fxAt(FX.boom, e.x, e.y - 10, 0.6); scrap(e.x, e.y - 10, 8);
  gainExp(ENEMY[e.type].exp);
  G.stats.kills++;
  if (Math.random() < 0.16) G.pickups.push({ kind: 'cell', x: e.x, y: e.y - 6, vy: -2, t: 0 });
}
function addCombo() { G.combo++; G.comboT = 100; if (G.combo > G.stats.maxCombo) G.stats.maxCombo = G.combo; }

// ---------- 플레이어 피격 ----------
function hurtPlayer(dmg, srcX, opt = {}) {
  const p = G.player;
  if (!p || p.st === 'dead' || p.st === 'cut' || G.cine) return 'miss';
  const parrying = (p.st === 'parry' && p.stT <= 11) || (G.fx.overclock > 0 && !opt.unparryable);
  if (parrying && !opt.unparryable) {
    if (p.st === 'parry') p.stT = 13;
    p.inv = Math.max(p.inv, 30);
    const px = p.x + p.face * 7, py = p.y - 9;
    G.hitstop = 6; G.parrySlow = 26;
    impact('parry', px, py, 3); zoomPunch(px, py, 0.16, 24); speedLines(px, py, 16);
    fxAt(FX.hitC, px, py); spark(px, py, '#52f2ff', 22); spark(px, py, '#ffffff', 10);
    G.parts.push({ type: 'ring', x: px, y: py, t: 16, max: 16, r: 34, c: '#52f2ff', round: true });
    G.parts.push({ type: 'ring', x: px, y: py, t: 22, max: 22, r: 60, c: '#c8f6ff', round: true });
    G.parts.push({ type: 'ring', x: px, y: p.y, t: 18, max: 18, r: 46, c: '#52f2ff' });
    sfx('parry'); G.stats.parries++;
    if (opt.attacker) {
      if (opt.attacker.boss) opt.attacker.onParry && opt.attacker.onParry();
      else if (opt.attacker.type === 'bomber') { opt.attacker.parried = 40; opt.attacker.vx = p.face * 3.2; opt.attacker.vy = -1; }
      else { opt.attacker.st = 'stun'; opt.attacker.t = 70; opt.attacker.vx = -opt.attacker.face * 1.5; }
    }
    bigText('PARRY', p.x, p.y - 28, '#52f2ff');
    tipDone('parry'); tipDone('shot'); tipDone('bomber');
    return 'parry';
  }
  if (p.inv > 0) return 'miss';
  if (opt.special && G.fx.jam > 0) dmg *= 0.5;
  dmg = Math.round(dmg);
  p.hp -= dmg; p.inv = 50; setSt(p, 'hurt'); G.stats.dmg += dmg;
  p.vx = Math.sign(p.x - srcX || -p.face) * 2.2; p.vy = -2;
  G.cam.shake = Math.max(G.cam.shake, 4); G.flash = 4; G.flashC = '#ff3344'; sfx('hurt');
  dmgNum(p.x, p.y - 20, dmg, false, '#ff6a7a');
  G.combo = 0;
  if (p.hp <= 0) { p.hp = 0; setSt(p, 'dead'); p.vy = -3; onPlayerDead(); }
  return 'hit';
}
function enemyStrike(box, dmg, srcX, attacker, opt = {}) {
  if (G.decoy && G.decoy.hp > 0 && overlap(box, body(G.decoy))) { G.decoy.hp -= dmg; spark(G.decoy.x, G.decoy.y - 8, '#52f2ff', 6); return 'decoy'; }
  if (overlap(box, body(G.player))) return hurtPlayer(dmg, srcX, Object.assign({ attacker }, opt));
  return 'miss';
}
function target() { return (G.decoy && G.decoy.hp > 0) ? G.decoy : G.player; }

// ============================================================
//  일반 적
// ============================================================
function spawnEnemy(type, side, y) {
  const d = ENEMY[type];
  const [L, R] = bounds();
  let x = side === 'l' ? L + 16 : side === 'r' ? R - 16 : side;
  if (side === 'l' || side === 'r') x += rnd(-6, 6);
  const e = { type, x, y: y != null ? y : (d.fly ? GROUND - 52 - rnd(0, 18) : GROUND - 70), vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, max: d.hp,
    face: x > G.player.x ? -1 : 1, st: 'idle', t: 30 + rnd(0, 30), flash: 0, hitstun: 0, fly: !!d.fly, cd: rnd(40, 90), anim: rnd(0, 60), spawnT: 22 };
  if (d.fly) e.hoverY = e.y;
  if (!d.fly && !d.fixed) e.vy = 1;
  G.enemies.push(e);
  if (!d.fixed) { G.parts.push({ type: 'beam', x, t: 16, max: 16, c: type === 'sec' ? '#ff3a4a' : '#c070ff' }); sfx('zap'); }
  return e;
}
function spawnTurret(o) {
  const e = spawnEnemy('turret', o.x, o.y); e.face = o.face; e.fixedY = o.y; e.aim = Math.PI; return e;
}

function explodeBomber(e, byPlayer) {
  e.hp = 0; e.dead = 1;
  fxAt(FX.boom, e.x, e.y, 0.8); sfx('boom'); G.cam.shake = Math.max(G.cam.shake, 4);
  const R = 28;
  if (!byPlayer || e.parried) {
    for (const o of G.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - 8 - e.y) < R) damageEnemy(o, 30, Math.sign(o.x - e.x) * 2.5, -2, { type: 'blast' }, o.x, o.y - 8);
    if (G.boss && G.boss.alive && G.boss.fighting && e.parried) G.boss.hurtboxes().forEach(h => { if (Math.hypot(h.x + h.w / 2 - e.x, h.y + h.h / 2 - e.y) < R + 20) { G.boss.hit(h, 30, { type: 'blast' }); dmgNum(e.x, e.y - 8, 30, true); } });
  }
  if (!byPlayer && !e.parried && Math.hypot(G.player.x - e.x, G.player.y - 8 - e.y) < R) hurtPlayer(ENEMY.bomber.dmg, e.x, { special: true, unparryable: true });
  gainExp(ENEMY.bomber.exp);
}

function updEnemy(e, dt) {
  const d = ENEMY[e.type];
  e.anim += dt;
  if (e.hp <= 0) { e.dead -= dt; if (!e.fly && !d.fixed) physics(e, dt); return; }
  const mk = G.fx.transcend > 0 ? 0.4 : 1;
  if (e.flash > 0) e.flash -= dt;
  if (e.spawnT > 0) { e.spawnT -= dt; if (!e.fly && !d.fixed) physics(e, dt); return; }
  if (e.hitstun > 0) {
    e.hitstun -= dt; e.vx *= Math.pow(0.92, dt);
    if (e.fly) { e.vy *= 0.9; e.y += e.vy * dt; e.x += e.vx * dt; const [L, R] = bounds(); e.x = clamp(e.x, L + 6, R - 6); e.y = Math.min(e.y, GROUND - 6); }
    else physics(e, dt);
    return;
  }
  const tg = target(), dx = tg.x - e.x, adx = Math.abs(dx);
  e.t -= dt; e.cd -= dt;
  if (e.st === 'stun') { e.vx *= 0.9; if (e.fly) e.y += 0.3 * dt; else physics(e, dt); if (e.t <= 0) { e.st = 'idle'; e.t = 20; } return; }

  if (e.type === 'turret') {
    const ang = Math.atan2((G.player.y - 9) - e.y, G.player.x - e.x);
    e.aim = ang;
    if (e.st === 'idle' && e.cd <= 0 && adx < 230) { e.st = 'wind'; e.t = 34; }
    else if (e.st === 'wind' && e.t <= 0) {
      const s = 2.3; G.projs.push({ x: e.x + Math.cos(ang) * 8, y: e.y + Math.sin(ang) * 8, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 2, dmg: d.dmg, from: 'e', life: 220, c: '#c070ff', special: true });
      sfx('shot'); e.st = 'idle'; e.cd = rnd(100, 140);
    }
    return;
  }
  if (e.type === 'bomber') {
    if (e.parried > 0) {
      e.parried -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 0.1 * dt;
      for (const o of G.enemies) if (o !== e && o.hp > 0 && overlap(body(e), body(o))) { explodeBomber(e, false); return; }
      if (G.boss && G.boss.alive && G.boss.fighting && G.boss.hurtboxes().some(h => overlap(body(e), h))) { explodeBomber(e, false); return; }
      if (e.parried <= 0 || e.y > GROUND - 4) explodeBomber(e, false);
      return;
    }
    if (e.st === 'idle') {
      e.face = Math.sign(dx) || e.face;
      const ang = Math.atan2((tg.y - 10) - e.y, dx);
      e.vx = lerp(e.vx, Math.cos(ang) * d.spd * mk, 0.06); e.vy = lerp(e.vy, Math.sin(ang) * d.spd * mk, 0.06);
      if (Math.hypot(dx, tg.y - 10 - e.y) < 26) { e.st = 'wind'; e.t = 30; tip('bomber'); }
    } else if (e.st === 'wind') {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.t <= 0) { explodeBomber(e, false); return; }
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    const [L, R] = bounds(); e.x = clamp(e.x, L + 6, R - 6); e.y = clamp(e.y, 20, GROUND - 6);
    return;
  }
  if (e.fly) {
    if (e.st === 'idle') {
      e.face = Math.sign(dx) || e.face;
      const want = tg.x - e.face * 72;
      e.vx = lerp(e.vx, clamp((want - e.x) * 0.03, -d.spd, d.spd) * mk, 0.1);
      e.hoverY = lerp(e.hoverY, GROUND - 46 + Math.sin(G.t / 40 + e.x) * 8, 0.05);
      e.vy = (e.hoverY - e.y) * 0.08;
      if (e.cd <= 0 && adx < 180) { e.st = 'wind'; e.t = 34; }
    } else if (e.st === 'wind') {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.t <= 0) {
        const ang = Math.atan2((tg.y - 8) - (e.y - 2), tg.x - e.x), s = 2.2;
        G.projs.push({ x: e.x, y: e.y - 2, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 2, dmg: d.dmg, from: 'e', life: 200, c: '#c070ff', special: true });
        sfx('zap'); e.st = 'idle'; e.cd = rnd(120, 170);
      }
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    const [L, R] = bounds(); e.x = clamp(e.x, L + 6, R - 6);
    return;
  }
  // 지상형
  const reach = e.type === 'shield' ? 20 : e.type === 'sec' ? 34 : 18;
  if (e.st === 'idle') {
    e.face = Math.sign(dx) || e.face;
    if (adx > reach - 2) e.vx = e.face * d.spd * mk * (e.onG ? 1 : 0.5); else e.vx *= 0.7;
    if (e.hitWall && e.onG && adx > 30) { e.vy = -4.6; }
    if (adx < reach + 4 && e.cd <= 0 && Math.abs(tg.y - e.y) < 22) { e.st = 'wind'; e.t = d.wind; e.vx = 0; if (e.type === 'sec') tip('sec'); else tip('parry'); }
  } else if (e.st === 'wind') {
    e.vx *= 0.7;
    if (e.t <= 0) {
      e.st = 'atk'; e.t = e.type === 'sec' ? 16 : 10; e.struck = false;
      if (e.type === 'shield') e.vx = e.face * 3;
      if (e.type === 'sec') { e.vx = e.face * 4.6; sfx('dash'); }
      else sfx('zap');
    }
  } else if (e.st === 'atk') {
    e.vx *= e.type === 'sec' ? 0.93 : 0.85;
    if (!e.struck) {
      const bx = e.face > 0 ? e.x + 2 : e.x - 2 - 18;
      if (enemyStrike({ x: bx, y: e.y - 16, w: 18, h: 13 }, d.dmg, e.x, e) !== 'miss') e.struck = true;
    }
    if (e.t <= 0 && e.st === 'atk') { e.st = 'idle'; e.cd = rnd(50, 90); e.t = 10; }
  }
  physics(e, dt);
}

function enemyFrame(e) {
  const S = BOT[e.type];
  if (e.type === 'drone' || e.type === 'bomber') return S.idle[Math.floor(e.anim / 3) % 2];
  if (e.st === 'stun' || e.hitstun > 8) return S.stun;
  if (e.st === 'wind') return S.wind;
  if (e.st === 'atk') return S.atk;
  if (e.type === 'shield' && e.shieldOff) return S.broken[Math.abs(e.vx) > 0.1 ? Math.floor(e.anim / 10) % 2 : 0];
  if (Math.abs(e.vx) > 0.1) return S.walk[Math.floor(e.anim / 10) % 2];
  return S.idle[Math.floor(e.anim / 30) % 2];
}
function drawEnemyRaw(e) {
  if (e.type === 'turret') { drawFrame(BOT.turret.body, e.x, e.y + 4, e.face); return; }
  drawFrame(enemyFrame(e), e.x, e.y + (e.fly ? Math.sin(e.anim / 10) * 1.5 + 4 : 0), e.face);
}
function drawEnemy(e) {
  const heat = G.fx.heat > 0;
  if (e.hp <= 0) return;
  if (e.type === 'turret') {
    const T = BOT.turret;
    ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y)); ctx.rotate(e.aim); ctx.drawImage(T.barrel.c, -1, -T.barrel.ay); ctx.restore();
    drawFrame(T.body, e.x, e.y + 4, e.face, e.flash > 0 ? 'white' : null);
    if (e.st === 'wind') { ctx.globalCompositeOperation = 'lighter'; glowDot(e.x + Math.cos(e.aim) * 9, e.y + Math.sin(e.aim) * 9, 8 + (34 - e.t) / 4, '#c070ff', 0.6); ctx.globalCompositeOperation = 'source-over'; }
    return;
  }
  if (e.spawnT > 0) { ctx.globalAlpha = 1 - e.spawnT / 22; }
  if (e.st === 'wind' && e.type !== 'drone') { ctx.globalCompositeOperation = 'lighter'; glowDot(e.x + e.face * 6, e.y - 12, 12, e.type === 'sec' || e.type === 'bomber' ? '#ff3a4a' : '#c070ff', 0.55); ctx.globalCompositeOperation = 'source-over'; }
  const f = enemyFrame(e);
  const by = e.fly ? Math.sin(e.anim / 10) * 1.5 + 4 : 0;
  drawFrame(f, e.x, e.y + by, e.face, e.flash > 0 ? 'white' : (e.type === 'bomber' && e.st === 'wind' && Math.floor(e.t / 3) % 2 ? 'red' : null));
  ctx.globalAlpha = 1;
  if (e.type === 'cop' && Math.floor(e.anim / 12) % 2) { ctx.globalCompositeOperation = 'lighter'; glowDot(e.x + e.face * 2, e.y - 19, 6, Math.floor(e.anim / 24) % 2 ? '#ff3d50' : '#3d8bff', 0.5); ctx.globalCompositeOperation = 'source-over'; }
  if (e.st === 'stun') for (let i = 0; i < 3; i++) rect(e.x - 5 + i * 5, e.y - 25 - ((G.t / 4 + i) % 3), 1, 1, '#ffe36a');
  const hy = e.fly ? e.y - 12 : e.y - e.h - 7;
  if (e.hp < e.max) { rect(e.x - 8, hy, 16, 3, '#0c0b12'); rect(e.x - 7, hy + 1, 14 * e.hp / e.max, 1, '#ff5a6e'); }
  if (e.st === 'wind' && e.type !== 'drone' && e.type !== 'bomber') { const k = 1 - e.t / (ENEMY[e.type].wind || 26); rect(e.x - 1, e.y - e.h - 14, 3, 5, '#ffe36a'); rect(e.x - 1, e.y - e.h - 8, 3, 2, '#ffe36a'); if (k > 0.6 && G.t % 4 < 2) rect(e.x - 2, e.y - e.h - 15, 5, 9, '#fff'); }
}

// ---------- 부서지는 것 ----------
function breakObj(o) {
  o.dead = true; sfx(o.t === 'barrel' ? 'boom' : 'shatter');
  scrap(o.x, GROUND - 8, 8, o.t === 'barrel' ? '#a04a2a' : '#8a6a44');
  if (o.t === 'barrel') {
    fxAt(FX.boom, o.x, GROUND - 10); G.cam.shake = Math.max(G.cam.shake, 4);
    for (const e of G.enemies) if (e.hp > 0 && Math.abs(e.x - o.x) < 34 && Math.abs(e.y - GROUND) < 30) damageEnemy(e, 35, Math.sign(e.x - o.x) * 3, -3, { type: 'blast' }, e.x, e.y - 8);
  } else if (Math.random() < 0.6) G.pickups.push({ kind: 'cell', x: o.x, y: GROUND - 10, vy: -2, t: 0 });
}

// ============================================================
//  투사체
// ============================================================
function updProjs(dt, edt) {
  for (const b of G.projs) {
    const k = b.from === 'e' ? edt * (G.fx.jam > 0 ? 0.5 : 1) : dt;
    if (b.grav) b.vy += b.grav * k;
    b.x += b.vx * k; b.y += b.vy * k; b.life -= k;
    if (b.y > GROUND - 1 && b.grav) { b.life = 0; dust(b.x, GROUND, 6); }
    if (b.from === 'e') {
      const box = { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 };
      if (!b.tipped && Math.hypot(b.x - G.player.x, b.y - G.player.y + 8) < 56 && Math.sign(G.player.x - b.x) === Math.sign(b.vx)) { b.tipped = true; tip('shot'); }
      if (G.decoy && G.decoy.hp > 0 && overlap(box, body(G.decoy))) { G.decoy.hp -= b.dmg; b.life = 0; continue; }
      if (overlap(box, body(G.player))) {
        const r = hurtPlayer(b.dmg * (G.fx.jam > 0 ? 0.5 : 1), b.x, { proj: true });
        if (r === 'parry') { b.from = 'p'; b.vx = -b.vx * 1.7; b.vy = -Math.abs(b.vy) * 0.3 - 0.2; b.c = '#52f2ff'; b.life = 140; b.grav = 0; }
        else if (r === 'hit') b.life = 0;
      }
    } else if (b.from === 'p') {
      const box = { x: b.x - 3, y: b.y - 3, w: 6, h: 6 };
      for (const e of G.enemies) if (e.hp > 0 && overlap(box, body(e))) { damageEnemy(e, 28, Math.sign(b.vx) * 2, -1.5, { type: 'proj' }, b.x, b.y); b.life = 0; addCombo(); break; }
      if (b.life > 0 && G.boss && G.boss.alive && G.boss.fighting) for (const h of G.boss.hurtboxes()) if (overlap(box, h)) { const r = G.boss.hit(h, 28, { type: 'proj' }); fxAt(r === 'immune' ? FX.hitC : FX.hitC, b.x, b.y); if (r !== 'immune') dmgNum(b.x, b.y - 6, 28, true); b.life = 0; break; }
    }
    if (G.t % 2 === 0) G.parts.push({ type: 'p', x: b.x, y: b.y, vx: 0, vy: 0, t: 6, c: b.c, g: 0 });
  }
  G.projs = G.projs.filter(b => b.life > 0 && b.x > G.cam.x - 60 && b.x < G.cam.x + W + 60);
}
function drawProjs() {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of G.projs) if (!b.rock) glowDot(b.x, b.y, b.r * 4 + 2, b.c, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  for (const b of G.projs) { if (b.rock) drawFrame(FU.rock, b.x, b.y); else { rect(b.x - 1, b.y - 1, 3, 3, '#ffffff'); rect(b.x - 2, b.y, 5, 1, b.c); rect(b.x, b.y - 2, 1, 5, b.c); } }
}

// ============================================================
//  이펙트
// ============================================================
function fxAt(frames, x, y, spd = 0.5, sc = 1) { G.parts.push({ type: 'fx', frames, x, y, t: 0, spd }); }
function spark(x, y, c, n) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(1, 3.4); G.parts.push({ type: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rnd(8, 16), c, g: 0.05 }); } }
function burst(x, y, n, c, s) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(0.3, s); G.parts.push({ type: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, t: rnd(14, 30), c, g: 0.06 }); } }
function dust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ type: 'dust', x: x + rnd(-6, 6), y: y - 2, vx: rnd(-1.6, 1.6), vy: rnd(-0.8, -0.1), t: 0, f: FX.smoke, spd: rnd(0.12, 0.2) }); }
function scrap(x, y, n, col) { for (let i = 0; i < n; i++) G.parts.push({ type: 'scrap', x, y, vx: rnd(-2.6, 2.6), vy: rnd(-4, -1.5), t: rnd(50, 80), f: col ? null : pick(FX.scrap), c: col, bounce: 2 }); }
function dmgNum(x, y, v, crit, col) { G.parts.push({ type: 'num', x: x + rnd(-3, 3), y, v: Math.max(1, Math.round(v)), t: 40, crit, col }); }
function bigText(s, x, y, col) { G.parts.push({ type: 'big', x, y, s, t: 34, col }); }
function updParts(dt) {
  for (const p of G.parts) {
    if (p.type === 'fx' || p.type === 'dust') { p.t += (p.spd || 0.5) * dt; if (p.type === 'dust') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; } p.dead = p.t >= (p.frames || p.f).length; continue; }
    p.t -= dt;
    if (p.type === 'p') { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GROUND + 1) { p.y = GROUND + 1; p.vy *= -0.3; } }
    else if (p.type === 'scrap') { p.vy += 0.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GROUND - 1) { p.y = GROUND - 1; if (p.bounce-- > 0) { p.vy *= -0.45; p.vx *= 0.6; } else { p.vy = 0; p.vx *= 0.8; } } }
    else if (p.type === 'num') { p.y -= 0.35 * dt; }
    else if (p.type === 'big') { p.y -= 0.15 * dt; }
    p.dead = p.t <= 0;
  }
  G.parts = G.parts.filter(p => !p.dead);
  if (G.parts.length > 500) G.parts.splice(0, G.parts.length - 500);
}
function drawParts(layer) {
  for (const p of G.parts) {
    if (layer === 'top' ? !(p.type === 'num' || p.type === 'big') : (p.type === 'num' || p.type === 'big')) continue;
    switch (p.type) {
      case 'p': ctx.globalAlpha = Math.min(1, p.t / 10); rect(p.x, p.y, 1, 1, p.c); break;
      case 'fx': drawFrame(p.frames[Math.min(p.frames.length - 1, Math.floor(p.t))], p.x, p.y); break;
      case 'dust': ctx.globalAlpha = 0.7; drawFrame(p.f[Math.min(p.f.length - 1, Math.floor(p.t))], p.x, p.y); break;
      case 'scrap': ctx.globalAlpha = Math.min(1, p.t / 20); if (p.f) drawFrame(p.f, p.x, p.y); else rect(p.x - 1, p.y - 1, 2, 2, p.c); break;
      case 'ring': { const k = 1 - p.t / p.max, r = k * (p.r || 30); ctx.globalAlpha = p.t / p.max; ctx.strokeStyle = p.c || '#c8f6ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(Math.round(p.x) + 0.5, Math.round(p.y) - 0.5, r, p.round ? r : r * 0.28, 0, 0, Math.PI * 2); ctx.stroke(); break; }
      case 'line': { ctx.globalAlpha = p.t / p.max; for (let i = 0; i < 3; i++) rect(p.x + p.dir * (i * 4 + (p.max - p.t) * 2), p.y - 4 + i * 4, p.w, 1, p.c); break; }
      case 'swish': {
        const k = 1 - p.t / p.max; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#e8ffff'; ctx.lineWidth = 1; ctx.beginPath();
        if (p.kind === 2) { if (p.face > 0) ctx.arc(p.x - 4, p.y + 6, 11 + k * 3, 0.5, -1.7, true); else ctx.arc(p.x + 4, p.y + 6, 11 + k * 3, Math.PI - 0.5, Math.PI + 1.7, false); }
        else { ctx.moveTo(p.x - p.face * 2, p.y - 3); ctx.lineTo(p.x + p.face * (10 + k * 6), p.y); ctx.lineTo(p.x - p.face * 2, p.y + 3); }
        ctx.stroke(); break;
      }
      case 'beam': { const k = p.t / p.max; ctx.globalAlpha = k; ctx.globalCompositeOperation = 'lighter'; rect(p.x - 3 * k, 0, 6 * k + 1, GROUND, p.c); ctx.globalCompositeOperation = 'source-over'; break; }
      case 'crack': { ctx.globalAlpha = Math.min(1, p.t / 30) * 0.8; rect(p.x - 14, p.y, 28, 1, '#06050a'); rect(p.x - 9, p.y - 1, 2, 1, '#06050a'); rect(p.x + 6, p.y - 1, 3, 1, '#06050a'); rect(p.x - 18, p.y + 1, 6, 1, '#06050a'); rect(p.x + 12, p.y + 1, 6, 1, '#06050a'); break; }
      case 'num': { ctx.globalAlpha = Math.min(1, p.t / 12); txt(String(p.v), p.x, p.y, 'g7', p.col || (p.crit ? '#ffb43a' : '#ffffff'), 'c', '#0c0b12'); break; }
      case 'big': { ctx.globalAlpha = Math.min(1, p.t / 10); txt(p.s, p.x, p.y, 'g11b', p.col, 'c', '#0c0b12'); break; }
    }
    ctx.globalAlpha = 1;
  }
}

// ============================================================
//  줍는 것
// ============================================================
function updPickups(dt) {
  const p = G.player;
  for (const it of G.pickups) {
    it.t += dt;
    if (it.kind === 'cell') { it.vy = (it.vy || 0) + 0.15 * dt; it.y = Math.min(GROUND - 5, it.y + it.vy * dt); }
    const box = { x: it.x - 6, y: it.y - 7, w: 12, h: 14 };
    if (p.st !== 'dead' && overlap(box, body(p))) {
      it.got = true;
      if (it.kind === 'cell') { p.hp = Math.min(maxHp(), p.hp + 20); spark(it.x, it.y, '#7aff9a', 10); sfx('uiok'); dmgNum(p.x, p.y - 20, 20, false, '#7aff9a'); }
      else if (it.kind === 'chip') gainChip(it.skill);
      else if (it.kind === 'frag') gainFrag(it.id, it.x, it.y);
    }
  }
  G.pickups = G.pickups.filter(i => !i.got);
}
function drawPickups() {
  for (const it of G.pickups) {
    const by = Math.round(Math.sin(it.t / 12) * 2);
    if (it.kind === 'cell') drawFrame(FX.cell, it.x, it.y + by);
    else if (it.kind === 'chip') {
      ctx.globalCompositeOperation = 'lighter'; glowDot(it.x, it.y + by, 16, '#52f2ff', 0.45 + Math.sin(it.t / 8) * 0.15); ctx.globalCompositeOperation = 'source-over';
      drawFrame(FX.chip, it.x, it.y + by);
      if (Math.floor(it.t / 20) % 2) { rect(it.x - 1, it.y + by - 14, 3, 1, '#52f2ff'); rect(it.x, it.y + by - 15, 1, 3, '#52f2ff'); }
    } else if (it.kind === 'frag') {
      ctx.globalCompositeOperation = 'lighter'; glowDot(it.x, it.y + by, 12, '#ffd24a', 0.4); ctx.globalCompositeOperation = 'source-over';
      drawFrame(FX.frag, it.x, it.y + by);
    }
  }
}

// ============================================================
//  NPC
// ============================================================
function updNpcs(dt) {
  const p = G.player;
  G.npcs.forEach((n, i) => {
    n.anim = (n.anim || 0) + dt;
    if (n.flee) { n.x += 2.2 * dt * n.face; n.pose = 'run'; if (Math.abs(n.x - G.cam.x - W / 2) > W) n.gone = true; return; }
    if (n.follow) {
      const tx = p.x - p.face * (22 + i * 12), dx = tx - n.x;
      const scared = G.enemies.some(e => e.hp > 0 && Math.abs(e.x - n.x) < 70) || (G.boss && G.boss.alive);
      n.pose = scared ? 'crouch' : (Math.abs(dx) > 3 ? 'run' : 'idle');
      if (!scared) { n.x += clamp(dx * 0.08, -2, 2) * dt; if (Math.abs(dx) > 3) n.face = Math.sign(dx); }
      const [L, R] = bounds(); n.x = clamp(n.x, L + 6, R - 6);
    }
  });
  G.npcs = G.npcs.filter(n => !n.gone);
}
function drawNpcs() {
  for (const n of G.npcs) {
    const S = NPC_SPR[n.pal]; let f;
    const pose = n.pose || 'idle';
    if (pose === 'run') f = S.run[Math.floor(n.anim / 6) % 4];
    else if (pose === 'idle') f = S.idle[Math.floor(n.anim / 32) % 2];
    else f = S[pose] || S.idle[0];
    drawFrame(f, n.x, GROUND, n.face);
  }
}

// ---------- 디코이 ----------
function drawDecoy() {
  const d = G.decoy; if (!d || d.hp <= 0) return;
  drawFrame(AE.idle[0], d.x, d.y, d.face, 'holo', 0.55 + Math.sin(G.t / 3) * 0.15);
  if (G.t % 6 < 3) rect(d.x - 8, d.y - 14 + (G.t % 14), 16, 1, 'rgba(82,242,255,0.5)');
}
