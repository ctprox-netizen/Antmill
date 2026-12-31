import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoute, hardenRoute } from './route.ts';
import { newArmy, hireCost, campHealPct } from './army.ts';
import { rollTactics } from './battle.ts';
import { ASC, ASCENSION, MAX_LEVEL, ROUTE, TACTICS } from './data.ts';

test('승천: one rule per level from 2 to the top, in order', () => {
  assert.deepEqual(ASCENSION.map((a) => a.lv), Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 2));
});

test('승천 9: the camp before the general becomes an elite fight; below 9 it stays', () => {
  const camps = (r: ReturnType<typeof makeRoute>) => r.rows[ROUTE.campRow].map((p) => p.type);
  assert.ok(camps(hardenRoute(makeRoute(5, 1), 8)).every((t) => t === 'camp'));
  const hard = hardenRoute(makeRoute(5, 1), 9);
  assert.ok(hard.rows[ROUTE.campRow].every((p) => p.type === 'elite' && p.elite && p.field));
});

test('승천 3 and 7: dearer hires, a thinner camp', () => {
  const a = newArmy(1, ['conscript'], 3), b = newArmy(1, ['conscript'], 3);
  b.level = 7;
  assert.ok(hireCost(b) > hireCost(a));
  assert.equal(campHealPct(b), Math.round(campHealPct(a) * ASC.campMul));
});

test('승천 6: the foe always has a tactic, and one more', () => {
  for (let s = 1; s < 30; s++) {
    const base = rollTactics(TACTICS.from + 4, s), more = rollTactics(TACTICS.from + 4, s, undefined, true);
    assert.ok(more.length >= 1 && more.length >= base.length);
  }
});

test('재도전: unlimited below 승천 6단계, two a run from it, and the count outlives a save', async () => {
  const { newArmy, retriesLeft, spendRetry } = await import('./army.ts'), { save, load } = await import('./save.ts');
  const a = newArmy(1, ['conscript'], 3);
  for (const lv of [0, 1, 5]) { a.level = lv; a.retriesUsed = 9; assert.equal(retriesLeft(a), Infinity); assert.ok(spendRetry(a)); }
  a.level = 6; a.retriesUsed = 0;
  assert.equal(retriesLeft(a), 2); assert.ok(spendRetry(a));
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  save(store, a, 'here'); const b = load(store)!.army;
  assert.equal(retriesLeft(b), 1); assert.ok(spendRetry(b)); assert.ok(!spendRetry(b)); assert.equal(b.retriesUsed, 2);
  b.developerMode = true; assert.equal(retriesLeft(b), Infinity);
  delete a.retriesUsed; assert.equal(retriesLeft(a), 2, 'a run begun before the count starts whole');
});

test('재도전 없이 완수 is told only of a run counted from its start', async () => {
  const { newArmy } = await import('./army.ts'), { beginHistory, archiveHistory, readHistory, unbroken } = await import('./runHistory.ts');
  for (const [used, want] of [[0, true], [1, false], [undefined, false]] as const) {
    const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const a = newArmy(1, ['conscript'], 3); a.retriesUsed = used; beginHistory(a); archiveHistory(store, a, 'clear');
    assert.equal(unbroken(readHistory(store)[0]), want);
  }
});
