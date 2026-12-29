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
export interface Tally { taken: Partial<Record<HitKind, number>>; dealt: Record<string, number>; /* a soldier kind, or h:<hero key> */ braced: number; tactics?: Partial<Record<TacticKind, number>> }
export const newTally = (): Tally => ({ taken: {}, dealt: {}, braced: 0, tactics: {} });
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

const ADVICE: Record<HitKind, (p: number) => string> = {
  arrow: (p) => `적 화살에 받은 피해가 ${p}%였습니다. 방패병을 앞에 세우거나, 기병으로 궁수를 먼저 치세요.`,
  throw: (p) => `적 투창·투석에 받은 피해가 ${p}%였습니다. 방패병으로 받아내거나, 던지기 전에 거리를 좁히세요.`,
  cavalry: (p) => `적 기병에게 받은 피해가 ${p}%였습니다. 창병을 앞에 세워 돌격을 막으세요.`,
  heavy: (p) => `철퇴·도끼 같은 무거운 무기에 받은 피해가 ${p}%였습니다. 다가오기 전에 활로 줄이세요.`,
  flank: (p) => `옆이나 뒤에서 받은 피해가 ${p}%였습니다. 대열이 흩어져 둘러싸였습니다. 병력을 모아 싸우세요.`,
  boss: (p) => `적 장수에게 받은 피해가 ${p}%였습니다. 장수는 여럿이 함께 둘러싸서 치세요.`,
  melee: (p) => `맞붙은 싸움에서 밀렸습니다 (피해 ${p}%). 병사를 승급시키거나 수를 늘리세요.`,
};

const share = (m: Partial<Record<string, number>>) => {
  const all = Object.values(m).reduce<number>((a, b) => a + (b ?? 0), 0);
  const top = Object.entries(m).sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))[0];
  return top && all > 0 ? { key: top[0], p: Math.round(((top[1] ?? 0) / all) * 100) } : null;
};

/** One line for the report. lostShare: the share of our soldiers that fell. */
export function whyLine(t: Tally, won: boolean, lostShare: number, goalLost = false): { tone: 'good' | 'bad'; text: string } | null {
  const hurt = share(t.taken);
  if (!won) {
    if (goalLost && lostShare < 0.5) return { tone: 'bad', text: '병력은 남았지만 지켜야 할 것을 잃었습니다. 목표 가까이에 병력을 두세요.' };
    return hurt ? { tone: 'bad', text: ADVICE[hurt.key as HitKind](hurt.p) } : null;
  }
  // a win is praised, never scolded: what won it, or nothing
  if (t.braced >= 3) return { tone: 'good', text: `창병이 적 돌격을 ${t.braced}번 막아냈습니다.` };
  const best = share(t.dealt);
  if (!best) return null;
  const name = best.key.startsWith('h:') ? HERO_DEFS.find((h) => h.key === best.key.slice(2))?.name ?? '장수' : UNITS[best.key as UnitKind]?.name ?? best.key;
  return { tone: 'good', text: `가장 큰 공: ${name} (준 피해의 ${best.p}%)` };
}
