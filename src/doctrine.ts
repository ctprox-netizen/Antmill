// 교리: a way of war the army follows, taken from a chapter boss's spoils in place of a relic. It counts the soldiers sent into
// the fight that fit it (직군: what they do; 부족: whose they are) and grows by three steps at 3·6·9 of them; the ninth is the
// rule-changing one. One held at a time. The effects are numbers the battle reads at its usual places (see battle.ts).
import { UNITS, type UnitKind, type Origin } from './data.ts';
import { hasSkill } from './skills.ts';

export type DoctrineId = 'shieldWall' | 'spearForest' | 'arrowRain' | 'boltLine' | 'javelinStorm' | 'cavalryCharge' | 'axeBand'
  | 'coastLine' | 'mountainBlood' | 'forestShade' | 'marshGrip' | 'sandWind';

/** What a step does, on the soldiers it counts and no one else. Fractions: dmg 0.2 is +20%. */
export interface DoctrineFx {
  dmg?: number; rangedDmg?: number; shieldDmg?: number; chargeDmg?: number; vsMounted?: number; lowHpDmg?: number; slowedDmg?: number;
  taken?: number; formTaken?: number; arrowTaken?: number; thorns?: number;
  cd?: number; range?: number; speed?: number; hp?: number; def?: number; eva?: number; ammo?: number; pierce?: number;
  anchor?: true; mudFree?: true; extraShot?: number; boltPierce?: number; boltCut?: number; spearPierce?: number; hitStun?: number;
  braceStun?: number; chargeStun?: number; runMul?: number; hold?: number; slowHit?: number;
  shatter?: number; // 도끼 부대: this many blows on one shield bearer break its shield (SHATTER)
  killRush?: { t: number; cd: number; speed: number }; opening?: { t: number; mul: number };
}

export interface Doctrine {
  name: string; group: 'role' | 'people'; who: string; origin?: Origin;
  counts: (k: UnitKind) => boolean;
  at?: readonly number[]; // its own step counts (부족), else DOCTRINE.at
  steps: [string, DoctrineFx][]; // at DOCTRINE.at[i] soldiers: the line told, the whole effect at that step
}

export const DOCTRINE = {
  at: [3, 6, 9] as const, // 직군: what they do
  peopleAt: [4, 7, 10] as const, // 부족: easier to gather (hire one people), so a step further each
};
/** 도끼 부대: a broken shield. Never a general's; once broken it is gone for the fight, with all it guarded. */
export const SHATTER = { stun: 1, taken: 0.3 };

const bow = (k: UnitKind) => !!UNITS[k].ranged && !hasSkill(k, 'xbow') && UNITS[k].ammo === undefined;
const of = (o: Origin) => (k: UnitKind) => UNITS[k].origin === o;

