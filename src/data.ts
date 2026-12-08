// Every balance number lives here. Distances are in world units (a hex tile is 2 across), times in seconds.
export type Origin = 'coast' | 'mountain' | 'forest';
export type UnitKind =
  | 'conscript' | 'spearman' | 'pikeman' | 'phalanx' | 'swordsman' | 'guardsman' | 'javelineer' | 'crossbow' | 'arbalest' | 'repeater'
  | 'highlander' | 'axeman' | 'warlord' | 'berserker' | 'axethrower' | 'shieldbearer' | 'ironclad' | 'ironwall'
  | 'woodsman' | 'hunter' | 'longbow' | 'marksman' | 'swordbow' | 'skirmisher' | 'bladedancer' | 'horseArcher'
  | 'lancer' | 'knight'
  | 'heroSword' | 'heroSpear' | 'heroGreat' | 'heroBow' | 'heroXbow'
  | 'skeleton' | 'charger' | 'shieldSkel' | 'archerSkel' | 'armoredSkel' | 'spearSkel' | 'shaman' | 'general';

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
  mounted?: boolean; // on horseback: fast, slowed on slopes; a mounted charge needs a run-up on flat ground
  shield?: number; // damage taken from arrows and thrown weapons, multiplier
  pierce?: number; // share of the target's armour it ignores (crossbows, javelins)
  light?: boolean; // quick light blades: armour counts twice against them
  shieldBreak?: number; // axes: damage multiplier against shield bearers
  cleave?: number; // melee: also hits this many more foes in front, at 60%
  ammo?: number; // throwers: throws before closing in to fight hand to hand
  closeIn?: number; // archers with a blade: draw it when a foe is this close
  melee?: { dmg: number; cooldown: number }; // hand-to-hand blow of a thrower or a blade-and-bow
  tier?: 1 | 2 | 3 | 4; // allies: 1 = recruit, 2 to 4 = promoted
  origin?: Origin;
  note: string; // what it is good at, shown in the roster
}

