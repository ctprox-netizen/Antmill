import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, settle, prisonerSteps, prisonerPromotions, promotePrisoner, type Army, type BattleResult, type Soldier } from './army.ts';
import { startBattle, step, callPrisoners, result, hurt, paceFor, PRISON_SQUAD } from './battle.ts';
import { makeIsland } from './island.ts';
import { PRISONER, FOE_TREES } from './data.ts';
import { toWorld } from './hex.ts';

const won = (felled: BattleResult['felled']): BattleResult => ({ won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [], felled });
const prisonArmy = (): Army => { const a = newArmy(1, ['conscript'], 7); a.perk = 'prisoners'; a.prisoners = []; return a; };

test('prisoner caps grow by chapter: 4·12, 6·18, 8·24, 10·30', () => {
  assert.deepEqual([1, 2, 3, 4].map(PRISONER.caps), [{ muster: 4, army: 12 }, { muster: 6, army: 18 }, { muster: 8, army: 24 }, { muster: 10, army: 30 }]);
});

test('without the perk nothing is captured; with it about one in twenty of the felled joins, up to the cap', () => {
  const plain = newArmy(1, ['conscript'], 7);
  settle(plain, won(Array.from({ length: 200 }, () => ({ kind: 'skeleton', tier: 1 }))), false);
  assert.equal(plain.prisoners, undefined);
  const a = prisonArmy();
  const rep = settle(a, won(Array.from({ length: 1000 }, () => ({ kind: 'skeleton', tier: 1 }))), false);
  assert.equal(a.prisoners!.length, PRISONER.caps(1).army, 'kept to the chapter cap');
  assert.equal(rep.captured!.length, a.prisoners!.length);
  assert.equal(a.prisoners!.filter((p) => (p.squad ?? 1) > 0).length, PRISONER.caps(1).muster, 'the first ones join the 포로 부대, the rest wait');
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) { const b = prisonArmy(); b.seed = seed; b.rand = (() => { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })(); settle(b, won(Array.from({ length: 10 }, () => ({ kind: 'skeleton', tier: 1 }))), false); n += b.prisoners!.length; }
  assert.ok(n > 5 && n < 45, `about 5%: ${n} of 400`);
});

test('a lost fight captures no one', () => {
  const a = prisonArmy();
  settle(a, { ...won(Array.from({ length: 500 }, () => ({ kind: 'skeleton', tier: 1 }))), won: false }, false);
  assert.equal(a.prisoners!.length, 0);
});

test('only foes of the scouted host count as felled: a summoned one, a general and a captain do not', () => {
  const a = prisonArmy();
  const b = startBattle(makeIsland(3), a, 3);
  assert.deepEqual(b.felled, []);
  b.nextWave = 0; step(b, 0.05); step(b, 0.05); // the first wave rises
  const foes = b.units.filter((u) => u.side === 'enemy');
  const me = b.units.find((u) => u.side === 'ally')!;
  foes[0].summoned = true;
  for (const o of foes) { o.rising = 0; hurt(b, o, o.hp + 1, me, false, true); }
  assert.equal(b.felled!.length, foes.length - 1);
  assert.equal(result(b).felled!.length, foes.length - 1);
});

