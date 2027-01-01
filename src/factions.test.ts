import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPeoples, makeRoute, routePeoples } from './route.ts';
import { newArmy, nextChapter, hireBoard, rollStart } from './army.ts';
import { ORIGINS, PEOPLES, PROMOTIONS, UNITS, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import { Figure } from './figure.ts';

test('each run has three distinct cultures, all represented in villages; the people with most men in the army stays on the road', () => {
  const seen = new Set<string>(), combinations = new Set<string>();
  for (let seed=1; seed<=120; seed++) {
    const army = newArmy(1, [], seed);
    const initial = routePeoples(army.route);
    assert.deepEqual(initial, drawPeoples(seed,1));
    assert.equal(new Set(initial).size,3);
    initial.forEach(o=>seen.add(o));
    combinations.add([...initial].sort().join(','));
    for(let chapter=1;chapter<=3;chapter++) {
      const active = routePeoples(army.route);
      const villages = army.route.rows.flat().filter(p=>p.type==='village');
      assert.deepEqual(new Set(villages.map(p=>p.origin)),new Set(active));
      for(const v of villages) {
        const board = hireBoard(army,v);
        for(const s of board.slice(0,3).flat()) if(s) assert.ok(active.includes(s.origin));
      }
      if(chapter===1) {
        for(const k of rollStart(rng(seed),active).kinds) assert.ok(active.includes(UNITS[k].origin!));
      }
      if(chapter<3) {
        const favored=active[2]; army.soldiers=[{id:900,kind:ORIGINS[favored].recruit,xp:0}];
        nextChapter(army); assert.equal(routePeoples(army.route)[0],favored);
      }
    }
  }
  assert.deepEqual(seen,new Set(PEOPLES));
  assert.equal(combinations.size,10);
  assert.deepEqual(routePeoples({}),['coast','mountain','forest']);
});

test('new cultures have complete reachable promotion trees and renderable animated figures', () => {
  for(const o of ['wetland','nomad'] as const) {
    const visited = new Set<UnitKind>();
    const walk=(k:UnitKind)=>{ if(visited.has(k))return; visited.add(k);
      assert.equal(UNITS[k].origin,o);
      for(const n of PROMOTIONS[k]??[]) { assert.equal(UNITS[n].tier!,UNITS[k].tier!+1);walk(n); }
    };
    walk(ORIGINS[o].recruit);
    assert.equal(visited.size,12); // 사막: two kinds are climbed to no more, 습지: one
    assert.equal(Object.values(UNITS).filter(u=>u.origin===o).length,o==='nomad'?14:13);
    for(const k of visited) {
      const f=new Figure(k);
      assert.ok(f.root.children.length);
      f.update(.016,true); f.attack(); for(let i=0;i<60;i++)f.update(.016,false); f.dispose();
    }
  }
});

import { codexOriginOrder, finalKind, MASTERY, DIRECT_FIRE, CROSSBOW_SHOTS, CLASH, STREET, COUNTERS, type Origin } from './data.ts';
import { startClashBattle, stepClashBattle, legionKindsOf, legionPeople } from './chapter4Clash.ts';
import { startStreetBattle, stepStreetBattle } from './chapter4Street.ts';
import { hasSwordSwap, selfSteered, readyStats, tileAt } from './battle.ts';
import { fits } from './army.ts';
import { skillsOf } from './skills.ts';
import { save, load } from './save.ts';

test('100000 route seeds have near-uniform culture inclusion and combinations', () => {
  const count = new Map<Origin, number>(), combos = new Map<string, number>();
  for (let seed = 0; seed < 100000; seed++) {
    const picked = drawPeoples(seed, 1);
    assert.equal(new Set(picked).size, 3);
    for (const o of picked) count.set(o, (count.get(o) ?? 0) + 1);
    const key = [...picked].sort().join(',');
    combos.set(key, (combos.get(key) ?? 0) + 1);
  }
  assert.equal(combos.size, 10);
  for (const o of PEOPLES) assert.ok(Math.abs(count.get(o)! - 60000) < 1000);
  for (const n of combos.values()) assert.ok(Math.abs(n - 10000) < 500);
  for (const chapter of [2, 3]) for (const fixed of PEOPLES) {
    const count = new Map<Origin, number>(), combos = new Set<string>();
    for (let seed = 0; seed < 10000; seed++) {
      const picked = drawPeoples(seed, chapter, fixed);
      assert.equal(picked[0], fixed); assert.equal(new Set(picked).size, 3);
      for (const o of picked.slice(1)) count.set(o, (count.get(o) ?? 0) + 1);
      combos.add(picked.slice(1).sort().join(','));
    }
    assert.equal(combos.size, 6);
    for (const o of PEOPLES.filter(o => o !== fixed)) assert.ok(Math.abs(count.get(o)! - 5000) < 250);
  }
});

test('all five cultures supply chapter 4 villages, siege troops, ram crews and street reinforcements', () => {
  for (const o of PEOPLES) {
    const army = newArmy(1, [ORIGINS[o].recruit], 812);
    army.route = makeRoute(812, 3);
    army.soldiers = [{ id: 900, kind: ORIGINS[o].recruit, xp: 0 }];
    nextChapter(army);
    assert.equal(routePeoples(army.route)[0], o);
    for (const village of army.route.rows.flat().filter(p => p.allyVillage)) {
      assert.equal(village.origin, o);
      assert.ok(hireBoard(army, village).flat().some(s => s?.origin === o));
    }
    const pool = legionKindsOf(o);
    assert.ok(pool.every(k => UNITS[k].origin === o && !UNITS[k].mounted));
    assert.equal(pool.length, 108);
    assert.equal(pool.filter(k => UNITS[k].ranged).length, 12);
    assert.equal(pool.filter(k => UNITS[k].tier === 3).length, 24);
    for (const [k, st] of Object.entries(UNITS)) if (st.origin === o && !st.mounted && ((st.tier === 2) || (st.tier === 3 && !st.ranged))) assert.ok(pool.includes(k as UnitKind));
    const clash = startClashBattle(army, 431);
    assert.equal(clash.people, o);
    const check = (units: typeof clash.battle.units) => {
      assert.ok(units.length > 0);
      assert.ok(units.every(u => u.side === 'ally' && UNITS[u.kind].origin === o && selfSteered(u) && !UNITS[u.kind].mounted));
    };
    check(clash.battle.units.filter(u => u.legion));
    check(clash.battle.units.filter(u => u.crew !== undefined));
    const before = new Set(clash.battle.units.map(u => u.id));
    for (let i=0;i<60;i++) stepClashBattle(clash,.05);
    check(clash.battle.units.filter(u => u.legion && !before.has(u.id)));
    const street = startStreetBattle(army, 617);
    assert.equal(street.people, o);
    for (let i=0;i<220;i++) stepStreetBattle(street,.1); // the coalition comes in now and then (STREET.allyEvery 20 s)
    check(street.battle.units.filter(u => u.legion));
    // The prison door opens after its guards are down and a player unit stands there.
    const u = street.battle.units.find(u => u.side === 'ally' && !selfSteered(u))!;
    const prison = street.battle.street!.prisons[0];
    u.x = prison.x; u.z = prison.z; u.tile = tileAt(street.battle,u.x,u.z)!; u.rising=0;
    for (const j of street.jailers[0]) { j.hp=0; j.fallen=true; }
    prison.held = STREET.freeTime;
    stepStreetBattle(street,.05);
    assert.ok(prison.freed);
    assert.ok(street.freed.length > 0 && street.freed.every(u => u.side === 'ally' && UNITS[u.kind].origin === o && !selfSteered(u))); // freed: they join the army's own band, under orders
  }
});

test('chapter 4 ties resolve consistently and save/load keeps recruitment and soldier kinds', () => {
  const army = newArmy(1, ['marshRecruit','nomadRecruit'], 23);
  army.route = makeRoute(23,3,undefined,'wetland');
  nextChapter(army);
  const favored = routePeoples(army.route)[0];
  assert.equal(legionPeople(army,()=>0),favored);
  assert.equal(legionPeople(army,()=>.999),favored);
  const m = new Map<string,string>();
  const store = {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)};
  save(store,army,'map'); const loaded=load(store)!.army;
  assert.deepEqual(loaded.route,army.route);
  assert.deepEqual(loaded.soldiers,army.soldiers);
  assert.equal(legionPeople(loaded,()=>.5),favored);
  assert.deepEqual(routePeoples({peoples:['nomad','nomad','wetland']}),['coast','mountain','forest']);
  assert.deepEqual(routePeoples({}),['coast','mountain','forest']);
});

