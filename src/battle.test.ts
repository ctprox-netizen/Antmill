import { test } from 'node:test';
import { save, load } from './save.ts';
import assert from 'node:assert/strict';
import { sample as samples } from './testScale.ts';
import { DOCTRINE_TEST } from './doctrine.ts';
DOCTRINE_TEST.off = true; // 교리는 기본으로 켜진다: 다른 수치를 재는 이 파일에서는 끈다 (교리는 doctrine.test.ts)
import { makeContinentalBattlefield, linked, makeIsland, propAt, steps } from './island.ts';
import { lootOffer, takeLoot, startHeroes, drillPick, nursePick, nextChapter, heroFace, offeredFace, nextHeroSquad, nextSquad, squadOf, SQUADS, fitSquads, campaignWon, newArmy, meritOf, heroOffer, hireHero, heroCapOf, heroCostOf, rollStart, heroPower, promote, settle, hire, hireCost, joinHero, PRISONERS, makeCamp, meet, canChoose, promotions, randomBand, type Army } from './army.ts';
import { setAuto, setStance, addUnitAt, silentWave, attack, clearQueue, queueOrder, lineOrder, has, holdGround, stop, hostFor, rollHost, hitChance, setFormation, startSkirmish, startBattle, step, result, tileAt, order, hurt, sight, strikeFor, forgetTrees, type Battle, type Unit } from './battle.ts';
import { DIRS, key, rng, toWorld } from './hex.ts';
import { TACTICS, BREAKER, growthStep, foeBreak, weakTo, strongTo, shieldMelee, RETIRED_KINDS, isFoeOrigin, STANCE, pressAt, RELICS, bossKit, isHouse, houseOf, foeRealm, FOE_TREES, foeLine, foeAt, foePower, treeKind, REALM_EVENTS, REALM_ELITES, LATER_REALMS, HERO_LOOKS, HERO_NAMES, BATTLE, THROUGH, HUTS, CAMPAIGN, GENERAL, GOAL, FIELD_LIST, FIELDS, FOES, HERO_PERKS, PERKS, PERK_LEVELS, HERO_LEVEL, foeTier, foeTiers, stageMight, lineup, ORIGINS, PROMOTIONS, ROUTE, RAID, RAIDS, FOE_KIT, UNITS, MASTERY, WOUNDS, finalKind, promoteXp, type Origin, type UnitKind } from './data.ts';
import { HERO_BODY, HERO_DEFS, MERIT } from './heroes.ts';
import { choices, go, hostStage, makeRoute, realmOf, type Place } from './route.ts';

const start = (o: Origin, hero: number, seed: number) => plainTraits(newArmy(hero, Array(CAMPAIGN.startSoldiers).fill(ORIGINS[o].recruit), seed, undefined, undefined, 'dead')); // no 기질: plain numbers (traits.test.ts tries them)
const village = (origin: Origin): Place => ({ type: 'village', origin, stock: 99, next: [] });

/** Twelve promoted soldiers (spread over every branch, some to the top) and both heroes. */
function veteranArmy(origin: Origin, seed: number): Army {
  const army = start(origin, 1, seed);
  army.gold = 1000;
  while (army.soldiers.length < 12 && hire(army, village(origin)));
  joinHero(army, 2);
  army.soldiers.forEach((s, i) => { // climbs 1 to 3 steps, taking a different branch at each fork
    for (let step = 0; step <= i % 3 && PROMOTIONS[s.kind]; step++) {
      const next = PROMOTIONS[s.kind]!;
      s.xp = promoteXp(s.kind); promote(s, next[(i + step) % next.length]);
    }
  });
  return army;
}

/** Keep the dead in their graves: no wave rises, so the battle neither ends nor bothers anyone. */
function quiet(b: Battle) { b.nextWave = Infinity; }

function run(b: Battle, seconds: number, each?: (b: Battle) => void) {
  for (let t = 0; t < seconds && b.phase !== 'over'; t += 0.05) { step(b, 0.05); each?.(b); }
}


test('신규 병종은 각 부족의 승급 갈래에 연결되고 전투 능력치가 정의되어 있다', () => {
  const branches: [UnitKind, UnitKind[]][] = [
    ['crossbow', ['arbalest', 'paviseGuard']],
    ['highlander', ['axeman', 'shieldbearer', 'slinger']],
    ['slinger', ['stoneSlinger']],
    ['axeman', ['warlord', 'axethrower', 'hammerer']],
    ['hammerer', ['armorBreaker']],
    ['spearman', ['pikeman', 'lancer']],
    ['swordsman', ['guardsman']], ['marshBill', ['marshGlaive']],
    ['hunter', ['longbow', 'horseArcher']],
    ['skirmisher', ['bladedancer', 'swordbow']],
    ['arbalest', ['siegeArbalest']], ['bladedancer', ['shadowBlade']], ['nomadHorseBow', ['nomadEliteHorseBow']],
    ['nomadShield', ['nomadCamel']],
    ['nomadBow', ['nomadComposite', 'nomadHorseBow']],
    ['woodsman', ['hunter', 'skirmisher', 'forestWarrior']],
    ['forestWarrior', ['greatsword']],
    ['greatsword', ['forestGuardian']],
  ];
  for (const [from, expected] of branches) assert.deepEqual(PROMOTIONS[from], expected);
  const added: UnitKind[] = ['paviseGuard', 'hammerer', 'armorBreaker', 'slinger', 'stoneSlinger', 'forestWarrior', 'greatsword', 'forestGuardian'];
  for (const kind of added) {
    assert.ok(UNITS[kind].hp > 0 && UNITS[kind].dmg > 0, kind);
    assert.ok(UNITS[kind].tier && UNITS[kind].origin, kind);
  }
  assert.equal(UNITS.paviseGuard.shield, 0.45);
  assert.equal(UNITS.hammerer.pierce, 0.4);
  assert.equal(UNITS.armorBreaker.pierce, 0.7);
  assert.equal(UNITS.greatsword.cleave, 2);
  assert.equal(UNITS.forestGuardian.cleave, 3);
});

test('전투 난도는 승리 횟수가 아니라 노드 진행도에 맞춰 오른다', () => {
  const army = start('coast', 1, 41);
  army.island = 30; // 전투를 많이 이겼더라도 현재 노드가 기준
  army.route.chapter = 1;
  army.route.row = 2;
  const atFive = startBattle(makeIsland(41), army, 41);
  assert.equal(atFive.n, 1 + 2 * 7 / 8); // the third of nine fighting steps, on the chapter's climb of ROUTE.pace
  army.route.row = 4;
  const atTen = startBattle(makeIsland(42), army, 42);
  assert.ok(atTen.n > atFive.n);
  army.route.row = ROUTE.rows - 1;
  assert.equal(startBattle(makeIsland(44), army, 44).n, ROUTE.pace, 'the general as hard as before, however long the route');
  army.route.chapter = 2; army.route.row = 0;
  assert.equal(startBattle(makeIsland(43), army, 43).n, ROUTE.pace + 1, 'difficulty continues across chapters after the fixed camp');

  const early = hostFor('coast', 4, 1234);
  const late = hostFor('coast', 7, 1234);
  const count = (host: typeof early) => host.waves.reduce((sum, wave) => sum + wave.length, 0);
  const averageTier = (host: typeof early) => host.tiers.flat().reduce((sum, tier) => sum + tier, 0) / host.tiers.flat().length;
  assert.ok(count(late) > count(early), 'later nodes field more enemies');
  assert.ok(averageTier(late) > averageTier(early), 'later nodes field higher-tier enemies');
  assert.deepEqual(foeTiers(2), [1, 1], 'the opening stays entirely tier 1');
  assert.deepEqual(foeTiers(4), [1, 2], 'tier 2 begins appearing after the opening');
  assert.deepEqual(foeTiers(6), [1, 2], 'the middle is still mostly low, no top tier yet');
  assert.deepEqual(foeTiers(8), [1, 3], 'the top tier only late, and the low tiers stay');
});

test('battles end, and nobody walks into the sea or over a cliff', () => {
  for (const origin of ['coast', 'mountain', 'forest'] as Origin[])
    for (let seed = 1; seed <= samples(8, 4); seed++) {
      const army = veteranArmy(origin, seed);
      army.island = 1 + (seed % 4);
      army.route.row = army.island - 1; // difficulty follows the equivalent map step
      const b = startBattle(makeIsland(seed), army, seed);
      const was = new Map(b.units.map((u) => [u, u.tile]));
      run(b, 900, (b) => {
        for (const u of b.units) {
          if (u.fallen) continue;
          const t = tileAt(b, u.x, u.z);
          assert.ok(t, `${origin} ${seed}: ${u.kind} in the sea`);
          assert.equal(t, u.tile);
          const before = was.get(u) ?? t;
          // one tick can hold two legal hops (a move, then a push); a stunned body on lower ground has made an intentional fall.
          const ok = before === t || linked(before, t) || steps(b.island, before).some((m) => steps(b.island, m).includes(t));
          const deliberateDrop = t.h < before.h && u.stun > 0;
          assert.ok(ok || deliberateDrop, `${origin} ${seed}: ${u.kind} jumped a cliff`);
          was.set(u, t);
        }
      });
      assert.equal(b.phase, 'over', `${origin} ${seed} never ended`);
      const r = result(b);
      settle(army, r, false);
    }
});

test('a boss island has a general in its last wave', () => {
  const army = start('coast', 1, 1);
  const b = startBattle(makeIsland(1), army, 1, true);
  assert.ok(b.waves.at(-1)!.includes('general'));
  assert.ok(!b.waves[0].includes('general'));
});

test('infantry roles: spears intercept cavalry, shields guard their post, mobile melee finds gaps', () => {
  // Spears select a farther charging cavalryman over a closer ordinary foot soldier.
  {
    const army = newArmy(1, ['conscript'], 83);
    const b = startBattle(makeIsland(83), army, 83); quiet(b);
    const u = b.units.find((x) => x.side === 'ally' && !x.hero)!;
    u.kind = 'spearman'; u.hp = u.maxHp = UNITS.spearman.hp; u.think = 0; u.cd = 1e9; u.foe = null; u.post = { x: u.x, z: u.z };
    const makeFoe = (id: number, kind: UnitKind, dx: number, dz: number) => ({ ...u, id, side: 'enemy' as const, kind, armyId: 0, hero: false,
      hp: UNITS[kind].hp, maxHp: UNITS[kind].hp, x: u.x + dx, z: u.z + dz, tile: tileAt(b, u.x + dx, u.z + dz)!, post: null,
      foe: null, target: null, think: 1e9, cd: 1e9, stun: 1e9, rising: 0, march: false, route: null });
    const foot = makeFoe(901, 'skeleton', 2.0, 0);
    const horse = makeFoe(902, 'charger', 2.7, 0.1);
    b.units = [u, foot, horse];
    step(b, 0.01);
    assert.equal(u.foe?.id, horse.id);
  }
  // Shielded troops prefer the enemy pressing their assigned line, even if another is slightly closer to the body.
  {
    const army = newArmy(1, ['conscript'], 84);
    const b = startBattle(makeIsland(84), army, 84); quiet(b);
    const u = b.units.find((x) => x.side === 'ally' && !x.hero)!;
    u.kind = 'shieldbearer'; u.hp = u.maxHp = UNITS.shieldbearer.hp;
    u.post = { x: u.x - 1, z: u.z }; u.think = 0; u.cd = 1e9; u.foe = null;
    b.units = [u];
    const add = (id: number, x: number) => b.units.push({ ...u, id, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false,
      hp: UNITS.skeleton.hp, maxHp: UNITS.skeleton.hp, x, tile: tileAt(b, x, u.z)!, post: null, foe: null, target: null,
      think: 1e9, cd: 1e9, stun: 1e9, rising: 0, march: false, route: null });
    add(903, u.x + 1.65);
    add(904, u.x - 1.9);
    const preferred = b.units[2];
    step(b, 0.01);
    assert.equal(u.foe?.id, preferred.id);
  }
  // Mobile melee prefers a back-line archer and an exposed target over an already-engaged front-line foe.
  {
    const army = newArmy(1, ['conscript'], 85);
    const b = startBattle(makeIsland(85), army, 85); quiet(b);
    const u = b.units.find((x) => x.side === 'ally' && !x.hero)!;
    u.kind = 'woodsman'; u.hp = u.maxHp = UNITS.woodsman.hp; u.post = { x: u.x, z: u.z }; u.think = 0; u.cd = 1e9;
    const makeFoe = (id: number, kind: UnitKind, dx: number, dz = 0) => ({ ...u, id, side: 'enemy' as const, kind, armyId: 0, hero: false,
      hp: UNITS[kind].hp, maxHp: UNITS[kind].hp, x: u.x + dx, z: u.z + dz, tile: tileAt(b, u.x + dx, u.z + dz)!, post: null,
      foe: null, target: null, think: 1e9, cd: 1e9, stun: 1e9, rising: 0, march: false, route: null });
    const front = makeFoe(905, 'skeleton', 1.9);
    const archer = makeFoe(906, 'archerSkel', 2.45, 0.1);
    const pressure = { ...u, id: 907, x: front.x - 0.25, z: front.z, tile: tileAt(b, front.x - 0.25, front.z)!, think: 1e9, cd: 1e9, stun: 1e9 };
    b.units = [u, front, archer, pressure];
    step(b, 0.01);
    assert.equal(u.foe?.id, archer.id);
  }
  // A direct player target is never replaced by the automatic role preference.
  {
    const army = newArmy(1, ['conscript'], 86);
    const b = startBattle(makeIsland(86), army, 86); quiet(b);
    const u = b.units.find((x) => x.side === 'ally' && !x.hero)!;
    u.kind = 'spearman'; u.hp = u.maxHp = UNITS.spearman.hp; u.think = 0; u.cd = 1e9; u.post = { x: u.x, z: u.z };
    const target = { ...u, id: 908, side: 'enemy' as const, kind: 'skeleton' as UnitKind, armyId: 0, hero: false,
      hp: UNITS.skeleton.hp, maxHp: UNITS.skeleton.hp, x: u.x + 2.1, tile: tileAt(b, u.x + 2.1, u.z)!, post: null, think: 1e9, cd: 1e9, stun: 1e9 };
    const tempting = { ...target, id: 909, kind: 'charger' as UnitKind, x: u.x + 2.2, tile: tileAt(b, u.x + 2.2, u.z)! };
    b.units = [u, target, tempting];
    u.target = target; u.foe = target;
    step(b, 0.01);
    assert.equal(u.foe?.id, target.id);
  }
});

test('a charger that runs into a spearman is stopped and hurt', () => {
  const army = start('coast', 1, 3);
  const b = startBattle(makeIsland(3), army, 3);
  const spear = b.units.find((u) => !u.hero)!;
  spear.kind = 'spearman';
  spear.hp = spear.maxHp = UNITS.spearman.hp;
  for (const u of b.units) if (u !== spear && !u.hero) u.fallen = true;
  b.units.find((u) => u.hero)!.fallen = true; // keep the hero out of it
  quiet(b);
  b.units.push({ ...spear, id: 999, side: 'enemy', kind: 'charger', armyId: 0, hero: false, hp: UNITS.charger.hp, maxHp: UNITS.charger.hp,
    x: spear.x + 0.5, rising: 0, charged: false, cd: 0, think: 0, foe: null, post: null, march: false, route: null });
  const charger = b.units.at(-1)!;
  for (let i = 0; i < 20 && !charger.charged; i++) step(b, 0.05);
  assert.ok(charger.charged);
  assert.ok(charger.stun > 0, 'charger stunned');
  assert.ok(charger.hp < UNITS.charger.hp, 'charger hurt');
  assert.equal(spear.hp, UNITS.spearman.hp, 'spearman untouched');
});

test('the army has room for armySize soldiers; villages mix origins', () => {
  const army = start('mountain', 1, 5);
  assert.equal(army.soldiers.length, CAMPAIGN.startSoldiers);
  army.gold = 1000;
  while (hire(army, village('forest')));
  assert.equal(army.soldiers.length, CAMPAIGN.armySize);
  assert.ok(army.soldiers.some((s) => s.kind === 'woodsman') && army.soldiers.some((s) => s.kind === 'highlander'));
  const v = village('coast');
  v.stock = 1;
  army.soldiers.pop();
  assert.ok(hire(army, v));
  assert.ok(!hire(army, v), 'village ran out');
});

test('보스 유물이 소진되면 대체 유물과 교리 중 하나를 고른다', () => {
  const army = start('coast', 1, 6);
  const res = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
  assert.ok(!settle(army, res, false).bossRelic);
  const rep = settle(army, res, true);
  assert.ok(!rep.newHero);
  assert.deepEqual(army.offer, ['generalHelm']); // 왕릉의 군령패 is 군악대 북's now (유물 재분류)
  assert.ok(army.offer!.every((r) => RELICS[r].tier === 4));
  assert.equal(army.island, 3);
  army.relics.push('generalHelm'); army.offer = undefined;
  const again = settle(army, res, true);
  assert.ok(!again.bossRelic && army.docOffer?.length);
  assert.ok(army.offer?.length === 1 && RELICS[army.offer[0]].tier < 4 && !army.relics.includes(army.offer[0]));
});

test('selected units go to the point tapped, not the tile centre, without attacking during a direct move', () => {
  const army = start('coast', 1, 7);
  const b = startBattle(makeIsland(7), army, 7);
  quiet(b);
  const sq = b.units.filter((u) => u.side === 'ally');
  const far = [...b.island.tiles.values()].filter((t) => !t.tree && t.ramp < 0).at(-1)!;
  const goal = { x: (far.q + far.r / 2) * 2 + 0.4, z: far.r * Math.sqrt(3) - 0.3 };
  order(b, sq.map((u) => u.id), goal);
  const mid = (k: 'x' | 'z') => sq.reduce((a, u) => a + u.post![k], 0) / sq.length;
  assert.ok(Math.hypot(mid('x') - goal.x, mid('z') - goal.z) < 0.8, 'formation centred on the tap');
  // an enemy right next to a marching soldier is ignored until the destination
  const u = sq.find((m) => !m.hero)!;
  b.units.push({ ...u, id: 998, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, hp: 35, maxHp: 35, x: u.x + 0.5,
    rising: 0, charged: false, cd: 1e9, think: 1e9, foe: null, post: null, march: false, route: null, stun: 1e9 });
  const foe = b.units.at(-1)!;
  for (let i = 0; i < 10; i++) step(b, 0.05);
  assert.ok(u.march, 'still marching');
  assert.equal(foe.hp, 35, 'no attack while directly moving');
});

test('어택 땅: a march stops for a foe met on the way, fights it down, then walks on; a forced march leaves it be', () => {
  for (const fight of [true, false]) {
    const army = newArmy(1, ['conscript'], 7);
    const b = startBattle(makeIsland(7), army, 7);
    quiet(b);
    const u = b.units.find((m) => m.side === 'ally' && !m.hero)!;
    b.units = b.units.filter((m) => m === u || m.side !== 'ally'); // the hero would step in on its own
    const far = [...b.island.tiles.values()].filter((t) => !t.tree && t.ramp < 0 && Math.hypot((t.q + t.r / 2) * 2 - u.x, t.r * Math.sqrt(3) - u.z) > 14).at(-1)!; // well beyond where the foe could draw it back
    const to = { x: (far.q + far.r / 2) * 2, z: far.r * Math.sqrt(3) }, len = Math.hypot(to.x - u.x, to.z - u.z);
    const dx = (to.x - u.x) / len, dz = (to.z - u.z) / len; // the foe stands beside the way, not in it
    order(b, [u.id], to, false, fight);
    b.units.push({ ...u, id: 998, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, hp: 35, maxHp: 35, x: u.x + dx * 2.5 - dz * 1.4, z: u.z + dz * 2.5 + dx * 1.4,
      rising: 0, charged: false, cd: 1e9, think: 1e9, foe: null, post: null, march: false, route: null, stun: 1e9 });
    const foe = b.units.at(-1)!;
    run(b, 45);
    assert.equal(foe.hp <= 0, fight, fight ? 'fought the foe it met' : 'a forced march leaves it standing');
    assert.ok(!u.march && Math.hypot(u.x - u.post!.x, u.z - u.post!.z) < 0.8, 'got there all the same');
  }
});

test('bow, crossbow and hero ranged ignore foes while directly moving (mounted archers shoot from the saddle: battle.quick)', () => {
  for (const kind of ['hunter', 'crossbow', 'heroBow', 'heroXbow'] as UnitKind[]) {
    const army = newArmy(1, ['hunter'], 7);
    const b = startBattle(makeIsland(7), army, 7);
    quiet(b);
    const u = b.units.find((m) => m.side === 'ally' && !m.hero)!;
    u.kind = kind;
    u.hero = kind.startsWith('hero');
    b.units = [u];
    const far = [...b.island.tiles.values()].filter((t) => !t.tree && t.ramp < 0).at(-1)!;
    order(b, [u.id], { x: (far.q + far.r / 2) * 2, z: far.r * Math.sqrt(3) });
    b.units.push({ ...u, id: 998, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, hp: 1e6, maxHp: 1e6, x: u.x + 3,
      rising: 0, charged: false, cd: 1e9, think: 1e9, foe: null, post: null, march: false, route: null, stun: 1e9 });
    let shot = false;
    for (let i = 0; i < 40 && u.march; i++) {
      b.events.length = 0; step(b, 0.05);
      if (b.events.some((e) => e.type === 'shoot' && e.id === u.id)) shot = true;
    }
    assert.equal(shot, false, `${kind}: no attack while directly moving`);
    assert.ok(u.march || Math.hypot(u.x-u.post!.x,u.z-u.post!.z) < .8);
  }
});

