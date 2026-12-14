import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hireBoard, hireCost, hireSlot, newArmy, slotCost } from './army.ts';
import { HIRE, UNITS } from './data.ts';
import type { Place } from './route.ts';

const village = (): Place => ({ type: 'village', origin: 'coast', field: null, stock: 4, lane: 0, next: [] });

test('a village keeps its own stock, the same whatever the purse holds', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed < 60; seed++) {
    const totals = [0, 45, 300, 5000].map((gold) => {
      const army = newArmy(1, [], seed);
      army.gold = gold;
      const board = hireBoard(army, village());
      for (const row of board) assert.equal(row.length, HIRE.cols);
      return board.flat().filter(Boolean).length;
    });
    assert.ok(totals.every((t) => t === totals[0]), 'the purse does not change the stock');
    assert.ok(totals[0] >= HIRE.stockMin && totals[0] <= HIRE.stockMax);
    seen.add(totals[0]);
  }
  assert.ok(seen.size > 1, 'villages differ');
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

test('hiring costs more the further along the route: 52 at the first village, 72 at the last', () => {
  const army = newArmy(1, ['conscript'], 41);
  army.route.row = 3; assert.equal(hireCost(army), 52);
  army.route.row = 8; assert.equal(hireCost(army), 72);
});

test('2장 북방: some villages offer one dear retainer of the fjord lord, in a fourth row; the dead\'s chapter never does', async () => {
  const { settle } = await import('./army.ts');
  let offered = 0;
  for (let seed = 1; seed < 60; seed++) {
    const dead = newArmy(1, [], seed);
    assert.equal(hireBoard(dead, village()).length, 3, 'chapter one: three peoples only');
    const army = newArmy(1, [], seed);
    army.route.realm = 'north';
    const board = hireBoard(army, village());
    if (board.length === 4) {
      offered++;
      const slot = board[3][0]!;
      assert.equal(slot.kind, 'retainer');
      assert.equal(board[3].filter(Boolean).length, 1);
      assert.equal(slotCost(army, slot), hireCost(army, 'noble') + HIRE.veteranExtra + HIRE.nobleExtra);
    }
  }
  assert.ok(offered > 5 && offered < 55, `offered in ${offered}/59`);
  // a goal won in the north brings one; in chapter one, none
  const res = () => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] });
  const north = newArmy(1, [], 3); north.route.realm = 'north';
  assert.equal(settle(north, res(), false, false, 'hold').noble, 'retainer');
  assert.ok(north.soldiers.some((s) => s.kind === 'retainer'));
  const dead = newArmy(1, [], 3);
  assert.equal(settle(dead, res(), false, false, 'hold').noble, undefined);
  assert.equal(settle(north, res(), false).noble, undefined, 'no goal, no retainer');
  assert.equal(UNITS.retainer.tier, 2);
});
