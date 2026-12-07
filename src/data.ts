// Every balance number lives here. Distances are in world units (a hex tile is 2 across), times in seconds.
export type Origin = 'coast' | 'mountain' | 'forest';
export type UnitKind =
  | 'conscript' | 'spearman' | 'pikeman' | 'phalanx' | 'swordsman' | 'guardsman' | 'javelineer' | 'crossbow' | 'arbalest' | 'repeater'
  | 'highlander' | 'axeman' | 'warlord' | 'berserker' | 'axethrower' | 'shieldbearer' | 'ironclad' | 'ironwall'
  | 'woodsman' | 'hunter' | 'longbow' | 'marksman' | 'swordbow' | 'skirmisher' | 'bladedancer'
  | 'heroRally' | 'heroWall'
  | 'skeleton' | 'charger' | 'general';

export interface UnitStats {
  name: string;
  hp: number;
  dmg: number;
  cooldown: number;
  range: number; // melee reach or shooting range
  speed: number;
  ranged?: boolean;
  armor?: number; // damage taken multiplier
  antiCharge?: boolean;
  charge?: boolean;
  tier?: 1 | 2 | 3 | 4; // allies: 1 = recruit, 2 to 4 = promoted
  origin?: Origin;
  note: string; // what it is good at, shown in the roster
}

