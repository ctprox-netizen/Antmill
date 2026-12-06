import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeIsland } from './island.ts';
import { newArmy, promote, settle } from './army.ts';
import { startBattle, step, result, useSkill, unitsOn, type Battle } from './battle.ts';
import { BATTLE, UNITS } from './data.ts';
import { rng } from './hex.ts';

function run(b: Battle, seconds: number, each?: (b: Battle) => void) {
  for (let t = 0; t < seconds && b.phase !== 'over'; t += 0.05) { step(b, 0.05); each?.(b); }
}

test('a whole battle ends, and no tile ever holds more than the cap', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const army = newArmy(seed);
    army.soldiers.forEach((s, i) => { if (s.xp >= 20) promote(s, i % 2 ? 'spearman' : 'crossbow'); });
    const b = startBattle(makeIsland(seed), army, seed);
    run(b, 900, (b) => {
      for (const t of b.island.tiles.values()) assert.ok(unitsOn(b, t).length <= BATTLE.tileCap, `seed ${seed} overfull`);
    });
    assert.equal(b.phase, 'over', `seed ${seed} never ended`);
    const r = result(b);
    const rep = settle(army, r, rng(seed));
    assert.equal(rep.dead.length + rep.survived.length, r.fallen.length);
  }
});

test('a charger that runs into a spearman is stopped and hurt', () => {
  const isl = makeIsland(3);
  const army = newArmy(3);
  const b = startBattle(isl, army, 3);
  const spear = b.units.find((u) => !u.hero)!;
  spear.kind = 'spearman';
  spear.hp = spear.maxHp = UNITS.spearman.hp;
  b.phase = 'fight';
  const t = spear.tile;
  b.units.push({ ...spear, id: 999, side: 'enemy', kind: 'charger', squad: -1, soldierId: 0, hp: UNITS.charger.hp, maxHp: UNITS.charger.hp, rising: 0, charged: false, cd: 0, think: 0, tile: t });
  const charger = b.units.at(-1)!;
  for (const u of b.units) if (u !== charger && u !== spear) u.fallen = true;
  b.squads[0].hero.fallen = false; // keep the battle going
  b.squads[0].hero.tile = [...isl.tiles.values()].find((x) => x !== t)!;
  charger.cd = 0;
  for (let i = 0; i < 4 && !charger.charged; i++) step(b, 0.05);
  assert.ok(charger.charged);
  assert.ok(charger.stun > 0, 'charger stunned');
  assert.ok(charger.hp < UNITS.charger.hp, 'charger hurt');
  assert.equal(spear.hp, UNITS.spearman.hp, 'spearman untouched');
});

test('skills go on cooldown', () => {
  const b = startBattle(makeIsland(4), newArmy(4), 4);
  assert.ok(useSkill(b, 0));
  assert.ok(!useSkill(b, 0));
});