test('the 포로 부대 is called once, enters on our side, cannot be ordered and marches on the foe by itself', () => {
  const a = prisonArmy();
  a.prisoners = [{ id: 900, kind: 'skeleton', tier: 1, xp: 0, squad: 1 }, { id: 901, kind: 'spearSkel', tier: 1, xp: 0, squad: 1 }, { id: 902, kind: 'skeleton', tier: 1, xp: 0, squad: 0 }];
  const b = startBattle(makeIsland(5), a, 5);
  assert.equal(b.prisonerBench!.length, 2, 'only those formed');
  assert.equal(callPrisoners(b), 0, 'not before the wait is up');
  b.t = PRISONER.callAfter;
  assert.equal(callPrisoners(b), 2);
  assert.equal(callPrisoners(b), 0, 'once a fight');
  const men = b.units.filter((u) => u.prisoner);
  assert.equal(men.length, 2);
  assert.ok(men.every((u) => u.side === 'ally' && u.squad === PRISON_SQUAD && u.rising > 0));
  const c = toWorld(b.island.camp), near = (u: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(u.x - p.x, u.z - p.z);
  for (const u of men) assert.ok(b.island.graves.every((g) => near(u, c) < near(u, toWorld(g))), 'they come in on our side, by the camp');
  b.nextWave = 0;
  const start = men.map((u) => [u.x, u.z]);
  for (let i = 0; i < 160; i++) step(b, 0.05);
  assert.ok(men.some((u, i) => Math.hypot(u.x - start[i][0], u.z - start[i][1]) > 1), 'they move off by themselves');
  const res = result(b);
  assert.ok(res.xp.has(900) && res.xp.has(901), 'their fight is recorded (they still earn only the flat amount)');
});

test('a prisoner climbs its own people\'s tree', () => {
  const T = FOE_TREES.dead;
  assert.deepEqual(prisonerSteps({ kind: T.zero, tier: 1 }).map((s) => s.kind), [T.root]);
  assert.deepEqual(prisonerSteps({ kind: T.root, tier: 1 }).map((s) => s.kind), T.lines.map((l) => l[0]));
  assert.deepEqual(prisonerSteps({ kind: T.lines[0][2], tier: 3 }), []);
  assert.deepEqual(prisonerSteps({ kind: T.boss, tier: 3 }), []);
  const p: Soldier = { id: 1, kind: T.lines[1][0], tier: 1, xp: 0 };
  assert.equal(prisonerPromotions(p).length, 0);
  p.xp = PRISONER.xp[2];
  promotePrisoner(p, prisonerPromotions(p)[0]);
  assert.equal(p.kind, T.lines[1][1]); assert.equal(p.tier, 2); assert.equal(p.xp, 0);
});

test('prisoners are wounded and die as soldiers do', () => {
  const a = prisonArmy();
  a.prisoners = [{ id: 900, kind: 'skeleton', tier: 1, xp: 0, squad: 1, hurt: true }];
  settle(a, { ...won([]), xp: new Map([[900, 5]]), fallen: [900] }, false);
  assert.equal(a.prisoners.length, 0, 'a wounded prisoner who falls again dies');
});

test('a captured herald quickens the army near it, and never the foe', () => {
  const a = prisonArmy();
  a.prisoners = [{ id: 900, kind: 'warDrummer', tier: 1, xp: 0, squad: 1 }];
  const b = startBattle(makeIsland(5), a, 5);
  const me = b.units.find((u) => u.side === 'ally' && !u.hero)!;
  b.nextWave = 0; step(b, 0.05); step(b, 0.05);
  const foe = b.units.find((u) => u.side === 'enemy')!;
  const before = [paceFor(b, me), paceFor(b, foe)];
  b.t = PRISONER.callAfter; callPrisoners(b);
  const drummer = b.units.find((u) => u.prisoner)!; drummer.rising = 0;
  me.x = foe.x = drummer.x; me.z = foe.z = drummer.z;
  assert.ok(paceFor(b, me) < before[0], 'our soldier strikes faster beside the captured drummer');
  assert.equal(paceFor(b, foe), before[1], 'the foe gains nothing from it');
});

test('every prisoner gains the same experience after a fight, called in or not', () => {
  const a = prisonArmy();
  a.prisoners = [{ id: 900, kind: 'skeleton', tier: 1, xp: 0, squad: 1 }, { id: 901, kind: 'skeleton', tier: 1, xp: 0, squad: 0 }];
  settle(a, { ...won([]), xp: new Map([[900, 40]]), kills: new Map([[900, 5]]) }, false);
  assert.deepEqual(a.prisoners.map((p) => p.xp), [PRISONER.battleXp, PRISONER.battleXp]);
});

test('a body raised by a captured shaman is one use: it steers itself, earns nothing, costs no morale and leaves no trace', () => {
  const a = prisonArmy();
  a.prisoners = [{ id: 900, kind: 'shaman', tier: 1, xp: 0, squad: 1 }];
  const b = startBattle(makeIsland(5), a, 5);
  b.t = PRISONER.callAfter; callPrisoners(b);
  const shaman = b.units.find((u) => u.prisoner)!; shaman.rising = 0;
  const soldier = b.units.find((u) => u.side === 'ally' && !u.hero && !u.prisoner)!;
  soldier.x = shaman.x; soldier.z = shaman.z;
  hurt(b, soldier, soldier.hp + 1, soldier, false, true); // a soldier of ours falls by the shaman
  shaman.calls = 0;
  b.nextWave = Infinity;
  for (let i = 0; i < 40 && !b.units.some((u) => u.raisedBy === shaman.id); i++) step(b, 0.05);
  const body = b.units.find((u) => u.raisedBy === shaman.id)!;
  assert.ok(body, 'the shaman raises the fallen soldier');
  assert.ok(body.summoned && body.prisoner && body.armyId === 0, 'a nameless body that steers itself');
  const foe = { ...body, id: 999, side: 'enemy', prisoner: false, summoned: false, raisedBy: undefined, hp: 1, maxHp: 1, fallen: false, rising: 0 } as typeof body;
  b.units.push(foe);
  b.felled = [];
  hurt(b, foe, 5, body, false, true);
  assert.equal(b.felled.length, 0, 'its kills capture no one');
  const morale = b.morale;
  hurt(b, body, body.hp + 1, foe, false, true);
  assert.equal(b.morale, morale, 'its second fall costs no morale');
  const res = result(b);
  assert.ok(![...res.kills.keys(), ...res.xp.keys(), ...res.fallen].includes(0), 'nothing of it reaches the settling');
  assert.ok(res.fallen.includes(soldier.armyId), 'the soldier it was is still fallen');
  const body2 = b.units.filter((u) => u.raisedBy === shaman.id);
  assert.equal(body2.length, 1, 'never raised a second time');
});
