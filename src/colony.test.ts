import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextUnit, popCap } from './colony.ts';

const rich = { food: 100, mineral: 100 };

test('no soldiers without a finished barracks', () => {
  assert.equal(nextUnit(rich, 4, 0, [], 'attack'), 'worker');
  assert.equal(nextUnit(rich, 4, 0, ['barracks'], 'attack'), 'soldier');
});

test('mode sets the soldier share', () => {
  assert.equal(nextUnit(rich, 4, 2, ['barracks', 'nursery'], 'expand'), 'worker');
  assert.equal(nextUnit(rich, 4, 2, ['barracks', 'nursery'], 'defend'), 'soldier');
});

test('population cap and food stop the queen', () => {
  assert.equal(popCap([]), 6);
  assert.equal(popCap(['nursery', 'nursery']), 14);
  assert.equal(nextUnit(rich, 6, 0, [], 'expand'), null);
  assert.equal(nextUnit({ food: 4, mineral: 0 }, 1, 0, [], 'expand'), null);
});
