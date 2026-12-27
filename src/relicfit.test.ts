import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits, newArmy } from './army.ts';

test('원거리 유물: 투척 병종만 있는 부대에는 "지금 부대와 맞음"이 뜨지 않음 (투척은 근접 병종)', () => {
  const throwers = newArmy(1, ['javelineer', 'javelineer', 'slinger', 'axethrower'], 3);
  assert.equal(fits(throwers, 'goldQuiver'), false);
  assert.equal(fits(throwers, 'arrows'), false);
  assert.equal(fits(throwers, 'whetstone'), true); // 근접 유물은 맞음
  const archers = newArmy(1, ['hunter', 'hunter', 'conscript'], 3);
  assert.equal(fits(archers, 'goldQuiver'), true);
});
