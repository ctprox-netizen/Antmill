import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newArmy } from './army.ts';
import { addUnitAt, realmTargetWeight, startBattle, step, strikeFor } from './battle.ts';
import { BANDITS, PIRATES, CROSSBOW_SHOTS, DIRECT_FIRE, UNITS, foeRealm, type UnitKind } from './data.ts';
import { Figure, weaponOf } from './figure.ts';
import { makeIsland } from './island.ts';
import { LORE } from './lore.ts';

const roster = [...BANDITS, ...PIRATES];

test('the two chapter 1 foes have their own models and their own realm trees', () => {
  assert.equal(BANDITS.length, 12);
  assert.equal(PIRATES.length, 12);
  assert.equal(new Set(roster).size, 24);
  for (const k of roster) {
    assert.equal(UNITS[k].origin, undefined);
    assert.equal(foeRealm(k), (BANDITS as readonly string[]).includes(k) ? 'bandits' : 'pirates');
    assert.ok(LORE[k] && UNITS[k].note);
    const f = new Figure(k);
    f.attack();
    for (let i = 0; i < 12; i++) f.update(.05, false);
    f.root.updateMatrixWorld(true);
    f.root.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite), k));
    f.dispose();
  }
  assert.ok(DIRECT_FIRE.has('pirateHarpoon'));
  assert.ok(CROSSBOW_SHOTS.has('pirateCrossbow'));
  assert.ok(!DIRECT_FIRE.has('banditArcher'));
  assert.equal(weaponOf('pirateBoatswain'), 'anchor');
  assert.equal(weaponOf('banditAssassin'), 'daggers');
});

function duel(kind: UnitKind) {
  const b = startBattle(makeIsland(17), newArmy(1, ['conscript'], 17), 17);
  const target = b.units.find(u => u.kind === 'conscript')!;
  b.units = [target];
  b.nextWave = Infinity;
  b.rand = () => .5;
  target.rising = 0;
  target.facing = Math.PI;
  const foe = addUnitAt(b, 'enemy', kind, target.x, target.z - .7);
  return { b, target, foe };
}

test('all fourteen enemies reach a real attack in a running battle', () => {
  for (const kind of roster) {
    const { b, target, foe } = duel(kind);
    target.stun = 10;
    const action = UNITS[kind].ranged ? 'shoot' : 'attack';
    for (let i = 0; i < 100 && !b.events.some(e => e.type === action && e.id === foe.id); i++) step(b, .05);
    assert.ok(b.events.some(e => e.type === action && e.id === foe.id), kind);
  }
});

test('the harpooner spends two throws and switches to melee', () => {
  const { b, target, foe } = duel('pirateHarpoon');
  target.stun = 15;
  target.hp = target.maxHp = 500;
  for (let i = 0; i < 200; i++) step(b, .05);
  assert.equal(foe.ammo, 0);
  assert.equal(b.events.filter(e => e.type === 'shoot' && e.id === foe.id).length, 2);
  assert.ok(b.events.some(e => e.type === 'attack' && e.id === foe.id));
});

test('the assassin favors an exposed rear and earns the side hit only from there', () => {
  const damage = (front: boolean) => {
    const { b, target, foe } = duel('banditAssassin');
    target.facing = front ? Math.PI : 0;
    foe.z = target.z - 3;
    assert.equal(realmTargetWeight(b, foe, target), front ? 1 : .72);
    foe.z = target.z - .7;
    const before = target.hp;
    strikeFor(b, foe, target);
    assert.equal(b.events.some(e => e.type === 'counter' && e.word === '측면!'), !front);
    return before - target.hp;
  };
  assert.ok(damage(false) > damage(true));
});

test('a boatswain hits a cluster in front but spares the soldier behind him', () => {
  const { b, target, foe } = duel('pirateBoatswain');
  const others = [-.6, .6].map(dx => addUnitAt(b, 'ally', 'conscript', target.x + dx, target.z));
  const behind = addUnitAt(b, 'ally', 'conscript', foe.x, foe.z - .6);
  strikeFor(b, foe, target);
  for (const u of [target, ...others]) assert.ok(u.hp < u.maxHp);
  assert.equal(behind.hp, behind.maxHp);
});

test('the cutlass fighter gets a single foot charge and can be braced against', () => {
  const { b, target, foe } = duel('pirateCutlass');
  target.kind = 'spearman';
  strikeFor(b, foe, target);
  assert.ok(foe.charged && foe.stun > 0);
  assert.equal(target.hp, target.maxHp);
  assert.ok(b.events.some(e => e.type === 'attack' && e.id === target.id && e.brace));
});
