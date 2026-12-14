'use strict';
// ============================================================
//  게임 진행 · 레벨 기믹 · 연출 시퀀스 · 시간 배율 · 카메라 · 렌더
// ============================================================
const G = {
  state: 'boot', save: loadSave(), t: 0, lt: 0,
  stage: null, stageIdx: 0, sec: null, secIdx: 0, wd: null, wdCache: {},
  plats: [], solids: [], convs: [], objs: [], breakables: [],
  player: null, enemies: [], projs: [], parts: [], pickups: [], npcs: [], haz: [], decoy: null, boss: null,
  cam: { x: 0, shake: 0, tx: null }, hitstop: 0, fx: {}, cds: [], lock: null, waves: null, evI: 0, busy: false,
  combo: 0, comboT: 0, flash: 0, flashC: '#fff', blind: 0, chase: null, escape: null, seen: new Set(), cp: null, fade: 0,
  ts: 1, slowmo: 0, killSlow: 0, parrySlow: 0, impact: 0, impactKind: null, impactPos: null, zoom: null, lines: null, seqQ: null, seqW: 0, cine: false, lbox: 0, banners: [], sys: [], tipNow: null, glitch: 0,
  stats: null,
};
const unlocked = id => G.save.dev || G.save.chips.includes(id);

// ---------- 연출 시퀀스 ----------
function seq(steps) { G.seqQ = (G.seqQ || []).concat(steps); }
function updSeq() {
  while (G.seqQ && G.seqQ.length) {
    const s = G.seqQ[0];
    if (s.wait != null) { if (!G.seqW) G.seqW = s.wait; G.seqW--; if (G.seqW > 0) return; G.seqQ.shift(); G.seqW = 0; continue; }
    if (s.until) { if (!s.until()) return; G.seqQ.shift(); continue; }
    if (s.dialog) { G.seqQ.shift(); playDialogs(s.dialog, () => { }); if (G.state === 'dialog') return; continue; }
    if (s.call) { G.seqQ.shift(); s.call(); continue; }
    G.seqQ.shift();
  }
}
function cineOn(lb = true) { G.cine = true; if (lb) G.lboxT = 1; if (G.player && G.player.st !== 'dead') { setSt(G.player, 'cut'); G.player.cutPose = null; } releaseAll(); }
function cineOff() { G.cine = false; G.lboxT = 0; G.cam.tx = null; if (G.player && G.player.st === 'cut') setSt(G.player, 'normal'); }
function releaseAll() { for (const k in Input.down) Input.down[k] = false; TC.joy = null; TC.skill = null; TC.btn = {}; TC.ptrs.clear(); if (TC.ring) closeRing(); }

// ---------- 타격 연출: 임팩트 프레임 · 줌 펀치 · 집중선 ----------
function impact(kind, x, y, n) {
  if (G.save.flashFx === false) return;
  if (kind === 'kill' && G.t - (G.lastImpactT ?? -99) < 12) return;
  G.impact = n; G.impactKind = kind; G.impactPos = { x, y }; G.lastImpactT = G.t;
}
function zoomPunch(x, y, amt, dur) { G.zoom = { x, y, amt, dur, e: 0 }; }
function speedLines(x, y, t) { G.lines = { x, y, t, max: t, seed: (Math.random() * 1000) | 0 }; }
const actC = document.createElement('canvas'), actG = actC.getContext('2d');
const zoomC = document.createElement('canvas'), zoomG = zoomC.getContext('2d');
function radial(fx, fy, col, n, seed, r0 = 16, alpha = 1) {
  const rr = seeded(seed * 7919 + 13);
  ctx.fillStyle = col; ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const a = rr() * Math.PI * 2, w = 0.015 + rr() * 0.045, R = W + H, r1 = r0 + rr() * 34;
    ctx.beginPath(); ctx.moveTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1);
    ctx.lineTo(fx + Math.cos(a - w) * R, fy + Math.sin(a - w) * R); ctx.lineTo(fx + Math.cos(a + w) * R, fy + Math.sin(a + w) * R); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function renderImpact(cx, sx, sy) {
  if (actC.width !== W || actC.height !== H) { actC.width = W; actC.height = H; }
  actG.imageSmoothingEnabled = false; actG.clearRect(0, 0, W, H);
  const saved = ctx; ctx = actG; ctx.save(); ctx.translate(-cx + sx, OY + sy);
  try { if (G.boss && (G.boss.fighting || G.boss.kind !== 'fusion')) G.boss.draw(); drawNpcs(); G.enemies.forEach(e => { if (e.hp > 0 || e.dead > 25) drawEnemyRaw(e); }); drawPlayer(); }
  finally { ctx.restore(); ctx = saved; }
  const inv = G.impact % 2 === 0;
  actG.globalCompositeOperation = 'source-in'; actG.fillStyle = inv ? '#f4f1ea' : '#08070c'; actG.fillRect(0, 0, W, H); actG.globalCompositeOperation = 'source-over';
  ctx.fillStyle = inv ? '#08070c' : '#f4f1ea'; ctx.fillRect(0, 0, W, H);
  const fx = G.impactPos.x - cx + sx, fy = G.impactPos.y + OY + sy;
  radial(fx, fy, inv ? '#f4f1ea' : '#08070c', G.impactKind === 'kill' ? 16 : 26, G.lastImpactT + G.impact, 14);
  ctx.drawImage(actC, 0, 0);
}
function drawSpeedLines(cx, sx, sy) {
  const L = G.lines, k = L.t / L.max, fx = L.x - cx + sx, fy = L.y + OY + sy;
  ctx.globalCompositeOperation = 'lighter';
  radial(fx, fy, '#c8f6ff', 20, L.seed + (L.t >> 1), 20 + (1 - k) * 34, 0.4 * k);
  ctx.globalCompositeOperation = 'source-over';
}
function applyZoom(cx, sx, sy) {
  const Z = G.zoom, p = Z.e / Z.dur, z = 1 + Z.amt * Math.pow(1 - p, 2);
  if (z <= 1.002) return;
  if (zoomC.width !== W || zoomC.height !== H) { zoomC.width = W; zoomC.height = H; }
  zoomG.imageSmoothingEnabled = false; zoomG.drawImage(cv, 0, 0);
  const sw = W / z, sh = H / z;
  const fx = clamp(Z.x - cx + sx, sw / 2, W - sw / 2), fy = clamp(Z.y + OY + sy, sh / 2, H - sh / 2);
  ctx.drawImage(zoomC, Math.round(fx - sw / 2), Math.round(fy - sh / 2), Math.round(sw), Math.round(sh), 0, 0, W, H);
}

