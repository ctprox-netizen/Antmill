import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoute, choices, go, finished } from './route.ts';
import { ROUTE } from './data.ts';

test('every place can be reached and leads on to the end', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = makeRoute(seed, 1);
    assert.equal(r.rows.length, ROUTE.rows);
    r.rows.forEach((row, i) => {
      if (ROUTE.bossRows.includes(i)) assert.deepEqual(row.map((p) => p.type), ['boss']);
      if (i === 0) assert.ok(row.every((p) => p.type === 'battle'));
      for (const p of row) {
        if (p.type === 'village') assert.ok(p.origin && p.stock > 0);
        if (i < r.rows.length - 1) assert.ok(p.next.length > 0, `seed ${seed} row ${i} dead end`);
        for (const j of p.next) assert.ok(j >= 0 && j < r.rows[i + 1].length);
      }
      if (i > 0) row.forEach((_, j) => assert.ok(r.rows[i - 1].some((p) => p.next.includes(j)), `seed ${seed} row ${i}:${j} unreachable`));
    });
  }
});

test('walking the route only allows linked places', () => {
  const r = makeRoute(3, 1);
  assert.deepEqual(choices(r), r.rows[0].map((_, i) => i));
  while (!finished(r)) go(r, choices(r)[0]);
  assert.deepEqual(choices(r), []);
  assert.throws(() => go(r, 0));
});