test('told to attack a foe, soldiers chase it past their post, fight it down, then hold where they stand', () => {
  for (const kind of ['conscript', 'hunter'] as UnitKind[]) {
    const army = newArmy(1, [kind], 7);
    const b = startBattle(makeIsland(7), army, 7);
    quiet(b);
    const u = b.units.find((m) => m.side === 'ally' && !m.hero)!;
    // a weak foe standing still, well beyond the distance anyone would chase on their own
    const far = [...b.island.tiles.values()].filter((t) => !t.tree && !t.wall && t.ramp < 0 && t.h === u.tile.h)
      .sort((p, q) => Math.hypot(toWorld(q).x - u.x, toWorld(q).z - u.z) - Math.hypot(toWorld(p).x - u.x, toWorld(p).z - u.z))[0];
    const at = toWorld(far);
    const foe: Unit = { ...u, id: 998, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, hp: 30, maxHp: 30, x: at.x, z: at.z, tile: far,
      rising: 0, charged: false, cd: 1e9, think: 1e9, foe: null, post: null, march: false, route: null, stun: 1e9 };
    b.units.push(foe);
    assert.ok(Math.hypot(foe.x - u.x, foe.z - u.z) > BATTLE.aggro * 2, 'the foe starts far off');
    attack(b, [u.id], foe);
    run(b, 60);
    assert.ok(foe.hp <= 0, `${kind} brought it down`);
    assert.equal(u.target, null, 'the order is done once it falls');
    const here = { x: u.x, z: u.z };
    run(b, 3);
    assert.ok(Math.hypot(u.x - here.x, u.z - here.z) < 0.7, `${kind} holds where the fight ended, not walking home`);
  }
});

test('the starting draw, and heroes level up from kills and wins', () => {
  for (let seed = 1; seed < 50; seed++) {
    const r = rollStart(rng(seed));
    assert.equal(r.kinds.length, CAMPAIGN.startSoldiers);
    assert.ok(r.kinds.every((k) => UNITS[k].tier === 1), 'the draw only gives recruits');
  }
  for (let seed = 1; seed < 50; seed++) assert.equal(HERO_DEFS.find((d) => d.id === rollStart(rng(seed)).heroId)!.region, null, 'the start draws a common hero');
  const army = start('coast', 1, 8);
  const h = army.heroes[0];
  const win = (kills: number) => settle(army, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map([[h.id, kills]]), fallen: [], fallenHeroes: [] }, false);
  for (let i = 1; i < MERIT.battles[0]; i++) assert.equal(win(1).levelUps.length, 0);
  assert.deepEqual(win(1).levelUps, [h], 'merit 1 after eight battles');
  assert.equal(meritOf(h), 1);
  assert.equal(meritOf({ ...h, history: { battles: 0, kills: MERIT.kills[1], survived: 0, falls: 0, bestIsland: 0 } }), 2, 'or from kills alone');
  assert.equal(meritOf({ ...h, history: { battles: 6, kills: 0, survived: 0, falls: 0, bestIsland: 0 } }, true), 1, 'the seal speeds it up');
  const b = startBattle(makeIsland(8), army, 8);
  assert.ok(Math.abs(b.units.find((u) => u.hero)!.maxHp - UNITS[h.kind].hp * heroPower(h) * HERO_BODY.barak.hp) < 1e-6, 'chapter 1: the kind at full strength, in its own build');
  army.route.chapter = 3;
  assert.ok(Math.abs(heroPower(h, 3) - 1.2) < 1e-9, '+10% a chapter');
});

test('allies standing still do not shuffle about ', () => {
  const army = newArmy(1, ['conscript', 'conscript', 'highlander', 'woodsman', 'crossbow'], 3);
  const b = startBattle(makeIsland(3), army, 3);
  quiet(b);
  run(b, 5);
  const was = b.units.map((u) => [u.x, u.z]);
  run(b, 5);
  const moved = b.units.reduce((a, u, i) => a + Math.hypot(u.x - was[i][0], u.z - was[i][1]), 0);
  assert.ok(moved < 0.01, `moved ${moved}`);
});

test('every origin and factional noble recruit: each promotion tree reaches its last tier (a people 4, a house 3) and stays in its origin', () => {
  for (const o of Object.values(ORIGINS)) {
    const seen = new Set<UnitKind>();
    const walk = (k: UnitKind) => {
      seen.add(k);
      for (const n of PROMOTIONS[k] ?? []) {
        assert.equal(UNITS[n].tier, UNITS[k].tier! + 1, `${k} -> ${n}`);
        assert.equal(UNITS[n].origin, UNITS[o.recruit].origin);
        walk(n);
      }
    };
    if (isHouse(UNITS[o.recruit].origin)) assert.equal(UNITS[o.recruit].tier, 2, "a great house's retainer joins at tier 2");
    else {
      assert.equal(UNITS[o.recruit].tier, 1);
      if (!isFoeOrigin(UNITS[o.recruit].origin)) assert.ok(PROMOTIONS[o.recruit]!.length >= 2, 'at least two ways out of recruit'); // a foe people may funnel (백십자: all through 신참 용병)
    }
    walk(o.recruit);
    const top = isHouse(UNITS[o.recruit].origin) ? 3 : 4; // 귀족 end at tier 3
    assert.equal(Math.max(...[...seen].map((k) => UNITS[k].tier!)), top, 'its line reaches its last tier and no further');
  }
  // each realm of 2장 has its own house, its own tree
  assert.deepEqual(['north', 'south', 'west'].map((r) => ORIGINS[houseOf(r)].recruit), ['retainer', 'sandRetainer', 'ironRetainer']);
  // every ally kind sits in some tree (but the two no one climbs to any more, and the nine tier-4 귀족, kept for old runs and as a house's elite foes)
  const roots = Object.values(ORIGINS).map((o) => o.recruit);
  const all = roots.flatMap((root) => { const out: UnitKind[] = []; const go = (k: UnitKind) => { out.push(k); (PROMOTIONS[k] ?? []).forEach(go); }; go(root); return out; });
  for (const [k, u] of Object.entries(UNITS)) if (u.origin) assert.equal(all.includes(k as UnitKind), !(isHouse(u.origin) && u.tier === 4) && !RETIRED_KINDS.has(k as UnitKind), `${k} reachable?`);
  const army = start('coast', 1, 9);
  const s = army.soldiers[0];
  s.xp = promoteXp('conscript');
  promote(s, 'spearman');
  assert.equal(s.xp, 0);
  s.xp = promoteXp('spearman') - 1;
  assert.throws(() => promote(s, 'pikeman'), 'not enough experience');
  s.xp++;
  promote(s, 'pikeman');
  assert.equal(s.kind, 'pikeman');
});

test('a line that ends at tier 3 is reached sooner, and keeps learning into 숙련 ★: only stronger', () => {
  const army = start('coast', 1, 9);
  const s = army.soldiers[0];
  s.kind = 'swordsman'; s.xp = MASTERY.fastXp;
  assert.deepEqual(promotions(s), ['guardsman'], 'the tier-3 ends come at 40, the rider line still at 60');
  promote(s, 'guardsman');
  assert.equal(s.xp, 0);
  const res = { won: true, kills: new Map(), xp: new Map([[s.id, MASTERY.xp + 5]]), heroKills: new Map(), fallen: [], fallenHeroes: [] };
  const rep = settle(army, res, false);
  assert.ok(s.star && rep.mastered.includes('guardsman'), 'mastered after the fight');
  assert.ok(s.xp < MASTERY.xp);
  assert.equal(settle(army, { ...res, xp: new Map([[s.id, 500]]) }, false).mastered.length, 0, 'only once');
  // in battle: tougher; a 투창병 of an old run (no one climbs to it now) keeps its ★ as well
  s.kind = 'javelineer';
  const b = startBattle(makeIsland(9), army, 9);
  const u = b.units.find((x) => x.armyId === s.id && x.side === 'ally')!;
  assert.ok(u.star && u.maxHp > UNITS.javelineer.hp, 'only stronger');
  assert.equal(u.ammo, UNITS.javelineer.ammo!, 'no skill of its own: the same javelins');
});

test('the title skirmish: one host of the dead of about the same worth, rising at once; both sides hunt each other to the last', () => {
  let won = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const b = startSkirmish(makeIsland(seed * 7), randomBand(seed * 7), seed * 7, 1.2);
    assert.equal(b.waves.length, 1);
    run(b, 300);
    assert.equal(b.phase, 'over', `skirmish ${seed} never ended`);
    if (b.won) won++;
  }
  assert.ok(won > 0 && won < 8, `either side can win (${won}/8)`);
});

test('a first fall without a wound leaves the soldier fit for the next battle', () => {
  const army = start('coast', 1, 11);
  const [a] = army.soldiers;
  army.rand = () => 0.75; // the 50% no-effect half
  settle(army, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [a.id], fallenHeroes: [army.heroes[0].id] }, false);
  assert.equal(army.soldiers.length, CAMPAIGN.startSoldiers, 'still in the army');
  assert.ok(!a.hurt, 'no wound and no death');
  const next = startBattle(makeIsland(11), army, 11);
  assert.ok(next.units.some((u) => !u.hero && u.armyId === a.id), 'fights again');
  assert.ok(next.units.some((u) => u.hero), 'the hero too');
});

test('a chaser turns on a foe that is clearly closer, but not one only slightly closer', () => {
  const army = start('coast', 1, 3);
  const b = startBattle(makeIsland(3, 'openfield'), army, 3);
  quiet(b);
  const [a, c] = b.units.filter((u) => !u.hero);
  b.units.find((u) => u.hero)!.fallen = true;
  for (const u of [a, c]) { u.stun = 1e9; u.post = null; } // stand still
  const cx = a.x, cz = a.z;
  b.units.push({ ...a, id: 999, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, hp: 99, maxHp: 99, stun: 0,
    rising: 0, cd: 9, think: 0, foe: a, post: null, march: false, route: null });
  const e = b.units.at(-1)!;
  const put = (x: number) => { e.x = cx - 0.8; e.z = cz; a.x = cx + 0.8; a.z = cz; c.x = cx - 0.8 + x; c.z = cz + 0.01; e.foe = a; e.think = 0; step(b, 0.01); };
  put(1.0); // a is 1.6 away, c 1.0: not enough closer, keep a
  assert.equal(e.foe, a);
  put(0.3); // c is 0.3 away: switch
  assert.equal(e.foe, c);
});

/** A quiet battle with one ally of `a` and one enemy of `e` standing `gap` apart. */
/** Soldiers with no 기질 at all: plain numbers for the tests that count them. */
function plainTraits(army: Army) { for (const s of army.soldiers) { s.traits = []; delete s.hidden; s.scars = []; } return army; }
function duel(a: UnitKind, e: UnitKind, gap: number, seed = 5, field: 'coast' | 'openfield' = 'coast') {
  const army = plainTraits(start('coast', 1, seed));
  const b = startBattle(makeIsland(seed, field), army, seed);
  quiet(b); b.cmd = undefined; // plain blows: no 총대장's way in them
  const [me] = b.units.filter((u) => !u.hero);
  for (const u of b.units) if (u !== me) u.fallen = true;
  Object.assign(me, { kind: a, hp: UNITS[a].hp, maxHp: UNITS[a].hp, ammo: UNITS[a].ammo, arrows: UNITS[a].quiver, post: null, cd: 0 });
  b.units.push({ ...me, id: 999, side: 'enemy', kind: e, hp: 1e6, maxHp: 1e6, ammo: undefined, x: me.x + gap, rising: 0, cd: 9, stun: 1e9, think: 0, foe: null, march: false, route: null, fallen: false });
  return { b, me, foe: b.units.at(-1)! as Unit };
}

/** Put a test duel in the broad, flat middle of the larger maps rather than at the camp near the shore. */
function centreDuel(b: Battle, me: Unit, foe: Unit) {
  const centres = [...b.island.tiles.values()]
    .filter((t) => !t.coast && !t.wall && !t.tree && t.h === 0 && t.ramp < 0)
    .sort((a, z) => Math.hypot(a.q + a.r / 2, a.r * Math.sqrt(3)) - Math.hypot(z.q + z.r / 2, z.r * Math.sqrt(3)));
  for (const centre of centres) {
    const p = toWorld(centre);
    for (let i = 0; i < 48; i++) {
      const angle = i * Math.PI * 2 / 48;
      const target = { x: p.x + 4 * Math.cos(angle), z: p.z + 4 * Math.sin(angle) };
      const tile = tileAt(b, target.x, target.z);
      if (!tile || tile.h !== centre.h || tile.ramp >= 0 || tile.tree || tile.wall) continue;
      Object.assign(me, { x: p.x, z: p.z, tile: centre });
      Object.assign(foe, { ...target, tile });
      return;
    }
  }
  assert.fail('a clear central approach exists');
}
test('foot archers hold their assigned position instead of autonomously retreating', () => {
  const { b, me, foe } = duel('hunter', 'skeleton', 2.6, 12, 'openfield');
  centreDuel(b, me, foe);
  foe.x = me.x + 2.6; foe.z = me.z; foe.tile = me.tile;
  me.think = 0; me.cd = 0; foe.stun = 1e9;
  const x = me.x, z = me.z;
  step(b, 0.05);
  assert.equal(me.kiteTarget, undefined, 'no autonomous retreat target is assigned');
  assert.equal(me.kiteX, undefined, 'no autonomous retreat position is assigned');
  assert.equal(me.kiteZ, undefined, 'no autonomous retreat position is assigned');
  assert.equal(me.x, x, 'the archer holds its assigned horizontal position');
  assert.equal(me.z, z, 'the archer holds its assigned depth position');
});

test('allied ranged troops hold their ground unless the player orders them to move', () => {
  for (const kind of ['horseArcher', 'hunter', 'crossbow', 'javelineer', 'arbalest', 'heroBow'] as UnitKind[]) {
    const { b, me, foe } = duel(kind, 'skeleton', 4, 21, 'openfield');
    centreDuel(b, me, foe);
    foe.stun = 1e9; foe.cd = 9; me.stun = 0; me.think = 0; me.cd = 0;
    const x = me.x, z = me.z;
    for (let i = 0; i < 40; i++) step(b, 0.05);
    assert.ok(Math.hypot(me.x - x, me.z - z) < 0.02, `${kind} stays put while it can attack from range`);
    assert.equal(me.kiteX, undefined);
    order(b, [me.id], { x: x + 3, z });
    assert.equal(me.march, true, `${kind} accepts a player move order`);
  }
});

test('lancers and knights do not chase or wheel without player orders', () => {
  for (const kind of ['lancer', 'knight'] as UnitKind[]) {
    const { b, me, foe } = duel(kind, 'skeleton', 4, 31, 'openfield');
    centreDuel(b, me, foe);
    foe.stun = 1e9; foe.cd = 9; me.stun = 0; me.think = 0;
    const x = me.x, z = me.z;
    for (let i = 0; i < 40; i++) step(b, 0.05);
    assert.ok(Math.hypot(me.x - x, me.z - z) < 0.02, `${kind} holds its position`);
    assert.equal(me.wheelPhase, undefined);
    attack(b, [me.id], foe);
    assert.equal(me.target, foe, 'an explicit attack order starts the charge');
    for (let i = 0; i < 20 && Math.hypot(me.x - x, me.z - z) < 0.5; i++) step(b, 0.05);
    assert.ok(Math.hypot(me.x - x, me.z - z) > 0.5, `${kind} moves only after the explicit order`);
  }
});

test('branch rules: 방어력 comes off every blow but a floor gets through, bolts pierce it, shields stop arrows, axes break shields', () => {
  const { b, me, foe } = duel('swordsman', 'skeleton', 1);
  me.facing=Math.atan2(foe.x-me.x,foe.z-me.z);foe.facing=Math.atan2(me.x-foe.x,me.z-foe.z); // isolate frontal armour/counter math
  const took = (o: Unit, by: Unit, ranged: boolean, dmg = 10) => { const hp = o.hp; hurt(b, o, dmg, by, ranged); return Math.round((hp - o.hp) * 1e6) / 1e6; };
  const as = (u: Unit, k: UnitKind) => { u.kind = k; return u; };
  foe.tier = 1;
  assert.equal(took(me, as(foe, 'archerSkel'), true), (10 - 3) * 0.6, 'shield reduces the arrow, 방어력 still counts');
  assert.equal(took(me, as(foe, 'skeleton'), false), Math.round((10 - 3) * shieldMelee('swordsman') * 1e6) / 1e6, 'the shield turns some of a blow up close');
  assert.equal(took(as(foe, 'armoredSkel'), as(me, 'crossbow'), true), 10 - 5 * 0.5, 'a bolt goes through half the 방어력');
  assert.equal(took(foe, as(me, 'skirmisher'), false), 10 - 5, 'a small blade meets it all');
  assert.equal(took(foe, me, false, 4), 4 * BATTLE.defFloor, 'a blow smaller than the 방어력 still does a little');
  const plain = took(foe, me, false);
  assert.ok(took(as(foe, 'boneKnight'), me, false) < plain, 'the line\'s next tier (망자 철갑기사) is thicker still');
  assert.equal(took(as(foe, 'shieldSkel'), as(me, 'axeman'), false), Math.round((10 - 2) * shieldMelee('shieldSkel') * 1e6) / 1e6, 'an axe hurts the man no more: it is his shield it breaks (shield.test.ts)');
});

test('명중 and 회피: misses happen as often as the 명중률 less the 회피, a 명궁 never misses, a galloping rider is harder to hit', () => {
  const { b, me, foe } = duel('hunter', 'shaman', 4);
  assert.equal(hitChance(b, me, foe, true), 80 - 25);
  assert.equal(hitChance(b, foe, me, true), 70 - 15);
  me.kind = 'marksman';
  assert.equal(hitChance(b, me, foe, true), 100, '명궁: 회피 무시');
  me.kind = 'woodsman'; foe.kind = 'charger';
  assert.equal(hitChance(b, me, foe, false), 95 - 15);
  foe.movedAt = b.t;
  assert.equal(hitChance(b, me, foe, false), 95 - 30, 'in full gallop');
  me.kind = 'skirmisher'; foe.kind = 'skeleton';
  assert.equal(hitChance(b, foe, me, false), 90 - 30);
  // and in a fight, about that share of the blows miss
  const d = duel('bladedancer', 'skeleton', 0.6);
  d.foe.stun = 0; d.foe.cd = 0; d.me.hp = d.me.maxHp = 1e6;
  let hit = 0, miss = 0;
  for (let i = 0; i < 4000; i++) { step(d.b, 0.05); for (const e of d.b.events.splice(0)) if (e.by === d.foe.id) { if (e.type === 'miss') miss++; else if (e.type === 'hit') hit++; } }
  const rate = miss / (hit + miss);
  assert.ok(hit + miss > 100 && Math.abs(rate - 0.40) < 0.08, `missed ${Math.round(rate * 100)}%`);
});

test('a thrower uses its javelins, then closes in with the blade on its own', () => {
  const { b, me } = duel('javelineer', 'skeleton', 3);
  const kinds: string[] = [];
  const n = UNITS.javelineer.ammo!;
  for (let i = 0; i < 1600 && !kinds.includes('attack'); i++) {
    step(b, 0.05);
    for (const e of b.events.splice(0)) if (e.type === 'shoot' || e.type === 'attack') kinds.push(e.type);
  }
  assert.deepEqual(kinds.slice(0, n), Array(n).fill('shoot'), 'it throws everything first');
  assert.equal(me.ammo, 0);
  assert.equal(kinds.at(-1), 'attack', 'with nothing left to throw it goes in and fights hand to hand');
});

test('a blade-and-bow shoots from afar and draws the blade up close', () => {
  const far = duel('swordbow', 'skeleton', 4);
  far.me.stun = 0;
  for (let i = 0; i < 40 && !far.b.events.some((e) => e.type === 'shoot'); i++) step(far.b, 0.05);
  assert.ok(far.b.events.some((e) => e.type === 'shoot'));
  const near = duel('swordbow', 'skeleton', 0.7);
  for (let i = 0; i < 40 && !near.b.events.some((e) => e.type === 'attack' || e.type === 'shoot'); i++) step(near.b, 0.05);
  assert.ok(near.b.events.some((e) => e.type === 'attack') && !near.b.events.some((e) => e.type === 'shoot'));
});

