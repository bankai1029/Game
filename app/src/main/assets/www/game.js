'use strict';
// ============================================================
//  게임 진행 · 이벤트 · 기술 · 렌더링 · 메인 루프
// ============================================================
const G = {
  state: 'title', save: loadSave(), t: 0,
  stage: null, stageIdx: 0, sec: null, secIdx: 0, plats: [], bg: null, bgCache: {},
  player: null, enemies: [], projs: [], parts: [], pickups: [], npcs: [], haz: [], decoy: null, boss: null,
  cam: { x: 0, shake: 0 }, hitstop: 0, fx: {}, cds: [], lock: null, waves: null, evI: 0, busy: false,
  combo: 0, comboT: 0, flash: 0, flashC: '#fff', blind: 0, chase: null, escape: null, timers: [], seen: new Set(), cp: null, fade: 0,
};

function later(frames, fn) { G.timers.push({ t: frames, fn }); }
const unlocked = id => G.save.dev || G.save.chips.includes(id);

// ---------- 스테이지 / 구역 ----------
function startStage(i) {
  G.stageIdx = i; G.stage = STAGES[i]; G.seen = new Set(); G.fx = {}; G.cds = [];
  loadSec(0, null);
  showCard(`STAGE ${G.stage.no}`, `${G.stage.title} [${G.stage.key}]`);
}

function loadSec(si, cp, keepHp) {
  const s = G.stage.secs[si];
  G.secIdx = si; G.sec = s;
  G.plats = s.plats.map(([x, y, w]) => ({ x, y, w }));
  const key = G.stageIdx + '-' + si;
  if (!G.bgCache[key]) G.bgCache[key] = buildBG(s);
  G.bg = G.bgCache[key];
  G.enemies = []; G.projs = []; G.parts = []; G.pickups = []; G.haz = []; G.timers = [];
  G.decoy = null; G.boss = null; G.lock = null; G.waves = null; G.chase = null; G.escape = null; G.busy = false;
  G.npcs = s.npcs.map(n => Object.assign({}, n));
  G.evI = cp ? cp.evI : 0;
  const x = cp ? cp.x : 30;
  const hp = G.player && keepHp ? G.player.hp : null;
  G.player = makePlayer(x);
  if (hp) G.player.hp = hp;
  G.cam.x = clamp(x - W / 2, 0, s.len - W);
  G.cp = { si, x, evI: G.evI };
  G.combo = 0; G.blind = 0; G.flash = 0; G.fade = 20;
  // 체크포인트 이전에 지난 이벤트 상태 복원
  for (let i = 0; i < G.evI; i++) {
    const ev = s.events[i];
    if (ev.t === 'follow') G.npcs.forEach(n => { n.follow = true; n.pose = 'idle'; });
    if (ev.t === 'dialog' && ev.after === 'shoot') G.npcs.forEach(n => n.pose = 'idle');
    if (ev.t === 'chip' && !unlocked(ev.skill)) G.pickups.push({ kind: 'chip', x: ev.at[0], y: ev.at[1], skill: ev.skill, t: 0 });
  }
  if (G.npcs.some(n => n.follow)) G.npcs.forEach(n => { n.x = x - 20 - G.npcs.indexOf(n) * 12; });
  G.state = 'play';
  buildSkillButtons(); hudShow(true);
}

function setCheckpoint(x) { G.cp = { si: G.secIdx, x, evI: G.evI - 1 }; }

function processEvents() {
  if (G.busy) return;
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
      G.busy = true;
      playDialog(ev.id, () => {
        if (ev.after === 'shoot') doShoot(() => { G.busy = false; });
        else G.busy = false;
      });
      return true;
    case 'chip':
      if (!unlocked(ev.skill)) G.pickups.push({ kind: 'chip', x: ev.at[0], y: ev.at[1], skill: ev.skill, t: 0 });
      return false;
    case 'follow':
      G.npcs.forEach(n => { n.follow = true; });
      return false;
    case 'arena':
      setCheckpoint(ev.l + 24);
      G.lock = { l: ev.l, r: ev.l + W };
      G.waves = { list: ev.waves, i: 0, delay: 20 };
      G.busy = true;
      return true;
    case 'boss':
      setCheckpoint(ev.l + 24);
      startBoss(ev);
      return true;
    case 'warp':
      G.busy = true; G.player.st = 'cut'; G.fade = -1;
      later(24, () => loadSec(ev.to, null, true));
      return true;
    case 'chase':
      setCheckpoint(ev.x - 20);
      G.chase = { x: G.player.x - 150, until: ev.until, spd: 1.42, next: G.player.x + 140 };
      G.busy = true; G.cam.shake = 6; sfx('boom');
      return true;
    case 'escape':
      setCheckpoint(ev.x - 10);
      G.escape = { until: ev.until, t: 0 };
      G.busy = true; toast('건물이 무너진다 — 탈출!');
      return true;
    case 'end':
      G.busy = true; stageClear();
      return true;
  }
  return false;
}