// ---------- 메시지 · 배너 ----------
const sysSeen = {};
function sysMsg(text, kind = 'info', throttle = false) {
  const n = performance.now(); if (throttle && sysSeen[text] && n - sysSeen[text] < 2500) return; sysSeen[text] = n;
  G.sys.push({ text, kind, t: 0 }); if (G.sys.length > 4) G.sys.shift();
}
function banner(kind, a, b, c) { G.banners = G.banners.filter(x => x.kind !== kind); G.banners.push({ kind, a, b, c, t: 0 }); }
function tip(id) {
  if (G.save.tips[id] || G.tipNow || !TIPS[id] || G.cine) return;
  G.tipNow = { id, t: 0 }; sfx('tick');
}
function tipDone(id) { if (G.tipNow && G.tipNow.id === id) { G.save.tips[id] = 1; writeSave(); G.tipNow = null; } }

// ============================================================
//  스테이지 / 구역
// ============================================================
function startStage(i) {
  G.stageIdx = i; G.stage = STAGES[i]; G.seen = new Set(); G.fx = {}; G.cds = [];
  G.stats = { time: 0, dmg: 0, deaths: 0, maxCombo: 0, kills: 0, parries: 0, frags: 0 };
  G.banners = []; G.sys = []; G.seqQ = null; G.cine = false; G.lboxT = 0; G.lbox = 0;
  loadSec(0, null);
  banner('mission', G.stage.no, G.stage.title, G.stage.key);
  sysMsg('A.E. 전투 OS 기동', 'info'); sysMsg('전투 모듈 — 일부 봉인 상태', 'warn');
}
function loadSec(si, cp, keepHp) {
  const s = G.stage.secs[si];
  G.secIdx = si; G.sec = s;
  const key = G.stageIdx + '-' + si;
  if (!G.wdCache[key]) G.wdCache[key] = buildWorld(s);
  G.wd = G.wdCache[key];
  G.plats = s.plats.map(([x, y, w, k]) => ({ x, y, w, kind: k, float: k === 'float' }));
  G.solids = (s.solids || []).map(([x, y, w, h, kind]) => ({ x, y, w, h, kind }));
  G.convs = []; G.objs = []; G.breakables = [];
  G.enemies = []; G.projs = []; G.parts = []; G.pickups = []; G.haz = [];
  G.decoy = null; G.boss = null; G.lock = null; G.waves = null; G.chase = null; G.escape = null; G.busy = false; G.seqQ = null;
  G.cine = false; G.lboxT = 0; G.cam.tx = null; G.tipNow = null; G.killSlow = 0; G.slowmo = 0; G.hitstop = 0;
  const x = cp ? cp.x : 30;
  const hp = G.player && keepHp ? G.player.hp : null;
  G.player = makePlayer(x); if (hp) G.player.hp = hp;
  const got = G.save.frags[G.stage.no] || [];
  for (const o0 of s.objs || []) {
    const o = Object.assign({}, o0);
    if (o.t === 'conveyor') G.convs.push(o);
    if (o.t === 'crateB' || o.t === 'barrel') G.breakables.push(o);
    if (o.t === 'frag') { if (!got.includes(o.id)) G.pickups.push({ kind: 'frag', x: o.x, y: o.y, id: o.id, t: 0 }); continue; }
    if (o.t === 'cell') { G.pickups.push({ kind: 'cell', x: o.x, y: o.y, t: 0, vy: 0 }); continue; }
    if (o.t === 'turret') { spawnTurret(o); continue; }
    if (o.t === 'sign') { o.img = pxText(o.text, 'g9', '#c8f6ff'); o.a = 0; }
    if (o.t === 'crusher') { o.ext = 0; o.phase = 'up'; }
    if (o.t === 'terminal' && cp && cp.term === o.x) o.on = true;
    G.objs.push(o);
  }
  G.npcs = s.npcs.map(n => Object.assign({}, n));
  G.evI = cp ? cp.evI : 0;
  G.cam.x = clamp(x - W / 2, 0, Math.max(0, s.len - W)); G.cam.tx = null;
  G.cp = { si, x, evI: G.evI, term: cp && cp.term };
  G.combo = 0; G.blind = 0; G.flash = 0; G.fade = 24; G.ts = 1;
  for (let i = 0; i < G.evI; i++) {
    const ev = s.events[i];
    if (ev.t === 'follow') G.npcs.forEach(n => { if (n.pal === 'man' || n.pal === 'woman') { n.follow = true; n.pose = 'idle'; } });
    if (ev.t === 'dialog' && ev.after === 'shoot') G.npcs.forEach(n => n.pose = 'idle');
    if (ev.t === 'npc' && ev.act === 'flee') G.npcs = G.npcs.filter(n => n.id !== ev.id);
    if (ev.t === 'chip' && !unlocked(ev.skill)) G.pickups.push({ kind: 'chip', x: ev.at[0], y: ev.at[1], skill: ev.skill, t: 0 });
  }
  G.npcs.forEach((n, i) => { if (n.follow) n.x = x - 20 - i * 12; });
  G.state = 'play';
  playBGM(s.bgm || 'alley');
}
function setCheckpoint(x, term) { G.cp = { si: G.secIdx, x, evI: G.evI - (term ? 0 : 1), term }; }