export const MELEE = 0.8;
export const UNITS: Record<UnitKind, UnitStats> = {
  // 해안 도시: 창, 검방, 석궁. 갈래가 셋으로 넓게 퍼진다
  conscript: { name: '해안 징집병', shield: 0.8, tier: 1, origin: 'coast', hp: 52, dmg: 6, cooldown: 1.2, range: MELEE, speed: 2.2, note: '창과 방패를 든 신병. 방패로 화살을 조금 막는다' },
  spearman: { name: '해안 창병', tier: 2, origin: 'coast', hp: 78, dmg: 9, cooldown: 1.3, range: MELEE + 0.3, speed: 2.0, antiCharge: true, note: '긴 창으로 돌격병을 멈춰 세우고 두 배로 되갚는다' },
  pikeman: { name: '해안 장창병', tier: 3, origin: 'coast', hp: 98, dmg: 12, cooldown: 1.4, range: MELEE + 0.6, speed: 1.9, antiCharge: true, note: '가장 긴 창. 뒷줄에서도 찌르고 돌격병을 꿰뚫는다' },
  phalanx: { name: '해안 방진대장', shield: 0.5, tier: 4, origin: 'coast', hp: 156, dmg: 14, cooldown: 1.4, range: MELEE + 0.6, speed: 1.8, antiCharge: true, armor: 0.7, note: '긴 창과 큰 방패. 돌격을 막고, 받는 피해 30% 감소, 화살 피해 절반' },
  swordsman: { name: '해안 검방병', shield: 0.5, tier: 2, origin: 'coast', hp: 91, dmg: 9, cooldown: 1.0, range: MELEE, speed: 2.1, armor: 0.85, note: '칼과 방패. 화살 피해 절반, 받는 피해 15% 감소' },
  guardsman: { name: '해안 근위병', shield: 0.4, tier: 3, origin: 'coast', hp: 143, dmg: 12, cooldown: 1.0, range: MELEE, speed: 1.9, armor: 0.6, note: '중갑 검방병. 받는 피해 40% 감소, 화살 피해 60% 감소' },
  javelineer: { name: '해안 투창병', shield: 0.7, ammo: 4, pierce: 0.5, melee: { dmg: 9, cooldown: 1.1 }, tier: 3, origin: 'coast', hp: 65, dmg: 18, cooldown: 2.6, range: 4.5, speed: 2.2, ranged: true, note: '창 4자루를 던진다(갑옷 절반 무시). 다 던지면 칼을 뽑아 싸운다' },
  crossbow: { name: '해안 석궁병', pierce: 0.5, tier: 2, origin: 'coast', hp: 35, dmg: 15, cooldown: 2.8, range: 8, speed: 2.0, ranged: true, note: '멀리서 한 방이 무겁고 갑옷을 절반 무시한다' },
  arbalest: { name: '해안 중석궁병', pierce: 0.7, tier: 3, origin: 'coast', hp: 40, dmg: 26, cooldown: 3.4, range: 10, speed: 1.9, ranged: true, note: '가장 멀리, 가장 세게. 갑옷을 70% 무시한다. 장전이 느리다' },
  lancer: { name: '해안 창기병', tier: 3, origin: 'coast', mounted: true, charge: true, armor: 0.85, hp: 117, dmg: 12, cooldown: 1.4, range: MELEE + 0.3, speed: 4.0, note: '말을 달려 창으로 들이받는다. 평지에서 달려온 첫 일격 2배. 비탈에서 느리고, 창병에게 막힌다' },
  knight: { name: '해안 중기병', tier: 4, origin: 'coast', mounted: true, charge: true, armor: 0.6, hp: 195, dmg: 16, cooldown: 1.4, range: MELEE + 0.3, speed: 3.6, note: '갑옷 입힌 말. 받는 피해 40% 감소, 평지 돌격 2배' },
  repeater: { name: '해안 연노병', tier: 3, origin: 'coast', hp: 38, dmg: 8, cooldown: 1.0, range: 7, speed: 2.1, ranged: true, note: '작은 화살을 쉴 새 없이 퍼붓는다' },
  // 산악 부족: 도끼와 갑옷. 두 갈래가 길게 이어진다
  highlander: { name: '산악 징집병', tier: 1, origin: 'mountain', hp: 72, dmg: 6, cooldown: 1.3, range: MELEE, speed: 1.8, note: '튼튼한 도끼 신병. 도끼병이나 방패병으로 갈린다' },
  axeman: { name: '산악 도끼병', shieldBreak: 1.5, tier: 2, origin: 'mountain', hp: 91, dmg: 14, cooldown: 1.6, range: MELEE, speed: 1.8, note: '도끼로 크게 벤다. 방패 든 적에게 1.5배' },
  warlord: { name: '산악 양손도끼병', shieldBreak: 1.5, cleave: 2, tier: 3, origin: 'mountain', hp: 130, dmg: 22, cooldown: 2.0, range: MELEE + 0.2, speed: 1.8, note: '거대한 도끼로 앞의 적 셋을 한꺼번에 벤다. 방패에 1.5배' },
  berserker: { name: '산악 광전사', shieldBreak: 1.5, tier: 4, origin: 'mountain', hp: 162, dmg: 18, cooldown: 0.9, range: MELEE, speed: 2.4, note: '두 도끼로 쉴 새 없이 벤다. 방패에 1.5배' },
  axethrower: { name: '산악 투척도끼병', shieldBreak: 1.5, ammo: 4, melee: { dmg: 11, cooldown: 1.4 }, tier: 3, origin: 'mountain', hp: 80, dmg: 16, cooldown: 2.2, range: 4, speed: 1.9, ranged: true, note: '도끼 4자루를 던진다(방패에 1.5배). 다 던지면 맞붙어 싸운다' },
  shieldbearer: { name: '산악 방패병', shield: 0.5, tier: 2, origin: 'mountain', hp: 124, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.6, armor: 0.6, note: '받는 피해 40% 감소, 화살 피해 절반. 좁은 길을 막는 벽' },
  ironclad: { name: '산악 중갑병', shield: 0.45, tier: 3, origin: 'mountain', hp: 156, dmg: 9, cooldown: 1.4, range: MELEE, speed: 1.5, armor: 0.5, note: '쇠로 감싼 방패병. 받는 피해 50% 감소, 화살에 강하다' },
  ironwall: { name: '산악 철벽수호병', shield: 0.35, tier: 4, origin: 'mountain', hp: 208, dmg: 11, cooldown: 1.4, range: MELEE, speed: 1.5, armor: 0.4, note: '받는 피해 60% 감소, 화살은 거의 통하지 않는다' },
  // 숲 민족: 활과 칼. 빠르다
  woodsman: { name: '숲 징집병', tier: 1, origin: 'forest', hp: 47, dmg: 6, cooldown: 1.0, range: MELEE, speed: 2.8, note: '빠른 단검 신병. 단궁병이나 습격병으로 갈린다' },
  hunter: { name: '숲 단궁병', tier: 2, origin: 'forest', hp: 30, dmg: 8, cooldown: 1.3, range: 6, speed: 2.8, ranged: true, note: '자주 쏘고 빨리 자리를 옮긴다' },
  longbow: { name: '숲 장궁병', tier: 3, origin: 'forest', hp: 34, dmg: 14, cooldown: 1.8, range: 9, speed: 2.8, ranged: true, note: '멀리서 빠르게 쏜다. 높은 곳에 두면 최고' },
  marksman: { name: '숲 명궁', tier: 4, origin: 'forest', hp: 45, dmg: 20, cooldown: 1.8, range: 10.5, speed: 2.9, ranged: true, note: '가장 멀리서 가장 정확하게 쏜다' },
  swordbow: { name: '숲 검활병', closeIn: 1.8, melee: { dmg: 10, cooldown: 0.9 }, tier: 3, origin: 'forest', hp: 55, dmg: 9, cooldown: 1.2, range: 6, speed: 3.0, ranged: true, note: '활을 쏘다가 적이 붙으면 칼을 뽑는다' },
  skirmisher: { name: '숲 습격병', light: true, tier: 2, origin: 'forest', hp: 49, dmg: 6, cooldown: 0.6, range: MELEE, speed: 3.2, note: '가장 빠르고 쉴 새 없이 벤다. 갑옷 입은 적에게 약하다' },
  horseArcher: { name: '숲 궁기병', tier: 3, origin: 'forest', mounted: true, ranged: true, hp: 50, dmg: 8, cooldown: 1.2, range: 6.5, speed: 4.2, note: '말 위에서 쏘며 달린다. 가장 빠른 병사. 비탈에서 느리다' },
  bladedancer: { name: '숲 쌍검병', light: true, tier: 3, origin: 'forest', hp: 68, dmg: 8, cooldown: 0.45, range: MELEE, speed: 3.4, note: '두 칼날이 멈추지 않는다. 갑옷 입은 적에게 약하다' },
  // 장수
  // 장수: 무기 다섯 갈래. 2·3·4레벨에 갈래마다 정해진 두 기술 중 하나를 배운다 (PERKS)
  heroSword: { name: '검방패 장수', shield: 0.5, hp: 220, dmg: 13, cooldown: 1.1, range: MELEE + 0.1, speed: 2.3, note: '버티고 지킨다. 방패로 화살 피해 절반' },
  heroSpear: { name: '창 장수', antiCharge: true, hp: 160, dmg: 12, cooldown: 1.2, range: MELEE + 0.5, speed: 2.3, note: '길목을 막는다. 망자의 돌격을 멈춰 세운다' },
  heroGreat: { name: '양손검 장수', cleave: 1, hp: 170, dmg: 18, cooldown: 1.4, range: MELEE + 0.2, speed: 2.3, note: '앞에서 쓸어버린다. 옆의 적까지 함께 벤다' },
  heroBow: { name: '장궁 장수', ranged: true, hp: 110, dmg: 12, cooldown: 1.3, range: 8, speed: 2.6, note: '멀리서 솎아낸다. 발이 빠르다' },
  heroXbow: { name: '석궁 장수', ranged: true, pierce: 0.5, hp: 130, dmg: 20, cooldown: 2.4, range: 7, speed: 2.2, note: '단단한 적을 뚫는다. 갑옷 절반 관통' },
  // 망자
  skeleton: { name: '망자 병사', hp: 35, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.6, note: '가장 흔한 망자. 다른 망자가 빈자리는 모두 이것으로 채워진다' },
  shieldSkel: { name: '방패 망자', hp: 45, dmg: 6, cooldown: 1.4, range: MELEE, speed: 1.5, shield: 0.4, note: '둥근 방패: 화살·볼트 피해 40%만 받는다. 도끼·양손검에 약하다' },
  archerSkel: { name: '망자 궁수', hp: 25, dmg: 6, cooldown: 2.0, range: 6, speed: 1.6, ranged: true, note: '사거리 6. 높은 곳에선 더 멀리, 더 세게 쏜다. 3티어는 한 번에 두 발' },
  armoredSkel: { name: '갑옷 망자', hp: 55, dmg: 8, cooldown: 1.5, range: MELEE, speed: 1.3, armor: 0.55, note: '받는 피해 55%. 느리다. 석궁·투창이 갑옷을 뚫는다' },
  charger: { name: '망자 돌격병', hp: 35, dmg: 8, cooldown: 1.2, range: MELEE, speed: 4.0, charge: true, note: '아주 빠르고 첫 타격 2배. 창병·창 대열에 막히면 멈추고 되받는다. 3티어는 달려올 때마다 돌격' },
  spearSkel: { name: '망자 창병', hp: 40, dmg: 7, cooldown: 1.4, range: MELEE + 0.4, speed: 1.5, antiCharge: true, note: '돌격을 멈춰 세운다: 우리 기병과 돌격의 천적' },
  shaman: { name: '망자 주술사', hp: 30, dmg: 4, cooldown: 1.8, range: 5, speed: 1.5, ranged: true, note: '뒤에서 저주를 쏘고, 6초마다 근처에 쓰러진 망자 하나를 체력 60%로 다시 일으킨다 (몸마다 한 번). 먼저 잡아야 할 표적' },
  general: { name: '망자 장군', hp: 220, dmg: 16, cooldown: 1.8, range: MELEE + 0.3, speed: 1.4, armor: 0.8, note: '장의 마지막 섬, 마지막 웨이브에 나온다. 받는 피해 80%, 큰 도끼에 맞으면 밀려난다. 쓰러뜨리면 장수 영입' },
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
  swordsman: ['guardsman', 'javelineer', 'lancer'],
  lancer: ['knight'],
  crossbow: ['arbalest', 'repeater'],
  highlander: ['axeman', 'shieldbearer'],
  axeman: ['warlord', 'axethrower'],
  warlord: ['berserker'],
  shieldbearer: ['ironclad'],
  ironclad: ['ironwall'],
  woodsman: ['hunter', 'skirmisher'],
  hunter: ['longbow', 'swordbow'],
  longbow: ['marksman'],
  skirmisher: ['bladedancer', 'horseArcher'],
};
/** Experience a soldier of this kind needs to be promoted. */
export const promoteXp = (k: UnitKind) => [0, 20, 60, 140][UNITS[k].tier ?? 1];

