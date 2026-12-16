import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step } from './battle.ts';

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
