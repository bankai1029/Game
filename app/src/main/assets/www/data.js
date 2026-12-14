'use strict';
// ============================================================
//  게임 데이터 — 수치·스테이지 배치는 여기서 조정
// ============================================================

// 특수 기술: dur = 지속(초), cd = 재사용 대기(초), btn = 버튼에 보이는 짧은 이름
const SKILLS = [
  { id: 'slow',      name: '시간 감각 연장',   btn: '시간\n연장', dur: 4, cd: 20, desc: '몇 초간 주변 시간이 느려진다' },
  { id: 'heat',      name: '열원 감지',        btn: '열원\n감지', dur: 6, cd: 12, desc: '몇 초간 어둠 너머의 적을 투시한다' },
  { id: 'overload',  name: '오버로드',         btn: '오버\n로드', dur: 6, cd: 18, desc: '기본 공격의 대미지·넉백 강화' },
  { id: 'gravity',   name: '중력장 제어',      btn: '중력\n제어', dur: 6, cd: 14, desc: '점프 강화 + 2단 점프' },
  { id: 'transcend', name: '중력장 제어·초월', btn: '초월',       dur: 5, cd: 22, desc: '몇 초간 적들의 이동속도를 억누른다' },
  { id: 'overclock', name: '오버클럭',         btn: '오버\n클럭', dur: 5, cd: 24, desc: '몇 초간 공격을 자동으로 패링한다' },
  { id: 'jam',       name: '재밍',             btn: '재밍',       dur: 6, cd: 18, desc: '적의 방패·특수능력 일부를 무력화' },
  { id: 'decoy',     name: '디코이',           btn: '디코\n이',   dur: 6, cd: 16, desc: '홀로그램 더미로 적을 유인한다' },
];
const SKILL_BY_ID = {}; SKILLS.forEach((s, i) => { s.idx = i; SKILL_BY_ID[s.id] = s; });

// 플레이어 성장
const PLAYER_BASE = { hp: 100, hpPerLv: 12, atk: 10, atkPerLv: 2 };
const expNeed = lv => 40 + lv * 20;

// 일반 적
const ENEMY = {
  cop:    { name: '치안 로봇',   hp: 45, w: 12, h: 19, spd: 0.75, dmg: 10, exp: 8 },
  drone:  { name: '드론',        hp: 25, w: 12, h: 8,  spd: 1.0,  dmg: 8,  exp: 6, fly: true },
  shield: { name: '방패 로봇',   hp: 70, w: 14, h: 19, spd: 0.55, dmg: 12, exp: 12, shield: true, heavy: true },
  sec:    { name: '보안 로봇',   hp: 40, w: 11, h: 19, spd: 1.15, dmg: 11, exp: 8 },
};