// ---------- 이벤트 ----------
function processEvents() {
  if (G.busy || G.cine) return;
  const evs = G.sec.events;
  while (G.evI < evs.length) {
    const ev = evs[G.evI];
    if (G.player.x < ev.x) return;
    G.evI++;
    if (runEvent(ev)) return;
  }
}
function runEvent(ev) {
  switch (ev.t) {
    case 'dialog':
      if (G.seen.has(ev.id)) { if (ev.after === 'shoot') G.npcs.forEach(n => n.pose = 'crouch'); return false; }
      G.busy = true; cineOn(false);
      seq([{ dialog: [ev.id] }, { call: () => { if (ev.after === 'shoot') doShoot(); else { cineOff(); G.busy = false; } } }]);
      return true;
    case 'chip': if (!unlocked(ev.skill)) G.pickups.push({ kind: 'chip', x: ev.at[0], y: ev.at[1], skill: ev.skill, t: 0 }); return false;
    case 'follow': G.npcs.forEach(n => { if (n.pal === 'man' || n.pal === 'woman') n.follow = true; }); return false;
    case 'npc': { const n = G.npcs.find(n => n.id === ev.id); if (n && ev.act === 'flee') { n.flee = true; n.face = -1; } return false; }
    case 'arena':
      setCheckpoint(ev.l + 24);
      G.lock = { l: ev.l, r: ev.l + AW };
      G.waves = { list: ev.waves, i: 0, delay: 24 };
      G.busy = true; sfx('alarm'); sysMsg('적성 반응 — 구역 봉쇄', 'warn');
      return true;
    case 'boss': setCheckpoint(ev.l + 24); startBoss(ev); return true;
    case 'warp':
      G.busy = true; cineOn(false); G.fade = -1; sfx('servo');
      seq([{ wait: 26 }, { call: () => loadSec(ev.to, null, true) }]);
      return true;
    case 'chase':
      setCheckpoint(ev.x - 20);
      G.chase = { x: G.player.x - 160, until: ev.until, spd: 1.42, next: G.player.x + 150 };
      G.busy = true; G.cam.shake = 8; sfx('bigboom'); playBGM('boss'); banner('warning', '경보', '보안 로봇 대량 접근 — 달려라');
      return true;
    case 'escape':
      setCheckpoint(ev.x - 10);
      G.escape = { until: ev.until, t: 0 }; G.busy = true; sfx('alarm'); banner('warning', '붕괴', '건물이 무너진다 — 탈출');
      return true;
    case 'end': G.busy = true; stageClear(); return true;
  }
  return false;
}
function doShoot() {
  const p = G.player, man = G.npcs.find(n => n.id === 'man');
  p.st = 'cut'; p.cutPose = 'shoot'; p.face = man ? Math.sign(man.x - p.x) || 1 : p.face;
  sfx('shot'); G.flash = 3; G.flashC = '#ffffff';
  if (man) {
    G.projs.push({ x: p.x + p.face * 10, y: p.y - 10, vx: p.face * 7, vy: -0.4, r: 1, dmg: 0, from: 'x', life: Math.abs(man.x - p.x) / 7, c: '#52f2ff' });
    seq([{ wait: Math.ceil(Math.abs(man.x - p.x) / 7) }, { call: () => { spark(man.x + 2, GROUND - 14, '#ffe36a', 12); sfx('block'); G.npcs.forEach(n => n.pose = 'crouch'); G.hitstop = 5; } }, { wait: 40 }, { call: () => { cineOff(); G.busy = false; } }]);
  } else seq([{ wait: 30 }, { call: () => { cineOff(); G.busy = false; } }]);
}
function updWaves() {
  const w = G.waves; if (!w) return;
  if (G.enemies.some(e => e.hp > 0 && e.type !== 'turret')) return;
  w.delay--; if (w.delay > 0) return;
  if (w.i < w.list.length) {
    w.list[w.i].forEach(([type, side]) => spawnEnemy(type, side)); w.i++; w.delay = 40;
    if (w.list.length > 1) banner('wave', w.i, w.list.length);
  } else { G.waves = null; G.lock = null; G.busy = false; sfx('check'); sysMsg('구역 확보', 'good'); banner('cleared'); }
}

