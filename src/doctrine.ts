// 교리: a way of war the army follows by what it is made of. Every open doctrine is on by default: it counts the soldiers sent
// into the fight that fit it, whatever squad they stand in (직군: what they do; 부족: whose they are), and grows by three steps at
// 3·6·9 of them (부족 4·7·10), on those soldiers alone. The third step, the rule-changing one, wants the doctrine 각성 (awakened, from
// a boss's spoils). The effects are numbers the battle reads at its usual places (see battle.ts).
import { type RelicId, UNITS, PROMOTIONS, isHouse, type UnitKind, type Origin } from './data.ts';
import { hasSkill } from './skills.ts';

export type DoctrineId = 'shieldWall' | 'spearForest' | 'arrowRain' | 'boltLine' | 'javelinStorm' | 'cavalryCharge' | 'ringShot' | 'raidBand'
  | 'coastLine' | 'mountainBlood' | 'forestShade' | 'marshGrip' | 'sandWind'
  | 'maceMarch' | 'greatBlades' | 'axeBand' | 'veteranPath' | 'recruitDrill' | 'exileNobles' | 'unionBanner' | 'fallenOath' | 'heroStandard' | 'fewElite';

/** What a step does, on the soldiers it counts and no one else. Fractions: dmg 0.2 is +20%. */
export interface DoctrineFx {
  dmg?: number; rangedDmg?: number; throwDmg?: number; /* 투척 피해: 투척만 (근접·원거리 보정은 투척에 안 붙는다) */ shieldDmg?: number; chargeDmg?: number; vsMounted?: number; lowHpDmg?: number; slowedDmg?: number;
  taken?: number; formTaken?: number; arrowTaken?: number; thorns?: number;
  cd?: number; range?: number; speed?: number; hp?: number; def?: number; eva?: number; ammo?: number; pierce?: number;
  saveThrow?: number; // 투창 세례: the chance a throw costs no weapon
  anchor?: true; mudFree?: true; extraShot?: number; boltPierce?: number; boltCut?: number; spearPierce?: number; hitStun?: number;
  braceStun?: number; chargeStun?: number; runMul?: number; hold?: number; slowHit?: number;
  shatter?: number; // 도끼 부대: this many blows on one shield bearer break its shield (SHATTER)
  stunMul?: number; stunnedDmg?: number; stunSpread?: number; // 철퇴 행진: longer staggers, harder on the staggered, a stagger passed on
  sweep?: number; cleaveReset?: number; // 양손 대열: a wider swing; this many caught at once and the next blow comes at once
  killHeal?: number; oathStrike?: number; // 노병의 길: a kill mends; 망명 귀족: a kill and the next blow lands this many times over
  xp?: number; recruitCut?: number; freePromote?: true; // 신병 훈련: what the fight teaches, the cheaper first step, one made ready
  kinFirst?: true; avenge?: number; heroCd?: number; perEmpty?: number; crowdCut?: number; // 연합의 깃발, 전사자의 맹세, 장수의 기치, 소수 정예
  arrows?: number; moveShotDmg?: number; firstDouble?: true; sabreTaken?: number; sabreKillArrow?: number; // 돌며 쏘기 (궁기병)
  grant?: RelicId[]; // 유물 재분류: the relic effects its awakening (third step) gives its soldiers
  flankDmg?: number; // 습격대: a blow landed on a side or the back
  killRush?: { t: number; cd: number; speed: number }; opening?: { t: number; mul: number; rest: number }; // 모래바람: each soldier's first t seconds of a fight, again after rest seconds without striking
}

/** What a doctrine counts, beyond its own soldiers among those sent in: the run and the field it is sent onto. */
export interface DoctrineCtx { lost?: number; merit?: number; empty?: number }
export interface Doctrine {
  name: string; group: 'role' | 'people' | 'special'; who: string; origin?: Origin;
  /** Not a head count of its own soldiers: the peoples among those sent, the fallen of the run, the heroes' 공훈, the empty places.
   *  Its effect is then on everyone sent in (the heroes alone, for 공훈). */
  measure?: 'origins' | 'lost' | 'merit' | 'empty';
  unit?: string; // the word after its count ('명' when none)
  counts: (k: UnitKind) => boolean;
  at?: readonly number[]; // its own step counts (부족), else DOCTRINE.at
  steps: [string, DoctrineFx][]; // at DOCTRINE.at[i] soldiers: the line told, the whole effect at that step
}