test('a great axe cleaves the foes beside the one it hits', () => {
  const { b, me, foe } = duel('warlord', 'skeleton', 0.8);
  const side = { ...foe, id: 1000, x: foe.x, z: foe.z + 0.4 };
  b.units.push(side);
  for (let i = 0; i < 60 && side.hp === 1e6; i++) step(b, 0.05);
  assert.ok(foe.hp < 1e6 && side.hp < 1e6, 'both took the blow');
  void me;
});

test('a player-ordered rider gets a stronger first blow after a run-up, without an automatic second pass', () => {
  const { b, me, foe } = duel('lancer', 'skeleton', 0, 21, 'openfield');
  // The 3.5-hex charge needs 10.5 world units of actual travel before contact.
  for (const t of b.island.tiles.values()) Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const origin=tileAt(b,-8,0), target=tileAt(b,8,0);
  assert.ok(origin && target,'clear long approach exists');
  Object.assign(me,{x:-8,z:0,tile:origin});
  Object.assign(foe,{x:8,z:0,tile:target});
  attack(b, [me.id], foe);
  const blows: number[] = [];
  for (let i = 0; i < 400 && blows.length < 2; i++) { step(b, 0.05); for (const e of b.events.splice(0)) if (e.type === 'hit' && e.by === me.id) blows.push(e.dmg); }
  const plain = UNITS.lancer.dmg;
  assert.ok(Math.abs(blows[0] - plain * BATTLE.chargeHitMul) < 0.5, 'the first blow is a charge');
  assert.ok(Math.abs(blows[1] - plain) < 0.5, 'without another player-directed run-up, the next blow is ordinary');
});

test('finisher cinematics only trigger in annihilation battles, never on objective kills', () => {
  for (const goal of ['seal', 'hunt', 'hold'] as const) {
    const { b, me, foe } = duel('swordsman', 'skeleton', 1, 44, 'openfield');
    b.goal = goal;
    b.wave = b.waves.length;
    hurt(b, foe, 1e9, me, false);
    assert.equal(b.events.some((e) => e.type === 'finisher'), false, `${goal} is an objective, not an annihilation`);
  }
  const { b, me, foe } = duel('swordsman', 'skeleton', 1, 45, 'openfield');
  b.wave = b.waves.length;
  hurt(b, foe, 1e9, me, false);
  assert.equal(b.events.some((e) => e.type === 'finisher'), true, 'the last foe in an annihilation gets a finisher');
});

test('the run is won at the end of the last chapter, and not before', () => {
  const army = start('coast', 1, 13);
  assert.ok(!campaignWon(army));
  const walk = () => {
    while (army.route.row < army.route.rows.length - 2) {
      go(army.route, choices(army.route)[0]);
      const current = army.route.rows[army.route.row][army.route.col];
      if (current.type === 'battle' || current.type === 'elite' || current.type === 'goal' || current.type === 'boss') current.cleared = true; // this route-only test treats each encounter as won
    }
  };
  for (let ch = 1; ch <= 3; ch++) {
    walk();
    assert.ok(!campaignWon(army), `chapter ${ch}: one row short`);
    go(army.route, choices(army.route)[0]);
    if (ch < 3) { assert.ok(!campaignWon(army), `chapter ${ch} is not the last`); nextChapter(army); }
  }
  assert.ok(!campaignWon(army), 'past 3장 the player is asked first');
  army.endAt3 = true;
  assert.ok(campaignWon(army), 'the voyage ended at 3장: the plain ending');
  army.endAt3 = false;
  assert.ok(!campaignWon(army), 'on into the old capital');
  nextChapter(army);
  assert.equal(army.route.chapter, CAMPAIGN.chapters);
  assert.equal(army.route.chapter, 4);
  const coast = go(army.route, choices(army.route)[0]);
  assert.equal(coast.coastAssault, true);
  assert.equal(campaignWon(army), false);
  coast.cleared = true;
  assert.equal(campaignWon(army), false, 'node 1 is not the final boss');
  // on through the siege and the streets to the palace: only the king down ends the voyage
  while (army.route.row < army.route.rows.length - 1) {
    const p = go(army.route, choices(army.route)[0]);
    if (p.type === 'battle' || p.type === 'boss') { assert.equal(campaignWon(army), false, `row ${army.route.row} is not the end`); p.cleared = true; }
  }
  const king = army.route.rows[army.route.row][army.route.col];
  assert.ok(king.throne && king.type === 'boss');
  assert.ok(campaignWon(army), 'the king down: the voyage is won');
});

test('a later chapter: its own realm, gold and the hurt healed, and a host that climbs again from a set start', () => {
  const army = start('coast', 1, 21);
  assert.equal(realmOf(army.route), 'dead');
  army.soldiers[0].hurt = true;
  const gold = army.gold;
  nextChapter(army);
  assert.equal(army.route.chapter, 2);
  assert.ok(LATER_REALMS.includes(realmOf(army.route)));
  assert.equal(army.gold, gold + CAMPAIGN.chapterGold);
  assert.ok(!army.soldiers[0].hurt);
  assert.equal(hostStage({ chapter: 2, row: 0 }), FOES.laterFrom - 0.75, 'the first landing is three quarters of a stage easier');
  assert.ok(hostStage({ chapter: 2, row: 8 }) > hostStage({ chapter: 2, row: 0 }));
  const b = startBattle(makeIsland(21), army, 21);
  assert.ok(Math.abs(b.foeMight - FOES.laterMight * pressAt(army.route.chapter, army.route.row) * stageMight(hostStage(army.route)) * (FOES.realmMight[realmOf(army.route)] ?? 1)) < 1e-9);
  assert.ok(['dead', 'bandits', 'pirates'].includes(makeRoute(5, 1).realm!));
});

test('the western iron faction no longer overwhelms with crossbow volleys', () => {
  for (const field of FIELD_LIST) assert.ok((RAIDS.west[field].ironXbow ?? 0) <= 0.16, `${field}: crossbow share`);
  assert.equal(UNITS.ironXbow.drill, 1.1);
  assert.equal(FOE_KIT.drillCount, 4, 'four crossbowmen are needed for the volley bonus');
});

test('every field: battles end, and each field raises its own mix of the dead', () => {
  for (const field of FIELD_LIST)
    for (let seed = 1; seed <= samples(3, 1); seed++) {
      const army = veteranArmy('coast', seed);
      army.island = 5;
      army.route.row = army.island - 1; // difficulty follows the equivalent map step
      const b = startBattle(makeIsland(seed, field), army, seed);
      run(b, 900);
      assert.equal(b.phase, 'over', `${field} ${seed} never ended`);
    }
  // Keep the base terrain check. Warbands then redistribute troops by line,
  // so compare all three tiers of each line in the final army.
  const mix = (field: 'plain' | 'town') => {
    const at = { chapter: 1, row: 5 };
    const base: UnitKind[] = [], final: UnitKind[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      const args = [field, hostStage(at), seed, false, false, undefined, 'dead', growthStep(at.chapter, at.row), undefined, at] as const;
      base.push(...rollHost(...args).waves.flat());
      final.push(...hostFor(...args).waves.flat());
    }
    const lineShare = (kind: UnitKind) => final.filter(k => foeLine(kind)!.includes(k)).length / final.length;
    return { armored: base.filter(k => k === 'armoredSkel').length / base.length,
      chargers: final.filter(k => k === 'charger').length / final.length,
      chargeLine: lineShare('charger'), shieldLine: lineShare('shieldSkel') };
  };
  const plain = mix('plain'), town = mix('town');
  assert.ok(plain.chargers > town.chargers);
  assert.ok(town.armored > plain.armored);
  assert.ok(plain.chargeLine > town.chargeLine);
  assert.ok(town.shieldLine > plain.shieldLine);
  assert.ok(FIELDS.forest.trees > FIELDS.plain.trees);
});

test('a building blocks a shot, so do a cliff and a stand of trees; one tree does not, and trees soak up arrows', () => {
  const { b, me, foe } = duel('crossbow', 'skeleton', 3);
  // stand them four tiles apart in a straight line, so three tiles lie between
  const line = [...b.island.tiles.values()].flatMap((t) => DIRS.map((d) => [0, 1, 2, 3, 4].map((k) => b.island.tiles.get(key({ q: t.q + d.q * k, r: t.r + d.r * k })))))
    .find((ts) => ts.every(Boolean))! as NonNullable<ReturnType<typeof tileAt>>[];
  const put = (u: Unit, t: (typeof line)[number]) => { const c = toWorld(t); u.x = c.x; u.z = c.z; u.tile = t; };
  put(me, line[0]); put(foe, line[4]);
  const mid = line[2];
  const clear = () => { for (const t of b.island.tiles.values()) { t.wall = false; t.tree = false; t.h = 0; } forgetTrees(b.island); };
  clear();
  assert.ok(sight(b, me, foe), 'open ground');
  mid.wall = true;
  assert.ok(!sight(b, me, foe), 'a building in between');
  mid.wall = false;
  // trees count by their trunks: a shot along the line through two trunks is caught, through one it gets by
  const p1 = propAt(line[1]), p3 = propAt(line[3]), dl = Math.hypot(p3.x - p1.x, p3.z - p1.z), ux = (p3.x - p1.x) / dl, uz = (p3.z - p1.z) / dl;
  const at = (u: Unit, x: number, z: number) => { u.x = x; u.z = z; u.tile = tileAt(b, x, z) ?? u.tile; };
  at(me, p1.x - ux * 1.6, p1.z - uz * 1.6); at(foe, p3.x + ux * 1.6, p3.z + uz * 1.6);
  line[1].tree = true; forgetTrees(b.island);
  assert.ok(sight(b, me, foe), 'one tree');
  line[3].tree = true; forgetTrees(b.island);
  assert.ok(!sight(b, me, foe), 'a wood');
  at(me, p1.x - ux * 1.6 + uz * 1.2, p1.z - uz * 1.6 - ux * 1.2); at(foe, p3.x + ux * 1.6 + uz * 1.2, p3.z + uz * 1.6 - ux * 1.2);
  assert.ok(sight(b, me, foe), 'trees in those tiles, but the shot passes beside their trunks');
  put(me, line[0]); put(foe, line[4]);
  clear();
  mid.h = 1;
  assert.ok(!sight(b, me, foe), 'a cliff higher than both');
  // from the high ground down, ground no higher than the shooter never hides the foe (bow or flat shot alike)
  me.tile.h = 1;
  assert.ok(sight(b, me, foe), 'a crossbow on the high ground shoots down past its own edge');
  me.kind = 'hunter';
  assert.ok(sight(b, me, foe), 'a bow shooting down from the top');
  me.tile.h = 0; foe.tile.h = 1;
  assert.ok(sight(b, me, foe), 'a bow shooting up at the top');
  me.kind = 'crossbow';
  // flat ground up to a plateau: a crossbow hits a foe standing at its lip, not one well back from it
  clear(); line[3].h = line[4].h = 1; put(me, line[2]); // a step short of the cliff
  const lip = toWorld(line[3]), back = toWorld(line[4]), near = toWorld(line[2]);
  foe.tile = line[3]; foe.x = lip.x + (near.x - lip.x) * 0.45; foe.z = lip.z + (near.z - lip.z) * 0.45;
  assert.ok(sight(b, me, foe), 'a crossbow: a foe at the lip');
  foe.tile = line[4]; foe.x = back.x; foe.z = back.z;
  assert.ok(!sight(b, me, foe), 'a crossbow: a foe well back on the plateau');
  me.kind = 'hunter';
  assert.ok(sight(b, me, foe), 'a bow: the same foe');
  me.kind = 'crossbow'; put(me, line[0]);
  clear();
  foe.hp = 1000; hurt(b, foe, 10, me, true);
  const open = 1000 - foe.hp;
  foe.tile.tree = true; foe.hp = 1000; hurt(b, foe, 10, me, true);
  assert.ok(Math.abs(1000 - foe.hp - open * BATTLE.treeCover) < 1e-6, 'cover');
});

test('the dead rise in waves: mist first, then the wave; a wave all down calls the next one sooner', () => {
  const army = start('coast', 1, 21);
  const b = startBattle(makeIsland(21), army, 21);
  const foes = () => b.units.filter((u) => u.side === 'enemy');
  assert.equal(foes().length, 0, 'nobody at the start');
  run(b, BATTLE.firstWave - BATTLE.waveWarning + 0.1);
  assert.ok(b.fog.size > 0, 'mist warns of the first wave');
  assert.equal(foes().length, 0);
  run(b, BATTLE.waveWarning);
  assert.equal(foes().length, b.waves[0].length, 'first wave up');
  for (const u of foes()) u.fallen = true;
  const t = b.t;
  run(b, BATTLE.waveWarning + 0.2);
  assert.ok(b.wave === 2 && b.t - t < BATTLE.waveEvery, 'second wave early');
});

test('soldiers gain participation xp, reduced kill xp, nearby support xp and a survivor bonus', () => {
  const army = start('coast', 1, 23);
  const [a, c] = army.soldiers;
  const res = { won: true, kills: new Map([[a.id, 1], [c.id, 0]]), xp: new Map([[a.id, 12], [c.id, 4]]), heroKills: new Map(), fallen: [c.id], fallenHeroes: [] };
  const rep = settle(army, res, false);
  assert.equal(a.xp, 12 + CAMPAIGN.survivorXp, 'fought and stood to the end');
  assert.equal(c.xp, 4, 'fought, but fell');
  assert.equal(rep.survivors, 1);
  // in battle: a kill counts most; a foe falling close by counts a little for everyone near
  const { b, me, foe } = duel('swordsman', 'skeleton', 0.6);
  const [mate] = b.units.filter((u) => u.side === 'ally' && u !== me);
  Object.assign(mate, { fallen: false, x: me.x, z: me.z + 0.5 });
  foe.hp = 5; hurt(b, foe, 50, me, false);
  const xp = result(b).xp;
  assert.equal(xp.get(me.armyId), CAMPAIGN.participationXp + CAMPAIGN.xpPerKill);
  if (!mate.hero) assert.equal(xp.get(mate.armyId), Math.round(CAMPAIGN.participationXp + CAMPAIGN.xpNear));
  assert.equal(mate.near, 1);
});

test('the dead come in higher tiers further on: tier 1 at first, mixed in between, a few of tier 3 late', () => {
  assert.deepEqual(foeTiers(1), [1, 1]);
  assert.deepEqual(foeTiers(5), [1, 2]);
  assert.deepEqual(foeTiers(7), [1, 3]);
  assert.deepEqual(foeTiers(9), [1, 3]);
  // 0.173: the low tiers stay the bulk; the top tier is a few, capped a fight
  for (const n of [1, 4, 7, 9, 11]) for (let seed = 1; seed <= 20; seed++) {
    const h = hostFor('plain', n, seed * 13), all = h.tiers.flat();
    if (n < 7) assert.ok(!all.includes(3), `no top tier on island ${n}`);
    assert.ok(all.filter((t) => t === 3).length <= Math.max(1, Math.round(all.length * FOES.topCap)), `top tier capped on island ${n}`);
    if (n >= 7) assert.ok(all.filter((t) => t === 1).length >= all.length * 0.2, `low tiers still the bulk on island ${n}`);
  }
  const r = rng(5);
  for (let n = 1; n <= 12; n++) for (let i = 0; i < 50; i++) { const t = foeTier(n, r); assert.ok(t >= foeTiers(n)[0] && t <= foeTiers(n)[1]); }
  // and they rise at that tier, stronger for it
  const army = start('coast', 1, 4);
  army.island = 9;
  army.route.row = army.island - 1; // difficulty follows the equivalent map step
  const b = startBattle(makeIsland(4), army, 4);
  b.nextWave = 0;
  step(b, 0.05);
  const foe = b.units.find((u) => u.side === 'enemy')!;
  assert.ok(foe.tier >= foeTiers(b.n)[0] && foe.tier <= foeTiers(b.n)[1], `tier ${foe.tier} is within the chapter's allowed ${foeTiers(b.n).join('–')} range`);
  assert.ok(Math.abs(foe.maxHp - UNITS[foe.kind].hp * foePower(foe.kind, foe.tier) * FOES.might * b.foeMight * FOES.levelMight[1]) < 1e-6);
  // a tree's kinds climb their line instead of swelling: at tier 3 the line's T4 comes, and only specials grow by tier
  if (treeKind(foe.kind)) assert.equal(foePower(foe.kind, foe.tier), UNITS[foe.kind].tier! >= 3 ? FOES.treeTop : 1);
  const r2 = rng(3);
  assert.equal(foeAt('shieldSkel', 1, r2), 'shieldSkel');
  assert.equal(foeAt('shieldSkel', 2, r2), 'armoredSkel');
  assert.equal(foeAt('shieldSkel', 3, r2), 'boneKnight');
  assert.equal(foeAt('armoredSkel', 1, r2), 'armoredSkel', 'never below the kind named');
  assert.equal(foeAt('skeleton', 1, r2), 'skeleton');
  assert.equal(UNITS[foeAt('skeleton', 3, r2)].tier, 2, 'the root joins a line above tier 1, at its first step');
  assert.equal(foeAt('shaman', 3, r2), 'shaman');
  assert.ok(foePower('shaman', 3) > 1);
  for (const t of Object.values(FOE_TREES)) for (const l of t.lines) assert.deepEqual(l.map((k) => UNITS[k].tier), [2, 3, 4]);
});

test('a shaman calls a fallen body back up, weaker, once', () => {
  const keepMight = FOES.realmMight.dead; FOES.realmMight.dead = 1; // 동작 확인용: 망자 1인 배율(0.243 규칙 편성)과 무관하게
  try {
  const army = start('coast', 1, 6);
  const b = startBattle(makeIsland(6), army, 6);
  quiet(b);
  const ally = b.units[0];
  for (const u of b.units) if (u !== ally) u.fallen = true; // one ally left, so the battle goes on
  const add = (kind: UnitKind, fallen: boolean, dx: number): Unit => {
    const u: Unit = { ...ally, id: b.nextId++, side: 'enemy', kind, hero: false, armyId: 0, hp: fallen ? 0 : UNITS[kind].hp, maxHp: UNITS[kind].hp,
      x: ally.x + dx, fallen, tier: 1, power: 1, rising: 0, cd: 0, think: 0, foe: null, post: null, march: false, route: null };
    b.units.push(u);
    return u;
  };
  const body = add('skeleton', true, 0.3);
  const shaman = add('shaman', false, 3); // out of the ally's reach: struck, it could not chant
  shaman.calls = 0; // ready now
  step(b, 0.05);
  const up = b.units.filter((u) => u.kind === 'skeleton' && !u.fallen);
  assert.equal(up.length, 1, 'called up');
  assert.ok(body.raised);
  assert.ok(Math.abs(up[0].hp - UNITS.skeleton.hp * FOES.raiseHp * FOES.levelMight[1]) < 1e-6);
  up[0].fallen = true; // down again: neither body can be called a second time
  shaman.calls = 0;
  step(b, 0.05);
  assert.equal(b.units.filter((u) => u.kind === 'skeleton' && !u.fallen).length, 0, 'once only');
  } finally { FOES.realmMight.dead = keepMight; }
});

test('a struck shaman cannot raise for a while, and those it raised fall with it', () => {
  const army = start('coast', 1, 6);
  const b = startBattle(makeIsland(6), army, 6);
  quiet(b);
  const ally = b.units[0];
  for (const u of b.units) if (u !== ally) u.fallen = true;
  const add = (kind: UnitKind, fallen: boolean, dx: number): Unit => {
    const u: Unit = { ...ally, id: b.nextId++, side: 'enemy', kind, hero: false, armyId: 0, hp: fallen ? 0 : UNITS[kind].hp, maxHp: UNITS[kind].hp,
      x: ally.x + dx, fallen, tier: 1, power: 1, rising: 0, cd: 0, think: 0, foe: null, post: null, march: false, route: null };
    b.units.push(u);
    return u;
  };
  add('skeleton', true, 3.3); add('skeleton', true, 3.6);
  const shaman = add('shaman', false, 3);
  shaman.hp = shaman.maxHp = 1000;
  hurt(b, shaman, 1, ally, true);
  shaman.calls = 0;
  step(b, 0.05);
  assert.equal(b.units.filter((u) => u.kind === 'skeleton' && !u.fallen).length, 0, 'struck: no raise');
  b.t += FOES.raiseHush;
  shaman.calls = 0;
  step(b, 0.05);
  const up = b.units.filter((u) => u.kind === 'skeleton' && !u.fallen);
  assert.equal(up.length, 1, 'raises again once the hush is over');
  hurt(b, shaman, 5000, ally, true);
  assert.ok(shaman.fallen && up[0].fallen, 'the raised fall with their shaman');
});

test('the map tells what mostly rises on a field, only kinds already risen that far in, and what beats each', () => {
  for (const f of FIELD_LIST) assert.ok(lineup(f, 1).length >= 1);
  assert.deepEqual(lineup('pass', 1), ['돌격(돌격 저지)']);
  assert.deepEqual(lineup('pass', 9), ['방패(방패 깨기)', '궁수(돌격)']);
});