test('new culture codex entries, mastery, attack counters, swaps and crossbow relics are registered', () => {
  const tabs=codexOriginOrder();
  for (const o of ['nomad','wetland'] as const) {
    assert.equal(tabs.filter(t=>t===o).length,1);
    for (const [k0,st] of Object.entries(UNITS)) if(st.origin===o) {
      const k=k0 as UnitKind;
      if(st.ammo!==undefined) {
        assert.ok(DIRECT_FIRE.has(k)); assert.ok(hasSwordSwap(k));
        assert.ok(skillsOf(k).some(s=>s.key==='throw'));
        assert.ok(COUNTERS.crownMace!.hits(k));
      }
      if(st.mounted && st.ranged) assert.ok(hasSwordSwap(k));
    }
  }
  assert.ok(CROSSBOW_SHOTS.has('marshCrossbow'));
  assert.ok(COUNTERS.crownPike!.hits('nomadBow'));
  const army=newArmy(1,['marshCrossbow','marshCrossbow'],17);
  assert.ok(fits(army,'crank'));
  const normal=readyStats([],'marshCrossbow'), boosted=readyStats(['crank','siegeXbow'],'marshCrossbow');
  assert.equal(boosted.range,normal.range+1.5);
  assert.equal(boosted.cooldown,normal.cooldown*.85);
});

