// 교리: a way of war the army follows by what it is made of (docs/DOCTRINE_RULES.md). Fifteen subjects, each with two opposite
// ways: taking one shuts the other out for the run. A doctrine counts the soldiers sent into the fight that fit it, whatever squad
// they stand in, grows by three steps, and works on those soldiers alone. The third step wants it 각성 (awakened, a boss's spoils).
// Each kind of subject has its own work, so no two doctrines on one soldier raise the same thing: 교전 방식 when it hits hard,
// 병종 how it moves and holds, 무기 what a blow leaves, 방패 what a blow from the front brings on.
import { UNITS, type UnitKind } from './data.ts';
import { hasSkill } from './skills.ts';

export type DoctrineId = 'firstStrike' | 'brawl' | 'aimedShot' | 'runShot'
  | 'forcedMarch' | 'holdGround' | 'farLine' | 'nearLine' | 'lightHorse' | 'heavyHorse'
  | 'riposte' | 'vitalStrike' | 'horseBane' | 'pikeThrough' | 'shieldSplit' | 'execution' | 'armorCrush' | 'subdue' | 'wideSwing' | 'overhead'
  | 'strongBow' | 'rapidShot' | 'piercingBolt' | 'quickLoad' | 'sparing' | 'throwAll' | 'shockCharge' | 'chainCharge'
  | 'ironWall' | 'shieldBash';
/** What a doctrine is about: two of them to each. */
export type DocTarget = 'melee' | 'ranged' | 'infantry' | 'archer' | 'cavalry' | Weapon | 'shield';
export type Weapon = 'sword' | 'spear' | 'axe' | 'mace' | 'great' | 'bow' | 'xbow' | 'throw' | 'mount';
export type DocGroup = 'stance' | 'body' | 'weapon' | 'shield';

/** What a step does, on the soldiers it counts and no one else. Fractions: 0.2 is +20%. Every number is the whole effect at that step. */
export interface DoctrineFx {
  // 교전 방식
  firstHit?: number; firstAgain?: true; // 선제 강타: the first melee blow after DOC_RULE.firstRest without one; a kill makes the next one first too
  duel?: number; duelKeep?: true; // 난전: each blow running on one foe, up to DOC_RULE.duelMax; half of it kept past its fall
  aim?: number; aimSure?: true; // 조준 사격: each second stood still, up to DOC_RULE.aimMax; at the full it never misses
  runShot?: number; runQuick?: true; // 기동 사격: for DOC_RULE.runFor after moving DOC_RULE.runFar; the first shot of it at once
  // 병종
  march?: { speed: number; arrow: number; last?: true }; // 강행군: closing on the foe; last: a while after too
  hold?: { cut: number; firm?: true; steady?: true }; // 진지 사수: stood its ground DOC_RULE.holdAfter
  range?: number; speed?: number; taken?: number; meleeTaken?: number;
  calmArrow?: number; // 원거리 배치: arrows, with no foe within DOC_RULE.calmReach
  slip?: true; // 전진 배치: struck up close, quick for a moment
  killSpeed?: number; crowdCut?: number; // 경기병, 중기병 (DOC_RULE.crowdAt foes about it)
  // 무기
  riposte?: number; riposteEva?: number; flank?: number; flankPierce?: number;
  braceStun?: number; vsMounted?: number; braceTwice?: true; spearPierce?: number; spearDeep?: true;
  shieldWear?: number; bareDmg?: number; shatterStun?: number; finish?: number; finishAgain?: true;
  sunder?: number; sunderBare?: number; stunAdd?: number; stunSlow?: number;
  sweep?: number; cleaveAdd?: number; cleaveReset?: number; mainDmg?: number; mainPierce?: number; sideCut?: number; mainStun?: number;
  shotPierce?: number; shotThrough?: number; shotSlow?: number; shotCd?: number; shotDmg?: number; extraShot?: number; shieldThrough?: number; reload?: true;
  ammo?: number; saveThrow?: number; regain?: number; opening?: { n: number; cd: number; dmg: number }; dryRush?: true;
  chargeDmg?: number; chargeStun?: number; runMul?: number; chain?: true;
  // 방패
  thorns?: number; arrowThorns?: number; bash?: { stun: number; every: number; open?: true };
}

