import { test } from 'node:test';
import assert from 'node:assert/strict';
import { honorTitle, newArmy, recordBattleHistory, settle, promote, promotions, nextChapter, soldierLabel, VETERAN } from './army.ts';
import { rng } from './hex.ts';
import type { BattleResult } from './army.ts';

const result = (won: boolean, xp: number[], kills: [number, number][], fallen: number[]): BattleResult => ({
  won,
  xp: new Map(xp.map((id) => [id, 3])),
  kills: new Map(kills),
  heroKills: new Map(),
  fallen,
  fallenHeroes: [],
});

test('only soldiers who took part in a won battle receive individual records', () => {
  const army = newArmy(1, ['conscript', 'woodsman', 'conscript'], 81);
  const [fighter, fallen, waiting] = army.soldiers;
  waiting.squad = 0;
  recordBattleHistory(army, result(true, [fighter.id, fallen.id], [[fighter.id, 7], [fallen.id, 2]], [fallen.id]));

  assert.deepEqual(fighter.history, { battles: 1, kills: 7, survived: 1, falls: 0, bestIsland: 1 });
  assert.deepEqual(fallen.history, { battles: 1, kills: 2, survived: 0, falls: 1, bestIsland: 1 });
  assert.equal(waiting.history, undefined);
});

test('a failed attempt leaves no lasting record and the highest island is retained', () => {
  const army = newArmy(1, ['conscript'], 82);
  const soldier = army.soldiers[0];
  recordBattleHistory(army, result(false, [soldier.id], [[soldier.id, 99]], []));
  assert.equal(soldier.history, undefined);

  army.island = 6;
  recordBattleHistory(army, result(true, [soldier.id], [[soldier.id, 50]], []));
  army.island = 3;
  recordBattleHistory(army, result(true, [soldier.id], [[soldier.id, 50]], []));
  assert.equal(soldier.history?.bestIsland, 6);
  assert.equal(soldier.history?.kills, 100);
  assert.equal(honorTitle(soldier.history), '망자 학살자');
});

test('honor titles progress by battlefield service', () => {
  assert.equal(honorTitle(), '신병');
  assert.equal(honorTitle({ battles: 5, kills: 0, survived: 4, falls: 1, bestIsland: 2 }), '숙련병');
  assert.equal(honorTitle({ battles: 10, kills: 0, survived: 9, falls: 1, bestIsland: 4 }), '고참병');
  assert.equal(honorTitle({ battles: 20, kills: 4, survived: 10, falls: 10, bestIsland: 8 }), '백전노장');
});

test('heroes accrue combat records including zero kills and falls, but not while waiting or after defeat', () => {
  const army = newArmy(1, ['conscript'], 11);
  const h = army.heroes[0];
  recordBattleHistory(army, { ...result(true, [], [], []), heroKills: new Map([[h.id, 0]]) });
  recordBattleHistory(army, { ...result(true, [], [], []), heroKills: new Map([[h.id, 4]]), fallenHeroes:[h.id] });
  recordBattleHistory(army, result(true, [], [], []));
  recordBattleHistory(army, { ...result(false, [], [], []), heroKills: new Map([[h.id, 99]]) });
  assert.deepEqual(h.history, { battles:2, kills:4, survived:1, falls:1, bestIsland:1 });
});


test('a zero-kill frontline soldier earns a personal name on the seventh won battle, not earlier', () => {
  const a = newArmy(1, ['conscript', 'highlander', 'woodsman'], 314);
  const [front, reserve, ace] = a.soldiers;
  reserve.squad = 0;
  for (let i = 1; i <= VETERAN.nameBattles; i++) {
    const report = settle(a, result(true, [front.id, ace.id], [[ace.id, 4]], []), false);
    assert.equal(!!front.name, i === 7);
    assert.equal(!!ace.name, i >= 6);
    assert.equal(report.named.includes(front), i === 7);
    assert.equal(report.named.includes(ace), i === 6);
  }
  assert.equal(reserve.name, undefined);
  assert.equal(reserve.history, undefined);
  assert.equal(front.namedAt, 7);
  assert.notEqual(front.name, ace.name);
  const name = front.name;
  front.xp = 999;
  promote(front, promotions(front)[0]);
  nextChapter(a);
  assert.equal(front.name, name);
  assert.ok(front.promotionHistory?.length === 2);
  assert.equal(settle(a, result(true, [front.id], [], []), false).named.length, 0);
});

test('names do not alter campaign random state, and defeat grants no name', () => {
  const a = newArmy(1, ['conscript'], 42), b = newArmy(1, ['conscript'], 42);
  const [s] = a.soldiers, [t] = b.soldiers;
  s.history = { battles: 6, kills: 0, survived: 6, falls: 0, bestIsland: 6 };
  settle(a, result(false, [s.id], [[s.id, 60]], []), false);
  assert.equal(s.name, undefined);
  assert.equal(s.history.battles, 6);
  // A failed attempt consumes pre-existing settlement RNG, so reset both to the same stream.
  a.rand = rng(922); b.rand = rng(922);
  settle(a, result(true, [s.id], [], []), false);
  settle(b, result(true, [t.id], [], []), false);
  assert.ok(s.name);
  assert.equal(b.soldiers[0].name, undefined);
  assert.equal(a.rand(), b.rand());
});

test('names remain unique and a nickname is awarded once, then preserved in the memorial', () => {
  const a = newArmy(1, ['conscript', 'conscript'], 14);
  const [s, t] = a.soldiers;
  for (let i = 1; i <= 14; i++) {
    const report = settle(a, result(true, [s.id, t.id], [[s.id, 4]], []), false);
    assert.equal(report.nicknamed.includes(s), i === 12);
    assert.equal(report.nicknamed.includes(t), i === 14);
  }
  assert.notEqual(s.name, t.name);
  const label = soldierLabel(s);
  s.hurt = true;
  const report = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.equal(report.deadNames[0], label);
  assert.equal(a.fallenVeterans?.[0].name, s.name);
  assert.equal(a.fallenVeterans?.[0].nickname, s.nickname);
  assert.equal(a.fallenVeterans?.[0].history?.battles, 15);
  assert.ok(!a.soldiers.includes(s));
});

test('a wounded soldier who dies on the qualifying battle is not given a new name', () => {
  const a = newArmy(1, ['conscript'], 88), s = a.soldiers[0];
  s.history = { battles: 6, kills: 0, survived: 6, falls: 0, bestIsland: 6 };
  s.hurt = true;
  const report = settle(a, result(true, [s.id], [], [s.id]), false);
  assert.equal(report.named.length, 0);
  assert.equal(a.fallenVeterans, undefined);
});
