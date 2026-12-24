import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

// the game's event list holds only meetings with a picture; give the test the same list the build gets
(globalThis as { __EV_ART__?: string[] }).__EV_ART__ = readdirSync('public/assets/ui').filter((f) => /^ev-[A-Za-z]+\.webp$/.test(f)).map((f) => f.slice(3, -5));

test('길 위 이벤트: no road meeting twice on one map, and none an earlier chapter already dealt (the merchant aside)', async () => {
  const { makeRoute } = await import('./route.ts');
  const { newArmy, nextChapter } = await import('./army.ts');
  const met = (rows: { event?: string }[][]) => rows.flat().map((p) => p.event).filter((e): e is string => !!e && e !== 'merchant' && e !== 'nobleCompany');
  for (let seed = 1; seed <= 30; seed++) {
    const one = met(makeRoute(seed, 1).rows);
    assert.equal(new Set(one).size, one.length, `seed ${seed}: ${one.join(',')}`);
    const army = newArmy(1, ['conscript'], seed);
    const before = new Set(met(army.route.rows));
    nextChapter(army);
    for (const e of met(army.route.rows)) assert.ok(!before.has(e), `seed ${seed}: ${e} came again in 2장`);
  }
});
