'use strict';
// ============================================================
//  게임 데이터 — 기술 · 적 · 스테이지(레벨 디자인)
// ============================================================

// 특수 기술: 고리 위치(ring)는 위=0부터 시계방향 8칸
const SKILLS = [
  { id: 'overload',  name: '오버로드',         ring: 0, dur: 6, cd: 18, desc: '기본 공격 대미지·넉백 강화' },
  { id: 'decoy',     name: '디코이',           ring: 1, dur: 6, cd: 16, desc: '홀로그램 더미로 적을 유인' },
  { id: 'gravity',   name: '중력장 제어',      ring: 2, dur: 6, cd: 14, desc: '점프 강화 + 2단 점프' },
  { id: 'jam',       name: '재밍',             ring: 3, dur: 6, cd: 18, desc: '방패·특수공격 무력화, 투사체 감속' },
  { id: 'slow',      name: '시간 감각 연장',   ring: 4, dur: 4, cd: 20, desc: '주변 시간이 느려진다' },
  { id: 'overclock', name: '오버클럭',         ring: 5, dur: 5, cd: 24, desc: '공격을 자동으로 패링' },
  { id: 'heat',      name: '열원 감지',        ring: 6, dur: 7, cd: 12, desc: '어둠 너머의 적을 투시' },
  { id: 'transcend', name: '중력장 제어·초월', ring: 7, dur: 5, cd: 22, desc: '적의 이동을 억누른다' },
];
const SKILL_BY_ID = {}; SKILLS.forEach((s, i) => { s.idx = i; SKILL_BY_ID[s.id] = s; });
const RING_DIR = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

const PLAYER_BASE = { hp: 100, hpPerLv: 12, atk: 10, atkPerLv: 2 };
const expNeed = lv => 40 + lv * 25;

// 일반 적
const ENEMY = {
  cop:    { name: '치안 로봇',   hp: 45, w: 12, h: 19, spd: 0.75, dmg: 10, exp: 8, wind: 26 },
  drone:  { name: '드론',        hp: 26, w: 22, h: 18, spd: 1.0,  dmg: 8,  exp: 6, fly: true },
  bomber: { name: '자폭 드론',   hp: 14, w: 20, h: 16, spd: 1.25, dmg: 16, exp: 6, fly: true },
  shield: { name: '방패 로봇',   hp: 75, w: 14, h: 19, spd: 0.55, dmg: 12, exp: 12, shield: true, heavy: true, wind: 28 },
  sec:    { name: '보안 로봇',   hp: 42, w: 11, h: 19, spd: 1.2,  dmg: 12, exp: 9, wind: 18 },
  turret: { name: '포탑',        hp: 40, w: 12, h: 9,  spd: 0,    dmg: 9,  exp: 6, fixed: true },
};

// 상황별 튜토리얼 (한 번만)
const TIPS = {
  parry: { text: '지금! 패링', sub: '공격 직전에 패링 → 적 경직', btn: 'parry', slow: true },
  shot: { text: '투사체 — 회피 또는 패링', sub: '패링하면 되받아친다', btn: 'parry', slow: true },
  shield: { text: '정면은 방패', sub: '어퍼컷(2타)·내려찍기로 깨거나 뒤로 돌아가라', btn: null, slow: false },
  bomber: { text: '자폭 드론', sub: '패링으로 튕겨내면 적에게 터진다', btn: 'parry', slow: true },
  sec: { text: '돌진 공격 — 회피!', sub: '회피 중에는 무적', btn: 'dodge', slow: true },
  ring: { text: '스킬 버튼을 꾹 누르면 고리', sub: '원하는 방향으로 당겼다 놓으면 발동 · 짧게 톡 = 마지막 스킬', btn: 'skill', slow: false },
};