// ---------- 보스 시퀀스 ----------
function startBoss(ev) {
  G.busy = true;
  G.lock = { l: ev.l, r: ev.l + AW };
  const b = G.boss = BOSS_MAKERS[ev.kind](ev.l); G.bossEv = ev;
  stopBGM(); cineOn(true);
  seq([
    { call: () => { G.cam.tx = b.focus().x - W / 2; } },
    { wait: 30 },
    { call: () => { banner('warning', 'WARNING', '대형 적성 기체 접근'); sfx('alarm'); } },
    { wait: 70 },
    { until: () => b.intro(1) },
    { wait: 20 },
    { dialog: ev.before || [] },
    { call: () => { if (ev.kind === 'bth') { b.st = 'wake'; G.flash = 24; G.flashC = '#ff2a3a'; G.blind = 70; G.cam.shake = 10; sfx('bigboom'); } } },
    { wait: ev.kind === 'bth' ? 80 : 1 },
    { dialog: ev.mid || [] },
    { call: () => { banner('plate', b.name, b.tag, b.threat); if (b.wake) b.wake(); sfx('heavy'); } },
    { wait: 90 },
    { call: () => { cineOff(); b.fighting = true; playBGM(G.stageIdx >= 3 ? 'boss2' : 'boss'); } },
  ]);
}
function updBoss(dt) {
  const b = G.boss; if (!b) return;
  if (!b.fighting && b.alive) { if (!b.entering && b.kind !== 'generator' && b.kind !== 'bth') { } return; }
  if (b.fighting && b.alive) { b.update(dt); return; }
  if (!b.alive && !b.dying) {
    b.dying = 110; G.haz = []; G.projs = G.projs.filter(p => p.from !== 'e');
    G.enemies.forEach(e => { if (e.hp > 0) killEnemy(e); });
    sfx('bigboom'); G.killSlow = 70; G.hitstop = 10; stopBGM(); cineOn(true);
    const fp = b.focus(); impact('boss', fp.x, fp.y, 4); zoomPunch(fp.x, fp.y, 0.22, 50); speedLines(fp.x, fp.y, 40);
    G.cam.tx = b.focus().x - W / 2;
  }
  if (b.dying) {
    b.dying--;
    if (b.dying % 7 === 0) {
      const hb = b.hurtboxes()[0] || { x: b.x - 30, y: GROUND - 100, w: 60, h: 90 };
      fxAt(FX.boom, rnd(hb.x, hb.x + hb.w), rnd(hb.y, hb.y + hb.h), 0.5); scrap(rnd(hb.x, hb.x + hb.w), rnd(hb.y, hb.y + hb.h), 4); sfx('boom'); G.cam.shake = 6;
    }
    if (b.dying === 0) {
      G.flash = 20; G.flashC = '#ffffff'; sfx('bigboom'); G.cam.shake = 12;
      for (let i = 0; i < 6; i++) fxAt(FX.boom, b.x + rnd(-40, 40), GROUND - rnd(10, 100), 0.4);
      gainExp({ giantCop: 90, generator: 110, fusion: 130, bth: 160 }[b.kind]);
      G.boss = null;
      const ev = G.bossEv;
      banner('destroyed', b.name);
      seq([
        { wait: 120 },
        { dialog: ev.after || [] },
        { call: () => { if (ev.seal) sealBreak(ev.chip); else { if (ev.chip && !unlocked(ev.chip)) gainChip(ev.chip); } } },
        { wait: ev.seal ? 200 : 10 },
        { call: () => { cineOff(); G.lock = null; G.busy = false; playBGM(G.sec.bgm || 'alley'); } },
      ]);
    }
  }
}
function sealBreak(chip) {
  G.glitch = 120; sfx('glitch'); G.flash = 10; G.flashC = '#52f2ff';
  banner('seal', SKILL_BY_ID[chip].name);
  seq([{ wait: 70 }, { call: () => { G.flash = 18; G.flashC = '#ffffff'; sfx('bigboom'); if (!unlocked(chip)) gainChip(chip, true); else banner('chip', chip, true); } }]);
}

// ---------- 추격 / 탈출 ----------
function updChase(dt) {
  const c = G.chase; if (!c) return;
  const p = G.player;
  c.x += c.spd * dt * (G.fx.slow > 0 ? 0.35 : 1) * (G.fx.transcend > 0 ? 0.6 : 1);
  if (p.x - 6 < c.x && p.st !== 'dead') { const r = hurtPlayer(10, c.x - 30, { unparryable: true }); p.x = c.x + 14; if (r === 'hit') p.vx = 3; }
  G.enemies.forEach(e => { if (e.hp > 0 && e.x < c.x - 10) { e.hp = 0; e.dead = 1; } });
  if (p.x > c.next) { c.next = p.x + rnd(150, 230); if (G.enemies.filter(e => e.hp > 0).length < 3) spawnEnemy(Math.random() < 0.75 ? 'sec' : 'drone', Math.min(G.sec.len - 20, p.x + 190)); }
  if (G.t % 18 === 0) G.cam.shake = Math.max(G.cam.shake, 1.5);
  if (p.x >= c.until) { G.chase = null; G.busy = false; sysMsg('추격 이탈', 'good'); playBGM(G.sec.bgm); }
}
function drawChase() {
  const c = G.chase; if (!c) return;
  const x0 = Math.floor(G.cam.x) - 10;
  for (let x = x0; x < c.x; x += 10) {
    const depth = c.x - x;
    for (let row = 0; row < 6; row++) {
      const y = GROUND - row * 16 - Math.abs(Math.sin((x + G.t * 2 + row * 40) / 30)) * 6 - Math.max(0, 30 - depth / 3);
      if (y < GROUND - 15 - Math.min(90, depth * 1.2)) continue;
      drawFrame(BOT.sec.walk[(row + (x / 10 | 0)) % 2], x + (row % 2) * 5, y, 1, row > 0 ? '#1a0a12' : null);
      if (row > 0) rect(x + (row % 2) * 5 + 2, y - 16, 2, 1, '#ff2a3c');
    }
  }
  ctx.globalCompositeOperation = 'lighter'; glowDot(c.x, GROUND - 40, 60, '#ff2a3c', 0.18); ctx.globalCompositeOperation = 'source-over';
}
function updEscape() {
  const e = G.escape; if (!e) return;
  const p = G.player; e.t++;
  if (e.t % 22 === 0) addHaz({ type: 'debris', x: p.x + rnd(-30, 150), y: -10, warn: 32, dmg: 10 });
  if (e.t % 48 === 0) addHaz({ type: 'debris', x: p.x + rnd(-4, 4), y: -10, warn: 40, dmg: 10 });
  G.cam.shake = Math.max(G.cam.shake, 1.2);
  if (G.t % 5 === 0) G.parts.push({ type: 'p', x: G.cam.x + rnd(0, W), y: 0, vx: 0, vy: 1, t: 120, c: '#5a4e4a', g: 0.02 });
  if (p.x >= e.until) { G.escape = null; G.busy = false; G.haz = []; sysMsg('탈출 성공', 'good'); }
}

