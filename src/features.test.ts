import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeContinentalBattlefield, makeIsland, linked } from './island.ts';
import { addFeatures } from './features.ts';
import { dist, key, neighbours, TILE, toWorld } from './hex.ts';
import type { Island, Tile } from './island.ts';
import { addUnitAt, startBattle, step, order } from './battle.ts';
import { newArmy } from './army.ts';
import type { UnitKind } from './data.ts';

const fields = ['plain', 'meadow', 'forest', 'openfield'] as const;
const maps = (): Island[] => [
  ...(['west', 'south', 'lion', 'wolf', 'white', 'bandits'] as const).flatMap((realm) => fields.flatMap((f) => [1, 2, 3].map((s) => addFeatures(makeContinentalBattlefield(s * 911 + f.length, f as any, undefined, false, realm), s)))),
  ...fields.flatMap((f) => [1, 2, 3, 4].map((s) => addFeatures(makeIsland(s * 331, f as any), s))),
];

test('1~3장 구조물: every field gets at least one work, and the ground stays whole', () => {
  for (const isl of maps()) {
    const ts = [...isl.tiles.values()];
    assert.ok(ts.some((t) => t.low || t.watch || t.stream), 'a field with nothing on it');
    // every hex a man can stand on is reached from the camp, round the walls and up the ladders
    const camp = isl.tiles.get(key(isl.camp))!, seen = new Set<Tile>([camp]), todo = [camp];
    while (todo.length) { const t = todo.pop()!; for (const h of neighbours(t)) { const o = isl.tiles.get(key(h)); if (o && !o.wall && !seen.has(o) && linked(t, o)) { seen.add(o); todo.push(o); } } }
    for (const g of isl.graves) assert.ok(seen.has(isl.tiles.get(key(g))!), 'a grave walled off');
    for (const t of ts) if (t.watch) assert.ok(seen.has(t), 'a watchtower no one can climb');
  }
});

test('1~3장 구조물: a low wall runs whole with one way through; a tower has one ladder; a stream a bridge on its own level', () => {
  for (const isl of maps()) {
    const ts = [...isl.tiles.values()], at = (h: { q: number; r: number }) => isl.tiles.get(key(h));
    const low = ts.filter((t) => t.low);
    if (low.length) assert.ok(low.length >= 4, `a scrap of wall (${low.length})`);
    for (const t of low) assert.ok(neighbours(t).some((h) => at(h)?.low), 'a lone hex of wall');
    for (const w of ts.filter((t) => t.watch)) {
      const ladders = neighbours(w).map(at).filter((o) => o?.ladder);
      assert.equal(ladders.length, 1, 'a tower with no ladder, or more than one');
      assert.equal((w.watchBase ?? 0) + 2, w.h);
    }
    const wet = ts.filter((t) => t.stream);
    if (wet.length) {
      const bridges = wet.filter((t) => t.bridge);
      assert.ok(bridges.length >= 1, 'a stream with no bridge');
      for (const b of bridges) assert.ok([0, 1, 2].some((j) => [j, j + 3].every((k) => { const o = at(neighbours(b)[k]); return o && !o.stream && o.h === b.h; })), 'a bridge to nowhere');
      for (const t of wet) assert.ok(!neighbours(t).some((h) => at(h)?.watch), 'a stream under a tower');
      for (const b of bridges) assert.ok(!ts.some((o) => o.low && dist(o, b) <= 2), 'a bridge whose rails run into a stone wall');
    }
    for (const t of ts) if (t.low || t.watch) { const p = toWorld(t), c = toWorld(isl.camp); assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > 2, 'a work on the camp'); }
  }
});

test('망루: 기병은 오르지 못하고 밑으로 가며, 근접 기병만 남으면 위의 적이 내려온다', () => {
  const go = (kinds: UnitKind[]) => {
    for (let s = 1; ; s++) {
      const b = startBattle(addFeatures(makeIsland(s, 'plain'), s), newArmy(1, kinds, s), s), w = [...b.island.tiles.values()].find((t) => t.watch);
      assert.ok(s < 80, 'no field with a watchtower');
      if (!w) continue;
      b.waves = b.waves.map(() => []); b.nextWave = 1e9;
      for (const u of b.units) if (u.side === 'enemy') u.fallen = true;
      return { b, w, top: toWorld(w) };
    }
  };
  const { b, w, top } = go(['lancer', 'hunter']), rider = b.units.find((u) => u.kind === 'lancer')!, bow = b.units.find((u) => u.kind === 'hunter')!;
  for (const u of b.units) if (u !== rider && u !== bow) u.fallen = true;
  const g = toWorld(b.island.graves[0]), keep = addUnitAt(b, 'enemy', 'skeleton', g.x, g.z); keep.stun = 1e9; keep.hp = keep.maxHp = 1e9; // the fight goes on
  order(b, [rider.id, bow.id], top);
  let rode = false; for (let i = 0; i < 1200; i++) { step(b, 0.05); rode ||= rider.tile === w; }
  assert.equal(bow.tile, w, 'the bowman climbs'); assert.ok(!rode, 'the horse never'); assert.ok(Math.hypot(rider.x - top.x, rider.z - top.z) < TILE * 4, 'it waits at the foot');
  const { b: c, w: cw, top: ct } = go(['lancer']), foe = addUnitAt(c, 'enemy', 'archerSkel', ct.x, ct.z); foe.tile = cw; foe.perch = cw; foe.hp = foe.maxHp = 1e9;
  for (const u of c.units) if (u.side === 'ally' && u.kind !== 'lancer') u.fallen = true;
  for (const u of c.units) if (u.side === 'ally') u.hp = u.maxHp = 1e9;
  let down = false; for (let i = 0; i < 600 && !down; i++) { step(c, 0.05); down = !foe.tile.watch && !foe.tile.ladder; }
  assert.ok(down, 'it comes down to the horsemen');
});