const MELEE = 0.8;
export const UNITS: Record<UnitKind, UnitStats> = {
  // 해안 도시: 창, 검방, 석궁. 갈래가 셋으로 넓게 퍼진다
  conscript: { name: '해안 징집병', tier: 1, origin: 'coast', hp: 40, dmg: 6, cooldown: 1.2, range: MELEE, speed: 2.2, note: '창과 방패를 든 신병. 창병, 검방병, 석궁병으로 갈린다' },
  spearman: { name: '해안 창병', tier: 2, origin: 'coast', hp: 60, dmg: 9, cooldown: 1.3, range: MELEE + 0.3, speed: 2.0, antiCharge: true, note: '긴 창으로 돌격병을 멈춰 세우고 두 배로 되갚는다' },
  pikeman: { name: '해안 장창병', tier: 3, origin: 'coast', hp: 75, dmg: 12, cooldown: 1.4, range: MELEE + 0.6, speed: 1.9, antiCharge: true, note: '가장 긴 창. 뒷줄에서도 찌르고 돌격병을 꿰뚫는다' },
  phalanx: { name: '해안 방진대장', tier: 4, origin: 'coast', hp: 120, dmg: 14, cooldown: 1.4, range: MELEE + 0.6, speed: 1.8, antiCharge: true, armor: 0.7, note: '긴 창과 큰 방패. 돌격을 막고 받는 피해 30% 감소' },
  swordsman: { name: '해안 검방병', tier: 2, origin: 'coast', hp: 70, dmg: 9, cooldown: 1.0, range: MELEE, speed: 2.1, armor: 0.85, note: '칼과 방패. 받는 피해 15% 감소, 균형 잡힌 보병' },
  guardsman: { name: '해안 근위병', tier: 3, origin: 'coast', hp: 110, dmg: 12, cooldown: 1.0, range: MELEE, speed: 1.9, armor: 0.6, note: '중갑을 두른 검방병. 받는 피해 40% 감소' },
  javelineer: { name: '해안 투창병', tier: 3, origin: 'coast', hp: 65, dmg: 18, cooldown: 2.6, range: 4.5, speed: 2.2, ranged: true, note: '가까이 온 적에게 무거운 창을 던진다' },
  crossbow: { name: '해안 석궁병', tier: 2, origin: 'coast', hp: 35, dmg: 15, cooldown: 2.8, range: 8, speed: 2.0, ranged: true, note: '멀리서 한 방이 무겁다. 높은 곳에서 더 멀리, 더 세게 쏜다' },
  arbalest: { name: '해안 중석궁병', tier: 3, origin: 'coast', hp: 40, dmg: 26, cooldown: 3.4, range: 10, speed: 1.9, ranged: true, note: '가장 멀리, 가장 세게 쏜다. 장전이 느리다' },
  repeater: { name: '해안 연노병', tier: 3, origin: 'coast', hp: 38, dmg: 8, cooldown: 1.0, range: 7, speed: 2.1, ranged: true, note: '작은 화살을 쉴 새 없이 퍼붓는다' },
  // 산악 부족: 도끼와 갑옷. 두 갈래가 길게 이어진다
  highlander: { name: '산악 징집병', tier: 1, origin: 'mountain', hp: 55, dmg: 6, cooldown: 1.3, range: MELEE, speed: 1.8, note: '튼튼한 도끼 신병. 도끼병이나 방패병으로 갈린다' },
  axeman: { name: '산악 도끼병', tier: 2, origin: 'mountain', hp: 70, dmg: 14, cooldown: 1.6, range: MELEE, speed: 1.8, note: '도끼로 크게 벤다. 느리지만 한 번이 아프다' },
  warlord: { name: '산악 양손도끼병', tier: 3, origin: 'mountain', hp: 100, dmg: 22, cooldown: 2.0, range: MELEE + 0.2, speed: 1.8, note: '거대한 도끼로 한 번에 쓰러뜨린다' },
  berserker: { name: '산악 광전사', tier: 4, origin: 'mountain', hp: 125, dmg: 18, cooldown: 0.9, range: MELEE, speed: 2.4, note: '두 도끼로 쉴 새 없이 벤다. 가장 무서운 근접 병사' },
  axethrower: { name: '산악 투척도끼병', tier: 3, origin: 'mountain', hp: 80, dmg: 16, cooldown: 2.2, range: 4, speed: 1.9, ranged: true, note: '다가오는 적에게 도끼를 던진다. 맷집도 좋다' },
  shieldbearer: { name: '산악 방패병', tier: 2, origin: 'mountain', hp: 95, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.6, armor: 0.6, note: '받는 피해 40% 감소. 좁은 길을 막는 벽' },
  ironclad: { name: '산악 중갑병', tier: 3, origin: 'mountain', hp: 120, dmg: 9, cooldown: 1.4, range: MELEE, speed: 1.5, armor: 0.5, note: '쇠로 감싼 방패병. 받는 피해 50% 감소' },
  ironwall: { name: '산악 철벽수호병', tier: 4, origin: 'mountain', hp: 160, dmg: 11, cooldown: 1.4, range: MELEE, speed: 1.5, armor: 0.4, note: '받는 피해 60% 감소. 무엇도 지나가지 못한다' },
  // 숲 민족: 활과 칼. 빠르다
  woodsman: { name: '숲 징집병', tier: 1, origin: 'forest', hp: 36, dmg: 6, cooldown: 1.0, range: MELEE, speed: 2.8, note: '빠른 단검 신병. 단궁병이나 습격병으로 갈린다' },
  hunter: { name: '숲 단궁병', tier: 2, origin: 'forest', hp: 30, dmg: 8, cooldown: 1.3, range: 6, speed: 2.8, ranged: true, note: '자주 쏘고 빨리 자리를 옮긴다' },
  longbow: { name: '숲 장궁병', tier: 3, origin: 'forest', hp: 34, dmg: 14, cooldown: 1.8, range: 9, speed: 2.8, ranged: true, note: '멀리서 빠르게 쏜다. 높은 곳에 두면 최고' },
  marksman: { name: '숲 명궁', tier: 4, origin: 'forest', hp: 45, dmg: 20, cooldown: 1.8, range: 10.5, speed: 2.9, ranged: true, note: '가장 멀리서 가장 정확하게 쏜다' },
  swordbow: { name: '숲 검활병', tier: 3, origin: 'forest', hp: 55, dmg: 9, cooldown: 1.2, range: 6, speed: 3.0, ranged: true, note: '활과 칼을 함께 든다. 사수치고 맷집이 좋다' },
  skirmisher: { name: '숲 습격병', tier: 2, origin: 'forest', hp: 38, dmg: 6, cooldown: 0.6, range: MELEE, speed: 3.2, note: '가장 빠르고 쉴 새 없이 벤다. 맞으면 약하다' },
  bladedancer: { name: '숲 쌍검병', tier: 3, origin: 'forest', hp: 52, dmg: 8, cooldown: 0.45, range: MELEE, speed: 3.4, note: '두 칼날이 멈추지 않는다. 숲에서 가장 빠른 손' },
  // 장수
  heroRally: { name: '함성의 장수', hp: 160, dmg: 14, cooldown: 1.1, range: MELEE + 0.1, speed: 2.4, note: '함성: 주변 아군의 공격력을 6초간 1.5배로' },
  heroWall: { name: '방패의 장수', hp: 200, dmg: 10, cooldown: 1.2, range: MELEE + 0.1, speed: 2.2, note: '방패벽: 주변 아군이 받는 피해를 5초간 60% 줄인다' },
  // 망자
  skeleton: { name: '망자 병사', hp: 35, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.6, note: '' },
  charger: { name: '망자 돌격병', hp: 35, dmg: 8, cooldown: 1.2, range: MELEE, speed: 4.0, charge: true, note: '' },
  general: { name: '망자 장군', hp: 220, dmg: 16, cooldown: 1.8, range: MELEE + 0.3, speed: 1.4, armor: 0.8, note: '' },
};

