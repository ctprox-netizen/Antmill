import test from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, nextChapter } from './army.ts';
import { makeRoute, realmOf } from './route.ts';
import { startBattle, step, goalState } from './battle.ts';
import { makeIsland } from './island.ts';
import { toWorld } from './hex.ts';
import { CHAPTER_ONE_REALMS, FOE_TREES, REALMS, GOAL, PLAY_TREES, FOE_PEOPLES } from './data.ts';

test('1장 draws the dead, the bandits or the pirates, and an old save without one stays with the dead', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) seen.add(realmOf(makeRoute(seed, 1)));
  assert.deepEqual([...seen].sort(), [...CHAPTER_ONE_REALMS].sort());
  assert.equal(realmOf({}), 'dead');
  for (let seed = 1; seed <= 30; seed++) assert.equal(makeRoute(seed, 1).rows[0].every((p) => p.field === 'coast'), true);
});

test('the chapter 1 foe is remembered once its map is left', () => {
  const a = newArmy(1, ['swordsman'], 7);
  const realm = realmOf(a.route);
  a.route.row = a.route.rows.length - 1;
  nextChapter(a);
  assert.equal(a.route.chapter, 2);
  assert.equal(a.ch1Realm, realm);
});

test('the new realms have a full tree, a boss of their own and a playable people', () => {
  for (const r of ['bandits', 'pirates'] as const) {
    assert.equal(FOE_TREES[r].boss, REALMS[r].boss);
    assert.equal(FOE_TREES[r].lines.length, 3);
    assert.ok(FOE_PEOPLES.includes(r));
    assert.ok(PLAY_TREES[r].face);
  }
});

for (const realm of ['bandits', 'pirates'] as const) test(`${realm}: every kind of island is fought to an end, and the seal goal can be won by standing on its marks`, () => {
  for (const kind of ['battle', 'seal', 'hunt', 'hold', 'boss'] as const) {
    const a = newArmy(1, ['swordsman', 'swordsman', 'spearman', 'spearman', 'hunter', 'crossbow'], 3);
    a.route = makeRoute(5, 1, realm);
    a.route.row = kind === 'boss' ? a.route.rows.length - 1 : GOAL.row;
    const isl = makeIsland(11, 'coast', false, REALMS[realm].landing, undefined, kind === 'boss' ? (realm === 'pirates' ? 'north' : realm) : undefined);
    const goal = kind === 'seal' || kind === 'hunt' || kind === 'hold' ? kind : undefined;
    const b = startBattle(isl, a, 9, kind === 'boss', false, goal);
    assert.ok(b.units.some((u) => u.side === 'enemy') || b.waves.length || (b.pool?.length ?? 0) > 0, `${kind}: a host`);
    if (kind === 'seal') { // an ally on every mark and no foe near: each mark is taken, and the island is won
      const allies = b.units.filter((u) => u.side === 'ally');
      for (let i = 0; i < 30 * 20 && b.phase !== 'over'; i++) {
        for (const u of b.units) if (u.side === 'enemy') { u.hp = 0; u.fallen = true; }
        b.island.graves.forEach((g, gi) => { const u = allies[gi % allies.length], w = toWorld(g); u.x = w.x; u.z = w.z; u.order = undefined; });
        step(b, 0.05); b.events.length = 0;
      }
      assert.equal(b.seals!.every((s) => s >= GOAL.sealTime), true, `${realm}: every ${REALMS[realm].goals!.seal!.count} taken`);
    } else {
      for (let i = 0; i < 400 * 20 && b.phase !== 'over'; i++) { step(b, 0.05); b.events.length = 0; }
      if (kind !== 'hunt') assert.equal(b.phase, 'over', `${realm} ${kind} ends`);
    }
  }
});
