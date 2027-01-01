// 전투 후 한 줄: why a fight was lost (or what won it), from where the damage came. The battle sorts every blow on
// our side and theirs into a few kinds; the largest share names the cause and says what to do about it.
import { MACE_KINDS, UNITS, type UnitKind } from './data.ts';
import { HERO_DEFS } from './heroes.ts';

export type HitKind = 'arrow' | 'throw' | 'cavalry' | 'heavy' | 'flank' | 'boss' | 'melee';
interface Exposure { kind: HitKind; amount: number; first: number; victim: UnitKind; attacker: UnitKind }
export interface Tally { exposure?: Exposure; taken: Partial<Record<HitKind, number>>; takenBy?: Record<string, number> /* our losses by the enemy kind that dealt them */; }
export const newTally = (): Tally => ({ taken: {}, takenBy: {} });

/** The kind of a blow our side took: told by who struck it and from where. */
export function hitKind(by: { kind: UnitKind; gen?: unknown }, ranged: boolean, arc: string): HitKind {
  const t = UNITS[by.kind];
  if (by.gen) return 'boss';
  if (ranged) return t.ammo !== undefined || t.throwStun ? 'throw' : 'arrow';
  if (t.mounted) return 'cavalry';
  if (t.shieldBreak || t.stunHit || t.cleave || MACE_KINDS.has(by.kind)) return 'heavy';
  if (arc !== 'front') return 'flank';
  return 'melee';
}

/** Direction is independent of the weapon. Unlocated damage never implies a flank. */
export function recordDamage(t: Tally, by: { kind: UnitKind; gen?: unknown }, victim: UnitKind, ranged: boolean,
    arc: 'front' | 'side' | 'rear' | undefined, amount: number, time: number) {
  if (amount <= 0) return;
  const k = hitKind(by, ranged, arc ?? 'front');
  t.taken[k] = (t.taken[k] ?? 0) + amount;
  const sources = t.takenBy ??= {};
  sources[by.kind] = (sources[by.kind] ?? 0) + amount;
  if (arc === 'side' || arc === 'rear') {
    const e = t.exposure ??= { kind: k, first: time, amount: 0, victim, attacker: by.kind };
    e.amount += amount;
  }
}

function exposureShare(t: Tally) {
  const total = Object.values(t.taken).reduce((sum, n) => sum + n, 0);
  return total && t.exposure ? Math.round(100 * t.exposure.amount / total) : 0;
}

const share = (m: Partial<Record<string, number>>) => {
  const all = Object.values(m).reduce<number>((a, b) => a + (b ?? 0), 0);
  const top = Object.entries(m).sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))[0];
  return top && all > 0 ? { key: top[0], p: Math.round(((top[1] ?? 0) / all) * 100) } : null;
};

/** What each kind of blow is called on the report. */
const BLOW: Record<HitKind, string> = { arrow: '화살에 맞은 피해', throw: '투척에 맞은 피해', cavalry: '기병에 맞은 피해', heavy: '철퇴·도끼에 맞은 피해', flank: '옆·뒤에서 맞은 피해', boss: '적 장수에게 맞은 피해', melee: '근접전에서 맞은 피해' };
/** A real shield-bearer: arrows do no more than 60% (a conscript's buckler does not count). */
const shielded = (k: UnitKind) => !UNITS[k].ranged && (UNITS[k].shield ?? 1) <= 0.6;
/** What answers each kind of blow, looked for in the player's own army. */
const COUNTER: Partial<Record<HitKind, { has: (k: UnitKind) => boolean; role: string; tip: string; none: string }>> = {
  cavalry: { has: (k) => !!UNITS[k].antiCharge, role: '창병', tip: '기병 오는 쪽 앞줄에', none: '마을에서 창병 모집' },
  arrow: { has: shielded, role: '방패병', tip: '적 사수 쪽 앞줄에', none: '방패병 모집, 또는 기병으로 사수부터' },
  throw: { has: shielded, role: '방패병', tip: '앞줄에', none: '마을에서 방패병 모집' },
  heavy: { has: (k) => !!UNITS[k].ranged, role: '사수', tip: '뒤에서 먼저 사격', none: '마을에서 사수 모집' },
};
const OTHER: Partial<Record<HitKind, string>> = { flank: '밀집 진형(F2)으로 뭉치기', boss: '적 장수는 여럿이 둘러싸기' };
const counted = (kinds: UnitKind[]) => {
  const n = new Map<UnitKind, number>(); for (const k of kinds) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, c]) => `${UNITS[k].name} ${c}명`).join('·');
};
/** The fight as the player can take it apart: who fought, who waited, how many they faced. */
export interface LossContext { field: UnitKind[]; bench: UnitKind[]; ours: number; foes: number; /** how many may go out, and how many of those out could be promoted */ cap: number; ready: number }
/** 다음 대응: what this army, as it stands, can do against what beat it. */
export function nextMove(t: Tally, ctx: LossContext): string | null {
  const hurt = share(t.taken);
  if (!hurt) return null;
  const k = hurt.key as HitKind, c = COUNTER[k];
  if (t.exposure && exposureShare(t) >= 30) {
    const hit = t.exposure, guard = COUNTER[hit.kind];
    const victim = UNITS[hit.victim].name;
    if (guard && ctx.field.some(guard.has)) return `${guard.role}을 ${victim} 옆에`;
    if (guard && ctx.bench.some(guard.has)) return `대기 중인 ${guard.role}을 ${victim} 옆에`;
    if (!guard) return `${victim} 옆에 다른 병사 붙이기`;
  }
  if (c) {
    const out = ctx.field.filter(c.has), wait = ctx.bench.filter(c.has);
    if (wait.length > out.length) return `대기 중인 ${counted(wait)}${ctx.field.length >= ctx.cap ? '으로 교체' : ' 출전'}, ${c.tip}`;
    if (out.length) return `${counted(out)}, ${c.tip}`;
    return c.none;
  }
  if (OTHER[k]) return OTHER[k]!;
  const room = Math.min(ctx.cap - ctx.field.length, ctx.bench.length); // only what can really be done: nothing to say is said as nothing
  if (room > 0) return `${room}명 더 출전 가능`;
  return ctx.ready ? `승급 가능한 병사 ${ctx.ready}명 승급` : null;
}

/** 원칙 8 패배 원인 납득: a loss as a few numbers, each a figure and a word or two — the blow that hurt most, how much came from the
 *  side and back, the enemy that dealt most, the odds. What to do about it is nextMove's. */
export interface LossFact { n: string; label: string; foe?: UnitKind }
export function lossFacts(t: Tally, ctx: LossContext): LossFact[] {
  const hurt = share(t.taken), foe = share(t.takenBy ?? {}), side = exposureShare(t), odds = ctx.ours > 0 ? ctx.foes / ctx.ours : 0;
  if (!hurt) return [];
  return [{ n: `${hurt.key === 'flank' && side ? side : hurt.p}%`, label: BLOW[hurt.key as HitKind] },
    ...(side >= 20 && hurt.key !== 'flank' ? [{ n: `${side}%`, label: BLOW.flank }] : []),
    ...(foe && foe.p >= 20 && UNITS[foe.key as UnitKind] ? [{ n: `${foe.p}%`, label: `${UNITS[foe.key as UnitKind].name}에게 맞은 피해`, foe: foe.key as UnitKind }] : []),
    ...(odds >= 1.4 ? [{ n: `${ctx.ours} : ${ctx.foes}`, label: '아군 : 적 수' }] : [])];
}
