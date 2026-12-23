import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOE_TREES, UNITS, REALM_ELITES, FIELD_LIST, REALM_EVENTS, PROMOTIONS, foeRealm, houseOf } from './data.ts';
import { hostStage, makeRoute, drawRealm } from './route.ts';
import { newArmy, enableDeveloperArmy, developerChapter, meet, canChoose, type Army } from './army.ts';
const lionRoad = (a: Army) => { enableDeveloperArmy(a); developerChapter(a, 3, 'lion'); };
import { addUnitAt, hostFor, startBattle, step, HOUNDS } from './battle.ts';
import { makeIsland } from './island.ts';
import { Figure } from './figure.ts';

test('golden lion roster, house, events and inland hosts are self-contained', () => {
  const t = FOE_TREES.lion;
  const kinds = [t.zero, t.root, ...t.lines.flat(), ...t.specials, t.boss];
  assert.equal(new Set(kinds).size, 14);
  assert.equal(houseOf('lion'), 'ashen');
  const drawn = new Set(Array.from({ length: 40 }, (_, i) => drawRealm(i + 1, 3)));
  assert.ok(drawn.has('lion') && drawn.has('white'), 'both chapter-3 realms come up');
  const r = makeRoute(5, 3, 'lion');
  assert.equal(r.realm, 'lion');
  for (const row of r.rows) for (const p of row) {
    if (p.event && p.event !== 'merchant') assert.ok(p.event === 'nobleCompany' || REALM_EVENTS.lion.includes(p.event));
    if (p.elite) assert.ok(REALM_ELITES.lion.includes(p.elite));
  }
  assert.deepEqual(PROMOTIONS.ashenRetainer, ['ashenKnight']);
  assert.ok(REALM_EVENTS.lion.includes('lionKnights') && REALM_ELITES.lion.length >= 3);
  for (let i = 1; i <= 6; i++) for (const f of FIELD_LIST) {
    const host = hostFor(f, hostStage({ chapter: 3, row: 8 }), i, false, false, undefined, 'lion', 4);
    assert.ok(host.waves.flat().every((k) => foeRealm(k) === 'lion'), f);
  }
  for (const k of [...kinds, 'lionHound', 'ashenRetainer', 'ashenKnight', 'ashenOathKnight', 'heroGreat', 'heroBow'] as const) {
    assert.ok(UNITS[k]);
    const model = new Figure(k, 0, k === 'heroGreat' ? 119 : k === 'heroBow' ? 120 : 0);
    model.update(.05, true); model.attack(); model.update(.1, false); model.dispose();
  }
});

test('golden lion land battle runs, and a houndmaster slips two hounds once a fight is near', () => {
  const a = newArmy(1, ['spearman', 'hunter'], 77);
  lionRoad(a);
  const b = startBattle(makeIsland(77, 'openfield'), a, 77, true);
  assert.equal(b.realm, 'lion'); assert.ok(b.island.continental);
  for (let i = 0; i < 200; i++) step(b, .05);
  assert.ok(b.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp)));
  const ally = b.units.find((u) => u.side === 'ally' && !u.fallen)!;
  const before = b.units.filter((u) => u.kind === 'lionHound').length;
  const m = addUnitAt(b, 'enemy', 'lionHoundmaster', ally.x + 3, ally.z);
  step(b, .05); step(b, .05);
  const hounds = b.units.filter((u) => u.kind === 'lionHound');
  assert.equal(hounds.length - before, HOUNDS.count);
  assert.ok(m.houndsOut && hounds.every((h) => h.summoned && h.side === 'enemy'));
  step(b, .05);
  assert.equal(b.units.filter((u) => u.kind === 'lionHound').length, hounds.length, 'only once');
});

test('몰락한 기사 recruits a retainer of the ashen manor when there is room', () => {
  const a = newArmy(1, [], 21); lionRoad(a);
  const p = { type: 'event' as const, origin: null, field: null, stock: 1, lane: 0, next: [], event: 'lionKnights' as const };
  a.gold = 999;
  assert.ok(canChoose(a, p, 0)); meet(a, p, 0);
  assert.ok(a.soldiers.some((s) => s.kind === 'ashenRetainer'));
});