export const DOCTRINES: Record<DoctrineId, Doctrine> = {
  // ---- 직군 ----
  shieldWall: { name: '방패벽', group: 'role', who: '방패 든 병사', counts: (k) => hasSkill(k, 'shield'), steps: [
    ['받는 피해 −15%, 받는 화살 피해 −15%', { taken: -0.15, arrowTaken: -0.15 }],
    ['받는 피해 −25%, 받는 화살 피해 −25%, 밀려나지 않음', { taken: -0.25, anchor: true, arrowTaken: -0.25 }],
    ['받는 피해 −35%, 체력 +30%, 근접 피해 25% 되돌림', { taken: -0.35, anchor: true, arrowTaken: -0.3, hp: 0.3, thorns: 0.25 }],
  ] },
  spearForest: { name: '창숲', group: 'role', who: '돌격 저지 병사', counts: (k) => hasSkill(k, 'antiCharge'), steps: [
    ['창병 공격력 +20%', { dmg: 0.2 }],
    ['창병 공격력 +35%, 기병에게 +50%, 돌격을 막으면 1초 더 기절', { dmg: 0.35, vsMounted: 0.5, braceStun: 1 }],
    ['찌르기가 뒤의 적까지 관통, 공격 +30%', { dmg: 0.3, vsMounted: 0.6, braceStun: 1.5, cd: -0.1, spearPierce: 0.5 }],
  ] },
  arrowRain: { name: '화살비', group: 'role', who: '활 병사', counts: bow, steps: [
    ['공격 간격 −15%', { cd: -0.15 }],
    ['공격 간격 −20%, 사거리 +1.5, 피해 +20%', { cd: -0.2, range: 1.5, rangedDmg: 0.2 }],
    ['40% 확률로 한 발 더, 피해 +30%', { cd: -0.25, range: 2, rangedDmg: 0.3, extraShot: 0.4 }],
  ] },
  boltLine: { name: '쇠뇌 진지', group: 'role', who: '쇠뇌 병사', counts: (k) => hasSkill(k, 'xbow'), steps: [
    ['장전 −20%', { cd: -0.2 }],
    ['장전 −20%, 피해 +25%, 사거리 +1', { cd: -0.2, rangedDmg: 0.25, range: 1 }],
    ['볼트가 뒤의 적까지 관통, 피해 +25%', { cd: -0.2, rangedDmg: 0.25, range: 1.5, boltPierce: 2, boltCut: 0.5 }],
  ] },
  javelinStorm: { name: '투창 세례', group: 'role', who: '투척 병사', counts: (k) => hasSkill(k, 'throw'), steps: [
    ['던질 무기 +1, 투척 피해 +15%', { ammo: 1, rangedDmg: 0.15 }],
    ['던질 무기 +2, 투척 피해 +35%', { ammo: 2, rangedDmg: 0.35 }],
    ['투척 +3, 피해 +50%, 맞은 적 1초 기절', { ammo: 3, rangedDmg: 0.5, hitStun: 1 }],
  ] },
  cavalryCharge: { name: '기병 돌격', group: 'role', who: '기마 병사', counts: (k) => hasSkill(k, 'mounted'), steps: [
    ['돌격 피해 +40%, 이동 +10%', { chargeDmg: 0.4, speed: 0.1 }],
    ['돌격 피해 +80%, 돌격에 맞은 적 주변 1초 기절', { chargeDmg: 0.8, speed: 0.15, chargeStun: 1 }],
    ['돌격 피해 +90%, 연달아 재돌격, 체력 +15%', { chargeDmg: 0.9, speed: 0.2, chargeStun: 1.2, runMul: 2, hp: 0.15 }],
  ] },
  axeBand: { name: '도끼 부대', group: 'role', who: '방패 깨기 병사', counts: (k) => hasSkill(k, 'shieldBreak'), steps: [
    ['방패 든 적에게 피해 +25%', { shieldDmg: 0.25 }],
    ['방패 든 적에게 피해 +40%, 공격 간격 −10%', { shieldDmg: 0.4, cd: -0.1 }],
    ['같은 적을 3번 맞히면 방패가 깨짐: 1초 경직, 그 뒤 받는 피해 +30%', { shieldDmg: 0.4, cd: -0.1, shatter: 3 }],
  ] },
  // ---- 부족 ----
  coastLine: { name: '해안 연대', group: 'people', origin: 'coast', at: DOCTRINE.peopleAt, who: '해안 도시 병사', counts: of('coast'), steps: [
    ['방어 +2', { def: 2 }],
    ['방어 +4, 사수 피해 +20%', { def: 4, rangedDmg: 0.2 }],
    ['방진·돌파 대형(자유 제외) 중 받는 피해 −30%', { def: 5, rangedDmg: 0.3, formTaken: -0.3 }],
  ] },
  mountainBlood: { name: '산의 피', group: 'people', origin: 'mountain', at: DOCTRINE.peopleAt, who: '산악 부족 병사', counts: of('mountain'), steps: [
    ['체력 +20%', { hp: 0.2 }],
    ['체력 +35%, 받는 피해 −10%, 체력 절반 이하에서 공격 +50%', { hp: 0.35, taken: -0.1, lowHpDmg: 0.5 }],
    ['전투마다 한 번 쓰러지지 않고 체력 40%로 버팀', { hp: 0.3, taken: -0.1, dmg: 0.1, lowHpDmg: 0.5, hold: 0.4 }],
  ] },
  forestShade: { name: '숲의 그림자', group: 'people', origin: 'forest', at: DOCTRINE.peopleAt, who: '숲 민족 병사', counts: of('forest'), steps: [
    ['이동 +12%, 회피 +8', { speed: 0.12, eva: 8 }],
    ['이동 +18%, 회피 +15, 공격 +15%', { speed: 0.18, eva: 15, dmg: 0.15 }],
    ['적을 쓰러뜨리면 4초간 공격·이동 가속', { speed: 0.2, eva: 15, dmg: 0.2, killRush: { t: 4, cd: 0.7, speed: 1.3 } }],
  ] },
  marshGrip: { name: '늪의 끈기', group: 'people', origin: 'wetland', at: DOCTRINE.peopleAt, who: '습지 주민 병사', counts: of('wetland'), steps: [
    ['진흙·물에서 느려지지 않음, 방어 관통 +20%', { mudFree: true, pierce: 0.2 }],
    ['방어 관통 +40%, 공격 +15%', { mudFree: true, pierce: 0.4, dmg: 0.15 }],
    ['맞은 적 둔화, 둔화된 적에게 피해 +50%', { mudFree: true, pierce: 0.6, dmg: 0.25, slowHit: 2, slowedDmg: 0.5 }],
  ] },
  sandWind: { name: '모래바람', group: 'people', origin: 'nomad', at: DOCTRINE.peopleAt, who: '사막 유목민 병사', counts: of('nomad'), steps: [
    ['사거리 +0.5, 이동 +8%', { range: 0.5, speed: 0.08 }],
    ['이동 +10%, 피해 +25%', { range: 0.5, speed: 0.1, dmg: 0.25 }],
    ['전투 첫 15초 동안 피해 2.5배', { range: 1, speed: 0.12, dmg: 0.35, opening: { t: 15, mul: 2.5 } }],
  ] },
};
export const DOCTRINE_LIST = Object.keys(DOCTRINES) as DoctrineId[];
/** Open from the first run; the rest of the catalog is opened by deeds (to come). */
export const BASE_DOCTRINES: DoctrineId[] = [...DOCTRINE_LIST];

