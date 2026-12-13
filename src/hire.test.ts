import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hireBoard, hireCost, hireSlot, newArmy, slotCost } from './army.ts';
import { HIRE, UNITS } from './data.ts';
import type { Place } from './route.ts';

const village = (): Place => ({ type: 'village', origin: 'coast', field: null, stock: 4, lane: 0, next: [] });

test('a village offers twice what the purse could pay for, never more than its rows hold', () => {
  for (const gold of [0, 45, 100, 200, 2000]) {
    const army = newArmy(1, [], 7);
    army.gold = gold;
    const board = hireBoard(army, village());
    const total = board.flat().filter(Boolean).length;
    assert.ok(total <= Math.max(HIRE.min, Math.min(HIRE.cols * 3, 2 * Math.floor(gold / hireCost(army)))));
    assert.ok(total >= Math.min(HIRE.min, 2 * Math.floor(gold / hireCost(army))) || total >= 1);
    for (const row of board) assert.equal(row.length, HIRE.cols);
  }
});

test('each row fills from the left, lowest tier first, and a people may offer none', () => {
  let emptyRow = false;
  for (let seed = 1; seed < 40; seed++) {
    const army = newArmy(1, [], seed);
    army.gold = 140;
    army.route.row = HIRE.veteranRow;
    for (const row of hireBoard(army, village())) {
      const filled = row.filter(Boolean);
      if (!filled.length) emptyRow = true;
      assert.ok(row.slice(0, filled.length).every(Boolean), 'no gap before the last filled cell');
      const tiers = filled.map((s) => UNITS[s!.kind].tier ?? 1);
      assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b));
    }
  }
  assert.ok(emptyRow, 'some village leaves a people with no one to hire');
});

test('hiring a cell sells it, takes its price and adds the soldier', () => {
  const army = newArmy(1, [], 3);
  army.gold = 300;
  const v = village();
  const board = hireBoard(army, v);
  const r = board.findIndex((row) => row[0]);
  const slot = board[r][0]!, cost = slotCost(army, slot), before = army.soldiers.length, stock = v.stock;
  assert.ok(hireSlot(army, v, r, 0));
  assert.equal(army.gold, 300 - cost);
  assert.equal(army.soldiers.length, before + 1);
  assert.equal(v.stock, stock - 1);
  assert.ok(slot.sold);
  assert.ok(!hireSlot(army, v, r, 0), 'a sold cell cannot be hired again');
});

test("the village's own people always offer the most", () => {
  for (let seed = 1; seed < 60; seed++) for (const origin of ['coast', 'mountain', 'forest'] as const) {
    const army = newArmy(1, [], seed);
    army.gold = 45 + seed * 9;
    const v: Place = { ...village(), origin };
    const n = hireBoard(army, v).map((row) => row.filter(Boolean).length);
    const i = ['coast', 'mountain', 'forest'].indexOf(origin);
    for (let j = 0; j < 3; j++) if (j !== i) assert.ok(n[i] > n[j], `${origin} ${n}`);
  }
});