export interface Doctrine {
  name: string; target: DocTarget; group: DocGroup; who: string;
  counts: (k: UnitKind) => boolean;
  steps: [string, DoctrineFx][]; // the line told: steps 1 and 2 whole, the third what it adds to the second
}

export const DOCTRINE = {
  at: [2, 4, 7] as const, // counted over all sent in
  wideAt: [3, 5, 8] as const, // 근접·원거리·보병·방패: the subjects most of a host falls under
};
export const WIDE_TARGETS: readonly DocTarget[] = ['melee', 'ranged', 'infantry', 'shield'];
/** The rules' own numbers. Distances are the field's own (a tile is 3 across); times in seconds. */
export const DOC_RULE = {
  capDmg: 0.6, // the most all of one soldier's doctrine damage adds up to (상성 우위 3배 아래에 머물도록 +60%)
  firstRest: 5, duelMax: 5, aimMax: 3, runFar: 2, runFor: 3, runEvery: 4, runRider: 0.25, throughRider: 0.5, // a rider is always on the move and shoots from any side: so much of these
  marchStay: 2, marchLast: 5, holdAfter: 1, holdIn: 1, calmReach: 3, crowdAt: 3, killFor: 3,
  riposteDmg: 0.6, riposteEvery: 1, evaFor: 1.5, finishAt: 0.4,
  sunderFor: 5, stunEvery: 3, mainStunEvery: 4, dryFor: 5, dryStun: 0.5, dryPace: 1.3, regainEvery: 10,
  bossThorns: 0.5, openFor: 2,
};

/** 병종 역할: every kind does one thing, for the hire card and the 순혈·혼성 군기. Its first trait in this order decides it
 *  (a spear behind a shield is a spear, a thrower with a shield a thrower), so no soldier is two roles' and each role reads plainly. */
export type Role = 'horseArcher' | 'cavalry' | 'xbow' | 'throw' | 'bow' | 'spear' | 'mace' | 'blades' | 'axe' | 'shield' | 'raid';
export const ROLE_NAME: Record<Role, string> = { horseArcher: '궁기병', cavalry: '돌격 기병', xbow: '쇠뇌병', throw: '투척병', bow: '궁병', spear: '창병', mace: '철퇴병', blades: '양손 무기병', axe: '도끼병', shield: '방패병', raid: '습격병' };
/** With no other trait: armour this heavy stands in the shield line; a flanker, a runner-in, a rider, the nimble and the quick
 *  (this evasive, or striking this often) raid. What is left is a plain trunk soldier, the step before a role. */
export const HEAVY_DEF = 5;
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