export const DOCTRINE = {
  at: [3, 6, 9] as const, // 직군: what they do, counted over all sent in
  peopleAt: [4, 7, 10] as const, // 부족: easier to gather (hire one people), so a man more each
};
/** 도끼 부대: a broken shield. Never a general's; once broken it is gone for the fight, with all it guarded. */
export const SHATTER = { stun: 1, taken: 0.3 };
/** 전사자의 맹세: the most its 복수 adds. 소수 정예: 일당백's most. 철퇴 행진: how near the next foe stands to take the stagger.
 *  연합의 깃발: how many of a people make it count. */
export const DOC_RULE = { avengeMax: 0.3, crowdMax: 0.4, spreadReach: 1.3, unionEach: 2 };

/** 병종 역할: every kind does one thing, and one role doctrine counts it. Its first trait in this order decides it
 *  (a spear behind a shield is a spear, a thrower with a shield a thrower), so no soldier is two roles' and each role reads plainly. */
export type Role = 'horseArcher' | 'cavalry' | 'xbow' | 'throw' | 'bow' | 'spear' | 'mace' | 'blades' | 'axe' | 'shield' | 'raid';
export const ROLE_NAME: Record<Role, string> = { horseArcher: '궁기병', cavalry: '돌격 기병', xbow: '쇠뇌병', throw: '투척병', bow: '궁병', spear: '창병', mace: '철퇴병', blades: '양손 무기병', axe: '도끼병', shield: '방패병', raid: '습격병' };
/** With no other trait: armour this heavy stands in the shield line; a flanker, a runner-in, a rider, the nimble and the quick
 *  (this evasive, or striking this often) raid. What is left is a plain trunk soldier, the step before a role. */
export const HEAVY_DEF = 5;
/** The role doctrine of each role. */
export const ROLE_DOCTRINE: Record<Role, string> = { horseArcher: '돌며 쏘기', cavalry: '기병 돌격', xbow: '쇠뇌 진지', throw: '투창 세례', bow: '화살비', spear: '창숲', mace: '철퇴 행진', blades: '양손 대열', axe: '도끼 부대', shield: '방패벽', raid: '습격대' };
export const RAID = { eva: 15, cd: 0.95 };
const roleMemo = new Map<UnitKind, Role | null>();
export function roleOf(k: UnitKind): Role | null {
  if (roleMemo.has(k)) return roleMemo.get(k)!;
  const s = UNITS[k];
  const r: Role | null = s.quiver !== undefined ? 'horseArcher'
    : s.mounted && s.charge ? 'cavalry'
    : hasSkill(k, 'xbow') ? 'xbow'
    : s.ammo !== undefined ? 'throw'
    : s.ranged ? 'bow'
    : s.antiCharge ? 'spear'
    : s.stunHit ? 'mace'
    : s.cleave ? 'blades'
    : s.shieldBreak ? 'axe'
    : s.shield !== undefined || (s.def ?? 0) >= HEAVY_DEF ? 'shield'
    : (s.tier ?? 1) >= 2 && (s.flank || s.charge || s.mounted || (s.eva ?? 0) >= RAID.eva || s.cooldown <= RAID.cd) ? 'raid' : null; // a 징집병 is not a raider for being light on its feet
  roleMemo.set(k, r); return r;
}
const role = (r: Role) => (k: UnitKind) => roleOf(k) === r;
const of = (o: Origin) => (k: UnitKind) => UNITS[k].origin === o;
/** 4단계 병종: a soldier of the army at the top of a four-step line (a line that ends at its third step does not count). */
export const lineEnd = (k: UnitKind) => !!UNITS[k].origin && UNITS[k].tier === 4;
const anyone = () => true;

