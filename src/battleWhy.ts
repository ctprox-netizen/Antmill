// 전투 후 한 줄: why a fight was lost (or what won it), from where the damage came. The battle sorts every blow on
// our side and theirs into a few kinds; the largest share names the cause and says what to do about it.
import { MACE_KINDS, UNITS, type UnitKind } from './data.ts';
import { HERO_DEFS } from './heroes.ts';

export type HitKind = 'arrow' | 'throw' | 'cavalry' | 'heavy' | 'flank' | 'boss' | 'melee';
/** 전술 성공: a combined-arms call that worked (docs/TACTICS_DESIGN_RULES.md). */
export type TacticKind = 'brace' | 'anvil' | 'flank' | 'volley' | 'arrowWall';
export const TACTIC_NAME: Record<TacticKind, { name: string; note: string }> = {
  brace: { name: '돌격 저지', note: '창병이 적 기병의 돌격을 막았다' },
  anvil: { name: '망치와 모루', note: '보병이 붙잡은 적을 기병이 들이쳤다' },
  flank: { name: '측면 공격', note: '아군과 맞선 적의 옆구리를 쳤다' },
  volley: { name: '일제 사격', note: '사수 여럿이 한 적에게 한꺼번에 쏘았다' },
  arrowWall: { name: '화살 막기', note: '방패병이 앞에서 화살을 받아냈다' },
};
interface Exposure { kind: HitKind; amount: number; first: number; victim: UnitKind; attacker: UnitKind }
export interface Tally { exposure?: Exposure; taken: Partial<Record<HitKind, number>>; takenBy?: Record<string, number> /* our losses by the enemy kind that dealt them */; dealt: Record<string, number>; /* a soldier kind, or h:<hero key> */ braced: number; tactics?: Partial<Record<TacticKind, number>> }
export const newTally = (): Tally => ({ taken: {}, takenBy: {}, dealt: {}, braced: 0, tactics: {} });
/** 전술 성공 집계 한 줄: "돌격 저지 3 · 측면 공격 5", the most first; empty when none. */
export const tacticLine = (t: Tally) => Object.entries(t.tactics ?? {}).filter(([, n]) => (n ?? 0) > 0).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([k, n]) => `${TACTIC_NAME[k as TacticKind].name} ${n}`).join(' · ');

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

const ADVICE: Record<HitKind, (p: number) => string> = {
  arrow: (p) => `적 화살에 받은 피해가 ${p}%였습니다. 방패병을 앞에 세우거나, 기병으로 궁수를 먼저 치세요.`,
  throw: (p) => `적 투창·투석에 받은 피해가 ${p}%였습니다. 방패병으로 받아내거나, 던지기 전에 거리를 좁히세요.`,
  cavalry: (p) => `적 기병에게 받은 피해가 ${p}%였습니다. 창병을 앞에 세워 돌격을 막으세요.`,
  heavy: (p) => `철퇴·도끼 같은 무거운 무기에 받은 피해가 ${p}%였습니다. 다가오기 전에 활로 줄이세요.`,
  flank: (p) => `옆이나 뒤에서 받은 피해가 ${p}%였습니다. 병력을 모아 싸우세요.`,
  boss: (p) => `적 장수에게 받은 피해가 ${p}%였습니다. 장수는 여럿이 함께 둘러싸서 치세요.`,
  melee: (p) => `일반 근접 공격으로 받은 피해가 ${p}%였습니다. 병사를 승급시키거나 수를 늘리세요.`,
};

const share = (m: Partial<Record<string, number>>) => {
  const all = Object.values(m).reduce<number>((a, b) => a + (b ?? 0), 0);
  const top = Object.entries(m).sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))[0];
  return top && all > 0 ? { key: top[0], p: Math.round(((top[1] ?? 0) / all) * 100) } : null;
};

