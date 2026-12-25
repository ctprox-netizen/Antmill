import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTRINES, DOCTRINE_LIST, doctrineTier, doctrineCount, doctrineOffer } from './doctrine.ts';
import { newArmy, takeDoctrine } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle } from './battle.ts';
import type { UnitKind } from './data.ts';

test('교리: three steps at 3·6·9 of its soldiers, each with words and numbers', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 14].map((n) => doctrineTier(n)), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([3, 4, 7, 9, 10].map((n) => doctrineTier(n, 'coastLine')), [0, 1, 2, 2, 3]);
  for (const id of DOCTRINE_LIST) {
    assert.equal(DOCTRINES[id].steps.length, 3, id);
    for (const [line, fx] of DOCTRINES[id].steps) assert.ok(line.length > 4 && Object.keys(fx).length > 0, id);
  }
});

test('교리: the offer is the nearest to whole and one more, never one held; they stack', () => {
  const kinds = Array(7).fill('shieldbearer') as UnitKind[];
  assert.equal(doctrineCount('shieldWall', kinds), 7);
  const o = doctrineOffer(kinds, [], DOCTRINE_LIST, () => 0.5);
  assert.equal(o.length, 2); assert.ok(['shieldWall', 'mountainBlood'].includes(o[0]), o[0]); assert.notEqual(o[1], o[0]); // 방패병 are of the mountain too
  assert.ok(!doctrineOffer(kinds, ['shieldWall'], DOCTRINE_LIST, () => 0.5).includes('shieldWall'));
  assert.equal(doctrineOffer(kinds, ['mountainBlood'], DOCTRINE_LIST, () => 0.5)[0], 'shieldWall');
  const a = newArmy(1, ['conscript'], 4); a.docOffer = o; a.offer = ['generalHelm'];
  takeDoctrine(a, o[1]); assert.deepEqual(a.doctrines, [o[1]]);
  a.docOffer = [o[0]]; takeDoctrine(a, o[0]); assert.deepEqual(a.doctrines, [o[1], o[0]], 'they stack'); assert.equal(a.offer, undefined); assert.equal(a.docOffer, undefined);
});

test('교리: the fight counts those sent in and sets the step on them alone', () => {
  const kinds = [...Array(9).fill('shieldbearer'), 'spearman', 'spearman'] as UnitKind[];
  const a = newArmy(1, kinds as never, 21);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1; });
  const plain = startBattle(makeIsland(21), a, 21);
  a.doctrines = ['shieldWall', 'mountainBlood'];
  const b = startBattle(makeIsland(21), a, 21);
  assert.deepEqual(b.docs, [{ id: 'shieldWall', tier: 3, n: 9 }, { id: 'mountainBlood', tier: 2, n: 9 }], '부족 at 4·7·10');
  const f = b.units.find((u) => u.kind === 'shieldbearer')!.docFx!;
  assert.ok(Math.abs(f.taken! - (0.65 * 0.9 - 1)) < 1e-9, 'cuts multiplied'); assert.ok(Math.abs(f.hp! - (1.3 * 1.35 - 1)) < 1e-9, 'gains multiplied');
  assert.ok(f.anchor && f.lowHpDmg, 'both rules');
  const hp = (x: typeof b, k: string) => x.units.find((u) => u.side === 'ally' && u.kind === k)!.maxHp;
  assert.ok(hp(b, 'shieldbearer') > hp(plain, 'shieldbearer') * 1.25, 'the counted get the steps');
  assert.equal(hp(b, 'spearman'), hp(plain, 'spearman'), 'the rest do not');
  a.soldiers.slice(0, 4).forEach((s) => { s.squad = 0; }); // four left at camp: five sent in
  assert.equal(startBattle(makeIsland(21), a, 21).docs?.[0].tier, 1);
});

test('도끼 부대: three blows break a shield for good (never a general\'s); the bare man takes more, its shield guards nothing', async () => {
  const { addUnitAt, hurt, kitOf } = await import('./battle.ts');
  const { UNITS } = await import('./data.ts');
  const kinds = Array(9).fill('axeman') as UnitKind[];
  const a = newArmy(1, kinds as never, 21);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1; });
  a.doctrines = ['axeBand'];
  const b = startBattle(makeIsland(21), a, 21);
  assert.deepEqual(b.docs, [{ id: 'axeBand', tier: 3, n: 9 }]);
  const axe = b.units.find((u) => u.side === 'ally' && u.kind === 'axeman')!;
  assert.equal(axe.docFx!.shatter, 3);
  assert.ok(UNITS.ironShield.shield !== undefined && UNITS.ironShield.wall, 'a big shield of the dead');
  const foe = addUnitAt(b, 'enemy', 'ironShield', axe.x + 0.8, axe.z);
  foe.maxHp = foe.hp = 1e6;
  b.events = [];
  hurt(b, foe, 5, axe, false); hurt(b, foe, 5, axe, false);
  assert.ok(!foe.shattered, 'two blows: whole');
  hurt(b, foe, 5, axe, false);
  assert.ok(foe.shattered && foe.stun >= 1, 'the third breaks it, and it reels');
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1);
  assert.equal(kitOf(foe).shield, undefined); assert.equal(kitOf(foe).wall, undefined); assert.equal(kitOf(foe).hp, UNITS.ironShield.hp, 'only the shield goes');
  assert.ok(UNITS.ironShield.shield !== undefined, 'the kind itself is untouched');
  hurt(b, foe, 5, axe, false);
  assert.equal(b.events.filter((e) => e.type === 'shatter').length, 1, 'once');
  // arrows: the broken one takes more than a whole one of its kind, from the same bow at the same place
  const bow = addUnitAt(b, 'ally', 'crossbow', axe.x - 3, axe.z);
  const whole = addUnitAt(b, 'enemy', 'ironShield', foe.x, foe.z);
  whole.maxHp = whole.hp = 1e6; whole.facing = foe.facing;
  const took = (o: typeof foe) => { const h = o.hp; hurt(b, o, 20, bow, true); return h - o.hp; };
  assert.ok(took(foe) > took(whole) * 1.3, 'nothing between it and the arrow');
  // a general keeps its shield
  const gen = addUnitAt(b, 'enemy', 'ironShield', axe.x, axe.z + 0.8);
  gen.maxHp = gen.hp = 1e6; (gen as { gen?: unknown }).gen = {};
  for (let i = 0; i < 6; i++) hurt(b, gen, 5, axe, false);
  assert.ok(!gen.shattered, 'a general');
  // below the third step, no shield breaks
  a.soldiers.slice(0, 3).forEach((s) => { s.squad = 0; });
  const b2 = startBattle(makeIsland(21), a, 21), axe2 = b2.units.find((u) => u.side === 'ally' && u.kind === 'axeman')!;
  assert.equal(b2.docs?.[0].tier, 2);
  const foe2 = addUnitAt(b2, 'enemy', 'ironShield', axe2.x + 0.8, axe2.z); foe2.maxHp = foe2.hp = 1e6;
  for (let i = 0; i < 6; i++) hurt(b2, foe2, 5, axe2, false);
  assert.ok(!foe2.shattered);
});
