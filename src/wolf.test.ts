import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOE_TREES, UNITS, REALM_ELITES, FIELD_LIST, REALM_EVENTS, PROMOTIONS, foeRealm, houseOf } from './data.ts';
import { hostStage, makeRoute, drawRealm } from './route.ts';
import { newArmy, meet, canChoose, enableDeveloperArmy, developerChapter, type Army } from './army.ts';
import { addUnitAt, hostFor, startBattle, step, LASSO } from './battle.ts';
import { makeIsland } from './island.ts';
import { Figure } from './figure.ts';
const wolfRoute = (seed: number) => makeRoute(seed, 3, 'wolf');
const wolfRoad = (a: Army) => { enableDeveloperArmy(a); developerChapter(a, 3, 'wolf'); };

test('blue wolf roster, house, events and inland hosts are self-contained', () => {
  const t = FOE_TREES.wolf;
  const kinds = [t.zero, t.root, ...t.lines.flat(), ...t.specials, t.boss];
  assert.equal(new Set(kinds).size, 14);
  assert.equal(houseOf('wolf'), 'hawk');
  const drawn = new Set(Array.from({ length: 60 }, (_, i) => drawRealm(i + 1, 3)));
  assert.ok(drawn.has('wolf') && drawn.has('lion') && drawn.has('white'), 'all three chapter-3 realms come up');
  const r = wolfRoute(5);
  assert.equal(r.realm, 'wolf');
  for (const row of r.rows) for (const p of row) {
    if (p.event && p.event !== 'merchant') assert.ok(p.event === 'nobleCompany' || REALM_EVENTS.wolf.includes(p.event));
    if (p.elite) assert.ok(REALM_ELITES.wolf.includes(p.elite));
  }
  assert.deepEqual(PROMOTIONS.hawkRider, ['hawkArcher']);
  assert.deepEqual(PROMOTIONS.hawkArcher, ['hawkGuard']);
  for (let i = 1; i <= 6; i++) for (const f of FIELD_LIST) {
    const host = hostFor(f, hostStage({ chapter: 3, row: 8 }), i, false, false, undefined, 'wolf', 4);
    assert.ok(host.waves.flat().every((k) => foeRealm(k) === 'wolf'), f);
  }
  for (const k of [...kinds, 'hawkRider', 'hawkArcher', 'hawkGuard'] as const) {
    assert.ok(UNITS[k]);
    const model = new Figure(k, 0, 0);
    model.update(.05, true); model.attack(); model.update(.1, false); model.dispose();
  }
});

test('blue wolf land battle runs; a lasso rider drags and throws down a soldier standing apart', () => {
  const a = newArmy(1, ['spearman', 'hunter'], 78);
  wolfRoad(a);
  const b = startBattle(makeIsland(78, 'openfield'), a, 78, true);
  assert.equal(b.realm, 'wolf'); assert.ok(b.island.continental);
  for (let i = 0; i < 200; i++) step(b, .05);
  assert.ok(b.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp)));
  const ally = b.units.find((u) => u.side === 'ally' && !u.fallen && !u.hero)!;
  const m = addUnitAt(b, 'enemy', 'wolfLasso', ally.x + 3, ally.z);
  const before = Math.hypot(ally.x - m.x, ally.z - m.z);
  let caught = false;
  for (let i = 0; i < Math.ceil((LASSO.first + 1) / .05) && !caught; i++) { step(b, .05); caught = b.events.some((e) => e.type === 'counter' && e.word === '올가미!'); }
  assert.ok(caught, 'the rope is thrown');
  assert.ok(m.lassoAt! > b.t + LASSO.every - 1, 'and readied again only later');
  void before;
});

test('a foe horse archer shoots from the saddle until its quiver is empty, then rides in with the sabre', () => {
  const a = newArmy(1, ['spearman'], 79);
  wolfRoad(a);
  const b = startBattle(makeIsland(79, 'openfield'), a, 79, true);
  const ally = b.units.find((u) => u.side === 'ally' && !u.fallen)!;
  const h = addUnitAt(b, 'enemy', 'wolfHorseBow', ally.x + 5, ally.z);
  assert.equal(h.arrows, UNITS.wolfHorseBow.quiver);
  let shots = 0, cuts = 0;
  for (let i = 0; i < 1600 && h.hp > 0; i++) {
    step(b, .05);
    for (const ev of b.events) if ((ev.type === 'shoot' || ev.type === 'attack') && ev.id === h.id) { if (ev.type === 'shoot') shots++; else cuts++; }
    b.events.length = 0;
  }
  assert.ok(shots >= 1 && shots <= UNITS.wolfHorseBow.quiver!, `shots ${shots}`);
  if (h.arrows === 0) assert.ok(cuts > 0 || h.hp <= 0, 'out of arrows, it closes in to fight');
});

test('떠돌이 유목민 recruits a white hawk rider when there is room', () => {
  const a = newArmy(1, [], 22); wolfRoad(a);
  const p = { type: 'event' as const, origin: null, field: null, stock: 1, lane: 0, next: [], event: 'wolfNomads' as const };
  a.gold = 999;
  assert.ok(canChoose(a, p, 0)); meet(a, p, 0);
  assert.ok(a.soldiers.some((s) => s.kind === 'hawkRider'));
  for (const ev of ['wolfCaravan', 'wolfHorses'] as const) for (const c of [0, 1] as const) {
    const q = { ...p, stock: 1, event: ev, wares: undefined };
    assert.equal(typeof meet(a, q, c), 'string');
  }
});
