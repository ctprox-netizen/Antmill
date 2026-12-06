// Every balance number lives here. Distances are in world units (a hex tile is 2 across), times in seconds.
export type Origin = 'coast' | 'mountain' | 'forest';
export type UnitKind =
  | 'conscript' | 'spearman' | 'crossbow'
  | 'highlander' | 'axeman' | 'shieldbearer'
  | 'woodsman' | 'hunter' | 'skirmisher'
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
  tier?: 1 | 2; // allies: 1 = recruit, 2 = promoted
  origin?: Origin;
  note: string; // what it is good at, shown in the roster
}

const MELEE = 0.8;
export const UNITS: Record<UnitKind, UnitStats> = {
  // 해안 도시: 대열과 원거리
  conscript: { name: '해안 징집병', tier: 1, origin: 'coast', hp: 40, dmg: 6, cooldown: 1.2, range: MELEE, speed: 2.2, note: '창과 방패를 든 신병. 창병이나 석궁병으로 승급한다' },
  spearman: { name: '해안 창병', tier: 2, origin: 'coast', hp: 60, dmg: 9, cooldown: 1.3, range: MELEE + 0.3, speed: 2.0, antiCharge: true, note: '긴 창으로 돌격병을 멈춰 세우고 두 배로 되갚는다' },
  crossbow: { name: '해안 석궁병', tier: 2, origin: 'coast', hp: 35, dmg: 15, cooldown: 2.8, range: 8, speed: 2.0, ranged: true, note: '멀리서 한 방이 무겁다. 높은 곳에서 더 멀리, 더 세게 쏜다' },
  // 산악 부족: 느리지만 버팀
  highlander: { name: '산악 징집병', tier: 1, origin: 'mountain', hp: 55, dmg: 6, cooldown: 1.3, range: MELEE, speed: 1.8, note: '튼튼한 도끼 신병. 도끼 전사나 방패 수호병으로 승급한다' },
  axeman: { name: '산악 도끼 전사', tier: 2, origin: 'mountain', hp: 70, dmg: 14, cooldown: 1.6, range: MELEE, speed: 1.8, note: '양손 도끼로 크게 벤다. 느리지만 한 번이 아프다' },
  shieldbearer: { name: '산악 방패 수호병', tier: 2, origin: 'mountain', hp: 95, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.6, armor: 0.6, note: '받는 피해 40% 감소. 좁은 길을 막는 벽' },
  // 숲 민족: 빠르고 약함
  woodsman: { name: '숲 징집병', tier: 1, origin: 'forest', hp: 36, dmg: 6, cooldown: 1.0, range: MELEE, speed: 2.8, note: '빠른 단검 신병. 사냥꾼이나 쌍검 습격병으로 승급한다' },
  hunter: { name: '숲 사냥꾼', tier: 2, origin: 'forest', hp: 30, dmg: 8, cooldown: 1.3, range: 6, speed: 2.8, ranged: true, note: '자주 쏘고 빨리 자리를 옮긴다' },
  skirmisher: { name: '숲 쌍검 습격병', tier: 2, origin: 'forest', hp: 38, dmg: 6, cooldown: 0.6, range: MELEE, speed: 3.2, note: '가장 빠르고 쉴 새 없이 벤다. 맞으면 약하다' },
  // 장수
  heroRally: { name: '함성의 장수', hp: 160, dmg: 14, cooldown: 1.1, range: MELEE + 0.1, speed: 2.4, note: '함성: 주변 아군의 공격력을 6초간 1.5배로' },
  heroWall: { name: '방패의 장수', hp: 200, dmg: 10, cooldown: 1.2, range: MELEE + 0.1, speed: 2.2, note: '방패벽: 분대가 받는 피해를 5초간 60% 줄인다' },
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

export const PROMOTIONS: Partial<Record<UnitKind, UnitKind[]>> = {
  conscript: ['spearman', 'crossbow'],
  highlander: ['axeman', 'shieldbearer'],
  woodsman: ['hunter', 'skirmisher'],
};

export const BATTLE = {
  islandRadius: 6,
  houses: 4,
  houseHp: 60,
  houseRadius: 0.7,
  treeRadius: 0.3, // trees and rocks stand off centre in their tile (island.ts propAt)
  unitRadius: 0.27, // units push each other apart, so a narrow path holds only a few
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
  wall: { name: '방패벽', cooldown: 20, duration: 5, takenMul: 0.4 },
};

export const CAMPAIGN = {
  squads: 3,
  squadCap: 6, // soldiers per squad; a hero joins on top
  startSoldiers: 2,
  startGold: 40, // enough for one hire at the first village
  rerolls: 3, // free re-draws of the starting hero and recruits
  eliteChance: 0.2, // a drawn soldier comes already promoted
  deathChance: 0.5, // a soldier who falls dies for good this often
  xpPerKill: 10,
  promoteXp: 20,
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