// ---- who each doctrine counts: every soldier has one 교전 방식, one 병종, one 무기, and the shield besides ----
/** The weapon in its hands where its numbers do not tell it (the 징집병, the mountain's shield men with axes). */
const IN_HAND: Partial<Record<UnitKind, Weapon>> = {
  conscript: 'spear', marshRecruit: 'spear', nomadRecruit: 'spear',
  highlander: 'axe', shieldbearer: 'axe', ironclad: 'axe', ironwall: 'axe',
};
const weaponMemo = new Map<UnitKind, Weapon>();
export function weaponOf(k: UnitKind): Weapon {
  let w = weaponMemo.get(k);
  if (!w) {
    const s = UNITS[k];
    w = IN_HAND[k] ?? (s.mounted && s.charge ? 'mount' : hasSkill(k, 'xbow') ? 'xbow' : s.ammo !== undefined ? 'throw' : s.ranged ? 'bow'
      : s.stunHit ? 'mace' : s.cleave ? 'great' : s.antiCharge ? 'spear' : s.shieldBreak ? 'axe' : 'sword');
    weaponMemo.set(k, w);
  }
  return w;
}
/** 족장의 철퇴: an axe, a hammer or a mace, the two-handed axe too. */
export const mauls = (k: UnitKind) => weaponOf(k) === 'axe' || weaponOf(k) === 'mace' || k === 'warlord';
export const stanceOf = (k: UnitKind) => UNITS[k].ranged ? 'ranged' as const : 'melee' as const;
export const bodyOf = (k: UnitKind) => UNITS[k].mounted ? 'cavalry' as const : UNITS[k].ranged && UNITS[k].ammo === undefined ? 'archer' as const : 'infantry' as const;
export const bearsShield = (k: UnitKind) => UNITS[k].shield !== undefined || !!UNITS[k].pavise;
/** The subjects a soldier falls under. */
export const targetsOf = (k: UnitKind): DocTarget[] => [stanceOf(k), bodyOf(k), weaponOf(k), ...(bearsShield(k) ? ['shield' as const] : [])];
export const TARGETS: Record<DocTarget, { name: string; group: DocGroup; who: string }> = {
  melee: { name: '근접', group: 'stance', who: '근접 병사' },
  ranged: { name: '원거리', group: 'stance', who: '활·석궁·투척 병사' },
  infantry: { name: '보병', group: 'body', who: '걷는 근접·투척 병사' },
  archer: { name: '궁병', group: 'body', who: '걷는 활·석궁 병사' },
  cavalry: { name: '기병', group: 'body', who: '말·낙타를 탄 병사' },
  sword: { name: '검', group: 'weapon', who: '검·단검·곡도 병사' },
  spear: { name: '창', group: 'weapon', who: '창·장창 병사' },
  axe: { name: '도끼', group: 'weapon', who: '한 손 도끼 병사' },
  mace: { name: '철퇴', group: 'weapon', who: '철퇴·망치 병사' },
  great: { name: '양손 무기', group: 'weapon', who: '양손 무기 병사' },
  bow: { name: '활', group: 'weapon', who: '활 병사' },
  xbow: { name: '석궁', group: 'weapon', who: '석궁 병사' },
  throw: { name: '투척', group: 'weapon', who: '투척 병사' },
  mount: { name: '기마', group: 'weapon', who: '돌격 기병' },
  shield: { name: '방패', group: 'shield', who: '방패 든 병사' },
};
export const TARGET_LIST = Object.keys(TARGETS) as DocTarget[];
export const DOC_GROUP_NAME: Record<DocGroup, string> = { stance: '교전 방식', body: '병종', weapon: '무기', shield: '방패' };
const doc = (target: DocTarget, name: string, ...steps: [string, DoctrineFx][]): Doctrine =>
  ({ name, target, group: TARGETS[target].group, who: TARGETS[target].who, counts: (k) => targetsOf(k).includes(target), steps });
/** The second step's effect and what the third adds. */
const grow = (one: [string, DoctrineFx], two: [string, DoctrineFx], three: [string, DoctrineFx]): [string, DoctrineFx][] => [one, two, [three[0], { ...two[1], ...three[1] }]];