// ---------- 레벨 기믹 ----------
function updObjs(dt, edt) {
  const p = G.player;
  for (const o of G.objs) {
    if (o.t === 'epanel') {
      const c = ((G.lt + o.off0) % o.per + o.per) % o.per, onAt = o.per - o.on;
      const ph = c >= onAt ? 'on' : c >= onAt - 34 ? 'warn' : 'off';
      if (ph === 'on' && o.phase !== 'on') sfx('zap');
      o.phase = ph;
      if (ph === 'on') {
        if (p.onG && p.y >= GROUND - 1 && p.x > o.x - 2 && p.x < o.x + o.w + 2) hurtPlayer(9, o.x + o.w / 2, { unparryable: true });
        for (const e of G.enemies) if (e.hp > 0 && !e.fly && e.onG && e.y >= GROUND - 1 && e.x > o.x && e.x < o.x + o.w && !(e.shockT > 0)) { e.shockT = 30; damageEnemy(e, 14, 0, -2, { type: 'env' }, e.x, e.y - 8); }
      }
    } else if (o.t === 'crusher') {
      const c = ((G.lt + o.off0) % o.per + o.per) % o.per;
      const up = o.per - 112;
      let ext = 0, ph = 'up';
      if (c < up) { ext = 0; ph = 'up'; }
      else if (c < up + 40) { ext = 0.05 * Math.sin((c - up) / 2); ph = 'warn'; }
      else if (c < up + 48) { ext = (c - up - 40) / 8; ph = 'slam'; }
      else if (c < up + 72) { ext = 1; ph = 'down'; }
      else { ext = 1 - (c - up - 72) / 40; ph = 'rise'; }
      if (ph === 'down' && o.phase === 'slam') { G.cam.shake = Math.max(G.cam.shake, 5); sfx('crush'); dust(o.x + o.w / 2, GROUND, 10); }
      o.ext = Math.max(0, ext); o.phase = ph;
      if (ph === 'slam' || (ph === 'down' && o.ext >= 1)) {
        const box = { x: o.x, y: GROUND - 18 - (1 - o.ext) * 100, w: o.w, h: 18 };
        if (ph === 'slam' && overlap(box, body(p))) hurtPlayer(20, o.x + o.w / 2, { unparryable: true });
        for (const e of G.enemies) if (e.hp > 0 && !e.fly && overlap(box, body(e)) && !(e.crushT > 0)) { e.crushT = 60; damageEnemy(e, 80, 0, 0, { type: 'env' }, e.x, e.y - 8); sysMsg('환경 처치', 'good', true); }
      }
      if (ph !== 'up') {
        const box = { x: o.x, y: GROUND - 18 - (1 - o.ext) * 100 - 2, w: o.w, h: 4 };
        if (p.vy >= 0 && overlap(box, { x: p.x - 4, y: p.y - 2, w: 8, h: 3 }) && ph === 'down') { p.y = box.y + 2; p.vy = 0; p.onG = true; }
      }
    } else if (o.t === 'vent') {
      const c = ((G.lt + o.off0) % o.per + o.per) % o.per, onAt = o.per - o.on;
      const ph = c >= onAt ? 'on' : c >= onAt - 30 ? 'warn' : 'off';
      if (ph === 'on' && o.phase !== 'on') sfx('steam');
      o.phase = ph;
      if (ph === 'on' && Math.abs(p.x - o.x) < 10 && p.y > GROUND - o.h && p.vy > -o.power * 0.7) { p.vy = -o.power; p.onG = false; if (p.st === 'normal' || p.st === 'attack') p.jumps = 1; }
    } else if (o.t === 'terminal') {
      if (!o.on && Math.abs(p.x - o.x) < 14 && p.st !== 'dead') {
        o.on = true; G.objs.forEach(q => { if (q.t === 'terminal' && q !== o) q.on = q.on && q.x > o.x; });
        setCheckpoint(o.x, o.x); p.hp = maxHp(); sfx('check'); sysMsg('체크포인트 · 기체 수리 완료', 'good');
        G.parts.push({ type: 'ring', x: o.x, y: GROUND - 15, t: 20, max: 20, r: 28, c: '#4aff8a', round: true });
      }
    } else if (o.t === 'sign') {
      o.a = approach(o.a, Math.abs(p.x - o.x) < 80 ? 1 : 0, 0.06);
    }
    if (o.flash > 0) o.flash -= dt;
  }
  for (const e of G.enemies) { if (e.shockT > 0) e.shockT -= edt; if (e.crushT > 0) e.crushT -= edt; }
}