export const BATTLE = {
  lineReach: 1.3, // 대열: a foot soldier with another close-fighter this near stands in line
  lineCut: 0.7, // and takes this much of every blow
  islandRadius: 6,
  graves: 3, // the dead rise at this many graves on the far side, one wave after another
  treeRadius: 0.3, // trees and rocks stand off centre in their tile (island.ts propAt)
  unitRadius: 0.27, // units push each other apart, so a narrow path holds only a few
  heavyHit: 12, // a melee blow this hard shoves its target back
  knockback: 0.3,
  circleSpeed: 0.35, // how fast melee fighters edge round their foe between blows
  retarget: 1, // a chaser switches to another foe only if that one is this much closer
  aggro: 6, // how far an enemy notices allies; how far an ally strays from its post to fight
  slowMo: 0.2,
  firstWave: 5, // seconds before the first wave rises
  waveEvery: 16, // seconds between waves (sooner once a wave is all down)
  waveWarning: 3, // mist gathers on the grave this long before its wave rises
  mistLingers: 3, // and hangs about this long after
  chargeHitMul: 2, // a charger's first blow (riders: every blow after a run-up on flat ground)
  chargeRun: 1.5, // how far a rider must gallop since its last blow to charge again
  slopeSlow: 0.5, // riders on a ramp move this much slower
  chargeStun: 1.5, // ...unless it runs into a spearman
  spearVsChargeMul: 2,
  heightRange: 2, // extra range per level a shooter stands above its target
  heightDmg: 0.25, // extra damage per level above
  treeCover: 0.6, // arrows that hit someone among trees do this much
  sightTrees: 2, // a shot is blocked by this many wooded tiles in between (any building blocks it)
};

