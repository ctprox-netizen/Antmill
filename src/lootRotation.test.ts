import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armyCap, gearCandidates, gearUsers, lootOffer, newArmy, takeLoot, addRecruit, rewardGear } from './army.ts';
import { EQUIPMENT, EQUIPMENT_ON_SALE, equipmentArtId } from './equipment.ts';
import { storyChoose, forgePair } from './roadStory.ts';
import { save, load } from './save.ts';
import { rng } from './hex.ts';

const army = () => {
  const a = newArmy(1, ['hunter','pikeman','crossbow','swordsman'], 913);
  a.route.row = 3; a.route.col = 0; a.gold = 500;
  return a;
};
const memory = () => {
  const m = new Map<string,string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k,v), removeItem: (k: string) => void m.delete(k) };
};

test('ordinary cards rotate, preserve category rates, and never repeat a kind', () => {
  const a = army();
  a.rand = rng(913);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 10000; i++) {
    const prev = a.recentGear?.[0], cards = lootOffer(a);
    const types = cards.map(l => Object.keys(l)[0]);
    assert.equal(new Set(types).size, 3);
    assert.equal(cards.length, 3);
    const key = types.sort().join('/');
    counts[key] = (counts[key] ?? 0) + 1;
    const gear = cards.find(l => 'gear' in l)?.gear;
    assert.equal(a.recentGear?.[0], gear ?? null);
    if (gear) assert.notEqual(gear, prev);
    assert.ok(a.recentGear!.length <= 3);
  }
  for (const [key, rate] of Object.entries({'gear/recruit/relic': .25, 'gold/recruit/relic': .25,
      'gear/gold/recruit': .30, 'gear/recruit/training': .10, 'gold/recruit/training': .10}))
    assert.ok(Math.abs(counts[key] / 10000 - rate) < .02, JSON.stringify(counts));
});

test('skipping, saving and reloading retain rotation, offer and training payout', () => {
  const a = army(), store = memory();
  a.rand = () => .85;
  a.loot = lootOffer(a);
  const gear = a.recentGear![0];
  assert.ok(gear);
  save(store, a, 'map');
  const b = load(store)!.army;
  assert.deepEqual(b.loot, a.loot);
  assert.deepEqual(b.recentGear, [gear]);
  takeLoot(b, null);
  b.rand = () => .85;
  b.loot = lootOffer(b);
  assert.notEqual(b.recentGear![0], gear);
  const i = b.loot.findIndex(l => 'training' in l);
  assert.ok(i >= 0);
  takeLoot(b, i);
  assert.ok(b.soldiers.every(s => s.xp === 10));
});

test('no unusable drops, full roster substitutes, guide and goal rewards stay separate', () => {
  const a = army();
  while (a.soldiers.length < armyCap(a)) addRecruit(a, 'hunter');
  for (let i = 0; i < 100; i++) {
    const cards = lootOffer(a);
    assert.equal(cards.length, 3);
    assert.ok(!cards.some(l => 'recruit' in l));
    assert.ok(cards.some(l => 'gold' in l));
  }
  const before = a.recentGear;
  assert.ok(lootOffer(a, 'seal').every(l => 'doctrine' in l));
  assert.equal(a.recentGear, before);
  a.guide = [];
  assert.ok(lootOffer(a).every(l => 'gold' in l || 'recruit' in l));
  a.soldiers = [];
  assert.equal(rewardGear(a, 'ordinary'), null);
  const recruit = newArmy(1, ['conscript'], 88);
  assert.equal(gearUsers(recruit,'arrowVest').ready, 0);
  assert.ok(gearCandidates(recruit, 3).every(x => x.weight < .5));
  const hunter = newArmy(1, ['hunter'], 89);
  assert.ok(!gearCandidates(hunter, 4).some(x => x.id === 'cleaveAxe'));
});

test('forge recipes remain active across save/load, while old icon donors are refunded', () => {
  for (const i of [0,1]) {
    const a = army(), store = memory(), p = a.route.rows[3][0];
    p.type = 'event'; p.event = 'whiteSmith'; p.stock = 1;
    const pair = forgePair(a,p);
    storyChoose(a,p,2);
    save(store,a,'here');
    const b = load(store)!.army, q = b.route.rows[3][0];
    assert.deepEqual(forgePair(b,q), pair);
    b.rand = () => .1;
    storyChoose(b,q,i);
    const id = pair[1-i];
    assert.ok(EQUIPMENT_ON_SALE.includes(id));
    b.equipmentInventory!.paddedCoat = 1;
    save(store,b,'map');
    const c = load(store)!.army;
    assert.deepEqual(c.equipmentInventory, { [id]: 1 });
    assert.equal(c.gold, 440 + EQUIPMENT.paddedCoat.price);
  }
  assert.equal(equipmentArtId('arrowVest'), 'paddedCoat');
  assert.equal(equipmentArtId('pinHead'), 'barbedHead');
  assert.equal(equipmentArtId('pursuitBlade'), 'duelistSabre');
});

test('older offers recover weight and owned gear remains obtainable', () => {
  const a = newArmy(1, ['hunter'], 21);
  a.route.row = 3;
  // In an equal-weight pool this compares odds against a fresh item.
  const ratio = (ages: typeof a.recentGear) => {
    a.recentGear = ages;
    a.rand = rng(123);
    let seen = 0, fresh = 0;
    for (let i = 0; i < 5000; i++) {
      const id = rewardGear(a, 'ordinary');
      if (id === 'pinHead') seen++;
      if (id === 'fireHead') fresh++;
    }
    return seen / fresh;
  };
  assert.equal(ratio(['pinHead']), 0);
  assert.ok(Math.abs(ratio([null,'pinHead']) - .25) < .05);
  assert.ok(Math.abs(ratio([null,null,'pinHead']) - .5) < .06);
  a.equipmentInventory = { pinHead: 1 };
  assert.ok(Math.abs(ratio([]) - .2) < .04);
});