export const DOCTRINES: Record<DoctrineId, Doctrine> = {
  // ---- 직군 ----
  shieldWall: { name: '방패벽', group: 'role', who: '방패·중갑 병사', counts: role('shield'), steps: [
    ['받는 피해 −15%, 받는 화살 피해 −15%', { taken: -0.15, arrowTaken: -0.15 }],
    ['받는 피해 −10%, 받는 화살 피해 −10%, 밀려나지 않음', { taken: -0.25, anchor: true, arrowTaken: -0.25 }],
    ['받는 피해 −10%, 받는 화살 피해 −5%, 체력 +30%, 근접 피해 25% 되돌림', { taken: -0.35, anchor: true, arrowTaken: -0.3, hp: 0.3, thorns: 0.25 }],
  ] },
  spearForest: { name: '창숲', group: 'role', who: '돌격 저지 병사', counts: role('spear'), steps: [
    ['창병 공격력 +20%', { dmg: 0.2 }],
    ['창병 공격력 +15%, 기병에게 +50%, 돌격을 막으면 1초 더 기절', { dmg: 0.35, vsMounted: 0.5, braceStun: 1 }],
    ['기병에게 +10%, 돌격 저지 기절 +0.5초, 공격 간격 −10%, 찌르기가 바로 뒤 적까지 관통(피해 50%)', { dmg: 0.35, vsMounted: 0.6, braceStun: 1.5, cd: -0.1, spearPierce: 0.5 }],
  ] },
  arrowRain: { name: '화살비', group: 'role', who: '활 병사', counts: role('bow'), steps: [
    ['공격 간격 −15%', { cd: -0.15 }],
    ['공격 간격 −5%, 사거리 +1.5, 피해 +20%', { cd: -0.2, range: 1.5, rangedDmg: 0.2 }],
    ['공격 간격 −5%, 사거리 +0.5, 피해 +10%, 40% 확률로 한 발 더', { cd: -0.25, range: 2, rangedDmg: 0.3, extraShot: 0.4 }],
  ] },
  boltLine: { name: '쇠뇌 진지', group: 'role', who: '쇠뇌 병사', counts: role('xbow'), steps: [
    ['장전 −20%', { cd: -0.2 }],
    ['피해 +25%, 사거리 +1', { cd: -0.2, rangedDmg: 0.25, range: 1 }],
    ['사거리 +0.5, 볼트가 바로 뒤 적까지 관통(피해 50%)', { cd: -0.2, rangedDmg: 0.25, range: 1.5, boltPierce: 2, boltCut: 0.5 }],
  ] },
  javelinStorm: { name: '투창 세례', group: 'role', who: '투척 병사', counts: role('throw'), steps: [
    ['던질 무기 +1, 투척 피해 +15%', { ammo: 1, throwDmg: 0.15 }],
    ['던질 무기 +1, 투척 피해 +20%', { ammo: 2, throwDmg: 0.35 }],
    ['던질 무기 +1, 투척 피해 +15%, 던질 때마다 30% 확률로 무기가 줄지 않음', { ammo: 3, throwDmg: 0.5, saveThrow: 0.3 }],
  ] },
  // 돌격 능력이 있는 기병만: 궁기병·칼 든 기병은 돌격 타격이 없다
  cavalryCharge: { name: '기병 돌격', group: 'role', who: '돌격 기병', counts: role('cavalry'), steps: [
    ['돌격 피해 +40%, 이동 +10%', { chargeDmg: 0.4, speed: 0.1 }],
    ['돌격 피해 +40%, 이동 +5%, 돌격에 맞은 적 주변 1초 기절', { chargeDmg: 0.8, speed: 0.15, chargeStun: 1 }],
    ['돌격 피해 +10%, 이동 +5%, 돌격 기절 +0.2초, 연달아 재돌격, 체력 +15%', { chargeDmg: 0.9, speed: 0.2, chargeStun: 1.2, runMul: 2, hp: 0.15 }],
  ] },
  ringShot: { name: '돌며 쏘기', group: 'role', who: '궁기병', counts: role('horseArcher'), steps: [
    ['화살 +3, 이동 +10%', { arrows: 3, speed: 0.1 }],
    ['움직이면서 쏜 화살 피해 +10%, 칼을 든 동안 받는 근접 피해 −20%', { arrows: 3, speed: 0.1, moveShotDmg: 0.1, sabreTaken: 0.2 }],
    ['전투마다 첫 사격은 화살 두 발, 칼로 적을 쓰러뜨리면 화살 1발 회복', { arrows: 3, speed: 0.1, moveShotDmg: 0.1, sabreTaken: 0.2, firstDouble: true, sabreKillArrow: 1 }],
  ] },
  raidBand: { name: '습격대', group: 'role', who: '습격병', counts: role('raid'), steps: [
    ['회피 +5, 이동 +10%', { eva: 5, speed: 0.1 }],
    ['회피 +5, 이동 +10%, 측면·후방 공격 피해 +20%', { eva: 5, speed: 0.1, flankDmg: 0.2 }],
    ['회피 +10, 이동 +15%, 측면·후방 공격 피해 +35%', { eva: 10, speed: 0.15, flankDmg: 0.35 }],
  ] },
  maceMarch: { name: '철퇴 행진', group: 'role', who: '기절 공격 병사', counts: role('mace'), steps: [
    ['기절 시간 +30%', { stunMul: 0.3 }],
    ['방패 든 적에게 피해 +30%', { stunMul: 0.3, shieldDmg: 0.3 }],
    ['기절한 적에게 피해 +60%, 기절이 바로 옆 적에게 0.5초 번짐', { stunMul: 0.3, shieldDmg: 0.3, stunnedDmg: 0.6, stunSpread: 0.5 }],
  ] },
  greatBlades: { name: '양손 대열', group: 'role', who: '양손 무기 병사', counts: role('blades'), steps: [
    ['공격 +15%', { dmg: 0.15 }],
    ['휘두르는 범위 +25%, 방어 관통 +30%', { dmg: 0.15, sweep: 0.25, pierce: 0.3 }],
    ['공격 +5%, 한 번에 적 3명 이상 맞히면 다음 공격이 바로 나감', { dmg: 0.2, sweep: 0.25, pierce: 0.3, cleaveReset: 3 }],
  ] },
  axeBand: { name: '도끼 부대', group: 'role', who: '방패 깨기 병사', counts: role('axe'), steps: [
    ['방패 든 적에게 피해 +25%', { shieldDmg: 0.25 }],
    ['방패 든 적에게 피해 +15%, 공격 간격 −10%', { shieldDmg: 0.4, cd: -0.1 }],
    ['같은 적을 3번 맞히면 방패가 깨짐: 1초 경직, 그 뒤 받는 피해 +30%', { shieldDmg: 0.4, cd: -0.1, shatter: 3 }],
  ] },
  veteranPath: { name: '노병의 길', group: 'role', who: '4단계 병종 병사', counts: lineEnd, steps: [ // 4단계 alone: late in a run most of the host is, so its effects stay modest
    ['체력 +10%', { hp: 0.1 }],
    ['받는 피해 −10%, 공격 +10%', { hp: 0.1, taken: -0.1, dmg: 0.1 }],
    ['적을 쓰러뜨릴 때마다 자기 체력 6% 회복', { hp: 0.1, taken: -0.1, dmg: 0.1, killHeal: 0.06 }],
  ] },
  recruitDrill: { name: '신병 훈련', group: 'role', who: '2단계 이하 병사', counts: (k) => !!UNITS[k].origin && (UNITS[k].tier ?? 1) <= 2, steps: [
    ['경험치 +30%', { xp: 0.3 }],
    ['경험치 +20%, 다음 전투까지 2단계 이하 병사 승급 비용 −25%', { xp: 0.5, recruitCut: 0.25 }],
    ['전투가 끝나면 2단계 이하 병사 1명의 경험치가 승급 기준까지 참', { xp: 0.5, recruitCut: 0.25, freePromote: true }],
  ] },
  // ---- 부족 ----
  coastLine: { name: '해안 연대', group: 'people', origin: 'coast', at: DOCTRINE.peopleAt, who: '해안 도시 병사', counts: of('coast'), steps: [
    ['방어 +2', { def: 2 }],
    ['방어 +2, 원거리 공격 피해 +20%', { def: 4, rangedDmg: 0.2 }],
    ['방어 +1, 원거리 공격 피해 +10%, 방진·돌파 대형(자유 제외) 중 받는 피해 −30%', { def: 5, rangedDmg: 0.3, formTaken: -0.3 }],
  ] },
  mountainBlood: { name: '산의 피', group: 'people', origin: 'mountain', at: DOCTRINE.peopleAt, who: '산악 부족 병사', counts: of('mountain'), steps: [
    ['체력 +20%', { hp: 0.2 }],
    ['체력 +15%, 받는 피해 −10%, 체력 절반 이하에서 공격 +50%', { hp: 0.35, taken: -0.1, lowHpDmg: 0.5 }],
    ['공격 +10%, 전투마다 한 번 쓰러지지 않고 체력 40%로 버팀', { hp: 0.35, taken: -0.1, dmg: 0.1, lowHpDmg: 0.5, hold: 0.4 }],
  ] },
  forestShade: { name: '숲의 그림자', group: 'people', origin: 'forest', at: DOCTRINE.peopleAt, who: '숲 민족 병사', counts: of('forest'), steps: [
    ['이동 +12%, 회피 +8', { speed: 0.12, eva: 8 }],
    ['이동 +6%, 회피 +7, 공격 +15%', { speed: 0.18, eva: 15, dmg: 0.15 }],
    ['이동 +2%, 공격 +5%, 적을 쓰러뜨리면 4초간 공격·이동 가속', { speed: 0.2, eva: 15, dmg: 0.2, killRush: { t: 4, cd: 0.7, speed: 1.3 } }],
  ] },
  marshGrip: { name: '늪의 끈기', group: 'people', origin: 'wetland', at: DOCTRINE.peopleAt, who: '습지 주민 병사', counts: of('wetland'), steps: [
    ['진흙·물에서 느려지지 않음, 방어 관통 +20%', { mudFree: true, pierce: 0.2 }],
    ['방어 관통 +20%, 공격 +15%', { mudFree: true, pierce: 0.4, dmg: 0.15 }],
    ['방어 관통 +20%, 공격 +10%, 맞은 적 둔화, 둔화된 적에게 피해 +50%', { mudFree: true, pierce: 0.6, dmg: 0.25, slowHit: 2, slowedDmg: 0.5 }],
  ] },
  sandWind: { name: '모래바람', group: 'people', origin: 'nomad', at: DOCTRINE.peopleAt, who: '사막 유목민 병사', counts: of('nomad'), steps: [
    ['사거리 +0.5, 이동 +8%', { range: 0.5, speed: 0.08 }],
    ['이동 +2%, 피해 +25%', { range: 0.5, speed: 0.1, dmg: 0.25 }],
    ['사거리 +0.5, 이동 +2%, 피해 +10%, 맞붙을 때마다 첫 10초 피해 2배(8초 쉬면 다시 충전)', { range: 1, speed: 0.12, dmg: 0.35, opening: { t: 10, mul: 2, rest: 8 } }],
  ] },
  exileNobles: { name: '망명 귀족', group: 'people', who: '가문 병사', counts: (k) => isHouse(UNITS[k].origin), steps: [
    ['방어 +2', { def: 2 }],
    ['공격 +20%, 체력 +15%', { def: 2, dmg: 0.2, hp: 0.15 }],
    ['맹세의 일격: 적을 쓰러뜨리면 다음 공격 피해 2배', { def: 2, dmg: 0.2, hp: 0.15, oathStrike: 2 }],
  ] },
  // ---- 특수: counted by something other than its own soldiers ----
  unionBanner: { name: '연합의 깃발', group: 'special', who: '2명 이상 출전한 출신', unit: '종', measure: 'origins', at: [2, 3, 4], counts: anyone, steps: [
    ['출전 병사 공격 +5%, 받는 피해 −5%', { dmg: 0.05, taken: -0.05 }],
    ['출전 병사 공격 +7%, 받는 피해 −7%', { dmg: 0.12, taken: -0.12 }],
    ['각 병사가 자기 출신 부족 교리 1단계 효과도 받음', { dmg: 0.12, taken: -0.12, kinFirst: true }],
  ] },
  fallenOath: { name: '전사자의 맹세', group: 'special', who: '이번 원정 전사자', measure: 'lost', counts: anyone, steps: [
    ['출전 병사 공격 +10%', { dmg: 0.1 }],
    ['출전 병사 공격 +10%, 체력 +10%', { dmg: 0.2, hp: 0.1 }],
    ['복수의 맹세: 이 전투에서 아군이 쓰러질 때마다 공격 +6% (최대 +30%)', { dmg: 0.2, hp: 0.1, avenge: 0.06 }],
  ] },
  heroStandard: { name: '장수의 기치', group: 'special', who: '출전 장수 공훈 합', unit: '', measure: 'merit', at: [2, 3, 4], counts: anyone, steps: [
    ['장수 체력 +20%', { hp: 0.2 }],
    ['장수 공격 +20%, 기술 대기시간 −15%', { hp: 0.2, dmg: 0.2, heroCd: -0.15 }],
    ['기술 대기시간 −15%, 전투마다 한 번 쓰러질 피해를 버팀', { hp: 0.2, dmg: 0.2, heroCd: -0.3, hold: 0.2 }],
  ] },
  fewElite: { name: '소수 정예', group: 'special', who: '출전 정원의 빈 자리', unit: '자리', measure: 'empty', at: [2, 3, 4], counts: anyone, steps: [
    ['출전 병사 체력 +20%, 공격 +10%', { hp: 0.2, dmg: 0.1 }],
    ['출전 병사 체력 +10%, 공격 +15%', { hp: 0.3, dmg: 0.25 }],
    ['빈 자리 1개당 공격·체력 +5% 추가, 일당백: 붙어 있는 적 1명당 받는 피해 −8% (최대 −40%)', { hp: 0.3, dmg: 0.25, perEmpty: 0.05, crowdCut: 0.08 }],
  ] },
};
/** Taken out of the doctrines (2026-12-29): 전사자의 맹세 goes to a relic, 장수의 기치 to the heroes as 부대장. Kept for old saves. */
export const RETIRED_DOCTRINES: DoctrineId[] = ['fallenOath', 'heroStandard'];
/** Doctrines folded into another: an old save's word for it reads as the one it became (초원의 기수 → 돌며 쏘기). */
const MERGED_DOCTRINES: Record<string, DoctrineId> = { steppeRider: 'ringShot' };
/** A list from a save, in today's doctrines: the folded ones renamed, none twice, none unknown. */
export const mendDoctrines = (list: readonly string[]): DoctrineId[] => [...new Set(list.map((d) => MERGED_DOCTRINES[d] ?? d))].filter((d): d is DoctrineId => d in DOCTRINES);
export const DOCTRINE_LIST = (Object.keys(DOCTRINES) as DoctrineId[]).filter((d) => !RETIRED_DOCTRINES.includes(d));
/** Tests that weigh other numbers turn the doctrines off (they are on in every fight by default). */
export const DOCTRINE_TEST = { off: false };