export const ORIGINS: Record<Origin, { name: string; recruit: UnitKind; blurb: string }> = {
  coast: { name: '해안 도시', recruit: 'conscript', blurb: '창과 석궁의 정규군. 대열과 원거리에 강하다' },
  mountain: { name: '산악 부족', recruit: 'highlander', blurb: '방패와 도끼의 중보병. 느리지만 버틴다' },
  forest: { name: '숲 민족', recruit: 'woodsman', blurb: '사냥꾼과 쌍검. 빠르지만 맞으면 약하다' },
};

// Not every line is the same shape: coast spreads three ways, mountain runs two long lines, forest is quick and short.
export const PROMOTIONS: Partial<Record<UnitKind, UnitKind[]>> = {
  conscript: ['spearman', 'swordsman', 'crossbow'],
  spearman: ['pikeman'],
  pikeman: ['phalanx'],
  swordsman: ['guardsman', 'javelineer'],
  crossbow: ['arbalest', 'repeater'],
  highlander: ['axeman', 'shieldbearer'],
  axeman: ['warlord', 'axethrower'],
  warlord: ['berserker'],
  shieldbearer: ['ironclad'],
  ironclad: ['ironwall'],
  woodsman: ['hunter', 'skirmisher'],
  hunter: ['longbow', 'swordbow'],
  longbow: ['marksman'],
  skirmisher: ['bladedancer'],
};
/** Experience a soldier of this kind needs to be promoted. */
export const promoteXp = (k: UnitKind) => [0, 20, 40, 70][UNITS[k].tier ?? 1];

export const BATTLE = {
  islandRadius: 6,
  houses: 4,
  houseHp: 60,
  houseRadius: 0.75, // the house model (scaled HOUSE_SCALE in view.ts, 1.15) is about this wide
  treeRadius: 0.3, // trees and rocks stand off centre in their tile (island.ts propAt)
  unitRadius: 0.27, // units push each other apart, so a narrow path holds only a few
  heavyHit: 12, // a melee blow this hard shoves its target back
  knockback: 0.3,
  circleSpeed: 0.35, // how fast melee fighters edge round their foe between blows
  retarget: 1, // a chaser switches to another foe only if that one is this much closer
  aggro: 6, // how far an enemy notices allies; how far an ally strays from its post to fight
  slowMo: 0.2,
  firstWave: 6, // seconds before the first fog appears
  waveBreak: 6, // seconds after a wave is cleared before the next fog
  spawnEvery: 0.35,
  fogWarning: 10,
  fogLingers: 4, // seconds the fog stays after the first enemy steps out
  fogDamageTaken: 0.5,
  chargeHitMul: 2, // a charger's first blow
  chargeStun: 1.5, // ...unless it runs into a spearman
  spearVsChargeMul: 2,
  heightRange: 2, // extra range per level a shooter stands above its target
  heightDmg: 0.25, // extra damage per level above
};

/** Enemies per landing on the nth island fought (1-based). A boss island adds a general to its last landing. */
export const WAVES = {
  base: [2, 2, 3], // gentle: a run starts with one hero and two recruits
  growth: [1, 1, 2],
  chargerShare: 0.3,
};
export const wavesFor = (n: number) => WAVES.base.map((b, i) => b + (n - 1) * WAVES.growth[i]);

/** The route map: rows of places to pick from, left to right. Boss rows hold one island everyone must pass. */
export const ROUTE = {
  rows: 9,
  bossRows: [2, 5, 8],
  width: [2, 3], // places per ordinary row, min and max
  villageShare: 0.35,
  villageStock: 3, // recruits a village can spare
};

export const SKILLS = {
  rally: { name: '함성', cooldown: 20, duration: 6, radius: 6, dmgMul: 1.5 },
  wall: { name: '방패벽', cooldown: 20, duration: 5, radius: 6, takenMul: 0.4 },
};

export const CAMPAIGN = {
  armySize: 18, // soldiers; heroes come on top
  startSoldiers: 2,
  startGold: 40, // enough for one hire at the first village
  rerolls: 3, // free re-draws of the starting hero and recruits
  restBattles: 1, // nobody dies for good: whoever falls sits out this many battles
  xpPerKill: 10,
  goldPerHouse: 15,
  goldPerKill: 3,
  hireCost: 40,
};

/** Heroes level up from their own kills and from every island won. */
export const HERO_LEVEL = {
  xpPerKill: 8,
  winXp: 20,
  xpToNext: (level: number) => 60 * level,
  perLevel: 0.1, // +10% health and damage per level above 1
  max: 10,
};