test('높은 안장 and 거목 방벽 change the damage they should', async () => {
  const { startSkirmish, step, hurt } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const army = newArmy(1, ['nomadCamel', 'marshTowerShield', 'conscript'], 5);
  const b = startSkirmish(makeIsland(5), army, 5);
  for (let i = 0; i < 40 && !b.units.some((u) => u.side === 'enemy'); i++) step(b, 0.05);
  const camel = b.units.find((u) => u.kind === 'nomadCamel')!, wall = b.units.find((u) => u.kind === 'marshTowerShield')!, mate = b.units.find((u) => u.kind === 'conscript')!;
  const foe = b.units.find((u) => u.side === 'enemy' && !UNITS[u.kind].mounted && UNITS[u.kind].shield === undefined)!;
  assert.ok(camel && wall && mate && foe);
  foe.maxHp = camel.maxHp = 1000; // room for the whole blow either way: the 1단계's lighter foes would otherwise cap it
  const loss = (o: typeof foe, f: () => void) => { o.hp = o.maxHp; const h = o.hp; f(); const d = h - o.hp; o.hp = o.maxHp; return d; };
  const saddle = (on: boolean, f: () => number) => { UNITS.nomadCamel.highSaddle = on; try { return f(); } finally { UNITS.nomadCamel.highSaddle = true; } };
  const dealt = (on: boolean) => saddle(on, () => loss(foe, () => hurt(b, foe, 40, camel, false)));
  assert.ok(dealt(true) / dealt(false) > 1.2); // ×1.3 before what comes off after
  const taken = (on: boolean) => saddle(on, () => loss(camel, () => hurt(b, camel, 40, foe, false)));
  assert.ok(Math.abs(taken(true) / taken(false) - 0.8) < 0.02);
  // 거목 방벽: standing a second, for itself and a mate at its shoulder; moving, nothing
  Object.assign(mate, { x: wall.x + 0.6, z: wall.z, movedAt: -99 }); wall.movedAt = -99; b.t = Math.max(b.t, 5);
  const arrow = (o: typeof foe) => loss(o, () => hurt(b, o, 40, foe, true));
  const still = [arrow(wall), arrow(mate)];
  wall.movedAt = b.t;
  const moving = [arrow(wall), arrow(mate)];
  assert.ok(Math.abs(still[0] / moving[0] - 0.4) < 0.02 && Math.abs(still[1] / moving[1] - 0.5) < 0.02);
});

test('mountain shield wall survives promotion and only the strongest wall protects', async () => {
  const { startSkirmish, addUnitAt, hurt } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const { BATTLE } = await import('./data.ts');
  const b = startSkirmish(makeIsland(5), newArmy(1, ['conscript'], 5), 5);
  const mate = b.units.find(u => u.kind === 'conscript')!;
  b.units = [mate]; b.t = 5;
  const foe = addUnitAt(b, 'enemy', 'skeleton', mate.x, mate.z);
  const shield = addUnitAt(b, 'ally', 'shieldbearer', mate.x, mate.z);
  const loss = () => { mate.hp = mate.maxHp; mate.shieldHp = mate.shieldMax; const h = mate.hp; hurt(b, mate, 30, foe, true); return h - mate.hp; };
  shield.fallen = true; const base = loss(); shield.fallen = false;
  for (const k of ['shieldbearer', 'ironclad', 'ironwall'] as const) {
    shield.kind = k;
    assert.ok(skillsOf(k).some(s => s.key === 'shieldWall'));
    assert.ok(Math.abs(loss() / base - BATTLE.wallCut) < 1e-6);
  }
  const tower = addUnitAt(b, 'ally', 'marshTowerShield', mate.x, mate.z);
  tower.movedAt = -99;
  assert.ok(Math.abs(loss() / base - .5) < 1e-6, 'not .375 from stacking');
  tower.movedAt = b.t;
  assert.ok(Math.abs(loss() / base - .75) < 1e-6, 'moving tower leaves mountain wall in effect');
});