function doShoot(cb) {
  const p = G.player, man = G.npcs.find(n => n.id === 'man');
  p.st = 'cut'; p.cutPose = 'shoot'; p.face = man ? Math.sign(man.x - p.x) || 1 : p.face;
  sfx('zap');
  if (man) {
    G.projs.push({ x: p.x + p.face * 8, y: p.y - 9, vx: p.face * 7, vy: -0.25, r: 1, dmg: 0, from: 'x', life: Math.abs(man.x - p.x) / 7, c: '#52f2ff' });
    later(Math.ceil(Math.abs(man.x - p.x) / 7), () => { spark(man.x + 2, GROUND - 14, '#ffe36a', 10); sfx('block'); G.npcs.forEach(n => n.pose = 'crouch'); });
  }
  later(40, () => { p.st = 'normal'; p.cutPose = null; cb && cb(); });
}

function updWaves() {
  const w = G.waves; if (!w) return;
  const alive = G.enemies.filter(e => e.hp > 0).length;
  if (alive > 0) return;
  w.delay--;
  if (w.delay > 0) return;
  if (w.i < w.list.length) { w.list[w.i].forEach(([type, side]) => spawnEnemy(type, side)); w.i++; w.delay = 40; }
  else { G.waves = null; G.lock = null; G.busy = false; toast('CLEAR'); }
}

// ---------- 보스 ----------
function startBoss(ev) {
  G.busy = true;
  G.lock = { l: ev.l, r: ev.l + W };
  G.boss = BOSS_MAKERS[ev.kind](ev.l);
  G.boss.fighting = false; G.bossEv = ev;
  const go = () => { G.boss.fighting = true; bossBar(true); };
  later(30, () => playDialogs(ev.before || [], () => {
    if (ev.kind === 'bth') {
      G.boss.st = 'wake'; G.flash = 24; G.flashC = '#ff2a3a'; G.blind = 70; G.cam.shake = 8; sfx('boom');
      later(80, () => playDialogs(ev.mid || [], () => { showCard('BOSS', G.boss.name); G.boss.wake(); go(); }));
    } else { showCard('BOSS', G.boss.name); go(); }
  }));
}

function updBoss() {
  const b = G.boss; if (!b) return;
  if (b.fighting && b.alive) { b.update(); return; }
  if (!b.alive && !b.dying) {
    b.dying = 100; G.haz = []; G.projs = G.projs.filter(p => p.from !== 'e');
    G.enemies.forEach(e => { if (e.hp > 0) killEnemy(e); });
    sfx('boom'); G.flash = 10; G.flashC = '#ffffff';
  }
  if (b.dying) {
    b.dying--;
    if (b.dying % 8 === 0) { const hb = b.kind === 'bth' ? { x: b.x - 40, y: GROUND - 110, w: 80, h: 100 } : (b.hurtboxes()[0] || { x: b.x - 20, y: GROUND - 40, w: 40, h: 40 }); burst(rnd(hb.x, hb.x + hb.w), rnd(hb.y, hb.y + hb.h), 14, pick(['#c070ff', '#ffcf6a', '#ffffff', '#ff6a4a']), 2.6); sfx('boom'); G.cam.shake = 5; }
    if (b.dying === 0) {
      G.flash = 16; G.flashC = '#ffffff';
      gainExp({ giantCop: 80, generator: 100, fusion: 120, bth: 150 }[b.kind]);
      G.boss = null; bossBar(false);
      const ev = G.bossEv;
      later(50, () => playDialogs(ev.after || [], () => {
        if (ev.chip && !unlocked(ev.chip)) gainChip(ev.chip, ev.kind === 'fusion');
        G.lock = null; G.busy = false;
      }));
    }
  }
}

