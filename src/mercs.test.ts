import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, settle, mercCompany } from './army.ts';
import { startBattle, step, result, hireMercs, selfSteered, MERC_SQUAD } from './battle.ts';
import { makeIsland } from './island.ts';
import { MERCS, UNITS } from './data.ts';

test('계약 용병단: six of the road\'s peoples, a step up, two of them shooters', () => {
  const a = newArmy(1, ['conscript'], 5);
  const k = mercCompany(a);
  assert.equal(k.length, MERCS.n);
  assert.equal(k.filter((x) => UNITS[x].ranged).length, MERCS.ranged);
  assert.ok(k.every((x) => (UNITS[x].tier ?? 1) >= 2));
});

test('계약 용병단: none at the start, in with the second wave, drawn up, no orders, no army id', () => {
  const a = newArmy(1, ['conscript', 'conscript', 'crossbow', 'crossbow'], 9);
  const b = startBattle(makeIsland(9), a, 9);
  hireMercs(b, mercCompany(a));
  const mercs = () => b.units.filter((u) => u.merc);
  for (let i = 0; i < 4000 && b.wave < 2 && b.phase !== 'over'; i++) { assert.equal(mercs().length, 0); step(b, 0.05); }
  assert.ok(b.wave >= 2, 'the second wave came');
  assert.equal(mercs().length, MERCS.n);
  assert.ok(mercs().every((u) => u.side === 'ally' && u.squad === MERC_SQUAD && selfSteered(u) && u.armyId === -1));
  assert.ok(b.events.some((e) => e.type === 'mercsCome'));
  for (let i = 0; i < 6000 && b.phase !== 'over'; i++) step(b, 0.05);
  const r = result(b);
  assert.equal(r.mercs?.n, MERCS.n); assert.ok(r.mercs?.came);
  assert.ok(![...r.xp.keys()].includes(-1), 'the hired earn nothing');
});

test('계약 용병단: three in ten down, half of those standing walk off', () => {
  const a = newArmy(1, ['conscript', 'conscript'], 11);
  const b = startBattle(makeIsland(11), a, 11);
  hireMercs(b, mercCompany(a));
  for (let i = 0; i < 4000 && b.wave < 2; i++) step(b, 0.05);
  const men = b.units.filter((u) => u.merc);
  for (const u of men.slice(0, 2)) { u.hp = 0; u.fallen = true; }
  step(b, 0.05);
  assert.ok(b.mercs?.routed);
  assert.equal(men.filter((u) => u.flee).length, 2, 'half of the four left');
});

test('계약 용병단: the contract is spent by the fight; hired blades alone do not hold the field', () => {
  const a = newArmy(1, ['conscript'], 13);
  a.contract = mercCompany(a);
  const r = settle(a, { won: true, kills: new Map(), heroKills: new Map(), xp: new Map(), fallen: [], fallenHeroes: [], mercs: { n: 6, came: true, lost: 1, routed: false, alive: [...a.contract.slice(0, 5)] } } as never, false);
  assert.equal(a.contract, undefined); assert.equal(r.mercs?.lost, 1);
  const b = startBattle(makeIsland(13), newArmy(1, ['conscript'], 13), 13);
  hireMercs(b, ['spearman' in UNITS ? 'spearman' as never : mercCompany(a)[0]]);
  for (let i = 0; i < 4000 && b.wave < 2; i++) step(b, 0.05);
  for (const u of b.units) if (u.side === 'ally' && !u.merc) { u.hp = 0; u.fallen = true; }
  step(b, 0.05);
  assert.equal(b.won, false, 'with our own all down the fight is lost');
});