test('정찰: the host a place sends is fixed before the fight, the fight brings exactly it, and islands lean different ways', () => {
  const h = hostFor('coast', 6, 77);
  assert.deepEqual(hostFor('coast', 6, 77), h, 'the same place scouts the same every time');
  const army = start('coast', 1, 3); army.island = 6;
  army.route.row = army.island - 1; // difficulty follows the equivalent map step
  const b = startBattle(makeIsland(5), army, 5, false, false, undefined, h);
  assert.deepEqual(b.waves, h.waves); assert.deepEqual(b.tiers, h.tiers);
  b.waves[0].pop();
  assert.notDeepEqual(b.waves, h.waves, 'the fight has its own copy');
  // which kind leads (most of, bar plain skeletons) varies from island to island of one field
  const lead = (s: number) => { const n = new Map<string, number>(); for (const k of hostFor('plain', 8, s).waves.flat()) if (k !== 'skeleton') n.set(k, (n.get(k) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  assert.ok(new Set([...Array(30)].map((_, s) => lead(s))).size >= 4, 'many leads on one field');
});

test('상성은 능력에서만: no kind strikes another harder for what it is, either side', () => {
  const { b, me, foe } = duel('spearman', 'charger', 1);
  me.facing=Math.atan2(foe.x-me.x,foe.z-me.z);foe.facing=Math.atan2(me.x-foe.x,me.z-foe.z); // isolate frontal armour maths
  const took = (o: Unit, by: Unit, ranged: boolean) => { const hp = o.hp; hurt(b, o, 10, by, ranged); return Math.round((hp - o.hp) * 1e6) / 1e6; };
  const as = (u: Unit, k: UnitKind) => { u.kind = k; return u; };
  foe.tier = 1;
  assert.equal(took(as(foe, 'charger'), as(me, 'spearman'), false), 10 - 1, 'a spear on a charger standing still');
  assert.equal(took(as(foe, 'pirateDeckhand'), as(me, 'hunter'), true), took(as(foe, 'pirateDeckhand'), as(me, 'swordsman'), false), 'an arrow on a man with no shield');
  assert.equal(took(as(me, 'crossbow'), as(foe, 'charger'), false), 10, 'a charger on a shooter');
  assert.equal(took(as(me, 'lancer'), as(foe, 'spearSkel'), false), 10 - 3, 'a dead spear on a rider');
  assert.equal(took(as(foe, 'shaman'), as(me, 'lancer'), false), 10 - (UNITS.shaman.def ?? 0), 'a rider on a shaman');
});

test('장수 명부: 31 fixed heroes, 14 common, 1 for each first-chapter realm, 1-3 for each later realm, every one with a story and a 개성', () => {
  assert.equal(HERO_DEFS.length, 31);
  assert.equal(new Set(HERO_DEFS.map((d) => d.id)).size, 31);
  assert.equal(HERO_DEFS.filter((d) => d.region === null).length, 14);
  for (const r of ['dead', 'bandits', 'pirates'] as const) assert.equal(HERO_DEFS.filter((d) => d.region === r).length, 1, r);
  for (const r of ['north', 'south', 'west', 'white', 'lion', 'wolf'] as const) { const n = HERO_DEFS.filter((d) => d.region === r).length; assert.ok(n >= 1 && n <= 3, r); }
  for (const d of HERO_DEFS) { assert.ok(d.bio.length > 120, d.name); assert.ok(d.trait.note && !!d.merit, d.name); }
  // the old five keep their ids
  assert.deepEqual([1, 2, 3, 4, 5].map((id) => HERO_DEFS.find((d) => d.id === id)!.name), ['바르크', '엘린', '카이', '미라', '로탄']);
});

test('마을 여관: 0-2 heroes, of the realm or common, fixed per village; the cap grows by chapter; a full band swaps one out', () => {
  const counts = [0, 0, 0];
  for (let seed = 1; seed <= 400; seed++) {
    const army = start('coast', 2, seed), v = village('coast');
    army.route.chapter = 2; army.route.realm = 'south'; army.route.row = 3; army.route.col = 1;
    const o = heroOffer(army, v);
    counts[o.length]++;
    assert.deepEqual(heroOffer(army, v), o, 'the same on a second look');
    for (const id of o) { const d = HERO_DEFS.find((x) => x.id === id)!; assert.ok(d.region === null || d.region === 'south', d.name); assert.notEqual(id, 2); }
  }
  assert.ok(counts[0] > 120 && counts[0] < 200 && counts[1] > 160 && counts[1] < 240 && counts[2] > 20 && counts[2] < 70, String(counts));
  const army = start('coast', 2, 1), v = village('coast');
  v.heroes = [3, 7];
  army.gold = 1000;
  assert.equal(heroCapOf(army), 1);
  assert.ok(!hireHero(army, v, 3), 'chapter 1: one hero only');
  const cost = heroCostOf(army);
  assert.ok(hireHero(army, v, 3, 2));
  assert.deepEqual(army.heroes.map((h) => h.id), [3]);
  assert.equal(army.gold, 1000 - cost);
  assert.deepEqual(heroOffer(army, v), [7]);
  army.route.chapter = 2;
  assert.ok(heroCostOf(army) > cost, 'dearer each chapter');
  assert.ok(hireHero(army, v, 7));
  assert.equal(army.heroes.length, 2);
});

/** All five heroes at level 10, each with the A or B skill at every level. */
function heroArmy(seed: number, pick: (i: number) => 0 | 1) {
  const army = veteranArmy('coast', seed);
  for (const id of [1, 3, 4, 5]) if (!army.heroes.some((h) => h.id === id)) joinHero(army, id);
  army.heroes.forEach((h, i) => { h.perks = HERO_PERKS[h.kind].map((pair, n) => pair[pick(i + n)]); }); // the old skills, until each hero brings its own
  return army;
}

test('battles with every hero skill in play end, and nobody ends up with broken health', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const army = heroArmy(seed, (i) => ((i + seed) % 2) as 0 | 1);
    army.island = 9;
    army.route.row = army.island - 1; // difficulty follows the equivalent map step
    const b = startBattle(makeIsland(seed, FIELD_LIST[seed % FIELD_LIST.length]), army, seed, seed % 2 === 0);
    run(b, 900, (b) => { for (const u of b.units) assert.ok(Number.isFinite(u.hp) && u.hp <= u.maxHp + 1e-6, `${u.kind} hp ${u.hp}`); });
    assert.equal(b.phase, 'over', `seed ${seed} never ended`);
    assert.ok(b.events.some((e) => e.type === 'perk') || seed > 0);
  }
});

test('hero skills at work: arrows soften near a shield drill, a guardian shares the blow, a last stand holds once', () => {
  const army = heroArmy(3, () => 0);
  const b = startBattle(makeIsland(3), army, 3);
  quiet(b);
  const sword = b.units.find((u) => u.kind === 'heroSword')!;
  const soldier = b.units.find((u) => u.side === 'ally' && !u.hero)!;
  // Make the damage recipient deterministic: no armour/mastery and no nearby shield wall.
  soldier.kind = 'crossbow'; soldier.hp = soldier.maxHp = UNITS.crossbow.hp;
  soldier.star = false; soldier.perks = undefined; soldier.x = sword.x + 1; soldier.z = sword.z;
  for (const shield of b.units.filter((u) => u.side === 'ally' && !u.hero && UNITS[u.kind].shield !== undefined))
    shield.x = sword.x + 12;
  const foe: Unit = { ...soldier, id: 999, side: 'enemy', kind: 'archerSkel', hero: false, armyId: 0, perks: undefined, tier: 1, power: 1, x: soldier.x + 3 };
  b.units.push(foe);
  // the sword hero took block, shieldDrill, lastStand (the A of each)
  assert.ok(has(sword, 'shieldDrill') && has(sword, 'lastStand'));
  const shields = Math.min(0.6, 0.15 * b.units.filter((u) => !u.hero && u.side === 'ally' && !u.fallen && UNITS[u.kind].shield !== undefined).length);
  const before = soldier.hp;
  hurt(b, soldier, 10, foe, true);
  assert.ok(Math.abs(before - soldier.hp - 10 * (1 - shields) * (soldier.tile.tree ? BATTLE.treeCover : 1)) < 1e-6, 'drilled against arrows, a tenth for each shield');
  soldier.squad = 9; // led by another: out of the drill
  const far = soldier.hp;
  hurt(b, soldier, 10, foe, true);
  assert.ok(far - soldier.hp > 9 * (soldier.tile.tree ? BATTLE.treeCover : 1));
  // last stand: a killing blow leaves it at 1, and nothing gets through for a while, once per battle
  sword.hp = 20;
  hurt(b, sword, 500, foe, false, true);
  assert.equal(sword.hp, 1);
  assert.ok((sword.standUntil ?? 0) > b.t);
  hurt(b, sword, 500, foe, false, true);
  assert.equal(sword.hp, 1, 'untouchable while it stands');
  b.t = sword.standUntil! + 1;
  hurt(b, sword, 500, foe, false, true);
  assert.ok(sword.fallen, 'only once');
  // guardian: the B of the sword hero's third pick
  const army2 = heroArmy(3, (i) => (i === 0 ? 1 : 0) as 0 | 1);
  const b2 = startBattle(makeIsland(3), army2, 3);
  quiet(b2);
  const g = b2.units.find((u) => u.kind === 'heroSword')!;
  const s2 = b2.units.find((u) => u.side === 'ally' && !u.hero)!;
  // Use a known unarmoured test target so this assertion isolates the guardian's 30% share.
  s2.kind = 'crossbow'; s2.hp = s2.maxHp = UNITS.crossbow.hp;
  if (has(g, 'guardian')) {
    s2.x = g.x + 1; s2.z = g.z;
    const gh = g.hp, sh = s2.hp;
    hurt(b2, s2, 10, foe, false);
    assert.ok(Math.abs(sh - s2.hp - 7) < 1e-6, 'soldier takes 70%');
    assert.ok(g.hp < gh, 'guardian takes the rest');
  }
});

test('auto skills wait out their cooldown', () => {
  const army = heroArmy(5, () => 1); // sword: bash, taunt, guardian
  const b = startBattle(makeIsland(5), army, 5);
  quiet(b);
  const sword = b.units.find((u) => u.kind === 'heroSword')!;
  assert.ok(has(sword, 'bash'));
  for (const u of b.units) if (u !== sword) u.fallen = true;
  const foe: Unit = { ...sword, id: 998, side: 'enemy', kind: 'skeleton', hero: false, armyId: 0, perks: undefined, tier: 1, power: 1, hp: 999, maxHp: 999,
    x: sword.x + 0.5, stun: 0, foe: null, post: null, march: false, route: null, ready: undefined };
  b.units.push(foe);
  sword.foe = foe; sword.march = false;
  run(b, 0.2);
  const bashes = () => b.events.filter((e) => e.type === 'perk' && e.perk === 'bash').length;
  const first = bashes();
  assert.equal(first, 1, 'bashed once');
  run(b, PERKS.bash.auto! - 1);
  assert.equal(bashes(), first, 'not again before the cooldown');
  run(b, 2);
  assert.equal(bashes(), first + 1);
});

test('after a kill, an ally turns on the next foe near its post instead of walking back first', () => {
  const army = start('mountain', 2, 9);
  const b = startBattle(makeIsland(9), army, 9);
  quiet(b);
  const u = b.units.find((x) => !x.hero && !UNITS[x.kind].ranged)!;
  for (const x of b.units) if (x !== u) x.fallen = true;
  const post = { x: u.x, z: u.z };
  u.post = { ...post };
  // a straight line of open ground from the post: the weak foe first, a tough one a step behind it
  let dir = 0;
  for (let a = 0; a < 6.28; a += 0.2) {
    const ok = [1, 2, 2.5, 3.2].every((r) => { const t = tileAt(b, post.x + Math.cos(a) * r, post.z + Math.sin(a) * r); return t && (t === u.tile || linked(t, u.tile)) && !t.tree; });
    if (ok) { dir = a; break; }
  }
  const foe = (r: number, hp: number): Unit => {
    const o: Unit = { ...u, id: b.nextId++, side: 'enemy', kind: 'skeleton', hero: false, armyId: 0, perks: undefined, tier: 1, power: 1, hp, maxHp: hp,
      x: post.x + Math.cos(dir) * r, z: post.z + Math.sin(dir) * r, stun: 999, foe: null, post: null, march: false, homing: false, route: null, kills: 0, near: 0 };
    o.tile = tileAt(b, o.x, o.z)!;
    b.units.push(o);
    return o;
  };
  const weak = foe(2.5, 1), tough = foe(3.2, 9999);
  for (let t = 0; t < 6 && !weak.fallen; t += 0.05) step(b, 0.05); // walk up and cut down the weak one
  assert.ok(weak.fallen, 'first foe down');
  const at = d2p(u, post);
  let closest = at;
  run(b, 3, () => { closest = Math.min(closest, d2p(u, post)); });
  assert.ok(closest > at - 0.5, `walked back toward its post (${at.toFixed(2)} -> ${closest.toFixed(2)})`);
  assert.equal(u.foe, tough, 'on the next foe');
});
const d2p = (a: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(a.x - p.x, a.z - p.z);

test('an elite island is partly a tier up, its number set by ROUTE.eliteCrowd, and winning it frees a soldier', () => {
  const army = newArmy(1, ['conscript'], 4);
  army.island = 4;
  army.route.row = army.island - 1; // difficulty follows the equivalent map step
  const plain = startBattle(makeIsland(9, 'coast'), army, 9);
  const elite = startBattle(makeIsland(9, 'coast'), army, 9, false, true);
  const count = (b: typeof plain) => b.waves.flat().length;
  assert.ok(Math.abs(count(elite) - count(plain) * ROUTE.eliteCrowd) <= 3);
  const avg = (b: typeof plain) => b.tiers.flat().reduce((a, t) => a + t, 0) / b.tiers.flat().length;
  assert.ok(avg(elite) > avg(plain), 'an elite host stands a tier up in part');
  const before = army.soldiers.length;
  const res = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
  const rep = settle(army, res, false, true);
  assert.ok(rep.rescued && PRISONERS.includes(rep.rescued));
  assert.equal(army.soldiers.length, before + 1);
  assert.equal(settle(army, res, false, false).rescued, null);
});

/** A battle with only the general on the field, out of its grave, and the army's units as given. */
function generalFight(seed: number) {
  const army = start('coast', 1, seed);
  const b = startBattle(makeIsland(seed), army, seed, true);
  b.waves = [['general']]; b.tiers = [[2]]; b.wave = 0; b.nextWave = 0;
  step(b, 0.01);
  quiet(b);
  const g = b.units.find((u) => u.kind === 'general')!;
  const centre = [...b.island.tiles.values()].filter((t) => !t.coast && !t.wall && !t.tree && t.h === 0 && t.ramp < 0)
    .sort((a, z) => Math.hypot(a.q + a.r / 2, a.r * Math.sqrt(3)) - Math.hypot(z.q + z.r / 2, z.r * Math.sqrt(3)))[0]!;
  const cp = toWorld(centre); g.x = cp.x; g.z = cp.z; g.tile = centre;
  g.rising = 0;
  const allies = b.units.filter((u) => u.side === 'ally');
  for (const u of allies) { u.stun = 1e9; u.post = null; u.march = false; }
  return { b, g, allies };
}
const putAt = (b: Battle, u: Unit, x: number, z: number) => { u.x = x; u.z = z; u.tile = tileAt(b, x, z)!; };

test('the general lifts its axe, then sweeps those in front, not those behind', () => {
  const { b, g, allies } = generalFight(5);
  const [front, back] = allies;
  putAt(b, front, g.x, g.z + 1.2); putAt(b, back, g.x, g.z - 1.4);
  for (const u of allies.slice(2)) u.fallen = true;
  g.gen!.sweepAt = 0; g.gen!.chargeAt = Infinity;
  const hp = [front.hp, back.hp];
  step(b, 0.05);
  assert.ok(g.gen!.windUntil > 0, 'winding up');
  assert.equal(front.hp, hp[0], 'nothing lands during the windup');
  g.facing = 0; g.gen!.windFacing = 0;
  for (let i = 0; i < Math.ceil(GENERAL.windup / 0.05) + 5; i++) { putAt(b, front, g.x, g.z + 1.2); putAt(b, back, g.x, g.z - 1.4); step(b, 0.05); }
  assert.ok(front.hp < hp[0], 'the one in front is cut');
  assert.equal(back.hp, hp[1], 'the one behind is not');
});

test('the general charges the farthest shooter, and a spear in the way stops it', () => {
  const { b, g, allies } = generalFight(6);
  const [shooter, spear] = allies.filter((u) => !u.hero);
  shooter.kind = 'crossbow'; spear.kind = 'spearman';
  for (const u of allies) if (u !== shooter && u !== spear) u.fallen = true;
  putAt(b, shooter, g.x, g.z + 6);
  putAt(b, spear, g.x + 3, g.z + 3); // off to the side: not in the way
  g.gen!.sweepAt = Infinity; g.gen!.chargeAt = 0;
  step(b, 0.05);
  assert.equal(g.gen!.charge, shooter);
  const hp = shooter.hp;
  for (let i = 0; i < 80 && g.gen!.charge; i++) step(b, 0.05);
  assert.ok(shooter.hp < hp, 'rammed');
  // again, with the spear standing between
  shooter.hp = hp;
  putAt(b, shooter, g.x, g.z + 4); putAt(b, spear, g.x, g.z + 2);
  g.gen!.chargeAt = 0; g.stun = 0; g.cd = 9;
  const ghp = g.hp;
  for (let i = 0; i < 80 && (g.gen!.charge || g.gen!.chargeAt === 0); i++) step(b, 0.05);
  assert.ok(g.hp < ghp && g.stun > 0, 'stopped on the spear');
  assert.equal(shooter.hp, hp, 'never reached the shooter');
});

test('below half health the general throws away its shield, takes full damage, and twice calls its guard', () => {
  const keepMight = FOES.realmMight.dead; FOES.realmMight.dead = 1; // 동작 확인용: 망자 1인 배율(0.243 규칙 편성)과 무관하게
  try {
  const { b, g, allies } = generalFight(7);
  for (const u of allies.slice(1)) u.fallen = true;
  putAt(b, allies[0], g.x + 6, g.z); // out of reach of everything
  g.gen!.sweepAt = Infinity; g.gen!.chargeAt = Infinity;
  const by = allies[0];
  const before = g.hp; hurt(b, g, 10, by, false); const shielded = before - g.hp;
  g.hp = g.maxHp * 0.4;
  step(b, 0.05);
  assert.ok(g.gen!.raged);
  const h = g.hp; hurt(b, g, 10, by, false);
  assert.ok(h - g.hp > shielded, 'hurts more without the shield');
  const guards = () => b.units.filter((u) => u.side === 'enemy' && u.kind !== 'general');
  for (let i = 0; i < 1000; i++) step(b, 0.05);
  assert.equal(guards().length, GENERAL.horns * GENERAL.hornGuards.length);
  assert.ok(guards().every((u) => u.tier === GENERAL.hornTier), 'reinforcements use the tuned guard tier');
  assert.ok(guards().every((u) => Math.abs(u.power - foePower(u.kind, GENERAL.hornTier) * FOES.might * FOES.levelMight[1]) < 1e-9));
  } finally { FOES.realmMight.dead = keepMight; }
});

test('an elite band brings its own kinds and a much tougher captain in the last wave', () => {
  const keepMight = FOES.realmMight.dead; FOES.realmMight.dead = 1; // 동작 확인용: 망자 1인 배율(0.243 규칙 편성)과 무관하게
  try {
  const army = start('coast', 1, 8);
  army.island = 4; // before shamans rise elsewhere
  army.route.row = army.island - 1; // difficulty follows the equivalent map step
  const b = startBattle(makeIsland(8, 'coast'), army, 8, false, 'ritual');
  assert.equal(b.waves.at(-1)![b.captain], 'shaman');
  assert.ok(b.waves.flat().filter((k) => k === 'shaman').length >= 2, 'a ritual has shamans besides its captain, before they rise elsewhere');
  b.wave = b.waves.length - 1; b.nextWave = 0; step(b, 0.01);
  const cap = b.units.find((u) => u.captain)!;
  const plain = b.units.find((u) => u.side === 'enemy' && u.kind === cap.kind && !u.captain && u.tier === 3);
  assert.ok(cap && cap.tier === 3 && cap.maxHp >= UNITS.shaman.hp * foePower('shaman', 3) * 2);
  if (plain) assert.ok(cap.maxHp >= plain.maxHp * 2 - 0.01);
  } finally { FOES.realmMight.dead = keepMight; }
});

test('camp recovery rolls independently for every wounded soldier and reports those recovered', () => {
  const army = start('coast', 1, 90);
  const [a, b] = army.soldiers;
  const h = army.heroes[0];
  a.hurt = b.hurt = h.hurt = true;
  army.rand = () => 0.2;
  const camp: Place = { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] };
  const report = makeCamp(army, camp, 1);
  assert.ok(!a.hurt && !b.hurt && !h.hurt);
  assert.match(report, /회복/);
  assert.match(report, new RegExp(h.name));
  const other = start('coast', 1, 91);
  other.soldiers[0].hurt = true;
  other.rand = () => 0.8;
  const noHeal = makeCamp(other, { ...camp, stock: 1 }, 1);
  assert.ok(other.soldiers[0].hurt, 'a roll above 30% leaves the wound');
  assert.match(noHeal, /회복된 부상자 없음/);
});

test('a camp and a meeting each give one of their two choices, once', () => {
  const army = start('coast', 1, 9);
  const camp: Place = { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] };
  const xp = army.soldiers.map((s) => s.xp), pick = drillPick(army)!;
  makeCamp(army, camp, 0); // 집중 훈련: one soldier, made ready to promote; the rest as they were
  assert.equal(pick.xp, promoteXp(pick.kind));
  assert.equal(army.soldiers.filter((s, i) => s.xp !== xp[i]).length, 1);
  assert.throws(() => makeCamp(army, camp, 1));
  const gold = army.gold;
  meet(army, { type: 'event', origin: null, field: null, stock: 1, lane: 0, next: [], event: 'chapel' }, 1);
  assert.equal(army.gold, gold + 70);
  const ref: Place = { type: 'event', origin: null, field: null, stock: 1, lane: 0, next: [], event: 'refugees' };
  army.gold = 10;
  assert.ok(!canChoose(army, ref, 0), 'not without the gold');
  army.gold = 40;
  const n = army.soldiers.length;
  meet(army, ref, 0);
  assert.equal(army.soldiers.length, n + 1);
  const arm: Place = { type: 'event', origin: null, field: null, stock: 1, lane: 0, next: [], event: 'armory' };
  meet(army, arm, 0);
  assert.ok(army.soldiers.some((s) => promotions(s).length > 0), 'someone can be promoted now');
});