// ============================================================
//  스테이지
//  plats [x, y, w, kind?]  /  solids [x, y, w, h, kind]
//  objs: conveyor / epanel / crusher / vent / terminal / sign / crateB / barrel / door / frag / cell / turret
//  events (x에 닿으면 순서대로): dialog / arena / boss / chip / warp / end / follow / npc / chase / escape
// ============================================================
const STAGES = [
  // ───────── 1. 지나가는 하루 속 [의뢰] ─────────
  // 가르치기 스테이지: 이동 → 점프 → 공격 → 패링 → 드론(공중) → 종합 시험 → 보스
  {
    no: 1, title: '지나가는 하루 속', key: '의뢰',
    secs: [{
      bg: 'alley', len: 3000, dark: 0.5, bgm: 'alley',
      plats: [[244, 120, 46], [300, 96, 44], [760, 120, 40], [820, 96, 40], [760, 72, 40], [820, 50, 50], [925, 62, 30, 'float'], [1540, 118, 50], [1610, 98, 40], [2090, 116, 56]],
      solids: [[196, 132, 16, 16, 'crate'], [600, 134, 14, 14, 'crate'], [1450, 132, 16, 16, 'crate'], [1466, 118, 16, 30, 'crate']],
      objs: [
        { t: 'sign', x: 70, y: 96, text: '이동', icon: 'joy' },
        { t: 'sign', x: 176, y: 96, text: '점프', icon: 'jump' },
        { t: 'cell', x: 322, y: 84 },
        { t: 'sign', x: 360, y: 92, text: '공격 3연타 — 주먹·어퍼·내려찍기', icon: 'attack' },
        { t: 'crateB', x: 690 }, { t: 'barrel', x: 712 },
        { t: 'sign', x: 730, y: 60, text: '데이터 칩 신호 ↑', icon: null },
        { t: 'frag', x: 940, y: 50, id: 'a' },
        { t: 'terminal', x: 1130 },
        { t: 'sign', x: 1200, y: 92, text: '회피 — 무적 돌진', icon: 'dodge' },
        { t: 'sign', x: 1280, y: 92, text: '드론은 점프 공격으로', icon: 'jump' },
        { t: 'cell', x: 1630, y: 86 },
        { t: 'crateB', x: 1760 }, { t: 'crateB', x: 1778 },
        { t: 'frag', x: 2118, y: 104, id: 'b' },
        { t: 'terminal', x: 2300 },
        { t: 'door', x: 2960 },
      ],
      npcs: [{ id: 'client', pal: 'client', x: 110, face: -1 }, { id: 'civ', pal: 'civ', x: 600, face: 1, pose: 'crouch' }, { id: 'cult1', pal: 'cult', x: 2870, face: -1 }, { id: 'cult2', pal: 'cult', x: 2892, face: -1 }],
      events: [
        { t: 'dialog', x: 40, id: 's1_request' },
        { t: 'dialog', x: 430, id: 's1_robot_attack' },
        { t: 'npc', x: 432, id: 'civ', act: 'flee' },
        { t: 'arena', x: 440, l: 380, waves: [[['cop', 'r']], [['cop', 'l'], ['cop', 'r']]] },
        { t: 'chip', x: 0, at: [845, 38], skill: 'overload' },
        { t: 'arena', x: 1360, l: 1300, waves: [[['drone', 'r']], [['cop', 'l'], ['drone', 'r'], ['cop', 'r']]] },
        { t: 'arena', x: 1940, l: 1880, waves: [[['cop', 'r'], ['cop', 'l'], ['drone', 'r']], [['cop', 'r'], ['drone', 'l'], ['drone', 'r'], ['cop', 'r']], [['cop', 'l'], ['cop', 'r'], ['cop', 'r']]] },
        { t: 'boss', x: 2480, l: 2420, kind: 'giantCop', before: ['s1_boss_intro'], after: ['s1_boss_after'], chip: 'decoy' },
        { t: 'dialog', x: 2830, id: 's1_church_recruit' },
        { t: 'end', x: 2950 },
      ],
    }],
  },
  // ───────── 2. 기계에 얽힌 [의문] ─────────
  // 새 요소: 방패 로봇 → 컨베이어 → 중력장 제어(바로 써보게) → 전류 바닥 → 프레스(적 유인) → 포탑 → 보스
  {
    no: 2, title: '기계에 얽힌', key: '의문',
    secs: [
      {
        bg: 'hideout', len: 448, dark: 0.25, bgm: 'title',
        plats: [], solids: [],
        objs: [{ t: 'door', x: 420 }],
        npcs: [{ id: 'morris', pal: 'morris', x: 186, face: 1, pose: 'sit' }],
        events: [{ t: 'dialog', x: 0, id: 's2_morris' }, { t: 'warp', x: 412, to: 1 }],
      },
      {
        bg: 'factory', len: 3500, dark: 0.34, bgm: 'factory',
        plats: [[900, 120, 50], [970, 96, 40], [1030, 72, 40], [1090, 50, 44], [1150, 50, 240, 'float'], [1520, 36, 40, 'float'], [1660, 116, 30], [1800, 116, 30], [2430, 108, 50], [2600, 104, 50]],
        solids: [[460, 134, 14, 14, 'crate'], [1580, 128, 28, 20, 'machine']],
        objs: [
          { t: 'sign', x: 140, y: 96, text: '컨베이어 — 흐름을 거슬러라', icon: null },
          { t: 'conveyor', x: 170, y: GROUND, w: 250, dir: -1, spd: 0.8 },
          { t: 'crateB', x: 440 },
          { t: 'sign', x: 880, y: 92, text: '칩 신호 — 위로', icon: 'jump' },
          { t: 'sign', x: 1250, y: 30, text: '중력장 제어로 더 높이', icon: 'skill' },
          { t: 'frag', x: 1540, y: 24, id: 'a' },
          { t: 'sign', x: 1620, y: 92, text: '전류 바닥 — 꺼진 틈을 노려라', icon: null },
          { t: 'epanel', x: 1640, w: 56, per: 150, on: 64, off0: 0 }, { t: 'epanel', x: 1710, w: 56, per: 150, on: 64, off0: 50 }, { t: 'epanel', x: 1780, w: 56, per: 150, on: 64, off0: 100 },
          { t: 'terminal', x: 1920 },
          { t: 'sign', x: 1990, y: 86, text: '프레스 밑으로 적을 유인하라', icon: null },
          { t: 'crusher', x: 2070, w: 28, per: 170, off0: 0 }, { t: 'crusher', x: 2190, w: 28, per: 170, off0: 85 },
          { t: 'conveyor', x: 2380, y: GROUND, w: 330, dir: 1, spd: 0.7 },
          { t: 'turret', x: 2460, y: 82, face: -1 }, { t: 'turret', x: 2630, y: 78, face: -1 },
          { t: 'barrel', x: 2560 },
          { t: 'terminal', x: 2780 },
          { t: 'door', x: 3460 },
        ],
        npcs: [],
        events: [
          { t: 'dialog', x: 40, id: 's2_infiltrate' },
          { t: 'arena', x: 560, l: 500, waves: [[['shield', 'r']], [['shield', 'l'], ['cop', 'r']]] },
          { t: 'chip', x: 0, at: [1110, 38], skill: 'gravity' },
          { t: 'arena', x: 2060, l: 2000, waves: [[['cop', 'r'], ['cop', 'l']], [['shield', 'r'], ['cop', 'l'], ['drone', 'r']]] },
          { t: 'boss', x: 2960, l: 2900, kind: 'generator', before: ['s2_boss_intro'], after: ['s2_boss_after'], chip: 'jam' },
          { t: 'end', x: 3440 },
        ],
      },
    ],
  },
  // ───────── 3. 사람을 다스리는 [신성] ─────────
  // 새 요소: 증기 발판 → 동행 → 자폭 드론 → 매복 → 증기로 칩 → 프레스 혼합 → 보스 → 봉인 해제 → 새 기술로 탈출
  {
    no: 3, title: '사람을 다스리는', key: '신성',
    secs: [{
      bg: 'factory2', len: 3900, dark: 0.44, bgm: 'factory',
      plats: [[230, 84, 70], [1160, 118, 60], [1880, 64, 80, 'float'], [2000, 44, 34, 'float'], [3300, 112, 50], [3500, 110, 50]],
      solids: [[880, 134, 16, 14, 'crate'], [2620, 126, 28, 22, 'machine']],
      objs: [
        { t: 'sign', x: 190, y: 96, text: '증기 분출구 — 타고 오르기', icon: 'jump' },
        { t: 'vent', x: 262, per: 140, on: 50, off0: 0, power: 7.2, h: 70 },
        { t: 'cell', x: 270, y: 72 },
        { t: 'conveyor', x: 800, y: GROUND, w: 220, dir: 1, spd: 0.7 },
        { t: 'barrel', x: 1240 }, { t: 'crateB', x: 1262 },
        { t: 'vent', x: 1860, per: 120, on: 50, off0: 20, power: 8.4, h: 90 },
        { t: 'sign', x: 1820, y: 92, text: '증기에 올라타라', icon: 'jump' },
        { t: 'frag', x: 2016, y: 32, id: 'a' },
        { t: 'terminal', x: 2200 },
        { t: 'crusher', x: 2380, w: 28, per: 160, off0: 0 }, { t: 'crusher', x: 2500, w: 28, per: 160, off0: 80 },
        { t: 'terminal', x: 2720 },
        { t: 'sign', x: 3170, y: 84, text: '시간 감각 연장 — 고리 ↓', icon: 'skill' },
        { t: 'vent', x: 3420, per: 100, on: 40, off0: 0, power: 7.2, h: 70 },
        { t: 'frag', x: 3525, y: 98, id: 'b' },
        { t: 'door', x: 3860 },
      ],
      npcs: [{ id: 'man', pal: 'man', x: 700, face: -1, pose: 'aim' }, { id: 'woman', pal: 'woman', x: 712, face: -1, pose: 'held' }],
      events: [
        { t: 'dialog', x: 620, id: 's3_meet', after: 'shoot' },
        { t: 'dialog', x: 622, id: 's3_follow' },
        { t: 'follow', x: 624 },
        { t: 'arena', x: 1110, l: 1050, waves: [[['bomber', 'r']], [['cop', 'r'], ['bomber', 'l'], ['cop', 'l']]] },
        { t: 'dialog', x: 1500, id: 's3_talk' },
        { t: 'arena', x: 1502, l: 1450, waves: [[['cop', 'r'], ['cop', 'r'], ['drone', 'l']], [['shield', 'r'], ['bomber', 'r'], ['bomber', 'l']], [['cop', 'l'], ['shield', 'r'], ['cop', 'r']]] },
        { t: 'chip', x: 0, at: [1920, 52], skill: 'overclock' },
        { t: 'arena', x: 2340, l: 2280, waves: [[['shield', 'r'], ['shield', 'l'], ['cop', 'r']], [['bomber', 'r'], ['bomber', 'l'], ['drone', 'r'], ['cop', 'l']]] },
        { t: 'boss', x: 2860, l: 2800, kind: 'fusion', before: ['s3_boss_intro'], after: ['s3_reveal'], chip: 'slow', seal: true },
        { t: 'escape', x: 3140, until: 3780 },
        { t: 'dialog', x: 3800, id: 's3_boss_after' },
        { t: 'end', x: 3830 },
      ],
    }],
  },
  // ───────── 4. 그들이 꿈꾸는 것은 [부상] ─────────
  // 새 요소: 보안 로봇(돌진) → 추격 세트피스 → 어둠 + 열원 감지 → 종합 → 보스(작전형)
  {
    no: 4, title: '그들이 꿈꾸는 것은', key: '부상',
    secs: [
      {
        bg: 'city', len: 3300, dark: 0.25, bgm: 'alley',
        plats: [],
        solids: [[900, 130, 14, 18, 'barricade'], [1100, 132, 46, 16, 'car'], [1320, 130, 14, 18, 'barricade'], [1560, 132, 46, 16, 'car'], [1780, 128, 14, 20, 'barricade'], [2060, 132, 46, 16, 'car'], [2320, 130, 14, 18, 'barricade'], [2650, 132, 46, 16, 'car'], [2900, 128, 14, 20, 'barricade']],
        objs: [
          { t: 'sign', x: 300, y: 92, text: '보안 로봇 — 돌진 주의', icon: 'dodge' },
          { t: 'terminal', x: 660 },
          { t: 'door', x: 3220 },
        ],
        npcs: [],
        events: [
          { t: 'dialog', x: 40, id: 's4_plan' },
          { t: 'arena', x: 380, l: 320, waves: [[['sec', 'r']], [['sec', 'l'], ['sec', 'r']]] },
          { t: 'dialog', x: 720, id: 's4_wave' },
          { t: 'chase', x: 722, until: 3150 },
          { t: 'warp', x: 3210, to: 1 },
        ],
      },
      {
        bg: 'church', len: 2100, dark: 0.88, bgm: 'church',
        plats: [[760, 120, 60], [1220, 118, 60]],
        solids: [[300, 138, 26, 10, 'pew'], [360, 138, 26, 10, 'pew'], [420, 138, 26, 10, 'pew'], [880, 138, 26, 10, 'pew'], [1320, 138, 26, 10, 'pew'], [1380, 138, 26, 10, 'pew']],
        objs: [
          { t: 'sign', x: 200, y: 92, text: '어둠 속 적 — 열원 감지(고리 ←)', icon: 'skill' },
          { t: 'frag', x: 790, y: 108, id: 'a' },
          { t: 'terminal', x: 1480 },
          { t: 'door', x: 2060 },
        ],
        npcs: [],
        events: [
          { t: 'dialog', x: 0, id: 's4_church_enter' },
          { t: 'chip', x: 0, at: [130, 136], skill: 'heat' },
          { t: 'arena', x: 580, l: 520, waves: [[['sec', 'r'], ['sec', 'l']], [['shield', 'r'], ['drone', 'l'], ['sec', 'r']]] },
          { t: 'arena', x: 1060, l: 1000, waves: [[['sec', 'r'], ['sec', 'r'], ['drone', 'l']], [['shield', 'l'], ['shield', 'r'], ['sec', 'r'], ['bomber', 'r']]] },
          { t: 'boss', x: 1700, l: 1640, kind: 'bth', before: ['s4_boss_intro'], mid: ['s4_boss_plan'], after: ['s4_boss_after'], chip: 'transcend' },
          { t: 'end', x: 2040 },
        ],
      },
    ],
  },
];
