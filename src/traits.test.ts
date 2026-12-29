import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bornTraits, soldierMods, rollScar, rollWound, ensureTraits, fixTraits } from './traits.ts';
import { TRAITS, WOUNDS, TRAIT, type TraitId } from './data.ts';
import { newArmy, settle } from './army.ts';
import { HERO_DEFS } from './heroes.ts';
import { startBattle } from './battle.ts';
import { makeIsland } from './island.ts';

test('기질: fixed by key, never a clashing pair, about the shares asked for, now and then none', () => {
  let none = 0, rare = 0, mixed = 0, second = 0;
  const N = 6000, seen = new Set<TraitId>();
  for (let k = 0; k < N; k++) {
    const a = bornTraits(k);
    assert.deepEqual(a, bornTraits(k));
    const t = a.traits[0];
    if (!t) none++;
    else { assert.ok(TRAITS[t] && !TRAITS[t].scar); seen.add(t); if (TRAITS[t].rare) rare++; if (TRAITS[t].mixed) mixed++; }
    if (a.hidden) {
      second++; seen.add(a.hidden);
      assert.ok(!TRAITS[a.hidden].rare && !TRAITS[a.hidden].scar);
      if (t) assert.ok(t !== a.hidden && !TRAITS[t].not?.includes(a.hidden) && !TRAITS[a.hidden].not?.includes(t), `${t} + ${a.hidden}`);
    }
  }
  const some = (N - none) / N;
  assert.ok(Math.abs(none / N - TRAIT.none) < 0.02, `none ${none / N}`);
  assert.ok(Math.abs(rare / N - TRAIT.rare * some) < 0.02, `rare ${rare / N}`);
  assert.ok(Math.abs(mixed / N - TRAIT.mixed * some) < 0.03, `mixed ${mixed / N}`);
  assert.ok(Math.abs(second / N - TRAIT.second) < 0.03, `second ${second / N}`);
  const born = (Object.keys(TRAITS) as TraitId[]).filter((t) => !TRAITS[t].scar);
  assert.deepEqual(born.filter((t) => !seen.has(t)), [], 'every 기질 turns up');
  for (const t of born) for (const o of TRAITS[t].not ?? []) assert.ok(TRAITS[o], `${t} not ${o}`);
});

test('기질 · 흉터 · 부상: the mods add up, a wound brings its own kind', () => {
  const s = { id: 5, traits: ['reckless'] as TraitId[], hidden: 'giant' as TraitId, scars: ['limpR'] as TraitId[], hurt: true, wound: 'armR' as const };
  const m = soldierMods(1, s);
  assert.equal(Math.round((m.dmg ?? 0) * 100), Math.round((TRAITS.reckless.mods.dmg! + TRAITS.giant.mods.dmg! + WOUNDS.armR.mods.dmg!) * 100));
  assert.equal(Math.round((m.speed ?? 0) * 100), Math.round((TRAITS.giant.mods.speed! + (TRAITS.limpR.mods.speed ?? 0)) * 100));
  const known = soldierMods(1, s, true); // the card: the hidden one does not show
  assert.equal(Math.round((known.speed ?? 0) * 100), Math.round((TRAITS.limpR.mods.speed ?? 0) * 100));
});

test('흉터: never one already carried, no cap on how many', () => {
  const s = { id: 3, scars: ['stiffArmR'] as TraitId[], hurt: true, wound: 'armR' as const };
  for (let i = 0; i < 50; i++) assert.equal(rollScar(i, s, i), null);
  let many = 0; // no cap: a soldier with scars on both legs and the head can still scar its body
  for (let i = 0; i < 50; i++) if (rollScar(i, { id: 3, scars: ['limpL', 'limpR', 'grim'] as TraitId[], hurt: true, wound: 'body' }, i)) many++;
  assert.ok(many > 0);
  let n = 0;
  for (let i = 0; i < 400; i++) if (rollScar(i, { id: i, hurt: true, wound: 'legL' }, 1)) n++;
  assert.ok(Math.abs(n / 400 - TRAIT.scarChance) < 0.08, `scars ${n / 400}`);
});