/** 원칙 8 패배 원인 납득: the cause alone, when the report goes on to say what this army can do about it. */
const CAUSE: Record<HitKind, (p: number) => string> = {
  arrow: (p) => `적 화살에 받은 피해가 ${p}%였습니다.`,
  throw: (p) => `적 투창·투석에 받은 피해가 ${p}%였습니다.`,
  cavalry: (p) => `적 기병에게 받은 피해가 ${p}%였습니다.`,
  heavy: (p) => `철퇴·도끼 같은 무거운 무기에 받은 피해가 ${p}%였습니다.`,
  flank: (p) => `옆이나 뒤에서 받은 피해가 ${p}%였습니다.`,
  boss: (p) => `적 장수에게 받은 피해가 ${p}%였습니다.`,
  melee: (p) => `일반 근접 공격으로 받은 피해가 ${p}%였습니다.`,
};
/** A real shield-bearer: arrows do no more than 60% (a conscript's buckler does not count). */
const shielded = (k: UnitKind) => !UNITS[k].ranged && (UNITS[k].shield ?? 1) <= 0.6;
/** What answers each kind of blow, looked for in the player's own army. */
const COUNTER: Partial<Record<HitKind, { has: (k: UnitKind) => boolean; role: string; tip: string; none: string }>> = {
  cavalry: { has: (k) => !!UNITS[k].antiCharge, role: '창병', tip: '기병이 오는 쪽 앞줄에 세우세요', none: '부대에 창병이 없습니다. 마을에서 창병을 모집하세요.' },
  arrow: { has: shielded, role: '방패병', tip: '사수가 있는 쪽 앞줄에 세워 화살을 받으세요', none: '부대에 방패병이 없습니다. 마을에서 모집하거나, 기병으로 적 사수를 먼저 치세요.' },
  throw: { has: shielded, role: '방패병', tip: '앞줄에 세워 투창을 받으세요', none: '부대에 방패병이 없습니다. 마을에서 모집하거나, 던지기 전에 거리를 좁히세요.' },
  heavy: { has: (k) => !!UNITS[k].ranged, role: '사수', tip: '뒤에 두고 적이 다가오기 전에 수를 줄이세요', none: '부대에 사수가 없습니다. 마을에서 사수를 모집해 다가오기 전에 줄이세요.' },
};
const OTHER: Partial<Record<HitKind, string>> = {
  flank: '밀집 방진(F2)으로 병력을 모아, 옆과 뒤를 내주지 마세요.',
  boss: '장수는 여럿이 둘러싸서 치고, 사수로 멀리서 깎으세요.',
};
const counted = (kinds: UnitKind[]) => {
  const n = new Map<UnitKind, number>(); for (const k of kinds) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, c]) => `${UNITS[k].name} ${c}명`).join('·');
};
/** The fight as the player can take it apart: who fought, who waited, how many they faced. */
export interface LossContext { field: UnitKind[]; bench: UnitKind[]; ours: number; foes: number }
/** 다음 대응: what this army, as it stands, can do against what beat it. */
export function nextMove(t: Tally, ctx: LossContext): string | null {
  const hurt = share(t.taken);
  if (!hurt) return null;
  const k = hurt.key as HitKind, c = COUNTER[k];
  if (t.exposure && exposureShare(t) >= 30) {
    const hit = t.exposure, guard = COUNTER[hit.kind];
    const victim = UNITS[hit.victim].name;
    if (guard && ctx.field.some(guard.has)) return `${guard.role}을 ${victim} 옆에 두고 측후방을 지키세요.`;
    if (guard && ctx.bench.some(guard.has)) return `대기 중인 ${guard.role}을 출전시켜 ${victim}의 측후방을 지키세요.`;
    if (!guard) return `${victim}의 측후방을 다른 부대로 엄호하세요.`;
  }
  if (c) {
    const out = ctx.field.filter(c.has), wait = ctx.bench.filter(c.has);
    if (wait.length > out.length) return `대기 중인 ${counted(wait)}을 출전시켜 ${c.tip}.`;
    if (out.length) return `출전한 ${counted(out)}을 ${c.tip}.`;
    return c.none;
  }
  if (OTHER[k]) return OTHER[k]!;
  return ctx.bench.length ? `병사를 승급시키거나, 대기 중인 ${ctx.bench.length}명도 출전시켜 수를 늘리세요.` : '병사를 승급시키거나, 마을에서 모집해 수를 늘리세요.';
}

/** One line for the report. lostShare: the share of our soldiers that fell. With ctx (a loss), the cause is told
 *  in full (the kind of blow, the enemy that dealt most, the odds) and the advice is left to nextMove. */
export function whyLine(t: Tally, won: boolean, lostShare: number, goalLost = false, ctx?: LossContext): { tone: 'good' | 'bad'; text: string } | null {
  const hurt = share(t.taken);
  if (!won) {
    if (goalLost && lostShare < 0.5) return { tone: 'bad', text: '병력은 남았지만 지켜야 할 것을 잃었습니다. 목표 가까이에 병력을 두세요.' };
    if (!hurt) return null;
    if (!ctx) return { tone: 'bad', text: ADVICE[hurt.key as HitKind](hurt.p) };
    const foe = share(t.takenBy ?? {}), odds = ctx.ours > 0 ? ctx.foes / ctx.ours : 0;
    const foeName = foe && UNITS[foe.key as UnitKind]?.name;
    const e = t.exposure, side = exposureShare(t);
    const detail = e && side >= 20 ? [`측후방 피해 ${side}%. 첫 측후방 피격 ${Math.floor(e.first)}초 · ${UNITS[e.attacker].name} → ${UNITS[e.victim].name}.`] : [];
    return { tone: 'bad', text: [...(hurt.key === 'flank' && detail.length ? [] : [CAUSE[hurt.key as HitKind](hurt.p)]), ...detail,
      ...(foeName && foe!.p >= 80 ? [`피해 대부분이 ${foeName}에게서 왔습니다.`] : foeName && foe!.p >= 20 ? [`가장 아팠던 적은 ${foeName}(${foe!.p}%)입니다.`] : []),
      ...(odds >= 1.4 ? [`적이 아군의 ${odds.toFixed(1)}배였습니다.`] : [])].join(' ') };
  }
  // a win is praised, never scolded: what won it, or nothing
  if (t.braced >= 3) return { tone: 'good', text: `창병이 적 돌격을 ${t.braced}번 막아냈습니다.` };
  const best = share(t.dealt);
  if (!best) return null;
  const name = best.key.startsWith('h:') ? HERO_DEFS.find((h) => h.key === best.key.slice(2))?.name ?? '장수' : UNITS[best.key as UnitKind]?.name ?? best.key;
  return { tone: 'good', text: `가장 큰 공: ${name} (준 피해의 ${best.p}%)` };
}
