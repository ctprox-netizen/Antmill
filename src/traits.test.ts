import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bornTraits, soldierMods, rollScar, ensureTraits } from './traits.ts';
import { TRAITS, WOUNDS, TRAIT, type TraitId } from './data.ts';
import { newArmy, settle } from './army.ts';
import { HERO_DEFS } from './heroes.ts';
import { startBattle } from './battle.ts';
import { makeIsland } from './island.ts';

test('기질: fixed by key, never a clashing pair, about the share of good and rare asked for', () => {
  let good = 0, rare = 0, second = 0;
  const N = 4000;
  for (let k = 0; k < N; k++) {
    const a = bornTraits(k), b = bornTraits(k);
    assert.deepEqual(a, b);
    const t = a.traits[0];
    assert.ok(TRAITS[t] && !TRAITS[t].scar);
    if (TRAITS[t].good) good++;
    if (TRAITS[t].rare) rare++;
    if (a.hidden) {
      second++;
      assert.notEqual(a.hidden, t);
      assert.ok(TRAITS[t].not !== a.hidden && TRAITS[a.hidden].not !== t, `${t} + ${a.hidden}`);
      assert.ok(!TRAITS[a.hidden].rare && !TRAITS[a.hidden].scar);
    }
  }
  assert.ok(Math.abs(rare / N - TRAIT.rare) < 0.02, `rare ${rare / N}`);
  assert.ok(good / N > 0.55 && good / N < 0.75, `good ${good / N}`);
  assert.ok(Math.abs(second / N - TRAIT.second) < 0.04, `second ${second / N}`);
});

test('기질 · 흉터 · 부상: the mods add up, a wound brings its own kind', () => {
  const s = { id: 5, traits: ['strong'] as TraitId[], hidden: 'swift' as TraitId, scars: ['limp'] as TraitId[], hurt: true, wound: 'arm' as const };
  const m = soldierMods(1, s);
  assert.equal(Math.round((m.dmg ?? 0) * 100), Math.round((TRAITS.strong.mods.dmg! + WOUNDS.arm.mods.dmg!) * 100));
  assert.equal(Math.round((m.speed ?? 0) * 100), Math.round((TRAITS.swift.mods.speed! + (TRAITS.limp.mods.speed ?? 0)) * 100));
  const known = soldierMods(1, s, true); // the card: the hidden one does not show
  assert.equal(Math.round((known.speed ?? 0) * 100), Math.round((TRAITS.limp.mods.speed ?? 0) * 100));
});

test('흉터: never one already carried, never past the most', () => {
  const s = { id: 3, scars: ['stiffArm'] as TraitId[], hurt: true, wound: 'arm' as const };
  for (let i = 0; i < 50; i++) assert.equal(rollScar(i, s, i), null);
  const full = { id: 3, scars: ['limp', 'grim'] as TraitId[], hurt: true, wound: 'body' as const };
  for (let i = 0; i < 50; i++) assert.equal(rollScar(i, full, i), null);
  let n = 0;
  for (let i = 0; i < 400; i++) if (rollScar(i, { id: i, hurt: true, wound: 'leg' }, 1)) n++;
  assert.ok(Math.abs(n / 400 - TRAIT.scarChance) < 0.08, `scars ${n / 400}`);
});

test('기질 on the field: a soldier fights with its traits and wound, not the plain injury', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript'], 11);
  const [a, b] = army.soldiers;
  a.traits = []; delete a.hidden; a.scars = [];
  b.traits = ['stout']; delete b.hidden; b.scars = []; b.hurt = true; b.wound = 'leg';
  const bt = startBattle(makeIsland(3), army, 3);
  const ua = bt.units.find((u) => u.armyId === a.id)!, ub = bt.units.find((u) => u.armyId === b.id)!;
  assert.ok(Math.abs(ub.maxHp / ua.maxHp - (1 + TRAITS.stout.mods.hp!)) < 1e-6);
  assert.ok(Math.abs(ub.power - ua.power) < 1e-9, 'a leg wound leaves the arm alone');
  assert.ok((ub.gearSpeed ?? 0) - (ua.gearSpeed ?? 0) < -0.29);
  assert.ok(ub.wounded);
});

test('숨은 기질: shown after the first fight; every soldier gets its traits', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript', 'conscript'], 21);
  for (const s of army.soldiers) assert.ok(s.traits?.length);
  const s = army.soldiers[0];
  s.traits = ['strong']; s.hidden = 'swift';
  const rep = settle(army, { won: true, kills: new Map(), xp: new Map([[s.id, 5]]), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false);
  assert.deepEqual(s.traits, ['strong', 'swift']);
  assert.equal(s.hidden, undefined);
  assert.equal(rep.revealed?.length, 1);
  const old = { id: 999, kind: 'conscript' } as { id: number; traits?: TraitId[] };
  ensureTraits(21, old);
  assert.ok(old.traits?.length);
});