/** 교리 묶음: chosen at the start of a run, the role doctrines it knows (each boss may add one more). The people's doctrines
 *  (출신 교리) are not in them: those follow the peoples picked before the voyage and are always known. */
export type BundleId = 'line' | 'strike' | 'volley' | 'crush' | 'veteran' | 'union';
export const DOCTRINE_BUNDLES: Record<BundleId, { name: string; note: string; docs: DoctrineId[] }> = {
  line: { name: '굳건한 전열', note: '방패와 창으로 버티고 쇠뇌로 친다', docs: ['shieldWall', 'spearForest', 'boltLine'] },
  strike: { name: '기동 타격', note: '기병이 들이치고 궁기병과 습격병이 휘젓는다', docs: ['cavalryCharge', 'ringShot', 'raidBand'] },
  volley: { name: '화살비 진지', note: '활과 투창으로 다가오기 전에 줄인다', docs: ['arrowRain', 'javelinStorm', 'boltLine'] },
  // 해금 묶음: offered once every doctrine in it is opened by its deed
  crush: { name: '분쇄 돌격', note: '철퇴와 도끼로 방패째 부순다', docs: ['maceMarch', 'axeBand', 'greatBlades'] },
  veteran: { name: '노병과 신병', note: '적은 수로 키우고 오래 살린다', docs: ['veteranPath', 'recruitDrill', 'fewElite'] },
  union: { name: '연합군', note: '여러 출신을 섞어 한 깃발 아래 싸운다', docs: ['unionBanner', 'exileNobles', 'shieldWall'] },
};
/** 유물 재분류 (0.309.0): what were a soldier kind's relics are its doctrine's awakening now: the third step gives them, to its soldiers. */
export const DOC_GRANTS: Partial<Record<DoctrineId, [RelicId, string][]>> = {
  cavalryCharge: [['horseshoe', '돌격한 기병 곁 보병 이동 +25%']],
  arrowRain: [['royalBow', '멈춰 쏘면 피해 +25%'], ['pitch', '10% 불화살']],
  ringShot: [['steppeBanner', '근접 공격받으면 2초간 이동 +35%'], ['khanBow', '20% 확률로 적 둔화'], ['lastArrows', '마지막 화살 3발 피해 2배']],
  shieldWall: [['helm', '맞은 화살 피해 30% 되돌림'], ['gateShield', '체력 절반 아래 받는 피해 −35%']],
  spearForest: [['spearOrder', '돌격을 막으면 5초간 받는 피해 −30%'], ['whitePikes', '곁의 아군 공격 +20%']],
  javelinStorm: [['throwBelt', '다 던지면 한 번 2개 다시 얻음'], ['sandDrum', '다 던진 뒤 이동·근접 +20%']],
  boltLine: [['siegeXbow', '맞은 적이 3초간 받는 피해 +20%']],
  maceMarch: [['hammer', '기절한 적에게 근접 피해 +30%']],
  greatBlades: [['battleSheath', '근접 처치 후 3초간 공격 간격 −25%']],
};
for (const [d, gs] of Object.entries(DOC_GRANTS) as [DoctrineId, [RelicId, string][]][]) {
  const s = DOCTRINES[d].steps[2];
  s[1] = { ...s[1], grant: gs.map(([r]) => r) };
  s[0] = `${s[0]}, ${gs.map(([, line]) => line).join(', ')}`;
}
export const BUNDLE_LIST = Object.keys(DOCTRINE_BUNDLES) as BundleId[];
/** Every bundle a player may be offered: the three first ones, and each whose doctrines are all opened. */
export const bundlesOpen = () => BUNDLE_LIST.filter((b) => DOCTRINE_BUNDLES[b].docs.every((d) => isOpen(d)));
/** How well a bundle suits a start: its doctrines counted over the kinds the start can reach (the soldiers and what they promote to;
 *  a starting 징집병 counts for nothing yet, its line does). Each kind counted once. */