/** Enemies per wave on the nth island fought (1-based). A boss island adds a general to its last wave. */
export const WAVES = {
  base: [1, 2, 2], // gentle: a run starts with one hero and two recruits
  growth: [0.7, 0.7, 0.7], // slow: the dead grow by tier (FOES) more than by number; a chapter has some 8 islands
  // from which island each kind of undead starts to rise (before that, its share goes to plain skeletons)
  from: { charger: 1, shieldSkel: 2, archerSkel: 3, armoredSkel: 4, spearSkel: 4, shaman: 5 } as Partial<Record<UnitKind, number>>,
};

/** The dead grow stronger the further the run goes: tier 1 on the first islands, 2 from the 4th, 3 by the 9th. */
export const FOES = {
  tierPower: 1.25, // health and damage, per tier above the first
  // tier 3 archers loose two arrows at once; tier 3 chargers charge again after every run-up
  generalFirst: 0.7,
  generalPerTier: 0.15, // a general grows slower than its troops: it is already the strongest on the field // the general's health and damage while the dead are still tier 1 (the run's first boss)
  raiseEvery: 6, // a shaman calls one of the fallen dead back up this often
  raiseRadius: 5,
  raiseHp: 0.6, // of its health
};
/** The general's moves: plain fighting craft, no sorcery. */
export const GENERAL = {
  sweepEvery: 8, // 휩쓸기: lifts the axe for `windup` seconds (a red fan on the ground), then cuts everyone in front
  sweepEveryRaged: 6,
  windup: 1,
  sweepRadius: 2,
  sweepArc: 0.5, // cos of half the fan: 120 degrees
  sweepDmg: 1.6, // times its blow
  chargeEvery: 12, // 돌격: runs at the farthest shooter in reach and rams it, unless a spear stands in the way
  chargeFrom: 3, chargeRange: 8,
  chargeSpeed: 2.6, // times its walk
  chargeDmg: 2,
  chargeTime: 4, // gives up after this long
  rageAt: 0.5, // 방패를 버림: below half health, once: takes full damage but strikes faster
  ragePace: 0.77,
  hornEvery: 15, // 뿔나팔: after the shield goes, calls its guard from the nearest grave
  hornFirst: 3, horns: 2, hornGuards: ['armoredSkel', 'shieldSkel'] as UnitKind[], hornTier: 3,
};

/** The tier of one of the dead on the nth island: 1 to 3, mixed on the islands in between. */
export const foeTier = (n: number, rand: () => number) => {
  const x = Math.min(2, Math.max(0, (n - 3) / 3));
  return Math.min(3, 1 + Math.floor(x) + (rand() < x - Math.floor(x) ? 1 : 0));
};
/** The tiers the dead can come in on the nth island, lowest and highest. */
export const foeTiers = (n: number): [number, number] => [foeTier(n, () => 1), foeTier(n, () => 0)];

const SHORT: Partial<Record<UnitKind, string>> = { charger: '돌격', shieldSkel: '방패', archerSkel: '궁수', armoredSkel: '갑옷', spearSkel: '창병', shaman: '주술사' };
/** What a field's dead mostly are on the nth island, for the map: its two biggest shares already risen. */
export const lineup = (field: Field, n: number) =>
  (Object.entries(FIELDS[field].mix) as [UnitKind, number][])
    .filter(([k]) => n >= (WAVES.from[k] ?? 1)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => SHORT[k]!);