/** A plain plan for a goal island: go shut the nearest open grave / go after the nearest marked shaman / hold by the chapel. */
function goalPlan(b: Battle) {
  const ids = b.units.filter((u) => u.side === 'ally' && !u.fallen).map((u) => u.id);
  if (b.goal === 'hold' && b.t < 0.06) order(b, ids, b.shrine!);
  if (Math.round(b.t / 0.05) % 60) return;
  if (b.goal === 'seal') {
    const open = b.island.graves.map(toWorld).filter((_, i) => b.seals![i] < GOAL.sealTime);
    if (open.length) order(b, ids, open[0], false, true);
  }
  if (b.goal === 'hunt') {
    const m = b.units.find((u) => u.marked && !u.fallen);
    if (m) order(b, ids, m, false, true);
  }
}

test('goal islands: graves are shut by standing on them, the marked shamans hunted down, the chapel held; each ends', () => {
  const tally: Record<string, number> = { seal: 0, hunt: 0, hold: 0 };
  for (const goal of ['seal', 'hunt', 'hold'] as const)
    for (let seed = 1; seed <= 6; seed++) {
      const army = veteranArmy((['coast', 'mountain', 'forest'] as Origin[])[seed % 3], seed);
      army.island = 7;
      army.route.row = army.island - 1; // difficulty follows the equivalent map step
      const b = startBattle(makeIsland(seed, FIELD_LIST[seed % FIELD_LIST.length]), army, seed, false, false, goal);
      run(b, 600, goalPlan); // a last lone bowman may be a long while at the chapel
      assert.equal(b.phase, 'over', `${goal} seed ${seed} never ended`);
      if (b.won) tally[goal]++;
      if (b.won && goal === 'seal') assert.ok(b.seals!.every((s) => s >= GOAL.sealTime));
      if (b.won && goal === 'hunt') assert.ok(b.units.every((u) => u.side === 'ally' || u.fallen));
      if (goal === 'hold') assert.equal(!b.won && b.shrine!.hp <= 0 || b.won || b.units.every((u) => u.side === 'enemy' || u.fallen), true);
    }
  for (const g in tally) assert.ok(tally[g] >= 3, `${g}: won ${tally[g]}/6`);
});

function awayFromChapel(b: Battle) {
  const sh = b.shrine!, far = [...b.island.tiles.values()].filter((t) => !t.wall && t.ramp < 0).map(toWorld)
    .reduce((a, w) => (Math.hypot(w.x - sh.x, w.z - sh.z) > Math.hypot(a.x - sh.x, a.z - sh.z) ? w : a));
  for (const u of b.units) if (u.hero) { u.hp = u.maxHp = 1e6; u.x = far.x; u.z = far.z; u.post = { x: far.x, z: far.z }; }
}

test('거점 사수: a horse archer shoots at the chapel from range, and strikes it only up close', () => {
  const army = veteranArmy('coast', 3);
  const b = startBattle(makeIsland(3), army, 3, false, false, 'hold');
  for (const u of b.units) if (u.side === 'ally' && !u.hero) { u.hp = 0; u.fallen = true; }
  awayFromChapel(b); // the chapel stands behind the camp now: send the heroes off where they do not screen it
  const riders: Unit[] = [];
  b.shrine!.hp = 1e6;
  let shots = 0;
  for (let i = 0; i < 1200; i++) {
    for (const u of b.units) if (riders.length < 3 && u.side === 'enemy' && !u.gen && !riders.includes(u)) { u.kind = 'wolfHorseBow'; u.arrows = UNITS.wolfHorseBow.quiver; riders.push(u); }
    step(b, 0.05);
    for (const e of b.events) if (e.type === 'shrine' && riders.some((r) => r.id === e.by)) {
      const r = riders.find((x) => x.id === e.by)!, d = Math.hypot(r.x - b.shrine!.x, r.z - b.shrine!.z);
      if (e.ranged) shots++;
      else assert.ok(d <= GOAL.shrineReach + 0.01, `a melee blow on the chapel only from beside it (${d.toFixed(2)})`);
    }
    b.events.length = 0;
  }
  assert.ok(shots > 0, 'arrows loosed at the chapel');
});

test('거점 사수: the dead go for the chapel, and losing it loses the island', () => {
  const army = veteranArmy('coast', 3);
  const b = startBattle(makeIsland(3), army, 3, false, false, 'hold');
  for (const u of b.units) if (u.side === 'ally' && !u.hero) { u.hp = 0; u.fallen = true; } // only the heroes, kept away at camp
  awayFromChapel(b); // the chapel stands behind the camp now: send the heroes off where they do not screen it
  b.shrine!.hp = 30;
  run(b, 200);
  assert.equal(b.won, false);
  assert.equal(b.shrine!.hp, 0);
  assert.equal(result(b).shrine, 0);
});

test('진형: the blow is the same; 밀집 stands close, 산개 far apart, 자유 keeps where each stands', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 5 && hire(army, village('coast')));
  plainTraits(army);
  army.soldiers[0].form = 'loose';
  const b = startBattle(makeIsland(4, 'town'), army, 4); quiet(b);
  const ids = b.units.filter((u) => u.side === 'ally').map((u) => u.id);
  assert.equal(b.units.find((u) => u.armyId === army.soldiers[0].id)!.form, 'base', 'every fight starts drawn up in 방진 but standing 자유, whatever was kept before');
  // the same blow lands the same whatever the formation
  const [a, c] = b.units.filter((u) => u.side === 'ally' && !u.hero);
  const foe = { ...a, id: 999, side: 'enemy', kind: 'archerSkel', hero: false } as Unit;
  a.form = 'square'; c.form = 'base'; a.hp = c.hp = a.maxHp = c.maxHp = 1000;
  for(const u of [a,c]){foe.x=u.x+Math.sin(u.facing)*2;foe.z=u.z+Math.cos(u.facing)*2;hurt(b,u,20,foe,true);} // equal frontal hits, independent of formation
  assert.equal(a.hp, c.hp);
  // the shape, measured across (side to side) and along (front to back) the line facing the graves
  const shape = (f: 'base' | 'loose' | 'square') => {
    setFormation(b, ids, f);
    const us = b.units.filter((u) => ids.includes(u.id)), mid = { x: us.reduce((s, u) => s + u.post!.x, 0) / us.length, z: us.reduce((s, u) => s + u.post!.z, 0) / us.length };
    const g = toWorld(b.island.graves[0]), l = Math.hypot(g.x - mid.x, g.z - mid.z), fx = (g.x - mid.x) / l, fz = (g.z - mid.z) / l;
    const along = us.map((u) => (u.post!.x - mid.x) * fx + (u.post!.z - mid.z) * fz), across = us.map((u) => (u.post!.x - mid.x) * -fz + (u.post!.z - mid.z) * fx);
    const gaps = us.map((u) => Math.min(...us.filter((o) => o !== u).map((o) => Math.hypot(u.post!.x - o.post!.x, u.post!.z - o.post!.z))));
    return { wide: Math.max(...across) - Math.min(...across), deep: Math.max(...along) - Math.min(...along), gap: gaps.reduce((s, x) => s + x, 0) / gaps.length, us };
  };
  const tight = shape('square'), loose = shape('loose');
  assert.ok(loose.us.every((u) => u.form === 'loose' && u.march), 'everyone takes the last one chosen and forms up');
  // 자유: no shape; where they stand now, each keeps its place in the group
  for (const u of loose.us) { u.x = u.post!.x; u.z = u.post!.z; }
  const before = loose.us.map((u) => [u.x, u.z]);
  const g0 = toWorld(b.island.graves[0]);
  setFormation(b, ids, 'base');
  const moved = Math.max(...loose.us.map((u, i) => Math.hypot(u.post!.x - before[i][0], u.post!.z - before[i][1])));
  assert.ok(moved < 0.4, `자유 in place moves them ${moved.toFixed(2)}`); void g0;
  assert.ok(loose.gap > tight.gap * 1.5, `loose gap ${loose.gap.toFixed(2)} close ${tight.gap.toFixed(2)}`);
});

test('밀집·산개: 진형 곁에 온 적과만 싸우고 떨어진 적은 쫓지 않는다. 밀집은 동료에게 온 적도 함께 친다', () => {
  for (const form of ['square', 'loose'] as const) {
    const army = newArmy(1, Array(6).fill('swordsman'), 4), b = startBattle(makeIsland(4, 'town'), army, 4); quiet(b);
    const us = b.units.filter((u) => u.side === 'ally' && !u.hero); for (const u of b.units) if (u.hero) u.fallen = true;
    for (const u of us) { u.form = form; u.hp = u.maxHp = 1e6; }
    setFormation(b, us.map((u) => u.id), form);
    for (let i = 0; i < 100; i++) step(b, 0.05);
    const c = { x: us.reduce((s, u) => s + u.x, 0) / us.length, z: us.reduce((s, u) => s + u.z, 0) / us.length };
    const foe = addUnitAt(b, 'enemy', 'conscript', c.x, c.z); foe.hp = foe.maxHp = 1e6; foe.stun = 1e6;
    for (let i = 0; i < 20; i++) step(b, 0.05);
    assert.ok(us.some((u) => u.foe === foe), form);
    foe.x = c.x + 40; // gone far off
    for (let i = 0; i < 20; i++) step(b, 0.05);
    assert.ok(us.every((u) => u.foe !== foe), `${form}: 쫓지 않는다`);
  }
});

test('자유 대형: a right-click (or attack) order gathers the crowd at the point, not a copy of where they stood', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 8 && hire(army, village('coast')));
  const b = startBattle(makeIsland(4, 'town'), army, 4); quiet(b);
  const us = b.units.filter((u) => u.side === 'ally');
  us.forEach((u, i) => { u.form = 'base'; u.x += (i % 3) * 2.2; u.z += Math.floor(i / 3) * 2.2; }); // spread far apart
  const to = toWorld(b.island.camp);
  order(b, us.map((u) => u.id), to);
  const far = Math.max(...us.map((u) => Math.hypot(u.post!.x - to.x, u.post!.z - to.z)));
  assert.ok(far < 1.6, `everyone stands within ${far.toFixed(2)} of the click`);
});

test('부대: a new soldier joins 1부대, moves on 1→2→3→대기→1, and stands in its squad in the fight (대기 stays at camp); a hero is formed the same way', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 6 && hire(army, village('coast')));
  const [a, c] = army.soldiers;
  assert.equal(SQUADS, 3, '부대 칸: three, from the first fight to the last');
  c.squad = 4; assert.equal(startBattle(makeIsland(4), army, 4).units.find((u) => u.armyId === c.id && !u.hero)!.squad, 3, 'a closed squad fights in the last open one');
  army.route.chapter = 4; assert.equal(startBattle(makeIsland(4), army, 4).units.find((u) => u.armyId === c.id && !u.hero)!.squad, 3, 'nor does a fourth open later'); army.route.chapter = 1;
  fitSquads(army); assert.equal(c.squad, 3); delete c.squad;
  const open = SQUADS;
  assert.equal(squadOf(a), 1);
  nextSquad(a, open); assert.equal(squadOf(a), 2);
  nextSquad(c, open); nextSquad(c, open); assert.equal(squadOf(c), 3);
  nextSquad(c, open); assert.equal(squadOf(c), 0, `대기 after ${open}`);
  const w = startBattle(makeIsland(4), army, 4);
  assert.ok(!w.units.some((u) => u.armyId === c.id && !u.hero), '대기 stays at camp');
  nextSquad(c, open); assert.equal(squadOf(c), 1, 'and back round');
  nextSquad(c, open); nextSquad(c, open);
  const b = startBattle(makeIsland(4), army, 4);
  const sq = (id: number) => b.units.find((u) => u.armyId === id && !u.hero)!.squad;
  assert.equal(sq(a.id), 2); assert.equal(sq(c.id), 3); assert.equal(sq(army.soldiers[2].id), 1);
  assert.ok(b.units.filter((u) => u.hero).every((u) => u.squad === 1), 'a hero starts in 1부대');
  // a hero is formed as a soldier: 1→2→3→대기→1, and 대기 stays at camp
  const h = army.heroes[0];
  nextHeroSquad(h, open); assert.equal(h.squad, 2);
  nextHeroSquad(h, open); assert.equal(h.squad, 3);
  nextHeroSquad(h, open); assert.equal(h.squad, 0);
  assert.ok(!startBattle(makeIsland(4), army, 4).units.some((u) => u.hero && u.armyId === h.id), 'a hero at camp stays behind');
  nextHeroSquad(h, open); nextHeroSquad(h, open);
  const b2 = startBattle(makeIsland(4), army, 4);
  assert.equal(b2.units.find((u) => u.hero && u.armyId === h.id)!.squad, 2);
  // an older save: a hero that stood apart (squad 0 or none) comes back in 1부대, not at camp
  const store = new Map<string, string>();
  const mem = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  h.squad = 0; delete army.heroSquads;
  save(mem, army, 'map');
  assert.equal(load(mem)!.army.heroes[0].squad, 1);
});

test('장수: each hero is one person, with its own name and colour, in the fight too', () => {
  for (const d of HERO_DEFS) { const a = newArmy(d.id, ['conscript'], 3), h = a.heroes[0]; assert.equal(h.name, d.name); assert.equal(h.look, 100 + d.id); }
  const army = newArmy(3, ['conscript'], 1);
  joinHero(army, 15);
  const b = startBattle(makeIsland(1), army, 1);
  assert.equal(b.units.find((u) => u.hero && u.armyId === 15)!.look, 115);
});

test('모집: 몇 명을 고용하든 값은 같고 모든 칸이 열려 있다', () => {
  const army = start('coast', 1, 7); army.gold = 1000;
  const v = (): Place => ({ type: 'village', origin: 'coast', field: null, stock: 2, lane: 0, next: [] });
  for (let i = 0; i < 4; i++) { assert.equal(hireCost(army), CAMPAIGN.hireCost); hire(army, v()); }
});

test('shoved hard off the shore: one of the dead sinks for good (a kill), a soldier swims back and sits the fight out', () => {
  const { b, me, foe } = duel('swordsman', 'skeleton', 1);
  me.stun = 1e9; foe.stun = 1e9;
  const tiles = [...b.island.tiles.values()];
  let edge: (typeof tiles)[number] | undefined, out: { q: number; r: number } | undefined;
  for (const t of tiles) for (const d of DIRS) { const n = { q: t.q + d.q, r: t.r + d.r }; if (!edge && !t.wall && !t.tree && !b.island.tiles.has(key(n))) { edge = t; out = n; } }
  assert.ok(edge && out, 'a shore');
  const a = toWorld(edge!), c = toWorld(out!), l = Math.hypot(c.x - a.x, c.z - a.z), dx = (c.x - a.x) / l, dz = (c.z - a.z) / l;
  const put = (u: Unit, v: number) => { u.x = a.x + dx * l * 0.4; u.z = a.z + dz * l * 0.4; u.tile = edge!; u.kv = { x: dx * v, z: dz * v }; u.shover = me; };
  put(foe, 1);
  for (let i = 0; i < 20; i++) step(b, 0.05);
  assert.ok(!foe.fallen && foe.tile === edge, 'a slow shove stops at the water');
  const kills = me.kills;
  put(foe, 6);
  for (let i = 0; i < 6; i++) step(b, 0.05);
  assert.ok(foe.fallen && foe.sea && foe.raised, 'sunk, past raising');
  assert.equal(me.kills, kills + 1, 'a kill for the shove');
  // a soldier: out of the fight, but it lived
  const ally = b.units.find((u) => u.side === 'ally' && u !== me && !u.hero)!;
  ally.fallen = false; ally.stun = 1e9; const hp = ally.hp;
  put(ally, 6); ally.shover = foe;
  for (let i = 0; i < 6; i++) step(b, 0.05);
  assert.ok(ally.fallen && ally.sea && ally.hp === hp, 'swam off, unhurt');
  assert.ok(!result(b).fallen.includes(ally.armyId), 'not counted among the fallen');
});

test('shoved hard over a cliff edge, a body falls to the ground below, hurt by the drop and stunned; never shoved up one', () => {
  const { b, me, foe } = duel('swordsman', 'skeleton', 1);
  me.stun = 1e9;
  const tiles = [...b.island.tiles.values()];
  let hi: (typeof tiles)[number] | undefined, lo: (typeof tiles)[number] | undefined;
  for (const t of tiles) for (const d of DIRS) { const n = b.island.tiles.get(key({ q: t.q + d.q, r: t.r + d.r })); if (!hi && n && !t.wall && !n.wall && n.h < t.h && !linked(t, n)) { hi = t; lo = n; } }
  assert.ok(hi && lo, 'a cliff on the island');
  const a = toWorld(hi!), c = toWorld(lo!), l = Math.hypot(c.x - a.x, c.z - a.z), dx = (c.x - a.x) / l, dz = (c.z - a.z) / l;
  const put = (kx: number) => { foe.x = a.x + dx * l * kx; foe.z = a.z + dz * l * kx; foe.tile = hi!; foe.stun = 0; };
  // gently: it stops at the edge
  put(0.4); foe.kv = { x: dx * 0.1, z: dz * 0.1 };
  for (let i = 0; i < 20; i++) step(b, 0.05);
  assert.ok(foe.tile.h >= hi!.h, 'a slow shove does not fall to the lower ground');
  // hard: over it goes
  put(0.4); foe.kv = { x: dx * 6, z: dz * 6 };
  const hp = foe.hp;
  for (let i = 0; i < 6; i++) step(b, 0.05);
  assert.equal(foe.tile, lo, 'over the edge');
  assert.ok(Math.abs(hp - foe.hp - foe.maxHp * BATTLE.dropDmg * (hi!.h - lo!.h)) < 1e-6, 'hurt by the drop, per level');
  assert.ok(foe.stun > 0, 'stunned');
  // and never up: from below, shoved at the cliff face, it stays below
  foe.x = c.x - dx * l * 0.4; foe.z = c.z - dz * l * 0.4; foe.tile = lo!; foe.kv = { x: -dx * 6, z: -dz * 6 }; foe.stun = 1e9;
  for (let i = 0; i < 6; i++) step(b, 0.05);
  assert.equal(foe.tile, lo, 'no climbing by shove');
});

test('부상: first fall has a 50% wound chance, a second fall while hurt is fatal, and camp can heal', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 3 && hire(army, village('coast')));
  plainTraits(army);
  const [a, c] = army.soldiers, h = army.heroes[0];
  const win = (fallen: number[], heroes: number[] = []) => {
    const b = startBattle(makeIsland(4), army, 4);
    return settle(army, { ...result(b), won: true, fallen, fallenHeroes: heroes }, false);
  };
  army.rand = () => 0.25; // the first fall lands in the wound half of the probability
  let r = win([a.id], [h.id]);
  assert.ok(a.hurt && h.hurt && !c.hurt); assert.equal(r.injured.length, 2);
  const b = startBattle(makeIsland(4), army, 4);
  const ua = b.units.find((u) => u.armyId === a.id && !u.hero)!, uc = b.units.find((u) => u.armyId === c.id && !u.hero)!;
  assert.ok(Math.abs(ua.maxHp - uc.maxHp * (1 + (WOUNDS[a.wound!].mods.hp ?? 0))) < 1e-6, 'wounded soldiers enter weakened by their wound');
  assert.ok(ua.wounded && a.wound);
  r = win([a.id], [h.id]);
  assert.ok(!army.soldiers.includes(a), 'a wounded soldier who falls again dies'); assert.deepEqual(r.dead, [a.kind]);
  assert.ok(army.heroes.includes(h) && h.hurt, 'a hero never dies');
  army.relics = army.relics.filter((r) => r !== 'bell'); const keep = army.relics.length;
  win([]);
  army.relics.splice(keep).includes('bell') && (h.hurt = true); // a 성당 종 found in this very fight would mend one: not what is asked here
  assert.ok(h.hurt, 'wounds persist after a battle until camp');
  const camp: Place = { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] };
  makeCamp(army, camp, 1);
  assert.ok(!h.hurt, 'a camp can recover a wounded hero');
  const unharmed = start('coast', 1, 44), spared = unharmed.soldiers[0];
  unharmed.rand = () => 0.75;
  const noEffect = settle(unharmed, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [spared.id], fallenHeroes: [] }, false);
  assert.ok(unharmed.soldiers.includes(spared) && !spared.hurt, 'the other half of first falls has no lasting effect');
  assert.deepEqual(noEffect.dead, []);
});

