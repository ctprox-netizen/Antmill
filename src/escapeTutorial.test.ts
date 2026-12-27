import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { startBattle, step } from './battle.ts';
import { escapeHost, escapeIsland, escapeMap, escapeRoute } from './escapeTutorial.ts';
import { choices, go } from './route.ts';

test('the escape tutorial has five sequential encounters and four illustrated paths', () => {
  const army = newArmy(2, [], 4242, undefined, undefined, 'dead');
  const route = escapeRoute(army.route);
  for (const type of ['battle', 'village', 'event', 'camp', 'battle']) {
    assert.deepEqual(choices(route), [0]);
    const stop = go(route, 0);
    assert.equal(stop.type, type);
    stop.cleared = true;
  }
  assert.deepEqual(choices(route), []);
  assert.equal(escapeMap.stops.length, route.rows.length);
  assert.equal(escapeMap.bends.length, route.rows.length - 1);
});

test('each escape battlefield starts with only the tutorial army and sends human looters', () => {
  for (const place of ['gate', 'harbor'] as const) {
    const army = newArmy(2, ['conscript', 'conscript', 'highlander', 'woodsman'], 4242, undefined, undefined, 'dead');
    army.heroes = [];
    army.route = escapeRoute(army.route);
    go(army.route, 0);
    const island = escapeIsland(place);
    const host = escapeHost(place);
    const battle = startBattle(island, army, 4242, false, false, undefined, host);
    battle.nextWave = Infinity;
    for (let i = 0; i < 20; i++) step(battle, .05);
    assert.equal(battle.island.escape, place);
    assert.equal(battle.units.length, 4);
    assert.ok(battle.units.every(unit => unit.side === 'ally'));
    battle.nextWave = battle.t;
    step(battle, .05);
    assert.deepEqual(battle.units.filter(unit => unit.side === 'enemy').map(unit => unit.kind), host.waves[0]);
  }
});