// ---------- 기술 ----------
function useSkill(idx) {
  if (idx === -2) { const id = G.save.lastSkill; if (!id || !unlocked(id)) { if (SKILLS.some(s => unlocked(s.id))) sysMsg('스킬 버튼을 꾹 → 고리에서 선택', 'info', true); return; } idx = SKILL_BY_ID[id].idx; }
  const s = SKILLS[idx]; if (!s) return;
  if (!unlocked(s.id)) { sysMsg('미해금 모듈', 'warn', true); return; }
  if ((G.cds[idx] || 0) > 0) { sysMsg(`${s.name} — 재사용 대기 ${Math.ceil(G.cds[idx] / 60)}초`, 'warn', true); return; }
  const p = G.player;
  G.fx[s.id] = s.dur * 60; G.cds[idx] = s.cd * 60; G.save.lastSkill = s.id;
  sfx('skill'); burst(p.x, p.y - 8, 14, '#52f2ff', 1.8);
  G.parts.push({ type: 'ring', x: p.x, y: p.y - 8, t: 14, max: 14, r: 26, c: '#52f2ff', round: true });
  banner('cutin', s.name); G.slowmo = Math.max(G.slowmo, 14);
  if (s.id === 'decoy') G.decoy = { x: p.x, y: p.y, w: 8, h: 15, hp: 60, face: p.face };
  if (s.id === 'slow') { G.flash = 6; G.flashC = '#4aa0ff'; }
  if (s.id === 'jam') { G.enemies.forEach(e => { if (ENEMY[e.type].shield) e.shieldOff = true; }); spark(p.x, p.y - 8, '#9cc8ff', 20); }
  tipDone('ring');
}
function updSkills(dt) {
  for (const k in G.fx) if (G.fx[k] > 0) { G.fx[k] -= dt; if (G.fx[k] <= 0) { G.fx[k] = 0; if (k === 'decoy') G.decoy = null; } }
  for (let i = 0; i < SKILLS.length; i++) if (G.cds[i] > 0) G.cds[i] -= dt;
  if (G.decoy && G.decoy.hp <= 0) { burst(G.decoy.x, G.decoy.y - 8, 12, '#52f2ff', 1.5); G.decoy = null; G.fx.decoy = 0; }
}

// ---------- 성장 ----------
function gainExp(n) {
  const s = G.save; s.exp += n;
  while (s.exp >= expNeed(s.lvl)) {
    s.exp -= expNeed(s.lvl); s.lvl++;
    if (G.player) G.player.hp = Math.min(maxHp(), G.player.hp + PLAYER_BASE.hpPerLv + 15);
    banner('levelup', s.lvl); sfx('chip');
  }
  writeSave();
}
function gainChip(id, seal) {
  if (!G.save.chips.includes(id)) G.save.chips.push(id);
  writeSave(); sfx('chip'); G.flash = 8; G.flashC = '#52f2ff';
  banner('chip', id, seal);
  if (!G.save.tips.ring) seq([{ wait: 200 }, { call: () => tip('ring') }]);
}
function gainFrag(id, x, y) {
  const no = G.stage.no; const arr = G.save.frags[no] = G.save.frags[no] || [];
  if (!arr.includes(id)) arr.push(id);
  G.stats.frags++; gainExp(25); writeSave(); sfx('chip');
  spark(x, y, '#ffd24a', 14); sysMsg(`데이터 조각 회수 (${arr.length}/${fragTotal(no)})`, 'good');
}
function fragTotal(no) { const st = STAGES[no - 1]; let n = 0; st.secs.forEach(s => (s.objs || []).forEach(o => { if (o.t === 'frag') n++; })); return n; }

// ---------- 죽음 / 클리어 ----------
function onPlayerDead() {
  G.stats.deaths++; G.killSlow = 50; G.glitch = 40; sfx('glitch'); stopBGM();
  seq([{ wait: 80 }, { call: () => { G.state = 'over'; G.menu = 'over'; } }]);
}
function retry() {
  G.fx = {}; G.cds = []; G.banners = []; G.seqQ = null; G.cine = false; G.lboxT = 0; G.glitch = 0; G.tipNow = null;
  loadSec(G.cp.si, G.cp);
}
function stageClear() {
  G.save.cleared = Math.max(G.save.cleared, G.stage.no);
  const st = G.stats, par = [180, 260, 300, 300][G.stageIdx] * 60;
  let score = 100 - st.deaths * 12 - st.dmg / 8 + Math.min(10, st.maxCombo / 3) + (st.time < par ? 10 : 0);
  st.rank = score >= 95 ? 'S' : score >= 80 ? 'A' : score >= 60 ? 'B' : 'C';
  const best = G.save.best[G.stage.no]; const order = 'CBAS';
  if (!best || order.indexOf(st.rank) > order.indexOf(best)) G.save.best[G.stage.no] = st.rank;
  writeSave(); sfx('check'); stopBGM();
  cineOn(true);
  seq([{ wait: 50 }, { call: () => { G.state = 'clear'; G.menu = 'clear'; G.menuT = 0; playBGM('title'); } }]);
}