export function bundleFit(b: BundleId, reach: readonly UnitKind[]) {
  const ks = [...new Set(reach)];
  return DOCTRINE_BUNDLES[b].docs.reduce((n, d) => n + doctrineCount(d, ks), 0);
}
/** The three bundles of a run: all if three or fewer are open; else the best-suited one and two by chance. */
export function bundleOffer(reach: readonly UnitKind[], roll: () => number, open = bundlesOpen()): BundleId[] {
  if (open.length <= 3) return [...open];
  const best = [...open].sort((a, b) => bundleFit(b, reach) - bundleFit(a, reach) || BUNDLE_LIST.indexOf(a) - BUNDLE_LIST.indexOf(b))[0];
  const rest = open.filter((b) => b !== best), out = [best];
  while (out.length < 3) out.push(rest.splice(Math.floor(roll() * rest.length), 1)[0]);
  return out.sort((a, b) => BUNDLE_LIST.indexOf(a) - BUNDLE_LIST.indexOf(b));
}
/** 출신 교리: a people's own, known in every run. */
export const peopleDoctrine = (d: DoctrineId) => DOCTRINES[d].group === 'people' && !!DOCTRINES[d].origin;
/** The doctrines a run knows: the people's, those of its bundle and those its bosses added (set), the awakened; no set
 *  (a save from before the bundles): every one open. */