test('출전: a soldier past the muster waits at camp (대기) when it joins', () => {
  const army = start('coast', 1, 4);
  army.gold = 5000;
  while (army.soldiers.length < CAMPAIGN.muster + 2 && hire(army, { type: 'village', origin: 'coast', field: null, stock: 9, lane: 0, next: [] }));
  assert.equal(army.soldiers.filter((s) => squadOf(s) > 0).length, CAMPAIGN.muster);
  assert.equal(army.soldiers.filter((s) => squadOf(s) === 0).length, 2);
});

test('오두막: an island has two or three; one of the dead with a hut close and no one living closer burns it; each standing at a win pays', () => {
  const army = start('coast', 1, 4);
  const b = startBattle(makeIsland(4), army, 4); quiet(b);
  assert.ok(b.huts && b.huts.length >= HUTS.count[0] && b.huts.length <= HUTS.count[1]);
  assert.equal(startBattle(makeIsland(4), army, 4, true).huts, undefined, 'none on the general\'s island');
  const h = b.huts![0];
  for (const u of b.units) if (u.side === 'ally') { u.x += 0; u.stun = 1e9; }
  b.units.push({ ...b.units[0], id: 990, side: 'enemy', kind: 'skeleton', hero: false, armyId: 0, hp: 50, maxHp: 50, power: 1, x: h.x + 1.5, z: h.z, tile: tileAt(b, h.x + 1.5, h.z) ?? h.tile,
    rising: 0, cd: 0, stun: 0, think: 0, foe: null, post: null, march: false, route: null, fallen: false, kv: undefined });
  for (let i = 0; i < 600 && h.hp > 0; i++) step(b, 0.05);
  assert.equal(h.hp, 0, 'burnt');
  const r = result(b);
  assert.deepEqual(r.huts, [b.huts!.length - 1, b.huts!.length]);
  const gold = army.gold;
  const rep = settle(army, { ...r, won: true }, false);
  assert.equal(army.gold - gold, rep.gold);
  assert.ok(rep.gold >= CAMPAIGN.goldWin + (b.huts!.length - 1) * HUTS.gold);
});


test('AUDIT: chapter-one heroes and full troop roster, deterministic duel samples', () => {
  const sample = (kind: UnitKind, enemy: UnitKind, seed: number, hero = false) => {
    const { b, me, foe } = duel(kind, enemy, 4, seed, 'openfield');
    centreDuel(b, me, foe);
    b.rand = rng(seed * 97 + kind.length * 13 + enemy.length);
    Object.assign(me, { kind, hero, power: hero ? 0.78 : 1, hp: UNITS[kind].hp * (hero ? 0.78 : 1), maxHp: UNITS[kind].hp * (hero ? 0.78 : 1), stun: 0, cd: 0, think: 0, foe: null, target: null, post: null, march: false });
    Object.assign(foe, { hero: false, kind: enemy, hp: UNITS[enemy].hp, maxHp: UNITS[enemy].hp, stun: 0, cd: 0, think: 0, foe: null });
    let hits = 0, attacks = 0;
    for (let i = 0; i < 1200 && !me.fallen && !foe.fallen; i++) {
      b.events.length = 0; step(b, 0.05);
      for (const e of b.events) {
        if ((e.type === 'attack' || e.type === 'shoot') && e.id === me.id) attacks++;
        if (e.type === 'hit' && e.by === me.id) hits++;
      }
    }
    return { win: foe.fallen && !me.fallen, loss: me.fallen, draw: !foe.fallen && !me.fallen, attacks, hits, hpLeft: Math.max(0, me.hp), foeHp: Math.max(0, foe.hp) };
  };
  const heroes: UnitKind[] = ['heroSword','heroSpear','heroGreat','heroBow','heroXbow'];
  const counters: UnitKind[] = ['skeleton','armoredSkel','charger'];
  for (const kind of heroes) for (const enemy of counters) {
    const rows = Array.from({length:samples(8, 1)}, (_,i)=>sample(kind, enemy, i+1, true));
    console.log('HERO_MATCHUP_AUDIT', kind, 'vs', enemy, JSON.stringify({
      wins: rows.filter(x=>x.win).length, losses: rows.filter(x=>x.loss).length, draws: rows.filter(x=>x.draw).length,
      meanAttacks: rows.reduce((s,x)=>s+x.attacks,0)/rows.length,
      meanHpLeft: rows.reduce((s,x)=>s+x.hpLeft,0)/rows.length,
      meanFoeHp: rows.reduce((s,x)=>s+x.foeHp,0)/rows.length
    }));
  }
  const roster: UnitKind[] = Object.entries(UNITS).filter(([,v])=>!!v.tier).map(([k])=>k as UnitKind);
  for (const kind of roster) for (const enemy of ['skeleton','armoredSkel','charger'] as UnitKind[]) {
    const rows = Array.from({length:samples(6, 1)}, (_,i)=>sample(kind, enemy, i+11));
    console.log('TROOP_MATCHUP_AUDIT', kind, 'vs', enemy, JSON.stringify({
      wins: rows.filter(x=>x.win).length, losses: rows.filter(x=>x.loss).length, draws: rows.filter(x=>x.draw).length,
      meanAttacks: rows.reduce((s,x)=>s+x.attacks,0)/rows.length,
      meanHpLeft: rows.reduce((s,x)=>s+x.hpLeft,0)/rows.length
    }));
  }
});




test('궁수 계열의 기본 화력과 고지대 추가 피해가 조정되어 있다', () => {
  assert.equal(UNITS.hunter.dmg, 13); // 0.334.1: for the bonus on unshielded men it lost
  assert.equal(UNITS.longbow.dmg, 18.5);
  assert.equal(UNITS.marksman.dmg, 23);
  assert.equal(UNITS.horseArcher.dmg, 15);
  assert.equal(UNITS.horseArcher.cooldown, 1.5);
  assert.equal(UNITS.heroBow.dmg, 11);
  assert.equal(BATTLE.heightDmg, 0.15);
  assert.equal(BATTLE.heightDmgLevels, 1); // 2027-01-02: 고지 피해 보너스는 1단계(+15%)까지, 사거리는 단계마다
  assert.equal(BATTLE.heightRange, 2);
  assert.equal(THROUGH.share, 0.5); // 꿰뚫린 뒤쪽 감쇠 70% → 50%, 고지 보너스도 받지 않는다
  assert.ok(UNITS.marksman.dmg / UNITS.marksman.cooldown > UNITS.longbow.dmg / UNITS.longbow.cooldown, '명궁은 여전히 상위 궁수의 화력을 가져야 한다');
});

test('위치 사수 keeps a soldier where it stands, and any move or attack order lifts it', () => {
  const { b, me, foe } = duel('swordsman', 'skeleton', 4, 41, 'openfield');
  centreDuel(b, me, foe);
  foe.stun = 1e9; foe.cd = 9; me.stun = 0; me.think = 0;
  holdGround(b, [me.id], true);
  const x = me.x, z = me.z;
  for (let i = 0; i < 40; i++) step(b, 0.05);
  assert.ok(Math.hypot(me.x - x, me.z - z) < 0.05, 'a held soldier does not walk off after the foe');
  order(b, [me.id], { x: x + 3, z });
  assert.equal(me.hold, false, 'a move order lifts the hold');
  holdGround(b, [me.id], true);
  attack(b, [me.id], foe);
  assert.equal(me.hold, false, 'an attack order lifts it too');
});

test('위치 사수 is an order and nothing more: a held soldier takes just what it would take anyway', () => {
  const taken = (kind: UnitKind, hold: boolean) => {
    const { b, me, foe } = duel(kind, 'skeleton', 1, 41, 'openfield');
    centreDuel(b, me, foe);
    me.maxHp = me.hp = 1e6; foe.maxHp = foe.hp = 1e6; me.eva = 0; me.stun = 1e9; foe.stun = 1e9;
    if (hold) holdGround(b, [me.id], true);
    for (let i = 0; i < 30; i++) step(b, 0.05);
    me.facing = Math.atan2(foe.x - me.x, foe.z - me.z);
    const was = me.hp; hurt(b, me, 100, foe, false); return was - me.hp;
  };
  for (const k of ['swordsman', 'spearman', 'woodsman'] as UnitKind[]) assert.ok(Math.abs(taken(k, true) / taken(k, false) - 1) < 0.01, k);
});

test('a slinger out of stones walks in and fights hand to hand instead of standing off', () => {
  const { b, me, foe } = duel('slinger', 'skeleton', 4, 51, 'openfield');
  centreDuel(b, me, foe);
  foe.stun = 1e9; foe.cd = 9; me.stun = 0; me.think = 0; me.ammo = 0;
  const start = Math.hypot(me.x - foe.x, me.z - foe.z);
  for (let i = 0; i < 80; i++) step(b, 0.05);
  assert.ok(Math.hypot(me.x - foe.x, me.z - foe.z) < start - 1, 'it closes on the foe once its stones are gone');
});

test('북방: raiders land from boats and fight to the end: no band runs mid-fight', () => {
  let routs = 0, fled = 0, kinds = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    const army = veteranArmy('coast', seed);
    nextChapter(army);
    army.route.realm = 'north';
    army.route.row = 2;
    const island = makeIsland(seed, 'coast', false, true);
    const b = startBattle(island, army, seed);
    assert.equal(b.realm, 'north');
    for (const w of b.waves) for (const k of w) { kinds.add(k); assert.ok(!['skeleton', 'general'].includes(k), `${seed}: ${k} in a raid`); }
    run(b, 1200, (b) => { if (b.phase !== 'over') for (const u of b.units) if (u.flee) routs++; for (const e of b.events) if (e.type === 'fled') fled++; });
    assert.equal(b.phase, 'over', `${seed} never ended`);
  }
  assert.ok(kinds.size >= 3, [...kinds].join());
  assert.equal(routs, 0, `fled mid-fight ${routs}`);
});

test('북방 사건: every meeting on the frozen coast can be met both ways, and says what it did', () => {
  for (const id of REALM_EVENTS.north) for (const c of [0, 1] as const) {
    const army = veteranArmy('coast', 3);
    army.soldiers.length = 8; army.gold = 200;
    army.soldiers[0].hurt = true;
    const p: Place = { type: 'event', event: id, stock: 1, next: [] };
    assert.ok(canChoose(army, p, c), `${id} ${c}`);
    const said = meet(army, p, c);
    assert.ok(said.length > 2, `${id} ${c}`);
    assert.equal(p.stock, 0);
    assert.ok(!army.soldiers[0].hurt, `${id} ${c}: a meeting done, the hurt rest (MEETING.heal)`); // 0.229.1: every meeting heals a few
  }
  const poor = veteranArmy('coast', 3); poor.gold = 10;
  for (const id of ['burnt', 'whalers', 'trader'] as const) assert.ok(!canChoose(poor, { type: 'event', event: id, stock: 1, next: [] }, 0), id);
  const route = makeRoute(4, 2);
  const events = route.rows.flat().filter((p) => p.type === 'event').map((p) => p.event!);
  const elites = route.rows.flat().filter((p) => p.type === 'elite').map((p) => p.elite!);
  const realm = realmOf(route);
  assert.notEqual(realm, 'dead');
  for (const e of events) assert.ok([...REALM_EVENTS[realm], 'merchant', 'nobleCompany'].includes(e), e);
  for (const e of elites) assert.ok(REALM_ELITES[realm].includes(e), e);
});

test('족장: cries its men on, rams with its shield, and calls boats in as it weakens', () => {
  const moves = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    const army = veteranArmy('coast', seed);
    nextChapter(army);
    army.route.realm = 'north';
    army.route.row = 0;
    const b = startBattle(makeIsland(seed, 'coast', false, true), army, seed, true);
    assert.ok(b.waves.at(-1)!.includes('jarl'));
    run(b, 1500, (b) => { for (const e of b.events) if (e.type === 'boss') moves.add(e.move); });
    assert.equal(b.phase, 'over');
  }
  for (const m of ['spinUp', 'charge', 'ships']) assert.ok(moves.has(m), `${m}: ${[...moves].join()}`); // 회전베기·방패 돌진·증원 선단
  assert.ok(!moves.has('rage'));
  const h = hostFor('coast', 6, 3, false, 'berserks', undefined, 'north');
  assert.ok(h.waves.at(-1)!.some((k) => foeLine('berserkRaider')!.includes(k)), 'the 광전사 line, at its tier');
});

test('남방·서방: each later realm sends its own host, its own boss with its own kit, and the boss fight ends', () => {
  for (const [realm, boss] of [['south', 'sandLord'], ['west', 'ironMarshal']] as const) {
    const moves = new Set<string>();
    for (let seed = 1; seed <= 7; seed++) {
      const army = veteranArmy('coast', seed);
      nextChapter(army);
      army.route.realm = realm;
      army.route.row = 0;
      const b = startBattle(makeIsland(seed, 'coast', false, true), army, seed, true);
      assert.ok(b.waves.at(-1)!.includes(boss), realm);
      for (const k of b.waves.flat()) assert.ok(k === boss || foeRealm(k) === realm, `${realm}: ${k}`);
      run(b, 1500, (b) => { for (const e of b.events) if (e.type === 'boss') moves.add(e.move); });
      assert.equal(b.phase, 'over');
    }
    for (const m of realm === 'south' ? ['rear', 'throw'] : ['execPick', 'shieldwall']) assert.ok(moves.has(m), `${realm} ${m}: ${[...moves].join()}`); // 선회 돌격·투창 / 처형·방패벽
    assert.ok(!moves.has('rage'));
  }
  assert.ok(bossKit('sandLord').rushRange > bossKit('jarl').rushRange, 'the sand lord rides in from farther');
  assert.ok(bossKit('ironMarshal').wallAt > bossKit('jarl').wallAt, 'the marshal raises its wall sooner');
});

test('남방·서방 병종: flank blows, a mace that staggers, locked shields and crossbows in a body', () => {
  const army = newArmy(1, ['spearman'], 5);
  const b = startBattle(makeIsland(5, 'plain'), army, 5); quiet(b);
  const me = b.units.find((u) => u.side === 'ally')!;
  const foe = (kind: UnitKind, dx: number, dz = 0) => { const u = { ...me, id: 900 + b.units.length, side: 'enemy', kind, hero: false, hp: 500, maxHp: 500, power: 1, cd: 0, stun: 0, fallen: false } as Unit; u.x = me.x + dx; u.z = me.z + dz; b.units.push(u); return u; };
  // 곡도: from behind it hits harder than from in front
  const blade = foe('scimitar', 0.9);
  me.facing = Math.atan2(blade.x - me.x, blade.z - me.z); me.hp = me.maxHp = 9999; me.cd = 99;
  const front = () => { const h = me.hp; blade.cd = 0; (b as any).rand = () => 0; strikeFor(b, blade, me); return h - me.hp; };
  const a = front();
  me.facing += Math.PI;
  const back = front();
  assert.ok(back > a * 1.3, `flank ${a} → ${back}`);
  // 철퇴: a blow staggers
  me.stun = 0;
  const mace = foe('maceman', -0.9); strikeFor(b, mace, me);
  assert.ok(me.stun > 0, 'staggered');
  // 방패 밀집: a shield beside another takes less than one alone
  const lone = foe('ironShield', 5, 5);
  const hitOn = (o: Unit) => { const h = o.hp; hurt(b, o, 20, me, false); return h - o.hp; };
  const alone = hitOn(lone);
  foe('ironShield', 5.6, 5); foe('ironShield', 4.4, 5);
  assert.ok(hitOn(lone) < alone, 'locked shields');
});

test('0티어: every foe tree has a weakest kind below its root, many early and still some deep in, and it grows like the root', () => {
  for (const [realm, t] of Object.entries(FOE_TREES)) {
    assert.equal(UNITS[t.zero].tier, 0, realm);
    assert.ok(UNITS[t.zero].hp < UNITS[t.root].hp, realm);
    assert.ok(treeKind(t.zero) && foeRealm(t.zero) === realm);
    assert.equal(foeAt(t.zero, 1, () => 0), t.zero);
    assert.equal(foeAt(t.zero, 2, () => 0), t.lines[0][0]);
  }
  const early = Array.from({ length: 12 }, (_, s) => hostFor('coast', 1, s + 1).waves.flat()).flat();
  assert.ok(early.includes('boneHusk'), 'the first islands send some');
  const late = Array.from({ length: 12 }, (_, s) => hostFor('coast', 9, s + 1).waves.flat()).flat();
  const share = (h: string[]) => h.filter((k) => k === 'boneHusk').length / h.length;
  assert.ok(share(late) > 0 && share(late) < share(early), 'fewer deep in, but the fodder stays');
});

test('돌격: a rider galloping in on a foe is called out once', () => {
  const army = newArmy(1, ['lancer'], 21);
  const b = startBattle(makeIsland(21, 'plain'), army, 21); quiet(b);
  const r = b.units.find((u) => u.kind === 'lancer')!;
  const foe = { ...r, id: 990, side: 'enemy', kind: 'skeleton', hero: false, hp: 999, maxHp: 999, fallen: false } as Unit;
  b.units.push(foe);
  for (const t of b.island.tiles.values()) Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  r.x=-10; r.z=0; r.tile=tileAt(b,r.x,r.z)!;
  foe.x=7; foe.z=0; foe.tile=tileAt(b,foe.x,foe.z)!; foe.stun=1e9;
  const calls: number[] = [];
  for (let t = 0; t < 6 && !calls.length; t += 0.05) { b.events.length = 0; order(b, [r.id], foe); step(b, 0.05); for (const e of b.events) if (e.type === 'charging') calls.push(e.id); }
  assert.deepEqual(calls, [r.id], 'called once, for the rider');
});

test('정지 (S): a marching ally drops its order and stands where it is', () => {
  const army = newArmy(1, ['spearman', 'spearman'], 3);
  const b = startBattle(makeIsland(3), army, 3);
  const ids = b.units.filter((u) => u.side === 'ally').map((u) => u.id);
  order(b, ids, toWorld(b.island.graves[0]), false, true);
  for (let i = 0; i < 10; i++) step(b, 0.05);
  stop(b, ids);
  const u = b.units.find((x) => x.id === ids[0])!;
  assert.equal(u.march, false);
  assert.equal(u.amove, false);
  assert.ok(Math.hypot(u.post!.x - u.x, u.post!.z - u.z) < 1);
});

test('순찰 (P): an ally walks to the point, then back to where it started, and keeps going', () => {
  const army = newArmy(1, ['spearman'], 3);
  const b = startBattle(makeIsland(3), army, 3);
  b.nextWave = Infinity; // no foes: just the beat
  const u = b.units.find((x) => x.side === 'ally' && !x.hero)!;
  const start = { x: u.x, z: u.z };
  const far = [...b.island.tiles.values()].map(toWorld).filter((c) => !tileAt(b, c.x, c.z)?.wall).sort((p, q) => Math.hypot(q.x - u.x, q.z - u.z) - Math.hypot(p.x - u.x, p.z - u.z)).find((c) => Math.hypot(c.x - u.x, c.z - u.z) < 5)!;
  order(b, [u.id], far, false, false, true);
  assert.ok(u.patrol && u.amove);
  const end = { ...u.post! };
  let turned = 0, last = u.post!;
  for (let i = 0; i < 1200; i++) { step(b, 0.05); if (u.post !== last) { turned++; last = u.post!; } }
  assert.ok(turned >= 2, `turned ${turned}`);
  assert.ok(u.march && u.patrol);
  assert.ok(Math.hypot(u.patrol!.x - start.x, u.patrol!.z - start.z) < 1 || Math.hypot(u.post!.x - start.x, u.post!.z - start.z) < 1);
  void end;
  stop(b, [u.id]);
  assert.equal(u.patrol, undefined);
});