/** Kinds of battlefield. Each shapes the ground and which of the dead rise there (share of a wave; the rest are skeletons). */
export type Field = 'coast' | 'plain' | 'pass' | 'forest' | 'town';
// crowd: how many more of the dead rise there (open ground favours the army's shooters, so the plain gets more)
export const FIELDS: Record<Field, { name: string; note: string; trees: number; crowd?: number; mix: Partial<Record<UnitKind, number>> }> = {
  coast: { name: '해안', note: '언덕 한두 개와 해안. 높은 곳을 잡아라', trees: 0.12,
    mix: { charger: 0.25, shieldSkel: 0.2, archerSkel: 0.15, armoredSkel: 0.12, spearSkel: 0.1, shaman: 0.05 } },
  plain: { name: '평원', note: '넓은 평지. 기병이 달리기 좋고, 돌격 해골이 많다. 망자 수가 많다', trees: 0.04, crowd: 1.15,
    mix: { charger: 0.45, shieldSkel: 0.1, archerSkel: 0.15, armoredSkel: 0.15, spearSkel: 0.1, shaman: 0.05 } },
  pass: { name: '고개', note: '높은 능선 사이 좁은 골짜기. 길목을 막아라. 방패와 활 든 망자가 많다', trees: 0.08,
    mix: { charger: 0.1, shieldSkel: 0.25, archerSkel: 0.15, armoredSkel: 0.08, spearSkel: 0.1, shaman: 0.06 } },
  forest: { name: '숲', note: '빽빽한 나무. 나무 사이에선 화살을 덜 맞고, 숲 너머로는 쏠 수 없다', trees: 0.65,
    mix: { charger: 0.2, shieldSkel: 0.15, archerSkel: 0.05, armoredSkel: 0.1, spearSkel: 0.05, shaman: 0.1 } },
  town: { name: '시가지', note: '건물 사이 골목 싸움. 건물 너머로는 쏠 수 없다. 갑옷 해골이 많다', trees: 0.03,
    mix: { charger: 0.1, shieldSkel: 0.2, archerSkel: 0.1, armoredSkel: 0.18, spearSkel: 0.1, shaman: 0.06 } },
};
export const FIELD_LIST = Object.keys(FIELDS) as Field[];
export const wavesFor = (n: number) => WAVES.base.map((b, i) => b + (n - 1) * WAVES.growth[i]); // fractional: rounded per field

/** The route map of a chapter: steps of places to pick from, left to right, then the general alone. */
export const ROUTE = {
  rows: 12, // 11 steps and the general
  lanes: 6,
  walkers: 5, // paths drawn across the grid; where they meet, the map joins, where they part, it branches
  restRows: [5, 10], // every place in these steps is a village: one halfway, one before the general
  eliteFrom: 4, // no elite in the first four steps
  eliteShare: 0.5, // of the places an elite may stand on
  villageShare: 0.24,
  villageStock: 2, // recruits a village can spare
  campShare: 0.1, eventShare: 0.12, // of the other places
  eliteCrowd: 0.85, // an elite island: one tier higher, and this many of the dead (its difficulty is tuned by number)
  bossCrowd: 1, // the general's island: this many of the dead besides the general
};

/** Elite islands each have a character: who rises there, and a captain who leads them (a tier 3 of that kind, much tougher). */
export type EliteKind = 'shieldwall' | 'archers' | 'riders' | 'ritual';
export const ELITES: Record<EliteKind, { name: string; note: string; mix: Partial<Record<UnitKind, number>>; captain: UnitKind }> = {
  shieldwall: { name: '방패 대열', note: '방패와 창을 든 망자가 촘촘히 선다. 망치나 도끼로 깨뜨려라', captain: 'shieldSkel',
    mix: { shieldSkel: 0.35, spearSkel: 0.25, armoredSkel: 0.15 } },
  archers: { name: '활잡이 무리', note: '궁수 망자가 많다. 높은 곳을 잡고 방패로 막아라', captain: 'archerSkel',
    mix: { archerSkel: 0.4, shieldSkel: 0.2, charger: 0.1 } },
  riders: { name: '돌격대', note: '돌격 해골이 몰려온다. 창병을 앞에 세워라', captain: 'charger',
    mix: { charger: 0.5, armoredSkel: 0.15, spearSkel: 0.05 } },
  ritual: { name: '망자의 의식', note: '주술사가 여럿. 쓰러진 망자가 다시 일어나니 주술사부터 끊어라', captain: 'shaman',
    mix: { shaman: 0.3, shieldSkel: 0.2, armoredSkel: 0.1 } },
};
export const ELITE_LIST = Object.keys(ELITES) as EliteKind[];
export const CAPTAIN = { power: 2 }; // health and damage, on top of tier 3

/** Quiet places on the route: a camp (pick one of two) and chance meetings (one of a few, two choices each). */
export const CAMP = { drillXp: 25, forageGold: 50 };
export type EventId = 'armory' | 'refugees' | 'chapel' | 'merchant' | 'ruins';
export const EVENTS: Record<EventId, { name: string; text: string; options: [string, string] }> = {
  armory: { name: '버려진 무기고', text: '망자에게 넘어간 성채의 무기고. 녹슬었지만 아직 쓸 만한 것이 남아 있다.',
    options: ['쓸 만한 무기를 챙긴다: 경험이 가장 많은 병사 하나를 바로 승급할 수 있게', '고철로 팔아넘긴다: 금 +45'] },
  refugees: { name: '피난민 무리', text: '망자를 피해 달아나던 사람들이 길가에 모여 있다. 젊은이 몇은 싸우겠다고 한다.',
    options: ['금 30을 주고 한 명을 받아들인다: 무작위 1티어 병사 합류', '식량을 나눠준다: 병사 모두 경험치 +10'] },
  chapel: { name: '무너진 예배당', text: '지붕이 내려앉은 예배당. 헌금함은 그대로다.',
    options: ['하룻밤 묵으며 쉰다: 장수 경험치 +60', '헌금함을 턴다: 금 +70'] },
  // the two below deal in relics: their options are written on the spot from the wares (main.ts)
  merchant: { name: '떠돌이 행상인', text: '노새에 짐을 가득 실은 행상인. 망자 땅에서 주워 온 물건이라며 값을 부른다.', options: ['', ''] },
  ruins: { name: '버려진 진지', text: '먼저 지나간 군대가 서둘러 버리고 간 진지. 쓸 만한 물건이 하나 눈에 띈다.', options: ['', '내다 판다: 금 +50'] },
};
export const EVENT_LIST = Object.keys(EVENTS) as EventId[];