export const runDoctrines = (set: readonly DoctrineId[] | undefined, open: readonly DoctrineId[], awake: readonly DoctrineId[] = []) =>
  set ? DOCTRINE_LIST.filter((d) => (peopleDoctrine(d) && open.includes(d)) || set.includes(d) || awake.includes(d)) : DOCTRINE_LIST.filter((d) => open.includes(d) || awake.includes(d));
/** 상호 엄호: with two such doctrines on, their soldiers cover one another while they stand this near, whatever squad each is of. */
export const COVER = { reach: 3, cut: 0.35 } as const;
export function coverPairs(ids: DoctrineId[]) {
  const roles = (['shieldWall','spearForest','arrowRain','boltLine'] as const).filter(id => ids.includes(id));
  return roles.length >= 2 && (roles.includes('spearForest') || roles.includes('shieldWall')) ? roles : [];
}
/** A doctrine at work in the army sent in: its step, how many it counted, and whether its third step waits on 각성. */
export interface ActiveDoc { id: DoctrineId; tier: number; n: number; capped?: boolean }
/** Of the open doctrines, those the soldiers sent in turn on, all squads counted together, each at its step; the third only once awakened. */
export function activeDoctrines(kinds: UnitKind[], open: readonly DoctrineId[], awake: readonly DoctrineId[], ctx: DoctrineCtx = {}): ActiveDoc[] {
  if (!kinds.length) return [];
  const out: ActiveDoc[] = [];
  for (const id of open) {
    if (RETIRED_DOCTRINES.includes(id)) continue;
    const n = doctrineCount(id, kinds, ctx), t = doctrineTier(n, id);
    if (!t) continue;
    const tier = awake.includes(id) ? t : Math.min(2, t);
    out.push({ id, tier, n, ...(t > tier ? { capped: true } : {}) });
  }
  return out;
}
/** The later catalog: each opened by its deed (deeds.ts), for every run after. */
export const LOCKED_DOCTRINES: DoctrineId[] = ['maceMarch', 'greatBlades', 'axeBand', 'veteranPath', 'recruitDrill', 'exileNobles', 'unionBanner', 'fallenOath', 'heroStandard', 'fewElite'];
/** Open from the first run. */
export const BASE_DOCTRINES: DoctrineId[] = DOCTRINE_LIST.filter((d) => !LOCKED_DOCTRINES.includes(d));
const opened = new Set<DoctrineId>();
/** A deed done (read from the player's records at start, or just now): its doctrine is offered from then on. */
export const openDoctrine = (id: DoctrineId) => { opened.add(id); };
export const isOpen = (id: DoctrineId) => !LOCKED_DOCTRINES.includes(id) || opened.has(id);
export const openDoctrines = () => DOCTRINE_LIST.filter(isOpen);

