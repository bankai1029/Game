'use strict';
// ============================================================
//  화면 UI: 조작 버튼 · HUD · 대사 · 메뉴
// ============================================================
const $ = id => document.getElementById(id);

// ---------- 토스트 / 카드 ----------
let toastTimer = 0;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.opacity = 0, 1400);
}
const toastSeen = {};
function toastOnce(msg) { const n = performance.now(); if (toastSeen[msg] && n - toastSeen[msg] < 1500) return; toastSeen[msg] = n; toast(msg); }
function showCard(sub, title, desc) {
  const c = $('card'); c.classList.remove('hidden');
  $('cardsub').textContent = sub; $('cardtitle').textContent = title;
  if (desc) $('cardtitle').innerHTML = `${title}<div style="font-size:13px;font-weight:400;letter-spacing:0;color:#b8c6d8;margin-top:4px">${desc}</div>`;
  c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  clearTimeout(c._t); c._t = setTimeout(() => c.classList.add('hidden'), 2600);
}

// ---------- 대사 ----------
const D = { lines: [], i: 0, cb: null, shown: 0, full: '' };
function playDialog(id, cb) {
  G.seen.add(id);
  const lines = (DIALOGUE[id] || []).filter(l => l && typeof l.text === 'string' && l.text.trim() !== '');
  if (!lines.length) { toast(`대사 칸: ${id}`); later(40, cb); return; }
  D.lines = lines; D.i = 0; D.cb = cb;
  G.state = 'dialog';
  $('dialog').classList.remove('hidden'); controlsShow(false);
  showLine();
}
function playDialogs(ids, cb) {
  const list = ids.slice();
  const next = () => { if (!list.length) { cb && cb(); return; } playDialog(list.shift(), next); };
  next();
}
let typer = 0;
function showLine() {
  const l = D.lines[D.i];
  $('dwho').textContent = l.who || '';
  D.full = l.text; D.shown = 0;
  clearInterval(typer);
  typer = setInterval(() => { D.shown += 1; $('dtext').textContent = D.full.slice(0, D.shown); if (D.shown >= D.full.length) clearInterval(typer); }, 22);
}
function advanceDialog() {
  if (D.shown < D.full.length) { D.shown = D.full.length; $('dtext').textContent = D.full; clearInterval(typer); return; }
  D.i++;
  if (D.i < D.lines.length) { showLine(); return; }
  $('dialog').classList.add('hidden'); controlsShow(true);
  G.state = 'play';
  const cb = D.cb; D.cb = null; cb && cb();
}
$('dialog').addEventListener('pointerdown', e => { e.preventDefault(); if (G.state === 'dialog') advanceDialog(); });

// ---------- 조작 ----------
function bindBtn(el, k) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { } press(k); el.classList.add('on'); });
  const up = () => { release(k); el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
document.querySelectorAll('#btns .btn').forEach(b => bindBtn(b, b.dataset.k));
(function dpad() {
  const el = $('dpad'); let pid = null;
  const set = e => {
    const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const L = x < 0.4, R = x > 0.6, Dn = y > 0.62 && x > 0.3 && x < 0.7;
    (L ? press : release)('left'); (R ? press : release)('right'); (Dn ? press : release)('down');
    el.querySelector('.dl').classList.toggle('on', L); el.querySelector('.dr').classList.toggle('on', R); el.querySelector('.dd').classList.toggle('on', Dn);
  };
  const clear = () => { pid = null; release('left'); release('right'); release('down'); el.querySelectorAll('div').forEach(d => d.classList.remove('on')); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { el.setPointerCapture(pid); } catch (_) { } set(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === pid) set(e); });
  el.addEventListener('pointerup', e => { if (e.pointerId === pid) clear(); });
  el.addEventListener('pointercancel', clear);
})();
function controlsShow(on) { $('controls').classList.toggle('hidden', !on); }

function buildSkillButtons() {
  const box = $('skills'); box.innerHTML = '';
  SKILLS.forEach((s, i) => {
    if (!unlocked(s.id)) return;
    const b = document.createElement('div'); b.className = 'sk'; b.dataset.i = i;
    b.innerHTML = `<span style="white-space:pre">${s.btn}</span><div class="cd"></div>`;
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (G.state === 'play') Input.skill = i; });
    box.appendChild(b);
  });
}

// ---------- HUD ----------
function hudShow(on) { $('hud').classList.toggle('hidden', !on); controlsShow(on); }
function bossBar(on) { $('bosswrap').classList.toggle('hidden', !on); if (on) $('bossname').textContent = G.boss.name; }
let lastHud = '';
function hudUpdate() {
  if (!G.player || G.state === 'title') return;
  const p = G.player, s = G.save;
  const hpw = (100 * p.hp / maxHp()).toFixed(1) + '%';
  const exw = (100 * s.exp / expNeed(s.lvl)).toFixed(1) + '%';
  const key = hpw + exw + s.lvl;
  if (key !== lastHud) { lastHud = key; $('hpbar').style.width = hpw; $('expbar').style.width = exw; $('lv').textContent = `A.E.  Lv ${s.lvl}`; }
  if (G.boss && G.boss.fighting) {
    const b = G.boss;
    let frac = b.hp / b.max;
    if (b.kind === 'bth' && b.conduits.some(c => c.hp > 0)) frac = 1;
    $('bossbar').style.width = (100 * frac) + '%';
  }
  const c = $('combo');
  if (G.combo >= 2) { c.textContent = `${G.combo} HIT`; c.style.opacity = 1; } else c.style.opacity = 0;
  document.querySelectorAll('.sk').forEach(b => {
    const i = +b.dataset.i, s2 = SKILLS[i];
    const cd = G.cds[i] || 0;
    b.querySelector('.cd').style.height = (100 * cd / (s2.cd * 60)) + '%';
    b.classList.toggle('act', (G.fx[s2.id] || 0) > 0);
  });
}

