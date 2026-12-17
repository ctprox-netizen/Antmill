import { test } from 'node:test';
import assert from 'node:assert/strict';
import { honorTitle, newArmy, recordBattleHistory } from './army.ts';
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