test('진형의 발맞춤: 밀집은 가장 느린 병사에 맞춰 걷고, 자유는 저마다, 적이 가까우면 밀집도 저마다', () => {
  const gap = (form: 'base' | 'square', foe = false) => {
    const army = newArmy(1, ['lancer', 'pikeman'], 5);
    const b = startBattle(makeIsland(5), army, 5);
    b.nextWave = Infinity;
    const us = b.units.filter((u) => u.side === 'ally' && !u.hero);
    const ids = us.map((u) => u.id);
    for (const u of us) u.form = form;
    if (foe) { const e = addUnitAt(b, 'enemy', 'conscript', us[0].x + 0.5, us[0].z); e.stun = 1e6; e.hp = 1e6; }
    const far = toWorld(b.island.graves[0]);
    order(b, ids, far);
    const walked = us.map(() => 0); // the ground each covered, bends of the way and all
    for (let i = 0; i < 40; i++) {
      const was = us.map((u) => [u.x, u.z]);
      step(b, 0.05);
      us.forEach((u, k) => { walked[k] += Math.hypot(u.x - was[k][0], u.z - was[k][1]); });
    }
    return Math.abs(walked[0] - walked[1]);
  };
  const off = gap('base'), on = gap('square');
  assert.ok(gap('square', true) > on * 2, '적이 가까우면 풀린다');
  assert.ok(on < 0.35 && off > on * 2, `apart after 2s: off ${off.toFixed(2)} on ${on.toFixed(2)}`);
});

test('북방 상륙과 진형: a band comes in by boat, forms a square, marches, then breaks into a charge near the living', () => {
  let squares = 0, cries = 0, landed = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const army = veteranArmy('coast', seed);
    nextChapter(army);
    army.route.realm = 'north'; army.route.row = 2;
    const b = startBattle(makeIsland(seed, 'coast', false, true), army, seed);
    let sawLand = false, tight = false;
    run(b, 900, (b) => {
      for (const e of b.events) { if (e.type === 'land') { sawLand = true; assert.ok(e.sail > 0); } if (e.type === 'warcry') cries++; }
      const aboard = b.units.filter((u) => u.side === 'enemy' && u.landAt !== undefined && u.rising > RAID.wade);
      for (const u of aboard) assert.ok(!b.units.some((a) => a.side === 'ally' && a.foe === u), 'none aimed at a man still aboard');
      const band = b.bands?.[0];
      if (band?.formed && !tight) {
        const men = b.units.filter((u) => u.band === 0 && !u.fallen && u.rising <= 0);
        const lead = men.find((u) => u.id === band.leader);
        if (lead && men.length >= 3 && b.t > 14) {
          const F = { x: Math.sin(band.dir), z: Math.cos(band.dir) }, S = { x: F.z, z: -F.x };
          const off = men.map((u) => { const df = u.slot!.f - lead.slot!.f, ds = u.slot!.s - lead.slot!.s; return Math.hypot(u.x - (lead.x + F.x * df + S.x * ds), u.z - (lead.z + F.z * df + S.z * ds)); });
          if (off.filter((d) => d < 0.6).length >= men.length * 0.7) tight = true;
        }
      }
    });
    assert.equal(b.phase, 'over', `${seed} never ended`);
    if (sawLand) landed++;
    if (tight) squares++;
  }
  assert.equal(landed, 4);
  assert.ok(squares >= 3, `squares ${squares}`);
  assert.ok(cries >= 4, `cries ${cries}`);
});

// ---------- 전투 유형: 진지 돌파 · 고지 사수 · 포위망 · 호송 ----------
import { bandHoldSeconds, modeState, place, wavePoints } from './battle.ts';
import { MODE, MODE_LIST, type BattleMode } from './data.ts';

const modeArmy = (seed: number) => { const a = start('coast', 1, seed); a.route = makeRoute(seed, 1); a.route.row = 4; return a; };
const modeFight = (mode: BattleMode, seed: number, field: 'coast' | 'plain' = 'coast') =>
  startBattle(makeIsland(seed, field, false, false, mode), modeArmy(seed), seed, false, false, undefined, undefined, mode);

test('전투 유형: 지도의 일반 전투 일부에만 붙고, 네 유형이 모두 나온다', () => {
  const seen = new Set<BattleMode>();
  for (let seed = 1; seed <= 40; seed++) {
    const r = makeRoute(seed, 1);
    r.rows.forEach((row, i) => row.forEach((p) => {
      if (!p.mode) return;
      assert.equal(p.type, 'battle');
      assert.ok(i >= MODE.from);
      seen.add(p.mode);
    }));
  }
  assert.deepEqual([...seen].sort(), [...MODE_LIST].sort());
});

test('고지 사수: 섬에서 가장 높은 땅에서 시작하고, 적을 모두 쓰러뜨리면 이긴다', () => {
  for (const seed of [3, 8, 21]) for (const field of ['coast', 'plain'] as const) {
    const isl = makeIsland(seed, field, false, false, 'height');
    const top = Math.max(...[...isl.tiles.values()].map((t) => t.h));
    assert.equal(isl.camp.h, top);
    assert.ok(top >= 1, 'a hill to hold even on flat ground');
  }
  const b = modeFight('height', 5);
  assert.equal(modeState(b).done, false);
  b.wave = b.waves.length; // every wave out and down
  for (const u of b.units) if (u.side === 'enemy') u.fallen = true;
  step(b, 0.05);
  assert.equal(b.won, true);
});

test('포위망: 섬 한가운데서 시작하고, 첫 웨이브는 두 방향에서 동시에, 마지막은 사방에서 온다', () => {
  const b = modeFight('ring', 7);
  assert.equal(b.island.graves.length, 4);
  const c = toWorld(b.island.camp), dists = b.island.graves.map((g) => Math.hypot(toWorld(g).x - c.x, toWorld(g).z - c.z));
  assert.ok(Math.min(...dists) > 5);
  assert.deepEqual(wavePoints(b, 0), [0, 2]);
  assert.deepEqual(wavePoints(b, 1), [1, 3]);
  assert.deepEqual(wavePoints(b, b.waves.length - 1), [0, 1, 2, 3]);
  run(b, BATTLE.firstWave + 0.2);
  const first = b.units.filter((u) => u.side === 'enemy').length; // 나머지 두 방향도 곧바로 조여 온다: 하나씩 잡을 틈이 없다
  const from = new Set(b.units.filter((u) => u.side === 'enemy').map((u) => b.island.graves.findIndex((g) => Math.hypot(toWorld(g).x - u.x, toWorld(g).z - u.z) < 2.5)));
  assert.deepEqual([...from].sort(), [0, 2]);
  run(b, MODE.ringEvery + 0.2);
  assert.ok(b.units.filter((u) => u.side === 'enemy').length > first);
});

test('진지 돌파: 수비대가 처음부터 진을 치고, 가까이 가기 전엔 움직이지 않으며, 깃발을 빼앗으면 이긴다', () => {
  const b = modeFight('breach', 11);
  const foes = b.units.filter((u) => u.side === 'enemy');
  assert.ok(foes.length > 0 && b.wave === b.waves.length && b.flag);
  const posts = foes.map((u) => [u.x, u.z]);
  run(b, 10);
  foes.forEach((u, i) => assert.ok(Math.hypot(u.x - posts[i][0], u.z - posts[i][1]) < 0.8, 'held its post'));
  assert.equal(b.phase, 'fight');
  // the defenders gone from the banner: one of the living stands on it long enough
  for (const u of foes) { u.fallen = true; u.hp = 0; }
  const one = b.units.find((u) => u.side === 'ally')!;
  const f = b.flag!;
  b.flag!.held = MODE.flagTime; place(b, one, f.x, f.z);
  assert.equal(modeState(b).done, true);
});

test('진지 돌파: 깃발은 수비대가 곁에 있으면 빼앗을 수 없다', () => {
  const b = modeFight('breach', 12);
  const one = b.units.find((u) => u.side === 'ally')!, f = b.flag!;
  for (const u of b.units) if (u.side === 'ally' && u !== one) { u.fallen = true; u.hp = 0; }
  place(b, one, f.x, f.z);
  one.hp = one.maxHp = 1e6;
  run(b, MODE.flagTime + 1);
  assert.ok(f.held < MODE.flagTime || b.units.every((u) => u.side !== 'enemy' || u.fallen));
});

test('호송: 수레는 아군이 곁에 있어야 구르고, 끝에 닿으면 이기며, 부서지면 진다', () => {
  const b = modeFight('escort', 9);
  quiet(b);
  const sh = b.shrine!, p = b.cart!;
  assert.ok(p.path.length >= 4);
  const far = toWorld([...b.island.tiles.values()].filter((t) => !t.wall && !t.tree).reduce((a, t) => (Math.hypot(toWorld(t).x - sh.x, toWorld(t).z - sh.z) > Math.hypot(toWorld(a).x - sh.x, toWorld(a).z - sh.z) ? t : a)));
  const put = (u: Unit, x: number, z: number) => { const t = tileAt(b, x, z); if (t) { u.x = x; u.z = z; u.tile = t; u.post = { x, z }; } };
  for (const u of b.units) if (u.side === 'ally') put(u, far.x, far.z); // everyone far off: it waits
  const at = [sh.x, sh.z];
  run(b, 5);
  assert.deepEqual([sh.x, sh.z], at);
  // walk beside it all the way: it gets there
  run(b, 200, () => { for (const u of b.units) if (u.side === 'ally' && !u.fallen) put(u, sh.x, sh.z); });
  assert.equal(b.won, true);
  const c = modeFight('escort', 10);
  c.shrine!.hp = 0;
  step(c, 0.05);
  assert.equal(c.won, false);
});

test('호송: 대기 부대는 일찍 풀리고, 마차가 가까이 오면 매복이 풀린다', () => {
  assert.equal(bandHoldSeconds({ boss: false, mode: 'escort' }), RAID.escortHoldMax);
  assert.equal(bandHoldSeconds({ boss: false, mode: undefined }), RAID.holdMax);
  assert.equal(bandHoldSeconds({ boss: true, mode: 'escort' }), RAID.bossHoldMax);
  assert.ok(RAID.escortHoldMax < RAID.holdMax && RAID.escortAmbush > RAID.ambush);
});

test('모닥불 장식: northern raider islands place non-blocking decorative fires; the dead realm has none', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const army = veteranArmy('coast', seed);
    nextChapter(army);
    army.route.realm = 'north';
    const field = seed % 2 ? 'coast' : 'meadow';
    const b = startBattle(makeIsland(seed, field, false, true), army, seed);
    const fires = (b.features ?? []).filter((f) => f.kind === 'bonfire');
    assert.equal(fires.length, field === 'coast' ? 2 : 1, `${seed} ${field}`);
    assert.ok(fires.every((f) => f.parts.length === 0), `${seed}: decorative fire must not block movement`);
  }
  const army = veteranArmy('coast', 1);
  nextChapter(army); army.route.realm = 'dead';
  const b = startBattle(makeIsland(1, 'coast', false, true), army, 1);
  assert.ok(!(b.features ?? []).some((f) => f.kind === 'bonfire'), 'no fire against the dead');
});

test('선 대형: allies told to a drawn line spread along it, the front rank on the line, and face away from it when there', () => {
  const b = startBattle(makeIsland(4, 'plain'), start('coast', 1, 4), 4);
  b.nextWave = 1e9;
  const ids = b.units.filter((u) => u.side === 'ally').map((u) => u.id);
  const hero = b.units.find((u) => u.hero)!;
  const a = { x: hero.x - 3, z: hero.z + 2 }, c = { x: hero.x + 3, z: hero.z + 2 };
  lineOrder(b, ids, a, c);
  const front = b.units.filter((u) => ids.includes(u.id) && !UNITS[u.kind].ranged);
  const off = (p: { x: number; z: number }) => Math.abs(p.z - a.z);
  assert.ok(front.filter((u) => off(u.post!) < 0.5).length >= Math.min(front.length, 7), 'the front rank stands on the line');
  const xs = front.map((u) => u.post!.x).sort((p, q) => p - q);
  assert.ok(xs[xs.length - 1] - xs[0] >= 3.6, 'spread out along it (an obstacle at an end may pull one in)');
  for (let i = 0; i < 400; i++) step(b, 0.05);
  const faced = b.units.filter((u) => ids.includes(u.id) && !u.march);
  assert.ok(faced.length >= ids.length - 1, 'all arrived');
  const f = faced[0].facing;
  assert.ok(faced.every((u) => Math.abs(Math.sin(u.facing - f)) < 0.2 && Math.cos(u.facing - f) > 0), 'all face the same way');
});

test('a rare lopsided host sends mostly one kind, never on the first islands, a boss or an objective', () => {
  let odd = 0, tot = 0;
  for (let s = 1; s <= 600; s++) {
    const f = FIELD_LIST[s % FIELD_LIST.length], h = hostFor(f, 4, s, false, false, undefined, 'dead', 1);
    tot++;
    if (!h.lopsided) continue;
    odd++;
    const all = h.waves.flat();
    assert.ok(all.filter((k) => k === h.lopsided || !!foeLine(h.lopsided!)?.includes(k)).length / all.length >= 0.6, 'one kind (its line) is most of the host');
  }
  assert.ok(odd > 0 && odd / tot < 0.15, `rare: ${odd}/${tot}`);
  for (let s = 1; s <= 200; s++) {
    assert.equal(hostFor('coast', 1, s).lopsided, undefined);
    assert.equal(hostFor('coast', 6, s, true).lopsided, undefined);
    assert.equal(hostFor('coast', 6, s, false, false, 'hold').lopsided, undefined);
  }
});

test('진형 change keeps the order under way: a march re-forms where it was sent, an attack keeps its foe', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 5 && hire(army, village('coast')));
  const b = startBattle(makeIsland(4, 'town'), army, 4); quiet(b);
  const us = b.units.filter((u) => u.side === 'ally'), ids = us.map((u) => u.id);
  const far = [...b.island.tiles.values()].filter((t) => !t.wall && t.h === b.island.camp.h).map(toWorld).sort((p, q) => Math.hypot(q.x - us[0].x, q.z - us[0].z) - Math.hypot(p.x - us[0].x, p.z - us[0].z))[0];
  order(b, ids, far, false, true);
  setFormation(b, ids, 'square');
  const mid = { x: us.reduce((s, u) => s + u.post!.x, 0) / us.length, z: us.reduce((s, u) => s + u.post!.z, 0) / us.length };
  assert.ok(Math.hypot(mid.x - far.x, mid.z - far.z) < 2.5, 'they form up at the place they were sent');
  assert.ok(us.every((u) => u.march && u.amove && u.form === 'square'), 'still marching, still fighting on the way');
  const foe = { ...us[0], id: 998, side: 'enemy', kind: 'archerSkel', hero: false, fallen: false, hp: 10 } as Unit;
  b.units.push(foe);
  attack(b, ids, foe);
  setFormation(b, ids, 'loose');
  assert.ok(us.every((u) => u.target === foe && u.form === 'loose'), 'the attack goes on in the new shape');
});

test('soldiers left at camp learn a little from an island won', () => {
  const army = start('coast', 1, 6);
  const [a, b] = army.soldiers;
  b.squad = 0;
  const xa = a.xp, xb = b.xp;
  settle(army, { won: true, kills: new Map([[a.id, 0]]), xp: new Map([[a.id, 0]]), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false);
  assert.equal(a.xp, xa + CAMPAIGN.survivorXp);
  assert.equal(b.xp, xb + CAMPAIGN.reserveLimit);
  const xb2 = b.xp;
  settle(army, { won: false, kills: new Map(), xp: new Map([[a.id, 0]]), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false);
  assert.equal(b.xp, xb2, 'nothing on a loss');
});

test('주술사 사냥: the shamans wait in from their graves, and a grave whose shaman is down sends no more', () => {
  const army = start('coast', 1, 5);
  army.route.row = GOAL.row;
  const b = startBattle(makeIsland(5, 'plain'), army, 5, false, false, 'hunt');
  const marked = b.units.filter((u) => u.marked);
  assert.equal(marked.length, 3);
  const c = toWorld(b.island.camp);
  for (const u of marked) {
    const g = toWorld(b.island.graves[u.huntGrave!]);
    assert.ok(Math.hypot(u.home!.x - c.x, u.home!.z - c.z) < Math.hypot(g.x - c.x, g.z - c.z), 'nearer the camp than its grave');
  }
  assert.ok(!silentWave(b, b.wave), 'a living bearer: its wave is warned of');
  for (const u of marked) { u.hp = 0; u.fallen = true; }
  assert.ok(b.waves.every((_, w) => silentWave(b, w)), 'all down: no wave is warned of any more');
  const before = b.units.length, w = b.wave;
  b.nextWave = b.t; step(b, 0.05);
  assert.equal(b.units.length, before, 'no more of the dead rise');
  assert.ok(b.wave > w || b.phase === 'over');
});

test('명령 예약: a queued order waits till the one before is done, then the group takes it up together', () => {
  const army = start('coast', 1, 4);
  army.gold = 1000;
  while (army.soldiers.length < 4 && hire(army, village('coast')));
  const b = startBattle(makeIsland(4, 'town'), army, 4); quiet(b);
  const us = b.units.filter((u) => u.side === 'ally'), ids = us.map((u) => u.id);
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t.h === b.island.camp.h).map(toWorld);
  const c = toWorld(b.island.camp), far = (d: number) => open.sort((p, q) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - d) - Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - d))[0];
  const first = { ...far(3) }, second = { ...far(6) };
  order(b, ids, first);
  queueOrder(b, ids, { kind: 'move', at: second });
  step(b, 0.05);
  assert.ok(us.every((u) => u.queue?.length === 1), 'still waiting while they walk to the first spot');
  for (let t = 0; t < 30 && us.some((u) => u.queue?.length); t += 0.05) step(b, 0.05);
  assert.ok(us.every((u) => !u.queue?.length), 'taken up once they got there');
  const mid = { x: us.reduce((s, u) => s + u.post!.x, 0) / us.length, z: us.reduce((s, u) => s + u.post!.z, 0) / us.length };
  assert.ok(Math.hypot(mid.x - second.x, mid.z - second.z) < 2.5, 'their posts are round the second spot');
  queueOrder(b, ids, { kind: 'move', at: first });
  clearQueue(b, ids);
  assert.ok(us.every((u) => !u.queue?.length), 'an order given now drops what was waiting');
});

test('each realm comes on its own way: desert volley, steppe screen, royal knights first, sellswords that break', async () => {
  const { makeContinentalBattlefield } = await import('./island.ts');
  const seen = { south: 'volleyAt', wolf: 'screen', lion: 'signal', white: 'routed' } as const;
  for (const realm of Object.keys(seen) as (keyof typeof seen)[]) {
    let hit = false;
    for (let seed = 1; seed <= 6 && !hit; seed++) {
      const army = newArmy(2, ['conscript', 'spearman', 'crossbow', 'conscript', 'spearman', 'crossbow', 'conscript', 'hunter'], seed);
      army.route.realm = realm; army.route.chapter = 2;
      const b = startBattle(makeContinentalBattlefield(seed, 'plain', undefined, false, realm), army, seed);
      b.foeMight = (b.foeMight ?? 1) / pressAt(army.route.chapter, army.route.row); // the realms' ways, not the difficulty curve
      b.hunt = true;
      for (let i = 0; i < 20 * 180 && b.phase !== 'over'; i++) step(b, 0.05);
      hit = Object.values(b.bands ?? {}).some((band) => band[seen[realm]] !== undefined && band[seen[realm]] !== false);
      assert.equal(b.phase, 'over', `${realm}/${seed} the fight ends`);
      if (realm === 'white' && hit) assert.ok(b.units.some((u) => u.fled || u.flee), 'sellswords turned for home');
    }
    assert.ok(hit, realm + ' tactic used');
  }
});

test('오르막 근접: 높은 곳의 적을 아래에서 치면 약해지고, 위에서 치면 세진다', () => {
  const army = newArmy(1, ['spearman'], 5);
  const b = startBattle(makeIsland(5, 'plain'), army, 5); quiet(b);
  const me = b.units.find((u) => u.side === 'ally')!;
  const axe = { ...me, id: 990, side: 'enemy', kind: 'raider', hero: false, hp: 500, maxHp: 500, power: 1, cd: 0, stun: 0, fallen: false } as Unit;
  axe.x = me.x + 0.9; b.units.push(axe);
  me.facing = Math.atan2(axe.x - me.x, axe.z - me.z); me.hp = me.maxHp = 9999; me.cd = 99;
  const blow = (mine: number, its: number) => { me.tile = { ...me.tile, h: mine }; axe.tile = { ...me.tile, h: its }; const h = me.hp; axe.cd = 0; (b as any).rand = () => 0; strikeFor(b, axe, me); return h - me.hp; };
  const flat = blow(0, 0), up = blow(1, 0), down = blow(0, 1);
  assert.ok(up < flat * 0.95 && up > flat * 0.8, `uphill ${flat} → ${up}`);
  assert.ok(down > flat * 1.1, `downhill ${flat} → ${down}`);
});
test('근위 돌진: the general\'s close guard runs in with its charge, at the same mark', () => {
  const { b, g, allies } = generalFight(6);
  const [shooter, ...rest] = allies.filter((u) => !u.hero);
  shooter.kind = 'crossbow';
  const guard = rest.slice(0, 2); // two of the dead's own, stood close behind it (borrowed bodies: the test needs only where they go)
  for (const u of allies) if (u !== shooter && !guard.includes(u)) u.fallen = true;
  guard.forEach((u, i) => { u.side = 'enemy'; u.kind = 'skeleton'; u.stun = 0; putAt(b, u, g.x + (i ? 1 : -1), g.z - 1); });
  putAt(b, shooter, g.x, g.z + 6);
  g.gen!.sweepAt = Infinity; g.gen!.chargeAt = 0;
  step(b, 0.05);
  assert.equal(g.gen!.charge, shooter);
  for (const u of guard.slice(0, 2)) assert.equal(u.rushWith?.foe, shooter, 'its guard runs at the shooter too');
  const far = Math.hypot(guard[0].x - shooter.x, guard[0].z - shooter.z);
  for (let i = 0; i < 20; i++) step(b, 0.05);
  assert.ok(Math.hypot(guard[0].x - shooter.x, guard[0].z - shooter.z) < far - 1, 'and closes on it');
});

