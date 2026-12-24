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