// ============================================================
//  업데이트
// ============================================================
function update() {
  G.t++; sfxBudget = 0;
  if (G.state !== 'play') return;
  updSeq();
  if (G.state !== 'play') return;
  // 시간 배율
  let tgt = 1;
  if (TC.ring) tgt = 0.15;
  else if (G.tipNow && TIPS[G.tipNow.id].slow && G.tipNow.t < 90) tgt = 0.12;
  else if (G.parrySlow > 0) tgt = 0.2;
  else if (G.killSlow > 0) tgt = 0.25;
  else if (G.slowmo > 0) tgt = 0.3;
  G.ts = approach(G.ts, tgt, tgt < G.ts ? 0.4 : 0.08);
  if (G.slowmo > 0) G.slowmo--; if (G.killSlow > 0) G.killSlow--; if (G.parrySlow > 0) G.parrySlow--;
  if (G.impact > 0) G.impact--;
  if (G.zoom && ++G.zoom.e >= G.zoom.dur) G.zoom = null;
  if (G.lines && --G.lines.t <= 0) G.lines = null;
  if (G.tipNow) { G.tipNow.t++; if (G.tipNow.t > 200) tipDone(G.tipNow.id); }
  for (const b of G.banners) b.t++; G.banners = G.banners.filter(b => b.t < bannerDur(b));
  for (const s of G.sys) s.t++; G.sys = G.sys.filter(s => s.t < 220);
  G.lbox = approach(G.lbox, G.lboxT || 0, 0.06);
  if (G.glitch > 0) G.glitch--;
  ringCheckHold();
  if (G.hitstop > 0) { G.hitstop--; return; }
  const dt = G.ts, edt = dt * (G.fx.slow > 0 ? 0.35 : 1);
  G.lt += edt;
  if (!G.cine) G.stats.time++;
  if (!G.cine) {
    if (Input.pressed.skill) Input.skillCast = -2;
    if (Input.skillCast !== -1) useSkill(Input.skillCast);
    if (Input.pressed.pause) { pauseGame(); return; }
  }
  updSkills(dt);
  updPlayer(dt);
  processEvents();
  updWaves();
  updChase(dt); updEscape();
  updObjs(dt, edt);
  for (const e of G.enemies) updEnemy(e, edt);
  G.enemies = G.enemies.filter(e => e.hp > 0 || e.dead > 0);
  if (G.boss && !G.boss.fighting && G.boss.alive) { } else updBoss(edt);
  updHaz(edt); updProjs(dt, edt); updPickups(dt); updNpcs(dt); updParts(dt);
  // 카메라
  const p = G.player;
  let tx;
  if (G.cam.tx != null) tx = G.cam.tx;
  else if (G.lock) tx = G.lock.l - (W - AW) / 2;
  else tx = p.x - W / 2 + p.face * 26;
  const maxX = Math.max(0, G.sec.len - W);
  if (!G.lock || G.cam.tx != null) tx = clamp(tx, 0, maxX);
  G.cam.x = lerp(G.cam.x, tx, G.cam.tx != null ? 0.06 : G.lock ? 0.12 : 0.1);
  if (G.cam.shake > 0) G.cam.shake *= 0.88; if (G.cam.shake < 0.2) G.cam.shake = 0;
  if (G.comboT > 0 && (G.comboT -= dt) <= 0) G.combo = 0;
  if (G.flash > 0) G.flash--; if (G.blind > 0) G.blind--;
  if (G.fade > 0) G.fade--; else if (G.fade < 0) G.fade--;
}