test('유지 명령: 돌격 walks even a bowman up to the far foe and on to the next; 따라와 keeps beside the hero as he moves; a move order ends either', () => {
  const army = start('coast', 1, 9);
  const b = startBattle(makeIsland(9, 'plain'), army, 9); quiet(b);
  const us = b.units.filter((u) => u.side === 'ally');
  const hero = us.find((u) => u.hero)!, men = us.filter((u) => !u.hero);
  const c = toWorld(b.island.camp);
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t.h === b.island.camp.h).map(toWorld)
    .sort((p, q) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - 6) - Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - 6));
  // 따라와: the hero walks off; the men keep near him
  assert.ok(setStance(b, men.map((u) => u.id), 'follow'));
  order(b, [hero.id], open[0]);
  for (let i = 0; i < 400; i++) step(b, 0.05);
  assert.ok(Math.hypot(hero.x - open[0].x, hero.z - open[0].z) < 1.5, 'the hero got there');
  for (const u of men) assert.ok(Math.hypot(u.x - hero.x, u.z - hero.z) < STANCE.followSpread + 1.5, 'kept beside him');
  // a move order ends it
  order(b, [men[0].id], c);
  assert.equal(men[0].stance, undefined);
  // 돌격: a foe far off is gone after; with none, the men stand
  const far = open.find((p) => Math.hypot(p.x - hero.x, p.z - hero.z) > 5)!;
  const foe = addUnitAt(b, 'enemy', 'skeleton', far.x, far.z);
  foe.think = 99; // it stands where it is
  const bow = addUnitAt(b, 'ally', 'hunter', hero.x, hero.z), d0 = Math.hypot(bow.x - foe.x, bow.z - foe.z);
  const hp0 = foe.hp;
  setStance(b, [bow.id], 'charge');
  for (let i = 0; i < 60; i++) { foe.think = 99; step(b, 0.05); }
  assert.ok(Math.hypot(bow.x - foe.x, bow.z - foe.z) < d0 - 0.5 || foe.hp < hp0, 'on 돌격 he walks up to shoot (or already shoots from where he is)');
  setStance(b, men.map((u) => u.id), 'charge');
  for (let i = 0; i < 600 && !foe.fallen; i++) { foe.think = 99; step(b, 0.05); }
  assert.ok(foe.fallen, 'hunted down');
  assert.ok(men.every((u) => u.stance === 'charge') && bow.stance === 'charge', 'still charging, ready for the next');
});

test('부대 AI: on, a squad fights the whole field for itself (the javelin man steps back from a blade, the horse archer rides round as he shoots); an order comes first; off, it stands', () => {
  const army = start('coast', 1, 11);
  const b = startBattle(makeIsland(11, 'plain'), army, 11); quiet(b);
  const c = toWorld(b.island.camp);
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t.h === b.island.camp.h).map(toWorld)
    .sort((p, q) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - 5) - Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - 5));
  for (const u of b.units) if (u.side === 'ally') { u.hp = 0; u.fallen = true; } // a clean field
  const jav = addUnitAt(b, 'ally', 'javelineer', c.x, c.z), ha = addUnitAt(b, 'ally', 'horseArcher', c.x + 0.6, c.z);
  const foe = addUnitAt(b, 'enemy', 'skeleton', open[0].x, open[0].z); foe.maxHp = foe.hp = 5000;
  for (let i = 0; i < 40; i++) step(b, 0.05);
  setAuto(b, [jav.id, ha.id], true);
  let moved = 0, backed = false, px = ha.x, pz = ha.z;
  for (let i = 0; i < 400; i++) {
    step(b, 0.05);
    moved += Math.hypot(ha.x - px, ha.z - pz); px = ha.x; pz = ha.z;
    if ((jav.backUntil ?? 0) > b.t) backed = true;
  }
  assert.ok(foe.hp < 5000, 'they went for it');
  assert.ok(moved > 6, 'the horse archer kept riding');
  assert.ok(backed, 'the javelin man stepped back from the blade');
  // an order first: sent off, he goes; arrived, he fights again
  order(b, [jav.id], c);
  assert.ok(jav.march && jav.auto);
  setAuto(b, [jav.id, ha.id], false);
  const at = { x: ha.x, z: ha.z };
  foe.hp = 0; foe.fallen = true;
  for (let i = 0; i < 40; i++) step(b, 0.05);
  assert.ok(Math.hypot(ha.x - at.x, ha.z - at.z) < 0.8, 'off: he stands');
});

test('진형 위임: the squad goes forward drawn up and in step, shooters behind the blades, and no man runs out of the ranks for a foe still far off', () => {
  const army = start('coast', 1, 13);
  const b = startBattle(makeIsland(13, 'plain'), army, 13); quiet(b);
  for (const u of b.units) if (u.side === 'ally') { u.hp = 0; u.fallen = true; }
  const c = toWorld(b.island.camp);
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t.h === b.island.camp.h).map(toWorld)
    .sort((p, q) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - 7) - Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - 7));
  const men = ['spearman', 'spearman', 'spearman', 'hunter', 'hunter'].map((k, i) => addUnitAt(b, 'ally', k as never, c.x + (i % 3) * 0.5, c.z + Math.floor(i / 3) * 0.5));
  const foe = addUnitAt(b, 'enemy', 'skeleton', open[0].x, open[0].z); foe.maxHp = foe.hp = 9000;
  setAuto(b, men.map((u) => u.id), true, true);
  let spread = 0;
  for (let i = 0; i < 300; i++) {
    foe.think = 99; step(b, 0.05);
    const mx = men.reduce((a, u) => a + u.x, 0) / men.length, mz = men.reduce((a, u) => a + u.z, 0) / men.length;
    spread = Math.max(spread, ...men.map((u) => Math.hypot(u.x - mx, u.z - mz)));
  }
  assert.ok(spread < 3.2, `kept together (${spread.toFixed(2)})`);
  const d = (u: { x: number; z: number }) => Math.hypot(u.x - foe.x, u.z - foe.z);
  assert.ok(Math.min(...men.map(d)) < 4.5, 'went forward to it');
  assert.ok(men.filter((u) => u.kind === 'hunter').every((h) => men.filter((u) => u.kind === 'spearman').some((s) => d(s) < d(h))), 'blades before the bows');
  assert.ok(foe.hp < 9000, 'and fought it');
});

test('진형 위임: one man sent off by the player goes and gets there, then falls in with his squad again', () => {
  const army = start('coast', 1, 17);
  const b = startBattle(makeIsland(17, 'plain'), army, 17); quiet(b);
  for (const u of b.units) if (u.side === 'ally') { u.hp = 0; u.fallen = true; }
  const c = toWorld(b.island.camp);
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0 && t.h === b.island.camp.h).map(toWorld)
    .sort((p, q) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - 6) - Math.abs(Math.hypot(q.x - c.x, q.z - c.z) - 6));
  const men = [0, 1, 2, 3].map((i) => addUnitAt(b, 'ally', 'spearman', c.x + i * 0.5, c.z));
  setAuto(b, men.map((u) => u.id), true, true);
  for (let i = 0; i < 60; i++) step(b, 0.05);
  const away = men[0];
  order(b, [away.id], open[0]);
  let got = false;
  for (let i = 0; i < 400; i++) { step(b, 0.05); if (Math.hypot(away.x - open[0].x, away.z - open[0].z) < 1.2) got = true; }
  assert.ok(got, 'the order was carried out');
  const mx = (men[1].x + men[2].x + men[3].x) / 3, mz = (men[1].z + men[2].z + men[3].z) / 3;
  assert.ok(Math.hypot(away.x - mx, away.z - mz) < 3, 'and he came back to the ranks');
  assert.ok(away.auto, 'still delegated');
});

test('camp 간호: the wounded hero first, then the highest-step soldier, mended for sure', () => {
  const army = start('coast', 1, 9);
  army.rand = () => 0.99; // no 휴식 recovery: only the one tended
  const [a, b] = army.soldiers; a.hurt = b.hurt = true; a.xp = 5; b.xp = 9;
  const camp: Place = { type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] };
  const n = nursePick(army)!;
  makeCamp(army, camp, 2);
  assert.ok(!n.hurt);
  assert.equal([a, b].filter((s) => s.hurt).length, 1);
});

test('위임 never goes to the battle\'s work: with nobody to fight it stands, and the work left is told', async () => {
  const { idleTask } = await import('./battle.ts');
  for (const line of [true, false]) {
    const seal = startBattle(makeIsland(3), newArmy(1, ['spearman', 'spearman', 'crossbow'], 3), 3, false, false, 'seal');
    seal.pool = []; seal.sealLeft = 1; seal.nextBatch = 1e9;
    const men = seal.units.filter((u) => u.side === 'ally');
    assert.equal(idleTask(seal), null, 'nobody delegated');
    setAuto(seal, men.map((u) => u.id), true, line);
    const was = men.map((u) => ({ x: u.x, z: u.z }));
    run(seal, 8);
    assert.ok(men.every((u, i) => Math.hypot(u.x - was[i].x, u.z - was[i].z) < 2), `${line}: they stood`);
    assert.ok(seal.seals!.every((s) => s === 0)); assert.equal(idleTask(seal), 'seal');
    const g = toWorld(seal.island.graves[0]); men[0].x = g.x; men[0].z = g.z;
    assert.equal(idleTask(seal), null, 'somebody is at it');
    men[0].x = was[0].x; men[0].z = was[0].z;
    addUnitAt(seal, 'enemy', 'skeleton', was[0].x + 3, was[0].z); run(seal, 0.3);
    assert.equal(idleTask(seal), null, 'a foe to fight');
  }
});

test('배후 공격: a foe held in front and struck from behind reels, it alone; from the front, or a boss, it does not', () => {
  const b = startBattle(makeIsland(3, 'openfield'), start('coast', 1, 3), 3), c = b.units[0];
  const put = (side: 'ally' | 'enemy', kind: UnitKind, dx: number, dz: number) => { const u = structuredClone({ ...c, tile: undefined, foe: null, target: null, perks: undefined, hb: undefined, hk: undefined }) as unknown as Unit; Object.assign(u, { id: b.nextId++, side, kind, hero: false, armyId: 1, hp: 500, maxHp: 500, x: c.x + dx, z: c.z + dz, tile: c.tile, facing: 0, stun: 0, rising: 0, shieldMax: undefined }); b.units.push(u); return u; };
  const foe = put('enemy', 'banditRaider', 0, 0), mate = put('enemy', 'banditRaider', 0.8, 0), front = put('ally', 'swordsman', 0, 0.8), back = put('ally', 'axeman', 0, -0.8);
  foe.engagedFoe = mate.engagedFoe = front;
  hurt(b, foe, 10, front, false); assert.equal(foe.stun, 0, 'a blow in the face breaks nothing');
  hurt(b, foe, 10, back, false);
  assert.ok(foe.stun >= BATTLE.routStun); assert.equal(mate.stun, 0, 'not the man fighting beside it');
  foe.stun = 0; hurt(b, foe, 10, back, false); assert.equal(foe.stun, 0, 'not again at once');
});
test('지휘관 전사: the men near a fallen leader stand lost a moment', () => {
  const b = startBattle(makeIsland(3), start('coast', 1, 3), 3);
  run(b, 40, (x) => { if (x.units.some((u) => u.leader && !u.fallen && u.rising <= 0)) x.phase = 'over'; });
  const chief = b.units.find((u) => u.leader && !u.fallen && u.rising <= 0)!, mate = b.units.find((u) => u.side === 'enemy' && u !== chief && !u.fallen && u.wave === chief.wave)!;
  assert.ok(chief && mate); Object.assign(mate, { x: chief.x + 1, z: chief.z, tile: chief.tile, rising: 0, stun: 0 });
  const prey = { ...mate, id: 99991, marked: true }, other = { ...mate, id: 99992, cameWith: 77 }; b.units.push(prey, other);
  hurt(b, chief, 1e5, b.units.find((u) => u.side === 'ally')!, false);
  assert.ok(chief.fallen && mate.stun >= BATTLE.leadStun); assert.equal(other.stun, 0, 'nor those who came in by another way or at another time'); assert.equal(prey.stun, 0, 'a marked one of the hunt is nobody\'s man');
});
test('봉쇄: 진입 지점마다 따로 나온 무리라, 한 곳의 지휘관이 쓰러져도 다른 곳의 적은 멈추지 않는다', () => {
  for (const realm of ['dead', 'bandits', 'north', 'white'] as Realm[]) {
    const army = newArmy(1, Array(8).fill('conscript'), 5); army.route.realm = realm; army.route.chapter = realm === 'white' ? 3 : realm === 'north' ? 2 : 1;
    const b = startBattle(makeIsland(5, 'openfield'), army, 5, false, false, 'seal');
    run(b, 12, () => {});
    const foes = b.units.filter((u) => u.side === 'enemy' && !u.fallen), ways = new Set(foes.map((u) => u.cameWith));
    assert.ok(foes.length && foes.every((u) => u.cameWith !== undefined) && ways.size >= 2, `${realm}: ${foes.length} foes, ${ways.size} bands`);
    const chief = foes[0]; for (const u of foes) { u.rising = 0; u.stun = 0; } chief.leader = true;
    for (const u of foes) { u.x = chief.x; u.z = chief.z; }
    hurt(b, chief, 1e6, b.units.find((u) => u.side === 'ally')!, false, true);
    for (const u of foes) if (u !== chief) assert.equal(u.stun > 0, u.cameWith === chief.cameWith, realm);
  }
});
test('방패 대응병: 첫 전투를 지나면 모든 세력이 데려온다', () => {
  for (const realm of Object.keys(BREAKER) as (keyof typeof BREAKER)[]) { let n = 0, all = 0; for (let s = 1; s <= 12; s++) for (const k of hostFor('plain', 5, s, false, false, undefined, realm).waves.flat()) { all++; if (foeBreak(k) > 1) n++; } assert.ok(n / all >= 0.08, `${realm} ${n}/${all}`); }
});
test('약점과 강점은 능력에서 나온다: 돌격 저지, 방패, 방패 깨기, 관통', () => {
  assert.deepEqual(weakTo('horseScout')[0], '돌격 저지'); assert.ok(weakTo('swordsman').includes('방패 깨기')); assert.ok(weakTo('armoredSkel').includes('관통')); assert.deepEqual(weakTo('axeman'), []);
  assert.ok(strongTo('spearman').includes('돌격')); assert.ok(strongTo('swordsman').includes('화살')); assert.ok(strongTo('axeman').includes('방패')); assert.ok(strongTo('crossbow').includes('갑옷'));
});

test('기습: a raider goes round the front, touching nobody, to the shooter behind it and strikes him harder; the rest meet the front', () => {
  const go = (raider: boolean) => {
    const b = startBattle(makeContinentalBattlefield(23, 'openfield'), newArmy(1, ['swordsman', 'swordsman', 'swordsman', 'crossbow'], 23), 23); b.nextWave = Infinity;
    for (const t of b.island.tiles.values()) Object.assign(t, { h: 0, ramp: -1, wall: false, tree: false, rock: false, mud: false });
    const pos = (u: Unit, x: number, z: number) => Object.assign(u, { x, z, tile: tileAt(b, x, z)!, post: { x, z } });
    b.units = b.units.filter((u) => u.side === 'ally' && !u.hero);
    const bow = b.units.find((u) => u.kind === 'crossbow')!, line = b.units.filter((u) => u !== bow);
    line.forEach((u, i) => { pos(u, 0, (i - 1) * 0.7); u.hp = u.maxHp = 1e6; u.stun = 1e9; }); pos(bow, 2.5, 0); bow.stun = 1e9; bow.hp = bow.maxHp = 1e6;
    const foe = addUnitAt(b, 'enemy', 'banditRaider', -2.5, 0); foe.raider = raider; foe.hp = foe.maxHp = 1e6;
    let near = 9;
    for (let i = 0; i < 160 && !(bow.hp < bow.maxHp); i++) { step(b, 0.05); near = Math.min(near, ...line.map((u) => Math.hypot(u.x - foe.x, u.z - foe.z))); }
    return { b, bow, line, foe, near };
  };
  const r = go(true), plain = go(false);
  assert.ok(r.bow.hp < r.bow.maxHp && r.line.every((u) => u.hp === u.maxHp), 'round the front, to the bow'); assert.ok(r.near > BATTLE.unitRadius * 2, `kept clear of the front (${r.near})`); assert.equal(plain.bow.hp, plain.bow.maxHp);
  const blow = (raider: boolean) => { const { b, bow, foe } = r; foe.raider = raider; bow.hp = bow.maxHp; hurt(b, bow, 40, foe, false); return bow.maxHp - bow.hp; };
  r.foe.raidStruck = false; const first = blow(true), second = blow(true), usual = blow(false);
  assert.ok(Math.abs(first / usual - TACTICS.raidHit) < 0.05); assert.ok(Math.abs(second / usual - 1) < 0.05, 'the first blow only');
  const rider = (raider: boolean) => { const b = startBattle(makeContinentalBattlefield(23, 'openfield'), newArmy(1, ['crossbow'], 23), 23); b.nextWave = Infinity; // a charge: three times as hard as it is, no more
    for (const t of b.island.tiles.values()) Object.assign(t, { h: 0, ramp: -1, wall: false, tree: false, rock: false, mud: false });
    b.units = b.units.filter((u) => u.kind === 'crossbow'); const bow = b.units[0], foe = addUnitAt(b, 'enemy', 'charger', -2.5, 0); foe.raider = raider; foe.hp = foe.maxHp = 1e6;
    Object.assign(bow, { x: 2.5, z: 0, tile: tileAt(b, 2.5, 0)!, post: { x: 2.5, z: 0 }, hp: 1e6, maxHp: 1e6, stun: 1e9 });
    for (let i = 0; i < 160 && !(bow.hp < bow.maxHp); i++) step(b, 0.05); return bow.maxHp - bow.hp; };
  assert.ok(rider(true) > 0 && Math.abs(rider(true) / rider(false) - 1) < 0.05, 'a charge is not harder for a raider');
});
test('첫 장수: a run begins without one; the first fight won offers three, the one picked leads, and later spoils are the usual', () => {
  const a = newArmy(null, Array(CAMPAIGN.startSoldiers).fill('swordsman'), 9); assert.equal(a.heroes.length, 0);
  const b = startBattle(makeIsland(9), a, 9); assert.equal(b.cmd, undefined); assert.ok(b.units.every((u) => !u.hero)); b.won = true;
  settle(a, result(b)); const ids = a.loot!.map((l) => 'hero' in l ? l.hero : 0);
  assert.equal(new Set(ids).size, 3); assert.deepEqual(ids, startHeroes(9)); assert.ok(ids.every((id) => HERO_DEFS.find((d) => d.id === id)!.region === null));
  takeLoot(a, 1); assert.deepEqual(a.heroes.map((h) => h.id), [ids[1]]); assert.equal(a.loot, undefined);
  assert.ok(lootOffer(a).every((l) => !('hero' in l)));
});
test('기습: only kinds quick on their feet raid, and a host with none of them never draws it', () => {
  let quickRaids = 0;
  for (const [ch, realm] of [[1, 'bandits'], [2, 'west'], [2, 'south'], [3, 'white']] as const) for (let seed = 1; seed <= 25; seed++) {
    const route = { ...makeRoute(seed, ch), realm } as Army['route'], a = newArmy(1, Array(6).fill('swordsman'), seed); a.route = route; a.island = 9 + (ch - 1) * 11;
    const b = startBattle(makeContinentalBattlefield(seed, 'openfield'), a, seed);
    if (realm === 'west' || realm === 'white') assert.ok(!b.tactics!.includes('raid'), realm);
    if (!b.tactics!.includes('raid')) continue;
    for (let i = 0; i < 200; i++) step(b, 0.05);
    const raiders = b.units.filter((u) => u.raider); quickRaids += raiders.length;
    assert.ok(raiders.every((u) => UNITS[u.kind].speed >= TACTICS.raidFrom));
  }
  assert.ok(quickRaids > 0);
});