test('five culture balance: projectile subclasses, mass, mace and mastery match actual rules', async () => {
  const { MASS, MACE_KINDS } = await import('./data.ts');
  for (const [k0, st] of Object.entries(UNITS)) if (st.origin === 'wetland' || st.origin === 'nomad') assert.ok(MASS[k0 as UnitKind]! > 0, k0);
  assert.ok(MASS.nomadCamel! > MASS.nomadHorseBow!);
  assert.ok(MASS.marshTowerShield! > MASS.marshPike!);
  for (const k of ['paviseGuard', 'crossbow', 'marshCrossbow', 'nomadEliteJav'] as const) assert.ok(COUNTERS.crownMace!.hits(k), k);
  assert.ok(!COUNTERS.crownMace!.hits('repeater'));
  for (const k of ['marshMace','marshVeteranMace','marshGuard','retainer','oathshield','oathguard'] as const) {
    assert.ok(MACE_KINDS.has(k)); assert.ok(UNITS[k].stunHit! > 0);
    assert.ok(skillsOf(k).some(s => s.key === 'stunHit'));
  }
  assert.ok(UNITS.stoneSlinger.throwStun! > UNITS.marshVeteranSling.throwStun!);
  assert.ok(UNITS.stoneSlinger.dmg > UNITS.marshVeteranSling.dmg);
  assert.ok(UNITS.stoneSlinger.ammo! < UNITS.marshVeteranSling.ammo!);
  assert.ok(skillsOf('nomadSaber').some(s => s.key === 'flank'));
  assert.ok(skillsOf('nomadTwin').some(s => s.key === 'flank'));
});

test('flank, throw stagger and mastered pavise actually affect a fight', async () => {
  const { startSkirmish, addUnitAt, hurt, strikeFor } = await import('./battle.ts');
  const { makeIsland } = await import('./island.ts');
  const b = startSkirmish(makeIsland(5), newArmy(1, ['conscript'], 5), 5);
  const mate = b.units.find(u => u.kind === 'conscript')!;
  b.units = []; b.rand = () => 0; b.t = 5;
  const enemy = addUnitAt(b, 'enemy', 'skeleton', mate.x, mate.z);
  const blade = addUnitAt(b, 'ally', 'nomadTwin', mate.x, mate.z);
  blade.x += .8; enemy.hp = enemy.maxHp = 999;
  const swing = () => { blade.cd = 0; const hp = enemy.hp; strikeFor(b, blade, enemy); return hp - enemy.hp; };
  enemy.facing = Math.PI / 2; const front = swing();
  enemy.facing = -Math.PI / 2; const rear = swing();
  assert.ok(front > 0 && rear > front * 1.2);
  for (const k of ['stoneSlinger', 'marshVeteranSling'] as const) {
    const sling = addUnitAt(b, 'ally', k, mate.x, mate.z);
    sling.x += 3; sling.cd = 0; enemy.stun = 0;
    strikeFor(b, sling, enemy);
    for (const f of b.flying?.splice(0) ?? []) f.run(); // the stone lands (shots hit on arrival)
    assert.equal(enemy.stun, UNITS[k].throwStun);
  }
  const pavise = addUnitAt(b, 'ally', 'paviseGuard', mate.x, mate.z);
  pavise.star = true;
  const shot = () => { pavise.hp = pavise.maxHp; const hp = pavise.hp; hurt(b, pavise, 30, enemy, true); return hp - pavise.hp; };
  pavise.movedAt = b.t; const moving = shot(); pavise.movedAt = b.t - 1;
  assert.ok(moving > 0 && Math.abs(shot() / moving - 1) < 1e-6, '숙련 ★ adds no skill: standing still is no safer');
});
