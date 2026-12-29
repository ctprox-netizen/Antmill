import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, guideDue, guideOpen, hireBoard, GUIDE_STEPS, GUIDE_DELEGATE_ROW } from './army.ts';
import { makeRoute } from './route.ts';
import { GOAL, ROUTE, isHouse } from './data.ts';

test('입문 해금: steps fall due along the route, in order, once', () => {
  const a = newArmy(1, ['conscript'], 3);
  assert.deepEqual(guideDue(a), [], 'a run without the guide has nothing due');
  assert.ok(GUIDE_STEPS.every((s) => guideOpen(a, s)), 'and every system open');
  a.guide = [];
  a.route.row = 0;
  assert.deepEqual(guideDue(a), []);
  assert.deepEqual(guideDue(a, true), ['hire']);
  a.guide.push('hire');
  a.route.row = GUIDE_DELEGATE_ROW - 1; assert.deepEqual(guideDue(a), [], '위임: two fights by hand first');
  a.route.row = GUIDE_DELEGATE_ROW; assert.deepEqual(guideDue(a), ['delegate']); a.guide.push('delegate');
  a.route.row = 1; assert.deepEqual(guideDue(a, true), [], 'a village on the second step: hiring only');
  a.route.row = GUIDE_DELEGATE_ROW; assert.deepEqual(guideDue(a), [], 'gear and the inn: not told on the road'); assert.deepEqual(guideDue(a, true), ['gear'], 'but in the village'); a.guide.push('gear');
  a.route.row = GOAL.row; assert.deepEqual(guideDue(a), ['formation']); a.guide.push('formation');
  a.route = makeRoute(3, 2); a.route.row = 0;
  assert.deepEqual(guideDue(a), ['relic', 'doctrine', 'house']); a.guide.push('relic', 'doctrine', 'house');
  a.route.row = GOAL.row; assert.deepEqual(guideDue(a), ['hidden']); a.guide.push('hidden');
  a.route = makeRoute(3, 3); assert.deepEqual(guideDue(a), ['perk']);
});

test('입문 해금: before their steps, no house row and no hidden 기질 on the board', () => {
  const shut = newArmy(1, ['conscript'], 11); shut.guide = []; shut.route = makeRoute(11, 2);
  const open = newArmy(1, ['conscript'], 11); open.route = makeRoute(11, 2);
  const v1 = shut.route.rows.flat().find((p) => p.type === 'village')!, v2 = open.route.rows.flat().find((p) => p.type === 'village')!;
  const b1 = hireBoard(shut, v1), b2 = hireBoard(open, v2);
  assert.ok(!b1.flat().some((x) => x && isHouse(x.origin)), 'no house before its step');
  assert.ok(b2.flat().some((x) => x && isHouse(x.origin)) || b2.length > 3, 'the open run has its house row');
  assert.ok(!b1.flat().some((x) => x?.hidden), 'no hidden 기질 before its step');
});

test('입문: the run is sure to name its best soldier after three fights, and the first fall is sure to wound', async () => {
  const { settle } = await import('./army.ts');
  const a = newArmy(1, ['conscript', 'conscript', 'conscript'], 7); a.guide = [];
  const [s1, s2] = a.soldiers;
  const fight = (fallen: number[] = []) => settle(a, { won: true, kills: new Map([[s1.id, 3], [s2.id, 1]]), heroKills: new Map(), xp: new Map(a.soldiers.map((s) => [s.id, 5])), fallen, fallenHeroes: [] } as never);
  assert.equal(fight().firstName, undefined); assert.equal(fight().firstName, undefined);
  const r = fight();
  assert.equal(r.firstName?.id, s1.id, 'the one with the most kills'); assert.ok(s1.name); assert.ok(a.guideNamed);
  assert.equal(fight().firstName, undefined, 'only once');
  fight([s2.id]);
  assert.ok(s2.hurt, 'the first fall wounds'); assert.ok(a.guideWounded);
  const plain = newArmy(1, ['conscript'], 7); assert.equal(plain.guide, undefined);
});