export type HeroKind = 'heroSword' | 'heroSpear' | 'heroGreat' | 'heroBow' | 'heroXbow';
export type Perk =
  | 'block' | 'bash' | 'shieldDrill' | 'taunt' | 'lastStand' | 'guardian'
  | 'longHaft' | 'skewer' | 'spearLine' | 'riposte' | 'spearWall' | 'thrust'
  | 'wideSweep' | 'armorSplit' | 'whirl' | 'momentum' | 'execute' | 'unyielding'
  | 'farShot' | 'rapid' | 'volley' | 'fireArrow' | 'burst' | 'marksman'
  | 'bodkin' | 'quickLoad' | 'pierceBolt' | 'pavise' | 'sniper' | 'xbowDrill';

/** A hero's skills: always on (passive) or firing by itself when its moment comes (auto, with a cooldown). No buttons. */
export const PERKS: Record<Perk, { name: string; auto?: number; note: string }> = {
  block: { name: '막기', note: '앞에서 오는 근접 공격의 45%를 완전히 막는다. 대신 발이 20% 느려진다' },
  bash: { name: '방패 치기', auto: 5, note: '5초마다 붙어 있는 적을 방패로 쳐서 1.5초간 멈춘다' },
  shieldDrill: { name: '방패 교관', note: '반경 4 안의 아군이 받는 화살 피해를 방패 든 병사 한 명당 15%씩 줄인다 (최대 60%)' },
  taunt: { name: '도발', auto: 15, note: '15초마다 반경 6 안의 망자들이 4초간 장수만 노린다. 그동안 장수가 받는 피해 -50%' },
  lastStand: { name: '최후의 저항', note: '쓰러질 일격을 한 번 버티고 체력 1로 남아, 5초간 어떤 피해도 받지 않는다 (전투마다 한 번)' },
  guardian: { name: '수호자', note: '반경 3 안의 아군이 받는 피해의 30%를 대신 받는다. 대신 장수가 받는 피해 +10% (장수 체력이 40% 아래면 쉰다)' },
  longHaft: { name: '긴 자루', note: '사거리 +0.4, 새로 붙은 적에게 첫 타격 두 배' },
  skewer: { name: '꿰뚫기', note: '찌르면 바로 뒤의 적도 60% 피해를 입는다' },
  spearLine: { name: '창 대열', note: '반경 6 안의 아군 근접병도 망자의 돌격을 멈춰 세운다. 멈춘 돌격병은 1초 더 서 있다' },
  riposte: { name: '찌르고 빠지기', auto: 4, note: '4초마다, 적이 바짝 붙으면 한 걸음 물러나며 두 배로 찌른다' },
  spearWall: { name: '창벽', note: '반경 4 안의 창병 공격력이 창병 한 명당 15%씩 오른다 (최대 60%). 장수가 받는 근접 피해 -20%' },
  thrust: { name: '돌파 찌르기', auto: 12, note: '12초마다 앞쪽 일직선의 적 다섯까지 한 번에 찌른다 (두 배)' },
  wideSweep: { name: '넓게 베기', note: '함께 베는 적 +2 (셋까지). 대신 휘두르는 간격이 15% 길어진다' },
  armorSplit: { name: '갑옷 쪼개기', note: '갑옷을 40% 무시하고, 방패 든 망자에게 피해 1.5배' },
  whirl: { name: '휘돌려 베기', auto: 7, note: '주변에 적이 셋 이상이면 7초마다 한 바퀴 돌며 주변을 모두 벤다 (120%)' },
  momentum: { name: '함성', note: '장수가 적을 쓰러뜨리면 반경 4 안의 아군 근접병 공격 속도 +30% (5초)' },
  execute: { name: '마무리 일격', note: '반경 5 안의 아군이 체력 30% 아래인 적을 치면 피해 1.5배' },
  unyielding: { name: '물러서지 않음', note: '체력이 낮을수록 공격력 증가 (최대 +120%), 체력 절반 아래에선 밀려나지 않는다. 대신 받는 피해 +15%' },
  farShot: { name: '멀리 쏘기', note: '사거리 +1.5, 높은 곳에서 쏠 때 보너스 두 배. 반경 5 안의 아군 사수 사거리 +1' },
  rapid: { name: '속사', note: '공격 간격 -33%, 화살 피해 -10%' },
  volley: { name: '일제 사격 지휘', auto: 15, note: '15초마다 반경 6 안의 아군 사수들이 장수의 표적에 동시에 한 발씩 더 쏜다' },
  fireArrow: { name: '불화살', auto: 12, note: '12초마다 불화살: 맞은 적과 바로 옆의 적이 3초간 타고, 불이 곁의 적에게 한 번 더 옮겨붙는다' },
  burst: { name: '연사', auto: 20, note: '20초마다 5초 동안 쉬지 않고 쏜다 (간격 1/3)' },
  marksman: { name: '명사수', note: '장수와 반경 6 안의 아군 사수가 주술사와 궁수 망자를 먼저 노린다. 장수는 20% 확률로 두 배 피해' },
  bodkin: { name: '철촉 볼트', note: '갑옷을 모두 관통하고 방패도 무시한다' },
  quickLoad: { name: '빠른 장전', note: '장수와 반경 6 안의 아군 석궁병 장전 -20%' },
  pierceBolt: { name: '꿰뚫는 볼트', auto: 10, note: '10초마다 볼트가 표적 뒤의 적 하나까지 꿰뚫는다. 반경 6 안의 석궁병 볼트도 늘 뒤의 적을 60%로 꿰뚫는다' },
  pavise: { name: '큰 방패', note: '받는 화살 피해 -60%, 적이 붙으면 물러나며 쏜다. 제자리에서 이어 쏘면 피해 +50%' },
  sniper: { name: '장군 저격', auto: 10, note: '장군과 3티어 망자를 먼저 노리고, 10초마다 한 발에 다섯 배 피해' },
  xbowDrill: { name: '쇠뇌 교관', note: '반경 6 안의 석궁병 공격력이 석궁병 한 명당 8%씩 오른다 (최대 60%), 장전 -15%' },
};
/** The two skills a hero of each weapon chooses between at levels 2, 3 and 4. */
export const PERK_LEVELS = [2, 3, 4]; // a hero ends chapter 1 at about level 3 to 5: all three skills come within it
export const HERO_PERKS: Record<HeroKind, [Perk, Perk][]> = {
  heroSword: [['block', 'bash'], ['shieldDrill', 'taunt'], ['lastStand', 'guardian']],
  heroSpear: [['longHaft', 'skewer'], ['spearLine', 'riposte'], ['spearWall', 'thrust']],
  heroGreat: [['wideSweep', 'armorSplit'], ['whirl', 'momentum'], ['execute', 'unyielding']],
  heroBow: [['farShot', 'rapid'], ['volley', 'fireArrow'], ['burst', 'marksman']],
  heroXbow: [['bodkin', 'quickLoad'], ['pierceBolt', 'pavise'], ['sniper', 'xbowDrill']],
};