/** The step reached by this many of its soldiers (0: none yet). */
export const stepsAt = (id: DoctrineId) => DOCTRINES[id].at ?? DOCTRINE.at;
export const doctrineTier = (n: number, id?: DoctrineId) => (id ? stepsAt(id) : DOCTRINE.at).filter((x) => n >= x).length;
/** Of these kinds (the soldiers sent into a fight), how many a doctrine counts; or what it measures instead. */
export function doctrineCount(id: DoctrineId, kinds: UnitKind[], ctx: DoctrineCtx = {}) {
  switch (DOCTRINES[id].measure) {
    case 'origins': { // 연합의 깃발: a people counts once this many of it are sent
      const by = new Map<Origin, number>();
      for (const k of kinds) { const o = UNITS[k].origin; if (o) by.set(o, (by.get(o) ?? 0) + 1); }
      return [...by.values()].filter((n) => n >= DOC_RULE.unionEach).length;
    }
    case 'lost': return ctx.lost ?? 0;
    case 'merit': return ctx.merit ?? 0;
    case 'empty': return Math.max(0, ctx.empty ?? 0);
    default: return kinds.filter((k) => DOCTRINES[id].counts(k)).length;
  }
}
/** How near to whole: the share of the last step's count already there. */
export const doctrineNear = (id: DoctrineId, kinds: UnitKind[], ctx: DoctrineCtx = {}) => Math.min(1, doctrineCount(id, kinds, ctx) / stepsAt(id)[stepsAt(id).length - 1]);
/** The word after a doctrine's count: 명, 종, 자리. */
export const countUnit = (id: DoctrineId) => DOCTRINES[id].unit ?? '명';