export const DOCTRINES: Record<DoctrineId, Doctrine> = {
  // ---- 교전 방식 ----
  firstStrike: doc('melee', '선제 강타', ...grow(
    ['맞붙은 뒤 첫 공격 피해 +30%', { firstHit: 0.3 }],
    ['맞붙은 뒤 첫 공격 피해 +60%', { firstHit: 0.6 }],
    ['적을 쓰러뜨리면 다음 공격도 첫 공격으로 친다', { firstAgain: true }])),
  brawl: doc('melee', '난전', ...grow(
    ['같은 적을 이어 때릴 때마다 피해 +5% (최대 +25%)', { duel: 0.05 }],
    ['같은 적을 이어 때릴 때마다 피해 +10% (최대 +50%)', { duel: 0.1 }],
    ['적이 쓰러져도 쌓인 피해의 절반을 다음 적에게 이어 간다', { duelKeep: true }])),
  aimedShot: doc('ranged', '조준 사격', ...grow(
    ['멈춰 있는 1초마다 원거리 피해 +7% (최대 +21%)', { aim: 0.07 }],
    ['멈춰 있는 1초마다 원거리 피해 +12% (최대 +36%)', { aim: 0.12 }],
    ['3초 멈춘 뒤에 쏘면 빗나가지 않는다', { aimSure: true }])),
  runShot: doc('ranged', '기동 사격', ...grow(
    ['자리를 옮긴 뒤 3초 동안 원거리 피해 +20% (말 위에서는 +5%)', { runShot: 0.2 }],
    ['자리를 옮긴 뒤 3초 동안 원거리 피해 +40% (말 위에서는 +10%)', { runShot: 0.4 }],
    ['자리를 옮기면 첫 사격이 바로 나간다 (4초마다)', { runQuick: true }])),
  // ---- 병종 ----
  forcedMarch: doc('infantry', '강행군', ...grow(
    ['적에게 다가가는 동안과 그 뒤 2초간 이동 +10%, 받는 화살 피해 −20%', { march: { speed: 0.1, arrow: 0.2 } }],
    ['적에게 다가가는 동안과 그 뒤 2초간 이동 +20%, 받는 화살 피해 −35%', { march: { speed: 0.2, arrow: 0.35 } }],
    ['다가간 뒤 효과가 5초 남는다', { march: { speed: 0.2, arrow: 0.35, last: true } }])),
  holdGround: doc('infantry', '진지 사수', ...grow(
    ['1초 넘게 자리를 지키면 받는 피해 −12%', { hold: { cut: 0.12 } }],
    ['1초 넘게 자리를 지키면 받는 피해 −22%, 밀려나지 않음', { hold: { cut: 0.22, firm: true } }],
    ['자리를 지키는 동안 기절·둔화가 절반만 이어진다', { hold: { cut: 0.22, firm: true, steady: true } }])),
  farLine: doc('archer', '원거리 배치', ...grow(
    ['사거리 +1, 이동 −8%', { range: 1, speed: -0.08 }],
    ['사거리 +2, 이동 −8%', { range: 2, speed: -0.08 }],
    ['가까이 붙은 적이 없으면 받는 화살 피해 −30%', { calmArrow: 0.3 }])),
  nearLine: doc('archer', '전진 배치', ...grow(
    ['이동 +10%, 받는 근접 피해 −15%, 사거리 −0.5', { speed: 0.1, meleeTaken: 0.15, range: -0.5 }],
    ['이동 +18%, 받는 근접 피해 −25%, 사거리 −0.5', { speed: 0.18, meleeTaken: 0.25, range: -0.5 }],
    ['근접 공격을 받으면 2초간 이동 +35% (8초마다)', { slip: true }])),
  lightHorse: doc('cavalry', '경기병', ...grow(
    ['이동 +12%, 받는 피해 +3%', { speed: 0.12, taken: 0.03 }],
    ['이동 +22%, 받는 피해 +3%', { speed: 0.22, taken: 0.03 }],
    ['적을 쓰러뜨리면 3초간 이동 +25%', { killSpeed: 0.25 }])),
  heavyHorse: doc('cavalry', '중기병', ...grow(
    ['받는 피해 −8%, 이동 −5%', { taken: -0.08, speed: -0.05 }],
    ['받는 피해 −15%, 이동 −5%', { taken: -0.15, speed: -0.05 }],
    ['적 셋 이상에게 둘러싸이면 받는 피해 −10% 추가', { crowdCut: 0.1 }])),
  // ---- 무기 ----
  riposte: doc('sword', '받아치기', ...grow(
    ['근접 공격을 받으면 30% 확률로 반격 (피해 60%)', { riposte: 0.3 }],
    ['근접 공격을 받으면 50% 확률로 반격 (피해 60%)', { riposte: 0.5 }],
    ['반격한 뒤 1.5초간 회피 +20', { riposteEva: 20 }])),
  vitalStrike: doc('sword', '급소 노리기', ...grow(
    ['측면·후방 공격 피해 +30%', { flank: 0.3 }],
    ['측면·후방 공격 피해 +60%', { flank: 0.6 }],
    ['측면·후방 공격이 방어를 절반 무시한다', { flankPierce: 0.5 }])),
  horseBane: doc('spear', '대기병창', ...grow(
    ['기병에게 피해 +40%, 막아 낸 돌격 기병이 0.5초 더 기절', { vsMounted: 0.4, braceStun: 0.5 }],
    ['기병에게 피해 +80%, 막아 낸 돌격 기병이 1초 더 기절', { vsMounted: 0.8, braceStun: 1 }],
    ['돌격을 막으면 한 번 더 찌른다', { braceTwice: true }])),
  pikeThrough: doc('spear', '관통창', ...grow(
    ['찌르기가 바로 뒤 적까지 관통 (피해 40%)', { spearPierce: 0.4 }],
    ['찌르기가 바로 뒤 적까지 관통 (피해 70%)', { spearPierce: 0.7 }],
    ['뒤의 적 둘까지 관통한다', { spearDeep: true }])),
  shieldSplit: doc('axe', '방패 부수기', ...grow(
    ['방패 체력을 1.2배로 깎는다. 방패가 부서진 적에게 피해 +20%', { shieldWear: 1.2, bareDmg: 0.2 }],
    ['방패 체력을 1.4배로 깎는다. 방패가 부서진 적에게 피해 +35%', { shieldWear: 1.4, bareDmg: 0.35 }],
    ['방패 체력을 1.6배로 깎고, 부수면 적 1초 경직', { shieldWear: 1.6, shatterStun: 1 }])),
  execution: doc('axe', '처형', ...grow(
    ['체력 40% 이하인 적에게 피해 +40%', { finish: 0.4 }],
    ['체력 40% 이하인 적에게 피해 +80%', { finish: 0.8 }],
    ['처형으로 쓰러뜨리면 다음 공격이 바로 나간다', { finishAgain: true }])),
  armorCrush: doc('mace', '갑옷 분쇄', ...grow(
    ['맞은 적의 방어 −1, 최대 −3 (5초)', { sunder: 3 }],
    ['맞은 적의 방어 −1, 최대 −5 (5초)', { sunder: 5 }],
    ['방어가 모두 깎인 적에게 피해 +20%', { sunderBare: 0.2 }])),
  subdue: doc('mace', '제압', ...grow(
    ['기절 +0.2초 (같은 적에게 3초마다)', { stunAdd: 0.2 }],
    ['기절 +0.5초 (같은 적에게 3초마다)', { stunAdd: 0.5 }],
    ['기절이 풀린 적의 이동이 2.5초간 절반', { stunSlow: 2.5 }])),
  wideSwing: doc('great', '휩쓸기', ...grow(
    ['휘두르는 범위 +15%', { sweep: 0.15 }],
    ['휘두르는 범위 +30%, 한 번에 적 1명 더 맞힘', { sweep: 0.3, cleaveAdd: 1 }],
    ['한 번에 셋 이상 맞히면 다음 공격이 바로 나간다', { cleaveReset: 3 }])),
  overhead: doc('great', '내려찍기', ...grow(
    ['노린 적에게 피해 +30%, 옆 적에게 가는 피해 절반', { mainDmg: 0.3, sideCut: 0.5 }],
    ['노린 적에게 피해 +55%·방어 관통 +20%, 옆 적에게 가는 피해 절반', { mainDmg: 0.55, mainPierce: 0.2, sideCut: 0.5 }],
    ['노린 적을 0.5초 기절시킨다 (4초마다)', { mainStun: 0.5 }])),
  strongBow: doc('bow', '강궁', ...grow(
    ['화살이 바로 뒤 적까지 관통 (피해 30%, 말 위에서는 절반), 방어 관통 +10%, 공격 간격 +5%', { shotThrough: 0.3, shotPierce: 0.1, shotCd: 0.05 }],
    ['화살이 바로 뒤 적까지 관통 (피해 50%, 말 위에서는 절반), 방어 관통 +20%, 공격 간격 +5%', { shotThrough: 0.5, shotPierce: 0.2, shotCd: 0.05 }],
    ['맞은 적의 이동이 0.7초간 절반', { shotSlow: 0.7 }])),
  rapidShot: doc('bow', '속사', ...grow(
    ['공격 간격 −12%, 화살 피해 −8%', { shotCd: -0.12, shotDmg: -0.08 }],
    ['공격 간격 −22%, 화살 피해 −8%', { shotCd: -0.22, shotDmg: -0.08 }],
    ['25% 확률로 한 발 더 쏜다', { extraShot: 0.25 }])),
  piercingBolt: doc('xbow', '관통 볼트', ...grow(
    ['방어 관통 +10%, 볼트가 바로 뒤 적까지 관통 (피해 20%)', { shotPierce: 0.1, shotThrough: 0.2 }],
    ['방어 관통 +20%, 볼트가 바로 뒤 적까지 관통 (피해 30%)', { shotPierce: 0.2, shotThrough: 0.3 }],
    ['방패의 화살 막기를 30% 무시한다', { shieldThrough: 0.3 }])),
  quickLoad: doc('xbow', '빠른 장전', ...grow(
    ['장전 시간 −8%', { shotCd: -0.08 }],
    ['장전 시간 −16%', { shotCd: -0.16 }],
    ['적을 쓰러뜨리면 바로 장전한다', { reload: true }])),
  sparing: doc('throw', '아껴 던지기', ...grow(
    ['던질 무기 +1, 10% 확률로 줄지 않음', { ammo: 1, saveThrow: 0.1 }],
    ['던질 무기 +1, 25% 확률로 줄지 않음', { ammo: 1, saveThrow: 0.25 }],
    ['맞붙지 않는 동안 10초마다 1개를 되찾는다', { regain: 10 }])),
  throwAll: doc('throw', '몰아 던지기', ...grow(
    ['처음 3번은 던지는 간격 −40%·피해 +35%, 던질 무기 −1', { opening: { n: 3, cd: 0.4, dmg: 0.35 }, ammo: -1 }],
    ['처음 4번은 던지는 간격 −40%·피해 +55%, 던질 무기 −1', { opening: { n: 4, cd: 0.4, dmg: 0.55 }, ammo: -1 }],
    ['다 던지면 5초간 이동 +30%, 첫 근접 공격이 0.5초 기절', { dryRush: true }])),
  shockCharge: doc('mount', '충격 돌격', ...grow(
    ['돌격 피해 +25%', { chargeDmg: 0.25 }],
    ['돌격 피해 +50%', { chargeDmg: 0.5 }],
    ['돌격에 맞은 적과 바로 옆 적이 1초 기절', { chargeStun: 1 }])),
  chainCharge: doc('mount', '연속 돌격', ...grow(
    ['돌격에 필요한 거리 −15%', { runMul: 1 / 0.85 }],
    ['돌격에 필요한 거리 −30%', { runMul: 1 / 0.7 }],
    ['돌격으로 쓰러뜨리면 멈추지 않고 이어 돌격한다', { chain: true }])),
  // ---- 방패: only against what comes at its front ----
  ironWall: doc('shield', '철벽', ...grow(
    ['정면에서 받은 근접 피해의 15%를 되돌림', { thorns: 0.15 }],
    ['정면에서 받은 근접 피해의 30%를 되돌림', { thorns: 0.3 }],
    ['정면에서 맞은 화살 피해도 20% 되돌린다', { arrowThorns: 0.2 }])),
  shieldBash: doc('shield', '방패 치기', ...grow(
    ['정면에서 맞은 뒤 다음 근접 공격이 0.3초 기절 (8초마다)', { bash: { stun: 0.3, every: 8 } }],
    ['정면에서 맞은 뒤 다음 근접 공격이 0.5초 기절 (6초마다)', { bash: { stun: 0.5, every: 6 } }],
    ['그 공격에 맞은 적의 방어가 2초간 절반이 된다', { bash: { stun: 0.5, every: 6, open: true } }])),
};
export const DOCTRINE_LIST = Object.keys(DOCTRINES) as DoctrineId[];
/** The two ways of a subject. */
export const pairOf = (t: DocTarget) => DOCTRINE_LIST.filter((d) => DOCTRINES[d].target === t);
/** The other way of the same subject: gone from the run once this one is taken. */
export const opposite = (id: DoctrineId): DoctrineId => pairOf(DOCTRINES[id].target).find((d) => d !== id)!;
export const isDoctrine = (id: string): id is DoctrineId => id in DOCTRINES;
/** A list from a save, in today's doctrines: none unknown, none twice, never both of a pair (the first stays). */
export function mendDoctrines(list: readonly string[]): DoctrineId[] {
  const out: DoctrineId[] = [];
  for (const d of list) if (isDoctrine(d) && !out.includes(d) && !out.includes(opposite(d))) out.push(d);
  return out;
}
/** What a doctrine does at a step, told whole. */
const trimNum = (n: number, places: number) => String(Math.round(n * 10 ** places) / 10 ** places);
/** A step line told at a rolled strength: its percents (and shield-wear multiple) scaled as battle scales them.
 *  Fixed numbers stay: a health threshold (체력 40% 이하) and the riposte's own damage share. */
