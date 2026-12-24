import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step, addUnitAt } from './battle.ts';

test('횡대 돌격: with the commander down the knights leave their lanes, dressing or riding', () => {
  const b = startBattle(makeIsland(9), newArmy(1, ['conscript'], 9), 9);
  const me = b.units.find((u) => u.side === 'ally')!;
  const lead = addUnitAt(b, 'enemy', 'lionKnight', me.x + 3, me.z);
  const dressing = addUnitAt(b, 'enemy', 'lionKnight', lead.x + 1, lead.z);
  const riding = addUnitAt(b, 'enemy', 'lionKnight', lead.x - 1, lead.z);
  const lane = (go: number) => ({ sx: lead.x, sz: lead.z, ex: lead.x + 6, ez: lead.z, dir: 0, go, until: b.t + 20, hit: new Set<number>(), by: lead.id });
  dressing.lane = lane(b.t + 5); riding.lane = lane(b.t - 1);
  step(b, 0.05);
  assert.ok(dressing.lane && riding.lane, 'with the commander up they keep to the line');
  lead.hp = 0; lead.fallen = true;
  step(b, 0.05);
  assert.equal(dressing.lane, undefined); assert.equal(riding.lane, undefined);
});