/** A boss's two doctrines: the one this muster is nearest to completing, and one drawn from the rest (none of those held). */
export function doctrineOffer(kinds: UnitKind[], held: DoctrineId[], open: DoctrineId[], roll: () => number, ctx: DoctrineCtx = {}): DoctrineId[] {
  const pool = open.filter((d) => !held.includes(d));
  if (!pool.length) return [];
  const best = [...pool].sort((a, b) => doctrineNear(b, kinds, ctx) - doctrineNear(a, kinds, ctx) || a.localeCompare(b))[0];
  const rest = pool.filter((d) => d !== best), out = [best];
  while (rest.length && out.length < 3) out.push(rest.splice(Math.floor(roll() * rest.length), 1)[0]); // the fitting one and two by chance
  return out;
}

const MUL = new Set(['dmg', 'rangedDmg', 'throwDmg', 'shieldDmg', 'stunMul', 'stunnedDmg', 'sweep', 'xp', 'heroCd', 'chargeDmg', 'vsMounted', 'lowHpDmg', 'slowedDmg', 'taken', 'formTaken', 'arrowTaken', 'cd', 'speed', 'hp']);
const CHANCE = new Set(['pierce', 'extraShot', 'thorns']); // shares of one: 1 − (1 − a)(1 − b)
const FLAT = new Set(['def', 'eva', 'range', 'ammo']); // plain amounts, added
/** Two or three steps on one soldier, all at work: the percents multiplied ((1 + a)(1 + b) − 1, so the cuts close in on nothing more
 *  slowly than added), the chances joined, the plain amounts added, the times and counts the longest; every rule kept. */
export function mergeFx(list: DoctrineFx[]): DoctrineFx {
  const out: Record<string, unknown> = {};
  for (const f of list) for (const [k, v] of Object.entries(f)) {
    const was = out[k];
    if (Array.isArray(v)) { out[k] = [...((was as unknown[]) ?? []), ...v]; continue; }
    if (typeof v !== 'number') { if (v === true) out[k] = true; else if (!was) out[k] = v; continue; }
    const w = was as number | undefined;
    out[k] = w === undefined ? v : MUL.has(k) ? (1 + w) * (1 + v) - 1 : CHANCE.has(k) ? 1 - (1 - w) * (1 - v) : FLAT.has(k) ? w + v : k === 'runMul' ? w * v : Math.max(w, v);
  }
  const m = out as DoctrineFx;
  if (m.taken !== undefined) m.taken = Math.max(-0.6, m.taken);
  return m;
}