export function scaledLine(line: string, mul: number): string {
  if (mul === 1) return line;
  return line
    .replace(/(\d+(?:\.\d+)?)%(?! 이하)/g, (m, n: string, at: number, whole: string) =>
      whole.includes('반격') && whole.slice(Math.max(0, at - 3), at) === '피해 ' ? m : `${trimNum(Number(n) * mul, 1)}%`)
    .replace(/(\d+(?:\.\d+)?)배로/g, (_, n: string) => `${trimNum(Number(n) * mul, 2)}배로`);
}
export const stepLine = (id: DoctrineId, tier: number, mul = 1) => tier < 3 ? scaledLine(DOCTRINES[id].steps[Math.max(0, tier - 1)][0], mul)
  : `${scaledLine(DOCTRINES[id].steps[1][0], mul)} · ${scaledLine(DOCTRINES[id].steps[2][0], mul)}`;
/** 수치 굴림: previewed on the offer, retained on awakening. Old saves default to 1. */
export const DOC_ROLL = { weak: 0.85, weakAt: 0.2, strong: 1.2, strongAt: 0.8 } as const; // 20% 약함 · 60% 보통 · 20% 강함, 기대값 101%
export const rollDoctrineMul = (rand: () => number): number => { const r = rand(); return r < DOC_ROLL.weakAt ? DOC_ROLL.weak : r >= DOC_ROLL.strongAt ? DOC_ROLL.strong : 1; };
export const docRollName = (mul: number) => mul < 1 ? '약함' : mul > 1 ? '강함' : '보통';
/** The step's numbers at a rolled strength. Counts and clocks (ammo, cleaveAdd, opening.n, regain, bash.every)
 *  do not scale; every magnitude does, penalties with them. */