export const CAMPAIGN = {
  chapters: 1, // beat the last general of this chapter and the run is won (3 planned; only the first is built)
  armySize: 9, // soldiers; heroes come on top. A small band: every soldier counts
  startSoldiers: 2,
  startGold: 55, // enough for one hire at the first village
  rerolls: 3, // free re-draws of the starting hero and recruits
  // soldiers learn most from a kill, a little from any foe that falls near them, and survivors of a win learn some more
  xpPerKill: 10,
  xpNear: 0.5,
  nearRadius: 5,
  survivorXp: 20,
  goldWin: 45, // for clearing an island
  goldPerKill: 3,
  hireCost: 55,
};

/** Heroes level up from their own kills and from every island won. */
export const HERO_LEVEL = {
  xpPerKill: 8,
  winXp: 20,
  xpToNext: (level: number) => 40 * level, // about level 3 to 5 by the end of chapter 1
  perLevel: 0.08, // +8% health and damage per level above 1
  max: 10,
};

// ---------- relics: spoils that shape a build ----------
export type RelicTier = 1 | 2 | 3;
export type RelicId =
  | 'whetstone' | 'arrows' | 'strap' | 'spearhead' | 'crank' | 'feather' | 'horseshoe' | 'levy' | 'bell' | 'journal'
  | 'canteen' | 'boots' | 'marchMap' | 'shell' | 'cloak' | 'pitch' | 'javQuiver' | 'helm' | 'rope' | 'drum'
  | 'coastFlag' | 'clanShield' | 'hammer' | 'ram' | 'horn' | 'mail' | 'contract' | 'seal' | 'ledger' | 'bloodFlag'
  | 'royalBanner' | 'goldQuiver' | 'crownHelm' | 'wagon' | 'ballista';