/** The step reached by this many of its soldiers (0: none yet). */
export const stepsAt = (id: DoctrineId) => DOCTRINES[id].at ?? DOCTRINE.at;
export const doctrineTier = (n: number, id?: DoctrineId) => (id ? stepsAt(id) : DOCTRINE.at).filter((x) => n >= x).length;
/** Of these kinds (the soldiers sent into a fight), how many a doctrine counts. */
export const doctrineCount = (id: DoctrineId, kinds: UnitKind[]) => kinds.filter((k) => DOCTRINES[id].counts(k)).length;
/** How near to whole: the share of the last step's count already there. */
export const doctrineNear = (id: DoctrineId, kinds: UnitKind[]) => Math.min(1, doctrineCount(id, kinds) / stepsAt(id)[stepsAt(id).length - 1]);

/** A boss's two doctrines: the one this muster is nearest to completing, and one drawn from the rest (none of those held). */
export function doctrineOffer(kinds: UnitKind[], held: DoctrineId[], open: DoctrineId[], roll: () => number): DoctrineId[] {
  const pool = open.filter((d) => !held.includes(d));
  if (!pool.length) return [];
  const best = [...pool].sort((a, b) => doctrineNear(b, kinds) - doctrineNear(a, kinds) || a.localeCompare(b))[0];
  const rest = pool.filter((d) => d !== best);
  return rest.length ? [best, rest[Math.floor(roll() * rest.length)]] : [best];
}

const MUL = new Set(['dmg', 'rangedDmg', 'shieldDmg', 'chargeDmg', 'vsMounted', 'lowHpDmg', 'slowedDmg', 'taken', 'formTaken', 'arrowTaken', 'cd', 'speed', 'hp']);
const CHANCE = new Set(['pierce', 'extraShot', 'thorns']); // shares of one: 1 − (1 − a)(1 − b)
const FLAT = new Set(['def', 'eva', 'range', 'ammo']); // plain amounts, added
/** Two or three steps on one soldier, all at work: the percents multiplied ((1 + a)(1 + b) − 1, so the cuts close in on nothing more
 *  slowly than added), the chances joined, the plain amounts added, the times and counts the longest; every rule kept. */
export function mergeFx(list: DoctrineFx[]): DoctrineFx {
  const out: Record<string, unknown> = {};
  for (const f of list) for (const [k, v] of Object.entries(f)) {
    const was = out[k];
    if (typeof v !== 'number') { if (v === true) out[k] = true; else if (!was) out[k] = v; continue; }
    const w = was as number | undefined;
    out[k] = w === undefined ? v : MUL.has(k) ? (1 + w) * (1 + v) - 1 : CHANCE.has(k) ? 1 - (1 - w) * (1 - v) : FLAT.has(k) ? w + v : k === 'runMul' ? w * v : Math.max(w, v);
  }
  const m = out as DoctrineFx;
  if (m.taken !== undefined) m.taken = Math.max(-0.6, m.taken);
  return m;
}