// ============================================================
//  렌더
// ============================================================
function render() {
  if (!G.sec) return;
  const sh = G.cam.shake, sx = Math.round(rnd(-sh, sh)), sy = Math.round(rnd(-sh, sh));
  const cx = Math.round(G.cam.x);
  drawWorldBack(G.wd, cx - sx, OY + sy);
  ctx.save(); ctx.translate(-cx + sx, OY + sy);
  for (const o of G.objs) if (o.t !== 'crusher' && o.t !== 'sign') drawObj(o, G.t);
  for (const o of G.breakables) if (!o.dead) drawObj(o, G.t);
  G.plats.forEach(p => drawPlat(p, G.sec.bg));
  G.solids.forEach(drawSolid);
  drawPickups();
  if (G.boss && (G.boss.kind !== 'fusion' || G.boss.fighting || G.boss.y > -30)) G.boss.draw();
  drawNpcs();
  G.enemies.forEach(drawEnemy);
  drawDecoy();
  drawPlayer();
  drawChase();
  drawProjs();
  drawHaz();
  drawParts();
  for (const o of G.objs) if (o.t === 'crusher') drawObj(o, G.t);
  if (G.lock) drawBarrier(G.lock.l, G.lock.r);
  ctx.restore();
  drawLights(cx - sx, OY + sy);
  drawRain(G.wd, cx, OY);
  ctx.save(); ctx.translate(-cx + sx, OY + sy);
  for (const o of G.objs) if (o.t === 'sign') drawObj(o, G.t);
  drawParts('top');
  ctx.restore();
  if (G.lines) drawSpeedLines(cx, sx, sy);
  if (G.impact > 0 && G.impactPos) renderImpact(cx, sx, sy);
  // 화면 효과
  if (G.fx.slow > 0) { ctx.fillStyle = 'rgba(60,140,255,0.10)'; ctx.fillRect(0, 0, W, H); vignette('rgba(20,60,140,0.55)'); }
  if (G.fx.transcend > 0) vignette('rgba(120,60,200,0.4)');
  if (TC.ring) { ctx.fillStyle = 'rgba(8,10,20,0.35)'; ctx.fillRect(0, 0, W, H); }
  if (G.player && G.player.hp < maxHp() * 0.25 && G.player.st !== 'dead') vignette(`rgba(160,0,20,${0.35 + 0.15 * Math.sin(G.t / 8)})`);
  if (G.blind > 0) { ctx.fillStyle = `rgba(40,0,0,${Math.min(0.78, G.blind / 110)})`; ctx.fillRect(0, 0, W, H); }
  if (G.boss && G.boss.st === 'flashWind') { ctx.fillStyle = `rgba(255,40,60,${0.14 * (1 - G.boss.t / G.boss.ft)})`; ctx.fillRect(0, 0, W, H); }
  if (G.flash > 0) { ctx.globalAlpha = Math.min(0.65, G.flash / 12); ctx.fillStyle = G.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (G.glitch > 0) drawGlitch(G.glitch);
  if (G.fade) { const a = G.fade > 0 ? G.fade / 24 : Math.min(1, -G.fade / 22); ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
  if (G.zoom) applyZoom(cx, sx, sy);
}
function vignette(c) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.66);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawBarrier(l, r) {
  for (const x of [l, r]) {
    const a = 0.35 + 0.15 * Math.sin(G.t / 6 + x);
    ctx.globalAlpha = a; rect(x - 1, 0, 2, GROUND, '#52f2ff');
    for (let y = (G.t % 8); y < GROUND; y += 8) rect(x - 2, y, 4, 2, '#c8f6ff');
    ctx.globalAlpha = 0.12; rect(x - 6, 0, 12, GROUND, '#52f2ff'); ctx.globalAlpha = 1;
  }
}
function drawGlitch(n) {
  const k = Math.min(1, n / 40);
  for (let i = 0; i < 6 * k; i++) {
    const y = (Math.random() * H) | 0, h = 2 + (Math.random() * 8) | 0, off = ((Math.random() - 0.5) * 30 * k) | 0;
    ctx.drawImage(cv, 0, y, W, h, off, y, W, h);
  }
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 * k; ctx.fillStyle = '#52f2ff'; ctx.fillRect(0, (G.t * 7) % H, W, 3); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function drawLights(cx, oy) {
  const heat = G.fx.heat > 0;
  let dark = G.sec.dark; if (heat) dark = Math.max(0, dark - 0.3);
  const ls = [];
  for (const l of G.wd.lights) if (l.x > cx - 140 && l.x < cx + W + 140) ls.push(l);
  if (G.boss && G.boss.lights) ls.push(...G.boss.lights());
  const p = G.player;
  ls.push({ x: p.x, y: p.y - 10, r: 50, a: 0.85, own: true });
  ls.push({ x: p.x + p.face * 10, y: p.y - 10, r: 26, c: '#52f2ff', a: 0.12 });
  if (G.fx.overload > 0) ls.push({ x: p.x, y: p.y - 8, r: 34, c: '#ff6a4a', a: 0.3 });
  G.projs.forEach(b => ls.push({ x: b.x, y: b.y, r: 20, c: b.c, a: 0.35 }));
  G.pickups.forEach(i => { if (i.kind === 'chip') ls.push({ x: i.x, y: i.y, r: 38, c: '#52f2ff', a: 0.45 }); else if (i.kind === 'frag') ls.push({ x: i.x, y: i.y, r: 24, c: '#ffd24a', a: 0.35 }); });
  G.haz.forEach(h => { if ((h.type === 'beam' || h.type === 'strike') && h.t >= h.warn) ls.push({ x: h.x, y: GROUND - 60, r: 100, c: h.type === 'beam' ? '#ff3344' : '#c070ff', a: 0.45 }); if (h.type === 'hbeam' && h.t >= h.warn) ls.push({ x: (h.x1 + h.x2) / 2, y: h.y, r: 130, c: '#ff3344', a: 0.4 }); });
  G.objs.forEach(o => { if (o.t === 'terminal') ls.push({ x: o.x, y: GROUND - 22, r: 30, c: o.on ? '#4aff8a' : '#ffb43a', a: 0.3 }); if (o.t === 'epanel' && o.phase === 'on') ls.push({ x: o.x + o.w / 2, y: GROUND - 4, r: 46, c: '#c070ff', a: 0.45 }); });
  if (G.decoy) ls.push({ x: G.decoy.x, y: G.decoy.y - 8, r: 30, c: '#52f2ff', a: 0.3 });
  G.enemies.forEach(e => { if (e.hp > 0 && e.st === 'wind') ls.push({ x: e.x, y: e.y - 12, r: 26, c: e.type === 'sec' ? '#ff3344' : '#c070ff', a: 0.3 }); });
  if (dark > 0.02) {
    lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(3,2,8,${dark})`; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of ls) {
      const x = l.x - cx, y = l.y + oy;
      if (x < -l.r || x > W + l.r) continue;
      let a = Math.min(1, l.own ? l.a : l.a * 3); if (l.flicker) a *= 0.8 + 0.2 * Math.sin(G.t / 3 + l.x);
      const gr = lctx.createRadialGradient(x, y, 0, x, y, l.r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr; lctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
      if (l.cone) { lctx.fillStyle = `rgba(0,0,0,${a * 0.6})`; lctx.beginPath(); lctx.moveTo(x - 3, y); lctx.lineTo(x + 3, y); lctx.lineTo(x + 26, GROUND + oy); lctx.lineTo(x - 26, GROUND + oy); lctx.closePath(); lctx.fill(); }
    }
    ctx.drawImage(lc, 0, 0);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of ls) {
    if (!l.c) continue;
    const x = l.x - cx, y = l.y + oy; if (x < -l.r || x > W + l.r) continue;
    let a = l.a * 0.5; if (l.flicker) a *= 0.75 + 0.25 * Math.sin(G.t / 3 + l.x);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, l.r); gr.addColorStop(0, hexA(l.c, a)); gr.addColorStop(1, hexA(l.c, 0));
    ctx.fillStyle = gr; ctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
    if (l.cone) { const g2 = ctx.createLinearGradient(x, y, x, GROUND + oy); g2.addColorStop(0, hexA(l.c, a * 0.5)); g2.addColorStop(1, hexA(l.c, 0)); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.lineTo(x + 26, GROUND + oy); ctx.lineTo(x - 26, GROUND + oy); ctx.closePath(); ctx.fill(); }
  }
  ctx.globalCompositeOperation = 'source-over';
  if (heat) {
    ctx.save(); ctx.translate(-cx, oy);
    for (const e of G.enemies) if (e.hp > 0 && e.type !== 'turret') drawFrame(enemyFrame(e), e.x, e.y + (e.fly ? 4 : 0), e.face, '#ff9a2a', 0.75);
    if (G.boss && G.boss.alive && G.boss.fighting) G.boss.hurtboxes().forEach(h => { ctx.strokeStyle = 'rgba(255,154,42,0.8)'; ctx.strokeRect(Math.round(h.x) + 0.5, Math.round(h.y) + 0.5, h.w, h.h); });
    ctx.restore();
    ctx.fillStyle = 'rgba(255,120,40,0.05)'; ctx.fillRect(0, 0, W, H);
    for (let y = (G.t % 3); y < H; y += 3) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, y, W, 1); }
  }
}
