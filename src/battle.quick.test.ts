import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step, tileAt, type Unit } from './battle.ts';
import { BATTLE, UNITS } from './data.ts';

test('quick battle smoke: a battle initializes and advances without invalid unit state', () => {
  const army = newArmy(1, ['spearman'], 3);
  const battle = startBattle(makeIsland(3), army, 3);
  assert.ok(battle.units.length > 0);
  for (let i = 0; i < 40 && battle.phase !== 'over'; i++) step(battle, 0.05);
  for (const unit of battle.units) {
    assert.ok(Number.isFinite(unit.x) && Number.isFinite(unit.z), `invalid position for ${unit.kind}`);
    assert.ok(Number.isFinite(unit.hp), `invalid health for ${unit.kind}`);
  }
});


test('enemy detection keeps its full radius while an engaged target is abandoned at half radius', () => {
  const army = newArmy(1, ['spearman'], 17);
  const battle = startBattle(makeIsland(17), army, 17);
  battle.nextWave = Infinity;
  const ally = battle.units.find((u) => u.side === 'ally' && !u.hero)!;
  for (const u of battle.units) if (u !== ally) u.fallen = true;
  const spawnX = ally.x - BATTLE.aggro * 0.6;
  const spawnTile = tileAt(battle, spawnX, ally.z);
  assert.ok(spawnTile, 'enemy spawn tile exists');
  ally.stun = 1e9;
  const enemy: Unit = {
    ...ally, id: 99001, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false,
    x: spawnX, z: ally.z, tile: spawnTile!, post: null, foe: null, lostFoe: undefined,
    leash: { x: spawnX, z: ally.z }, hp: UNITS.skeleton.hp, maxHp: UNITS.skeleton.hp,
    rising: 0, fallen: false, think: 0, cd: 1e9, stun: 0, march: false,
  };
  battle.units = [ally, enemy];
  step(battle, 0.01);
  assert.equal(enemy.foe, ally, 'a fresh enemy detects an ally beyond the half-radius but inside the full detection radius');
  enemy.think = 0;
  step(battle, 0.01);
  assert.equal(enemy.foe, ally, 'a fresh target is not abandoned before the enemy has attacked');
  assert.equal(enemy.lostFoe, undefined, 'the pursuit leash is not active before engagement');

  enemy.engagedFoe = ally; // represents the enemy having landed an attack
  enemy.think = 0;
  step(battle, 0.01);
  assert.equal(enemy.foe, null, 'after attacking, the enemy abandons that target beyond its half-radius leash');
  assert.equal(enemy.lostFoe, ally, 'the abandoned target is remembered so it is not immediately reacquired');
});
