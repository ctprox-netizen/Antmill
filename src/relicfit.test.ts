import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits, newArmy } from './army.ts';

test('원거리 유물: 투척 병종만 있는 부대에는 "지금 부대와 맞음"이 뜨지 않음 (투척은 근접 병종)', () => {
  const throwers = newArmy(1, ['javelineer', 'javelineer', 'slinger', 'axethrower'], 3);
  assert.equal(fits(throwers, 'goldQuiver'), false);
  assert.equal(fits(throwers, 'arrows'), false);
  assert.equal(fits(throwers, 'whetstone'), true); // 근접 유물은 맞음
  const archers = newArmy(1, ['hunter', 'hunter', 'conscript'], 3);
  assert.equal(fits(archers, 'goldQuiver'), true);
});

test('every boss of a live realm leaves something its own: a relic, or its doctrine first', async () => {
  const { bossRelics, BOSS_DOCTRINE, CHAPTER_ONE_REALMS, realmsForChapter } = await import('./data.ts');
  for (const r of [...CHAPTER_ONE_REALMS, ...realmsForChapter(2), ...realmsForChapter(3)]) assert.ok(bossRelics(r).length + (BOSS_DOCTRINE[r] ? 1 : 0) >= 1, r);
});

test('a save that lost its five peoples gets the foe people back', async () => {
  const { load } = await import('./save.ts');
  const { newArmy } = await import('./army.ts');
  const a = newArmy(1, ['conscript'] as never, 5) as any;
  a.route.peoples = ['f_pirates', 'wetland', 'nomad'];
  const mem: Record<string, string> = {};
  const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
  const { save } = await import('./save.ts');
  save(store as never, a, 'map');
  const back = load(store as never)!;
  assert.ok(back.army.peoples?.includes('f_pirates' as never));
});