// ---------- 추격 / 탈출 ----------
function updChase() {
  const c = G.chase; if (!c) return;
  const p = G.player, k = G.fx.slow > 0 ? 0.35 : 1;
  c.x += c.spd * k;
  if (p.x - 6 < c.x && p.st !== 'dead') {
    const r = hurtPlayer(10, c.x - 30, { unparryable: true });
    p.x = c.x + 14; if (r === 'hit') p.vx = 3;
  }
  G.enemies.forEach(e => { if (e.hp > 0 && e.x < c.x - 10) { e.hp = 0; e.dead = 1; } });
  if (p.x > c.next) { c.next = p.x + rnd(160, 240); if (G.enemies.filter(e => e.hp > 0).length < 3) spawnEnemy(Math.random() < 0.8 ? 'sec' : 'drone', Math.min(G.sec.len - 20, p.x + 175)); }
  if (G.t % 20 === 0) G.cam.shake = Math.max(G.cam.shake, 1.5);
  if (p.x >= c.until) { G.chase = null; G.busy = false; toast('따돌렸다'); }
}
function drawChase() {
  const c = G.chase; if (!c) return;
  const x0 = Math.floor(G.cam.x) - 10;
  for (let x = x0; x < c.x; x += 9) {
    const depth = (c.x - x);
    for (let row = 0; row < 7; row++) {
      const y = GROUND - row * 15 - Math.abs(Math.sin((x + G.t * 2 + row * 40) / 30)) * 6 - Math.max(0, 30 - depth / 3);
      if (y < GROUND - 15 - Math.min(100, depth * 1.2)) continue;
      const fake = { type: 'sec', x: x + (row % 2) * 4, y, face: 1, vx: 1, st: 'idle', flash: 0 };
      drawRobot(fake, G.t + row * 3 + x);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(c.x, GROUND - 40, 50, 'rgba(255,40,60,A)', 0.15);
  ctx.globalCompositeOperation = 'source-over';
}
function updEscape() {
  const e = G.escape; if (!e) return;
  const p = G.player;
  e.t++;
  if (e.t % 24 === 0) addHaz({ type: 'debris', x: p.x + rnd(-30, 150), y: -10, warn: 32, dmg: 10 });
  if (e.t % 50 === 0) addHaz({ type: 'debris', x: p.x + rnd(-4, 4), y: -10, warn: 40, dmg: 10 });
  G.cam.shake = Math.max(G.cam.shake, 1.2);
  if (G.t % 6 === 0) G.parts.push({ type: 'p', x: G.cam.x + rnd(0, W), y: 0, vx: 0, vy: 1, t: 120, c: '#5a4e4a', g: 0.02 });
  if (p.x >= e.until) { G.escape = null; G.busy = false; G.haz = []; }
}

// ---------- 기술 ----------
function useSkill(idx) {
  const s = SKILLS[idx]; if (!s || !unlocked(s.id)) return;
  if ((G.cds[idx] || 0) > 0) { toastOnce(`${s.name} — 재사용 대기 ${Math.ceil(G.cds[idx] / 60)}초`); return; }
  const p = G.player;
  G.fx[s.id] = s.dur * 60; G.cds[idx] = s.cd * 60;
  sfx('skill');
  burst(p.x, p.y - 8, 12, '#52f2ff', 1.6);
  toast(s.name);
  if (s.id === 'decoy') G.decoy = { x: p.x, y: p.y, w: 8, h: 15, hp: 60, face: p.face };
  if (s.id === 'slow') { G.flash = 6; G.flashC = '#4aa0ff'; }
  if (s.id === 'jam') { G.enemies.forEach(e => { if (ENEMY[e.type].shield) e.shieldOff = true; }); spark(p.x, p.y - 8, '#9cc8ff', 20); }
}
function updSkills() {
  for (const k in G.fx) if (G.fx[k] > 0) { G.fx[k]--; if (G.fx[k] === 0 && k === 'decoy') G.decoy = null; }
  for (let i = 0; i < G.cds.length; i++) if (G.cds[i] > 0) G.cds[i]--;
  if (G.decoy && G.decoy.hp <= 0) { burst(G.decoy.x, G.decoy.y - 8, 12, '#52f2ff', 1.5); G.decoy = null; G.fx.decoy = 0; }
}

// ---------- 성장 ----------
function gainExp(n) {
  const s = G.save; s.exp += n;
  while (s.exp >= expNeed(s.lvl)) {
    s.exp -= expNeed(s.lvl); s.lvl++;
    if (G.player) G.player.hp = Math.min(maxHp(), G.player.hp + PLAYER_BASE.hpPerLv + 10);
    toast(`LEVEL UP — Lv ${s.lvl}`); sfx('chip');
  }
  writeSave();
}
function gainChip(id, sealBreak) {
  if (!G.save.chips.includes(id)) G.save.chips.push(id);
  writeSave();
  const s = SKILL_BY_ID[id];
  sfx('chip'); G.flash = 8; G.flashC = '#52f2ff';
  showCard(sealBreak ? '봉인 해제' : '데이터 칩 획득', s.name, s.desc);
  buildSkillButtons();
}

// ---------- 죽음 / 클리어 ----------
function onPlayerDead() {
  later(80, () => { G.state = 'over'; showMenu('over'); });
}
function retry() {
  hideMenu();
  G.fx = {}; G.cds = [];
  const cp = G.cp;
  loadSec(cp.si, cp);
}
function stageClear() {
  G.save.cleared = Math.max(G.save.cleared, G.stage.no); writeSave();
  later(40, () => { G.state = 'clear'; showMenu('clear'); });
}

// ---------- 업데이트 ----------
function update() {
  G.t++;
  for (const tm of G.timers) { tm.t--; if (tm.t === 0) tm.fn(); }
  G.timers = G.timers.filter(tm => tm.t > 0);
  if (G.state !== 'play') return;
  if (G.hitstop > 0) { G.hitstop--; updParts(); return; }
  updSkills();
  updPlayer();
  processEvents();
  updWaves();
  updChase(); updEscape();
  G.enemies.forEach(updEnemy);
  G.enemies = G.enemies.filter(e => e.hp > 0 || e.dead > 0);
  updBoss();
  updHaz(); updProjs(); updPickups(); updNpcs(); updParts();
  // 카메라
  const p = G.player;
  let tx = p.x - W / 2 + p.face * 24;
  let lo = 0, hi = G.sec.len - W;
  if (G.lock) { lo = G.lock.l; hi = G.lock.r - W; }
  tx = clamp(tx, lo, Math.max(lo, hi));
  G.cam.x = lerp(G.cam.x, tx, G.lock ? 0.12 : 0.1);
  G.cam.x = clamp(G.cam.x, 0, Math.max(0, G.sec.len - W));
  if (G.cam.shake > 0) G.cam.shake *= 0.88; if (G.cam.shake < 0.2) G.cam.shake = 0;
  if (G.comboT > 0 && --G.comboT === 0) G.combo = 0;
  if (G.flash > 0) G.flash--;
  if (G.blind > 0) G.blind--;
  if (G.fade > 0) G.fade--; else if (G.fade < 0) G.fade--;
}

// ---------- 렌더 ----------
function render() {
  if (!G.sec) return;
  const sh = G.cam.shake, sx = Math.round(rnd(-sh, sh)), sy = Math.round(rnd(-sh, sh));
  const cx = Math.round(G.cam.x);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, G.bg.sky[0]); g.addColorStop(1, G.bg.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const oy = VIEW_OY;
  for (const L of G.bg.layers) ctx.drawImage(L.c, -Math.round(G.cam.x * L.f) + sx, sy + oy);
  ctx.fillStyle = G.bg.floor; ctx.fillRect(0, H + oy + sy - 2, W, -oy + 4);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, H + oy + sy + 6, W, -oy);
  ctx.save(); ctx.translate(-cx + sx, sy + oy);
  G.plats.forEach(p => drawPlatform(p, G.sec.bg));
  drawPickups();
  if (G.boss && (G.boss.fighting || G.boss.kind !== 'fusion')) G.boss.draw();
  drawNpcs();
  G.enemies.forEach(drawEnemy);
  drawDecoy();
  drawPlayer();
  drawChase();
  drawProjs();
  drawHaz();
  drawParts();
  ctx.restore();
  drawLights(cx - sx, sy + oy);
  // 오버레이
  if (G.fx.slow > 0) { ctx.fillStyle = 'rgba(60,140,255,0.10)'; ctx.fillRect(0, 0, W, H); vignette('rgba(20,60,140,0.5)'); }
  if (G.fx.transcend > 0) vignette('rgba(120,60,200,0.35)');
  if (G.blind > 0) { ctx.fillStyle = `rgba(40,0,0,${Math.min(0.75, G.blind / 120)})`; ctx.fillRect(0, 0, W, H); }
  if (G.boss && G.boss.st === 'flashWind') { ctx.fillStyle = `rgba(255,40,60,${0.12 * (1 - G.boss.t / G.boss.ft)})`; ctx.fillRect(0, 0, W, H); }
  if (G.flash > 0) { ctx.globalAlpha = Math.min(0.6, G.flash / 12); ctx.fillStyle = G.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (G.fade) { const a = G.fade > 0 ? G.fade / 20 : Math.min(1, -G.fade / 20); ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
}
function vignette(c) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function drawLights(cx, sy) {
  const heat = G.fx.heat > 0;
  let dark = G.sec.dark;
  if (heat) dark = Math.max(0, dark - 0.25);
  const ls = [];
  for (const l of G.bg.lights) if (l.x > cx - 120 && l.x < cx + W + 120) ls.push(l);
  if (G.boss && G.boss.lights) ls.push(...G.boss.lights());
  const p = G.player;
  ls.push({ x: p.x, y: p.y - 10, r: 48, a: 0.8, own: true });
  if (G.fx.overload > 0) ls.push({ x: p.x, y: p.y - 8, r: 30, c: '#ff6a4a', a: 0.3 });
  G.projs.forEach(b => ls.push({ x: b.x, y: b.y, r: 18, c: b.c, a: 0.3 }));
  G.pickups.forEach(i => { if (i.kind === 'chip') ls.push({ x: i.x, y: i.y, r: 34, c: '#52f2ff', a: 0.4 }); });
  G.haz.forEach(h => { if ((h.type === 'beam' || h.type === 'strike') && h.t >= h.warn) ls.push({ x: h.x, y: GROUND - 60, r: 90, c: h.type === 'beam' ? '#ff3344' : '#c070ff', a: 0.4 }); if (h.type === 'hbeam' && h.t >= h.warn) ls.push({ x: (h.x1 + h.x2) / 2, y: h.y, r: 120, c: '#ff3344', a: 0.35 }); });
  if (G.decoy) ls.push({ x: G.decoy.x, y: G.decoy.y - 8, r: 30, c: '#52f2ff', a: 0.3 });
  if (dark > 0.02) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(3,2,8,${dark})`; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of ls) {
      const x = l.x - cx, y = l.y + sy;
      let a = Math.min(1, l.own ? l.a : l.a * 3);
      if (l.flicker) a *= 0.8 + 0.2 * Math.sin(G.t / 3 + l.x);
      const gr = lctx.createRadialGradient(x, y, 0, x, y, l.r);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr; lctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
    }
    ctx.drawImage(lc, 0, 0);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of ls) {
    if (!l.c) continue;
    let a = l.a * 0.5; if (l.flicker) a *= 0.75 + 0.25 * Math.sin(G.t / 3 + l.x);
    const x = l.x - cx, y = l.y + sy;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, l.r);
    gr.addColorStop(0, hexA(l.c, a)); gr.addColorStop(1, hexA(l.c, 0));
    ctx.fillStyle = gr; ctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (heat) {
    ctx.globalAlpha = 0.7;
    const hot = (x, y, w, h) => { ctx.strokeStyle = '#ff9a2a'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x - cx) + 0.5, Math.round(y + sy) + 0.5, w, h); ctx.fillStyle = 'rgba(255,120,40,0.25)'; ctx.fillRect(Math.round(x - cx), Math.round(y + sy), w, h); };
    G.enemies.forEach(e => { if (e.hp > 0) { const b = body(e); hot(b.x, b.y, b.w, b.h); } });
    if (G.boss && G.boss.alive && G.boss.fighting) G.boss.hurtboxes().forEach(h => hot(h.x, h.y, h.w, h.h));
    G.pickups.forEach(i => hot(i.x - 4, i.y - 4, 8, 8));
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,120,40,0.06)'; ctx.fillRect(0, 0, W, H);
  }
}

// ---------- 메인 루프 ----------
let lastT = performance.now(), acc = 0;
const STEP = 1000 / 60;
function frame(now) {
  acc += Math.min(100, now - lastT); lastT = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  render();
  hudUpdate();
  requestAnimationFrame(frame);
}
function step() {
  if (G.state === 'play') {
    if (Input.pressed.pause) { pauseGame(); }
    else update();
  } else if (G.state === 'dialog') {
    if (Input.pressed.ok || Input.pressed.attack || Input.pressed.jump) advanceDialog();
    G.t++;
  } else if (G.state === 'over' || G.state === 'clear' || G.state === 'pause') {
    for (const tm of G.timers) { /* 정지 */ }
  }
  clearPressed();
}
