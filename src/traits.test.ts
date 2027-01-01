import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bornTraits, soldierMods, rollScar, rollWound, ensureTraits, fixTraits } from './traits.ts';
import { TRAITS, WOUNDS, TRAIT, type TraitId } from './data.ts';
import { newArmy } from './army.ts';
import { HERO_DEFS } from './heroes.ts';
import { startBattle } from './battle.ts';
import { makeIsland } from './island.ts';

test('기질: fixed by key, only the rare ones, and only now and then', () => {
  let some = 0;
  const N = 6000, seen = new Set<TraitId>();
  for (let k = 0; k < N; k++) {
    const a = bornTraits(k);
    assert.deepEqual(a, bornTraits(k));
    assert.ok(a.traits.length <= 1);
    for (const t of a.traits) { some++; seen.add(t); assert.ok(TRAITS[t].rare); }
  }
  assert.ok(Math.abs(some / N - TRAIT.born) < 0.02, `born ${some / N}`);
  assert.deepEqual((Object.keys(TRAITS) as TraitId[]).filter((t) => TRAITS[t].rare && !seen.has(t)), [], 'every 기질 turns up');
});

test('기질 · 흉터 · 부상: the mods add up, a wound brings its own kind', () => {
  const s = { id: 5, traits: ['bloodthirsty', 'giant'] as TraitId[], scars: ['limp'] as TraitId[], hurt: true, wound: 'arm' as const };
  const m = soldierMods(1, s);
  assert.equal(Math.round((m.dmg ?? 0) * 100), Math.round((TRAITS.bloodthirsty.mods.dmg! + TRAITS.giant.mods.dmg! + WOUNDS.arm.mods.dmg!) * 100));
  assert.equal(Math.round((m.speed ?? 0) * 100), Math.round((TRAITS.giant.mods.speed! + TRAITS.limp.mods.speed!) * 100));
});

test('흉터: never one already carried, no cap on how many', () => {
  const s = { id: 3, scars: ['stiffArm'] as TraitId[], hurt: true, wound: 'arm' as const };
  for (let i = 0; i < 50; i++) assert.equal(rollScar(i, s, i), null);
  let many = 0; // no cap: a soldier with scars on both legs and the head can still scar its body
  for (let i = 0; i < 50; i++) if (rollScar(i, { id: 3, scars: ['limp', 'grim'] as TraitId[], hurt: true, wound: 'body' }, i)) many++;
  assert.ok(many > 0);
  let n = 0;
  for (let i = 0; i < 400; i++) if (rollScar(i, { id: i, hurt: true, wound: 'leg' }, 1)) n++;
  assert.ok(Math.abs(n / 400 - TRAIT.scarChance) < 0.08, `scars ${n / 400}`);
});

test('기질 on the field: a soldier fights with its traits and wound, not the plain injury', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript'], 11);
  const [a, b] = army.soldiers;
  a.traits = []; a.scars = [];
  b.traits = ['champion']; b.scars = []; b.hurt = true; b.wound = 'leg';
  const bt = startBattle(makeIsland(3), army, 3);
  const ua = bt.units.find((u) => u.armyId === a.id)!, ub = bt.units.find((u) => u.armyId === b.id)!;
  assert.ok(Math.abs(ub.maxHp / ua.maxHp - (1 + TRAITS.champion.mods.hp! + WOUNDS.leg.mods.hp!)) < 1e-6);
  assert.ok(Math.abs(ub.power / ua.power - (1 + TRAITS.champion.mods.dmg!)) < 1e-9, 'a leg wound leaves the arm alone');
  assert.ok((ub.gearSpeed ?? 0) - (ua.gearSpeed ?? 0) < -0.29);
  assert.ok(ub.wounded);
});

test('every soldier gets its 기질 settled, old saves too', () => {
  for (const s of newArmy(HERO_DEFS[0].id, ['conscript', 'conscript', 'conscript'], 21).soldiers) assert.ok(Array.isArray(s.traits));
  const old = { id: 999, kind: 'conscript' } as { id: number; traits?: TraitId[] };
  ensureTraits(21, old);
  assert.ok(Array.isArray(old.traits));
});

test('부상: 팔·다리·머리·몸통이 고루', () => {
  const n: Record<string, number> = {};
  for (let i = 0; i < 4000; i++) { const w = rollWound(7, i, 3); n[w] = (n[w] ?? 0) + 1; }
  for (const w of ['arm', 'leg', 'head', 'body']) assert.ok(Math.abs(n[w] / 4000 - 0.25) < 0.03, `${w} ${n[w]}`);
});

test('기질 축소: 5 rare 기질 and 4 scars; an old save keeps those alone, its hidden one gone', () => {
  assert.equal(Object.values(TRAITS).filter((t) => t.rare).length, 5);
  assert.equal(Object.values(TRAITS).filter((t) => t.scar).length, 4);
  assert.equal(Object.keys(TRAITS).length, 9);
  const s = { traits: ['strong', 'looter', 'reckless', 'careful', 'shadowStep', 'bloodthirsty'] as unknown as TraitId[], hidden: 'giant', scars: ['grim', 'limpL', 'limpR'] as unknown as TraitId[] };
  fixTraits(s);
  assert.deepEqual(s.traits, ['champion', 'bloodthirsty']);
  assert.ok(!('hidden' in s));
  assert.deepEqual(s.scars, ['grim', 'limp']);
});

test('피에 굶주림 · 거인의 피 are marked on the field (a kill heals, the giant stands taller)', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript'], 41);
  const [a, b] = army.soldiers;
  a.traits = ['bloodthirsty']; b.traits = ['giant'];
  const bt = startBattle(makeIsland(3), army, 3);
  assert.ok(bt.units.find((u) => u.armyId === a.id)!.blood);
  assert.ok(bt.units.find((u) => u.armyId === b.id)!.giant);
});