test('기질 on the field: a soldier fights with its traits and wound, not the plain injury', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript'], 11);
  const [a, b] = army.soldiers;
  a.traits = []; delete a.hidden; a.scars = [];
  b.traits = ['champion']; delete b.hidden; b.scars = []; b.hurt = true; b.wound = 'legL';
  const bt = startBattle(makeIsland(3), army, 3);
  const ua = bt.units.find((u) => u.armyId === a.id)!, ub = bt.units.find((u) => u.armyId === b.id)!;
  assert.ok(Math.abs(ub.maxHp / ua.maxHp - (1 + TRAITS.champion.mods.hp! + WOUNDS.legL.mods.hp!)) < 1e-6);
  assert.ok(Math.abs(ub.power / ua.power - (1 + TRAITS.champion.mods.dmg!)) < 1e-9, 'a leg wound leaves the arm alone');
  assert.ok((ub.gearSpeed ?? 0) - (ua.gearSpeed ?? 0) < -0.29);
  assert.ok(ub.wounded);
});

test('숨은 기질: shown after the first fight; every soldier gets its traits', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript', 'conscript'], 21);
  for (const s of army.soldiers) assert.ok(Array.isArray(s.traits));
  const s = army.soldiers[0];
  s.traits = ['reckless']; s.hidden = 'giant';
  const rep = settle(army, { won: true, kills: new Map(), xp: new Map([[s.id, 5]]), heroKills: new Map(), fallen: [], fallenHeroes: [] }, false);
  assert.deepEqual(s.traits, ['reckless', 'giant']);
  assert.equal(s.hidden, undefined);
  assert.equal(rep.revealed?.length, 1);
  const old = { id: 999, kind: 'conscript' } as { id: number; traits?: TraitId[] };
  ensureTraits(21, old);
  assert.ok(Array.isArray(old.traits));
});

test('부상: the part alike, a limb side half and half', () => {
  const n: Record<string, number> = {};
  for (let i = 0; i < 4000; i++) { const w = rollWound(7, i, 3); n[w] = (n[w] ?? 0) + 1; }
  for (const w of ['head', 'body']) assert.ok(Math.abs(n[w] / 4000 - 0.25) < 0.03, `${w} ${n[w]}`);
  for (const w of ['armL', 'armR', 'legL', 'legR']) assert.ok(Math.abs(n[w] / 4000 - 0.125) < 0.025, `${w} ${n[w]}`);
});

test('기질 축소: 13 born 기질 and 6 scars; an old save\'s is put on the nearest kept, the gold ones dropped', () => {
  assert.equal(Object.keys(TRAITS).filter((t) => !TRAITS[t as TraitId].scar).length, 13);
  assert.equal(Object.keys(TRAITS).filter((t) => TRAITS[t as TraitId].scar).length, 6);
  const s = { traits: ['strong', 'looter', 'reckless'] as unknown as TraitId[], hidden: 'stout' as unknown as TraitId, scars: ['grim'] as TraitId[] };
  fixTraits(s);
  assert.deepEqual(s.traits, ['reckless']);
  assert.equal(s.hidden, 'hardy');
  assert.deepEqual(s.scars, ['grim']);
  for (let k = 1; k < 400; k++) { const b = bornTraits(k); for (const t of [...b.traits, ...(b.hidden ? [b.hidden] : [])]) assert.ok(TRAITS[t], `${k}: ${t}`); }
});

test('피에 굶주림 · 몸 사림 are marked on the field (a kill heals, the low take less)', () => {
  const army = newArmy(HERO_DEFS[0].id, ['conscript', 'conscript'], 41);
  const [a, b] = army.soldiers;
  a.traits = ['bloodthirsty']; b.traits = ['shirker']; delete a.hidden; delete b.hidden;
  const bt = startBattle(makeIsland(3), army, 3);
  assert.ok(bt.units.find((u) => u.armyId === a.id)!.blood);
  assert.ok(bt.units.find((u) => u.armyId === b.id)!.shirk);
});