export function scaleFx(fx: DoctrineFx, mul: number): DoctrineFx {
  if (mul === 1) return fx;
  const out: DoctrineFx = { ...fx };
  const keep = new Set(['ammo', 'cleaveAdd', 'regain']);
  for (const [k, v] of Object.entries(fx)) {
    if (typeof v === 'number' && !keep.has(k)) (out as Record<string, unknown>)[k] = v * mul;
    else if (v && typeof v === 'object') {
      const o: Record<string, unknown> = { ...(v as Record<string, unknown>) };
      for (const [kk, vv] of Object.entries(o)) if (typeof vv === 'number' && kk !== 'n' && kk !== 'every') o[kk] = vv * mul;
      (out as Record<string, unknown>)[k] = o;
    }
  }
  return out;
}
/** Tests that weigh other numbers turn the doctrines off (they are on in every fight by default). */
export const DOCTRINE_TEST = { off: false };

/** A doctrine at work in the army sent in: its step, how many it counted, and whether its third step waits on 각성. */
export interface ActiveDoc { id: DoctrineId; tier: number; n: number; capped?: boolean }
/** Of the known doctrines, those the soldiers sent in turn on, all squads counted together, each at its step; the third only once awakened. */
export function activeDoctrines(kinds: UnitKind[], known: readonly DoctrineId[], awake: readonly DoctrineId[]): ActiveDoc[] {
  const out: ActiveDoc[] = [];
  for (const id of known) {
    const n = doctrineCount(id, kinds), t = doctrineTier(n, id);
    if (!t) continue;
    const tier = awake.includes(id) ? t : Math.min(2, t);
    out.push({ id, tier, n, ...(t > tier ? { capped: true } : {}) });
  }
  return out;
}
export const stepsAt = (id: DoctrineId): readonly number[] => WIDE_TARGETS.includes(DOCTRINES[id].target) ? DOCTRINE.wideAt : DOCTRINE.at;
/** The step reached by this many of its soldiers (0: none yet). */
export const doctrineTier = (n: number, id: DoctrineId) => stepsAt(id).filter((x) => n >= x).length;
/** Of these kinds (the soldiers sent into a fight), how many a doctrine counts. */
export const doctrineCount = (id: DoctrineId, kinds: readonly UnitKind[]) => kinds.filter((k) => DOCTRINES[id].counts(k)).length;