/** fit: which soldiers it helps, so an elite's spoils can be sure to hold one for the army at hand (army.ts fits). */
export type RelicFit = 'melee' | 'ranged' | 'shield' | 'spear' | 'xbow' | 'forest' | 'mounted' | 'thrown' | 'hero' | null;
export const RELICS: Record<RelicId, { name: string; tier: RelicTier; note: string; cost?: string; fit: RelicFit }> = {
  whetstone: { tier: 1, name: '숫돌', note: '근접 병사 공격력 +8%', fit: 'melee' },
  arrows: { tier: 1, name: '화살 다발', note: '원거리 병사 공격 간격 -10%', fit: 'ranged' },
  strap: { tier: 1, name: '방패 가죽끈', note: '방패 든 병사가 받는 피해 -10%', fit: 'shield' },
  spearhead: { tier: 1, name: '새 창날', note: '창병 공격력 +12%', fit: 'spear' },
  crank: { tier: 1, name: '쇠뇌 감개', note: '석궁병 장전 -15%', fit: 'xbow' },
  feather: { tier: 1, name: '사냥꾼의 깃털', note: '숲 출신 병사 이동 +15%', fit: 'forest' },
  horseshoe: { tier: 1, name: '편자 꾸러미', note: '기병 돌격 피해 +30%', fit: 'mounted' },
  levy: { tier: 1, name: '징집 명부', note: '마을 고용 비용 -10', fit: null },
  bell: { tier: 1, name: '성당 종', note: '전투 승리 금 +10', fit: null },
  journal: { tier: 1, name: '노병의 일지', note: '병사가 얻는 경험치 +20%', fit: null },
  canteen: { tier: 1, name: '군용 수통', note: '근접 병사 체력 +10%', fit: 'melee' },
  boots: { tier: 1, name: '가죽 장화', note: '아군 모두 이동 +8%', fit: null },
  marchMap: { tier: 1, name: '행군 지도', note: '야영지 효과 +50%', fit: null },
  shell: { tier: 1, name: '순례자의 조가비', note: '갈림길에서 얻는 금·경험치 +30%', fit: null },
  cloak: { tier: 1, name: '장수의 망토', note: '장수 체력 +15%', fit: 'hero' },
  pitch: { tier: 1, name: '송진 항아리', note: '불이 2초 더 탄다', fit: null },
  javQuiver: { tier: 1, name: '가죽 투창 통', note: '투창·투척도끼 +1자루', fit: 'thrown' },
  helm: { tier: 1, name: '철 투구', note: '아군이 받는 화살 피해 -8%', fit: null },
  rope: { tier: 1, name: '매듭 밧줄', note: '기병이 비탈에서 느려지지 않는다', fit: 'mounted' },
  drum: { tier: 1, name: '군악대 북', note: '웨이브가 일어날 때 5초간 아군 이동 +30%', fit: null },
  coastFlag: { tier: 2, name: '해안 연대 군기', note: '대열을 이룬 창병 공격력 +25%', fit: 'spear' },
  clanShield: { tier: 2, name: '산악 씨족 방패 문장', note: '방패 든 병사가 받는 피해 -20%', fit: 'shield' },
  hammer: { tier: 2, name: '명장의 망치', note: '근접 병사의 공격이 갑옷을 25% 무시', fit: 'melee' },
  ram: { tier: 2, name: '파성추 쇠머리', note: '방패 든 망자에게 피해 +50%', fit: null },
  horn: { tier: 2, name: '망루 나팔', note: '높은 곳에서 쏘는 보너스(사거리·피해) 두 배', fit: 'ranged' },
  mail: { tier: 2, name: '무거운 사슬 갑옷', note: '근접 병사가 받는 피해 -20%', cost: '근접 병사 이동 -15%', fit: 'melee' },
  contract: { tier: 2, name: '용병 계약서', note: '전투마다 2티어 용병 하나가 함께 싸운다', cost: '전투마다 금 -15', fit: null },
  seal: { tier: 2, name: '기사단 인장', note: '장수 경험치 +40%', fit: 'hero' },
  ledger: { tier: 2, name: '몸값 장부', note: '정예 승리 금 +30. 포로를 못 데려오면 금 +60', fit: null },
  bloodFlag: { tier: 2, name: '피 묻은 깃발', note: '아군이 쓰러질 때마다 남은 아군 공격력 +10% (최대 +50%)', fit: null },
  royalBanner: { tier: 3, name: '왕의 군기', note: '대열의 피해 감소 30% → 45%, 대열 거리 두 배', fit: 'melee' },
  goldQuiver: { tier: 3, name: '궁수대장의 화살통', note: '원거리 병사가 25% 확률로 한 번에 두 발', fit: 'ranged' },
  crownHelm: { tier: 3, name: '정복자의 투구', note: '장수가 곧바로 2레벨 오르고, 장수 체력·공격력 +20%', fit: 'hero' },
  wagon: { tier: 3, name: '보급 마차', note: '부대 상한 +2명, 앞으로 들를 마을마다 지원자 +1명', fit: null },
  ballista: { tier: 3, name: '성벽 쇠뇌 부품', note: '석궁병의 볼트가 일직선의 적을 모두 꿰뚫는다 (뒤의 적은 70%)', fit: 'xbow' },
};
export const RELIC_LIST = Object.keys(RELICS) as RelicId[];
/** Where relics come from, and how likely each tier is (1, 2, 3). Tuned so a run finds about three, and a third-tier one about one run in four. */
export const RELIC_DROP = {
  battle: 0.4, battleTiers: [0.9, 0.1, 0], // a plain island won: now and then one, nearly always common
  eliteOffer: 3, eliteTiers: [0.5, 0.42, 0.08], eliteTiersLate: [0.3, 0.5, 0.2], lateRow: 8, // an elite: choose one of three, richer late in the chapter
  merchantWares: 2, merchantTiers: [0.6, 0.35, 0.05], price: [0, 50, 90, 160],
  ruinsTiers: [0.7, 0.3, 0], ruinsGold: 50,
  contractGold: 15, ledgerGold: 30, ledgerNoRoom: 60, bellGold: 10, levyOff: 10,
};