// ---------- 메뉴 ----------
function stageLabel(st) { return `${st.no}. ${st.title} [${st.key}]`; }
function showMenu(kind) {
  const m = $('menu'); m.classList.remove('hidden'); controlsShow(false);
  const s = G.save;
  let h = '';
  if (kind === 'title') {
    hudShow(false);
    h = `<div class="sub">PROJECT Y.H.W.H.</div><h1>바더유니버스</h1><div class="sub">(임시 제목)</div>`;
    h += `<button class="mbtn" data-a="cont">▶ ${s.cleared > 0 ? '이어하기 — ' + stageLabel(STAGES[Math.min(s.cleared, STAGES.length - 1)]) : '새로 시작'}</button>`;
    h += `<button class="mbtn" data-a="select">스테이지 선택</button>`;
    h += `<div class="row"><button class="mbtn small" data-a="dev">개발자 모드: ${s.dev ? 'ON' : 'OFF'}</button><button class="mbtn small" data-a="reset">세이브 초기화</button></div>`;
    h += `<p>Lv ${s.lvl} · 데이터 칩 ${s.chips.length}/8</p>`;
  } else if (kind === 'select') {
    h = `<h2>스테이지 선택</h2>`;
    STAGES.forEach((st, i) => { const ok = s.dev || i <= s.cleared; h += `<button class="mbtn ${ok ? '' : 'lock'}" data-a="${ok ? 'go' + i : ''}">${ok ? '' : '🔒 '}${stageLabel(st)}</button>`; });
    h += `<button class="mbtn small" data-a="title">← 뒤로</button>`;
  } else if (kind === 'pause') {
    h = `<h2>일시정지</h2><button class="mbtn" data-a="resume">계속하기</button><button class="mbtn" data-a="retry">체크포인트부터 다시</button><button class="mbtn" data-a="restart">스테이지 처음부터</button><button class="mbtn" data-a="title">타이틀로</button>`;
    h += `<p>조작: ◀▶ 이동 · 공격 3연타(주먹→어퍼컷→내려찍기) · 공중에서 ▼+공격 = 내려찍기<br>회피(무적) · 패링(타이밍 맞추면 경직·투사체 반사) · 발판에서 ▼+점프 = 내려가기</p>`;
  } else if (kind === 'over') {
    h = `<h2 style="color:#ff5a6e">시스템 다운</h2><button class="mbtn" data-a="retry">체크포인트부터 다시</button><button class="mbtn" data-a="restart">스테이지 처음부터</button><button class="mbtn" data-a="title">타이틀로</button>`;
  } else if (kind === 'clear') {
    const no = G.stage.no;
    h = `<div class="sub">STAGE ${no} CLEAR</div><h2>${G.stage.title} [${G.stage.key}]</h2><p>Lv ${s.lvl} · 데이터 칩 ${s.chips.length}/8</p>`;
    if (no < STAGES.length) h += `<button class="mbtn" data-a="go${no}">▶ 다음: ${stageLabel(STAGES[no])}</button>`;
    else h += `<p>4스테이지까지 구현된 범위를 모두 클리어했습니다.<br>5스테이지 [경이] 이후는 기획 중.</p>`;
    h += `<button class="mbtn" data-a="title">타이틀로</button>`;
  }
  m.innerHTML = h;
  m.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => menuAct(b.dataset.a)));
}
function hideMenu() { $('menu').classList.add('hidden'); }
function menuAct(a) {
  if (!a) return;
  if (a === 'cont') { hideMenu(); startStage(Math.min(G.save.cleared, STAGES.length - 1)); }
  else if (a === 'select') showMenu('select');
  else if (a === 'title') { G.state = 'title'; G.sec = null; hideMenu(); $('dialog').classList.add('hidden'); bossBar(false); showMenu('title'); }
  else if (a.startsWith('go')) { hideMenu(); bossBar(false); startStage(+a.slice(2)); }
  else if (a === 'dev') { G.save.dev = !G.save.dev; writeSave(); showMenu('title'); }
  else if (a === 'reset') { if (confirm('세이브를 초기화할까요? (레벨·칩·진행도)')) { G.save = Object.assign(loadSave(), { cleared: 0, lvl: 1, exp: 0, chips: [], dev: false }); writeSave(); showMenu('title'); } }
  else if (a === 'resume') { hideMenu(); G.state = 'play'; controlsShow(true); }
  else if (a === 'retry') { bossBar(false); retry(); }
  else if (a === 'restart') { hideMenu(); bossBar(false); startStage(G.stageIdx); }
}
function pauseGame() { G.state = 'pause'; showMenu('pause'); }
$('pausebtn').addEventListener('pointerdown', e => { e.preventDefault(); if (G.state === 'play') pauseGame(); });

// Android 뒤로가기 → 일시정지 (MainActivity에서 호출)
window.onBackPressed = () => { if (G.state === 'play') { pauseGame(); return true; } if (G.state === 'pause') { menuAct('resume'); return true; } return false; };

// ---------- 시작 ----------
showMenu('title');
requestAnimationFrame(frame);