// 스테이지 — 각 스테이지는 구역(sec) 여러 개로 이뤄짐
// 이벤트는 배열 순서대로, 플레이어가 x 지점에 닿으면 하나씩 실행됨
//  dialog: 대사 / arena: 화면 잠금 + 적 웨이브 / chip: 데이터 칩 / boss / warp: 다음 구역 / end: 스테이지 클리어
//  chase: 보안 로봇 파도 추격 / escape: 무너지는 건물 탈출 / follow: NPC가 따라오기 시작
const STAGES = [
  {
    no: 1, title: '지나가는 하루 속', key: '의뢰',
    secs: [{
      bg: 'alley', len: 2760, dark: 0.55,
      plats: [[600, 128, 56], [700, 108, 48], [860, 116, 60], [1500, 126, 50], [2000, 124, 60]],
      npcs: [{ id: 'client', pal: 'client', x: 96, face: -1 }, { id: 'cult1', pal: 'cult', x: 2620, face: -1 }, { id: 'cult2', pal: 'cult', x: 2645, face: -1 }],
      events: [
        { t: 'dialog', x: 40, id: 's1_request' },
        { t: 'dialog', x: 330, id: 's1_robot_attack' },
        { t: 'arena', x: 360, l: 300, waves: [[['cop', 'r'], ['cop', 'l']], [['cop', 'r'], ['cop', 'r'], ['cop', 'l']]] },
        { t: 'chip', x: 0, at: [720, 96], skill: 'overload' },
        { t: 'arena', x: 1200, l: 1140, waves: [[['cop', 'r'], ['drone', 'r']], [['cop', 'l'], ['cop', 'r'], ['drone', 'l']]] },
        { t: 'arena', x: 1760, l: 1700, waves: [[['drone', 'r'], ['drone', 'l'], ['cop', 'r']], [['cop', 'r'], ['cop', 'l'], ['cop', 'r'], ['drone', 'r']]] },
        { t: 'boss', x: 2240, l: 2180, kind: 'giantCop', before: ['s1_boss_intro'], after: ['s1_boss_after'], chip: 'decoy' },
        { t: 'dialog', x: 2570, id: 's1_church_recruit' },
        { t: 'end', x: 2700 },
      ],
    }],
  },
  {
    no: 2, title: '기계에 얽힌', key: '의문',
    secs: [
      {
        bg: 'hideout', len: 320, dark: 0.3, plats: [],
        npcs: [{ id: 'morris', pal: 'morris', x: 168, face: -1, pose: 'sit' }],
        events: [
          { t: 'dialog', x: 0, id: 's2_morris' },
          { t: 'warp', x: 300, to: 1 },
        ],
      },
      {
        bg: 'factory', len: 3040, dark: 0.4,
        plats: [[420, 120, 80], [560, 96, 60], [980, 118, 90], [1120, 92, 60], [1220, 70, 50], [1700, 120, 70], [2150, 122, 90]],
        npcs: [],
        events: [
          { t: 'dialog', x: 40, id: 's2_infiltrate' },
          { t: 'arena', x: 640, l: 580, waves: [[['cop', 'r'], ['cop', 'l'], ['drone', 'r']], [['shield', 'r'], ['cop', 'l']]] },
          { t: 'chip', x: 0, at: [1240, 58], skill: 'gravity' },
          { t: 'arena', x: 1420, l: 1360, waves: [[['shield', 'r'], ['drone', 'l'], ['drone', 'r']], [['cop', 'r'], ['cop', 'l'], ['shield', 'l'], ['drone', 'r']]] },
          { t: 'arena', x: 2000, l: 1940, waves: [[['cop', 'r'], ['cop', 'r'], ['cop', 'l']], [['shield', 'r'], ['shield', 'l'], ['drone', 'r'], ['drone', 'l']]] },
          { t: 'boss', x: 2720, l: 2700, kind: 'generator', before: ['s2_boss_intro'], after: ['s2_boss_after'], chip: 'jam' },
          { t: 'end', x: 2990 },
        ],
      },
    ],
  },
  {
    no: 3, title: '사람을 다스리는', key: '신성',
    secs: [{
      bg: 'factory2', len: 3260, dark: 0.5,
      plats: [[300, 120, 70], [1150, 118, 70], [1270, 96, 50], [1640, 118, 60], [1760, 94, 50], [1860, 72, 46]],
      npcs: [{ id: 'man', pal: 'man', x: 640, face: -1, pose: 'aim' }, { id: 'woman', pal: 'woman', x: 652, face: -1, pose: 'held' }],
      events: [
        { t: 'dialog', x: 560, id: 's3_meet', after: 'shoot' },
        { t: 'dialog', x: 562, id: 's3_follow' },
        { t: 'follow', x: 564 },
        { t: 'arena', x: 920, l: 860, waves: [[['cop', 'r'], ['shield', 'r']], [['cop', 'l'], ['cop', 'r'], ['drone', 'r']]] },
        { t: 'dialog', x: 1400, id: 's3_talk' },
        { t: 'arena', x: 1402, l: 1340, waves: [[['cop', 'r'], ['cop', 'r'], ['drone', 'l']], [['shield', 'r'], ['drone', 'r'], ['drone', 'l']], [['cop', 'l'], ['cop', 'r'], ['cop', 'r'], ['shield', 'l']]] },
        { t: 'chip', x: 0, at: [1880, 60], skill: 'overclock' },
        { t: 'arena', x: 2080, l: 2020, waves: [[['shield', 'r'], ['shield', 'l'], ['cop', 'r']], [['drone', 'r'], ['drone', 'l'], ['cop', 'r'], ['cop', 'l']]] },
        { t: 'boss', x: 2420, l: 2400, kind: 'fusion', before: ['s3_boss_intro'], after: ['s3_reveal'], chip: 'slow' },
        { t: 'escape', x: 2730, until: 3180 },
        { t: 'dialog', x: 3190, id: 's3_boss_after' },
        { t: 'end', x: 3200 },
      ],
    }],
  },
  {
    no: 4, title: '그들이 꿈꾸는 것은', key: '부상',
    secs: [
      {
        bg: 'city', len: 2680, dark: 0.3,
        plats: [[1100, 124, 60], [1600, 124, 60], [2100, 122, 60]],
        npcs: [],
        events: [
          { t: 'dialog', x: 40, id: 's4_plan' },
          { t: 'arena', x: 380, l: 320, waves: [[['sec', 'r'], ['sec', 'l'], ['drone', 'r']]] },
          { t: 'dialog', x: 700, id: 's4_wave' },
          { t: 'chase', x: 702, until: 2540 },
          { t: 'warp', x: 2560, to: 1 },
        ],
      },
      {
        bg: 'church', len: 1660, dark: 0.9,
        plats: [[700, 120, 60], [1040, 120, 60]],
        npcs: [],
        events: [
          { t: 'dialog', x: 0, id: 's4_church_enter' },
          { t: 'chip', x: 0, at: [170, 140], skill: 'heat' },
          { t: 'arena', x: 520, l: 460, waves: [[['sec', 'r'], ['sec', 'l']], [['sec', 'r'], ['shield', 'l'], ['drone', 'r']]] },
          { t: 'arena', x: 940, l: 880, waves: [[['sec', 'r'], ['sec', 'r'], ['drone', 'l']], [['shield', 'r'], ['sec', 'l'], ['sec', 'r'], ['drone', 'l']]] },
          { t: 'boss', x: 1320, l: 1300, kind: 'bth', before: ['s4_boss_intro'], mid: ['s4_boss_plan'], after: ['s4_boss_after'], chip: 'transcend' },
          { t: 'end', x: 1600 },
        ],
      },
    ],
  },
];
