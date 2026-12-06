import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linked, makeIsland, steps } from './island.ts';
import { newArmy, promote, settle, hire, moveSoldier, moveHero, joinHero, type Army } from './army.ts';
import { startBattle, step, result, useSkill, tileAt, order, type Battle } from './battle.ts';
import { CAMPAIGN, PROMOTIONS, UNITS, type Origin } from './data.ts';
import type { Place } from './route.ts';

const village = (origin: Origin): Place => ({ type: 'village', origin, stock: 99, next: [] });

/** Twelve promoted soldiers (alternating branches) and both heroes. */
function veteranArmy(origin: Origin, seed: number): Army {
  const army = newArmy(origin, 1, seed);
  army.gold = 1000;
  while (army.soldiers.length < 12 && hire(army, village(origin)));
  joinHero(army, 2);
  army.soldiers.forEach((s, i) => { s.xp = CAMPAIGN.promoteXp; promote(s, PROMOTIONS[s.kind]![i % 2]); });
  return army;
}

function run(b: Battle, seconds: number, each?: (b: Battle) => void) {
  for (let t = 0; t < seconds && b.phase !== 'over'; t += 0.05) { step(b, 0.05); each?.(b); }
}

test('battles end, and nobody walks into the sea or over a cliff', () => {
  for (const origin of ['coast', 'mountain', 'forest'] as Origin[])
    for (let seed = 1; seed <= 8; seed++) {
      const army = veteranArmy(origin, seed);
      army.island = 1 + (seed % 4);
      const b = startBattle(makeIsland(seed), army, seed);
      const was = new Map(b.units.map((u) => [u, u.tile]));
      run(b, 900, (b) => {
        for (const u of b.units) {
          if (u.fallen) continue;
          const t = tileAt(b, u.x, u.z);
          assert.ok(t, `${origin} ${seed}: ${u.kind} in the sea`);
          assert.equal(t, u.tile);
          const before = was.get(u) ?? t;
          // one tick can hold two legal hops (a move, then a push), e.g. up a ramp and off its top
          const ok = before === t || linked(before, t) || steps(b.island, before).some((m) => steps(b.island, m).includes(t));
          assert.ok(ok, `${origin} ${seed}: ${u.kind} jumped a cliff`);
          was.set(u, t);
        }
      });
      assert.equal(b.phase, 'over', `${origin} ${seed} never ended`);
      const r = result(b);
      const rep = settle(army, r, false);
      assert.equal(rep.dead.length + rep.survived.length, r.fallen.length);
    }
});

test('a boss island has a general in its last landing', () => {
  const army = newArmy('coast', 1, 1);
  const b = startBattle(makeIsland(1), army, 1, true);
  assert.ok(b.waves.at(-1)!.includes('general'));
  assert.ok(!b.waves[0].includes('general'));
});

test('a charger that runs into a spearman is stopped and hurt', () => {
  const army = newArmy('coast', 1, 3);
  const b = startBattle(makeIsland(3), army, 3);
  const spear = b.units.find((u) => !u.hero)!;
  spear.kind = 'spearman';
  spear.hp = spear.maxHp = UNITS.spearman.hp;
  for (const u of b.units) if (u !== spear && !u.hero) u.fallen = true;
  b.squads[0].hero!.stun = 1e9; // keep the hero out of it
  b.squads[0].hero!.x += 0;
  b.timer = 1e9; // no waves
  b.units.push({ ...spear, id: 999, side: 'enemy', kind: 'charger', squad: -1, armyId: 0, hero: false, hp: UNITS.charger.hp, maxHp: UNITS.charger.hp,
    x: spear.x + 0.5, rising: 0, charged: false, cd: 0, think: 0, foe: null, post: null, march: false, route: null });
  const charger = b.units.at(-1)!;
  for (let i = 0; i < 20 && !charger.charged; i++) step(b, 0.05);
  assert.ok(charger.charged);
  assert.ok(charger.stun > 0, 'charger stunned');
  assert.ok(charger.hp < UNITS.charger.hp, 'charger hurt');
  assert.equal(spear.hp, UNITS.spearman.hp, 'spearman untouched');
});

test('only a squad with a hero has a skill, and it goes on cooldown', () => {
  const army = newArmy('forest', 1, 4);
  moveSoldier(army, army.squads[0].soldiers[0], 1);
  const b = startBattle(makeIsland(4), army, 4);
  assert.equal(b.squads.length, 2);
  assert.ok(useSkill(b, 0));
  assert.ok(!useSkill(b, 0));
  assert.ok(!useSkill(b, 1));
});

test('squads: soldiers move freely up to the cap, heroes swap; villages mix origins', () => {
  const army = newArmy('mountain', 1, 5);
  assert.equal(army.soldiers.length, CAMPAIGN.startSoldiers);
  assert.equal(army.squads[0].hero, 1);
  army.gold = 1000;
  while (hire(army, village('forest')));
  assert.equal(army.soldiers.length, CAMPAIGN.squads * CAMPAIGN.squadCap);
  assert.ok(army.soldiers.some((s) => s.kind === 'woodsman') && army.soldiers.some((s) => s.kind === 'highlander'));
  const v = village('coast');
  v.stock = 1;
  const gone = army.squads[2].soldiers.pop()!;
  army.soldiers = army.soldiers.filter((s) => s.id !== gone);
  assert.ok(hire(army, v));
  assert.ok(!hire(army, v), 'village ran out');
  assert.ok(!moveSoldier(army, army.squads[0].soldiers[0], 1), 'full squad refuses');
  joinHero(army, 2);
  moveHero(army, 2, 0);
  assert.equal(army.squads[0].hero, 2);
  assert.ok(army.squads.some((q) => q.hero === 1));
});

test('winning a boss island earns a hero', () => {
  const army = newArmy('coast', 1, 6);
  const res = { won: true, kills: new Map(), fallen: [], fallenHeroes: [], housesStanding: 4 };
  assert.ok(!settle(army, res, false).newHero);
  assert.ok(settle(army, res, true).newHero);
  assert.equal(army.island, 3);
});

test('a squad goes to the point tapped, not the tile centre, and hits back on the way', () => {
  const army = newArmy('coast', 1, 7);
  const b = startBattle(makeIsland(7), army, 7);
  b.timer = 1e9;
  const sq = b.squads[0].members;
  const far = [...b.island.tiles.values()].filter((t) => !t.house && !t.tree && t.ramp < 0).at(-1)!;
  const goal = { x: (far.q + far.r / 2) * 2 + 0.4, z: far.r * Math.sqrt(3) - 0.3 };
  order(b, 0, goal);
  const mid = (k: 'x' | 'z') => sq.reduce((a, u) => a + u.post![k], 0) / sq.length;
  assert.ok(Math.hypot(mid('x') - goal.x, mid('z') - goal.z) < 0.8, 'formation centred on the tap');
  // an enemy right next to a marching soldier gets hit
  const u = sq.find((m) => !m.hero)!;
  b.units.push({ ...u, id: 998, side: 'enemy', kind: 'skeleton', squad: -1, armyId: 0, hero: false, hp: 35, maxHp: 35, x: u.x + 0.5,
    rising: 0, charged: false, cd: 1e9, think: 1e9, foe: null, post: null, march: false, route: null, stun: 1e9 });
  const foe = b.units.at(-1)!;
  for (let i = 0; i < 10; i++) step(b, 0.05);
  assert.ok(u.march || foe.hp < 35, 'still marching');
  assert.ok(foe.hp < 35, 'hit while marching');
});
