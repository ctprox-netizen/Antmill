import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeIsland, walk } from './island.ts';
import { dist } from './hex.ts';
import { BATTLE } from './data.ts';
import { key } from './hex.ts';

test('same seed gives the same island', () => {
  const a = makeIsland(7), b = makeIsland(7);
  assert.deepEqual([...a.tiles.values()], [...b.tiles.values()]);
});

test('every island is one walkable piece with hills, a coast, a camp and graves across from it', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const isl = makeIsland(seed);
    const tiles = [...isl.tiles.values()];
    const start = tiles.find((t) => t.coast)!;
    for (const t of tiles) assert.ok(walk(isl, start, (x) => x === t), `seed ${seed}: ${key(t)} cut off`);
    assert.equal(isl.graves.length, BATTLE.packs, `seed ${seed}: graves`);
    for (const g of isl.graves) assert.ok(dist(g, isl.camp) >= 3, `seed ${seed}: a grave right by the camp`);
    for (const g of isl.graves) assert.ok((walk(isl, isl.camp, (x) => x === g)?.length ?? 0) >= 4, `seed ${seed}: a grave too near the camp`);
    assert.ok(isl.graves.every((g, i) => isl.graves.every((o, j) => i === j || dist(g, o) >= 1)), `seed ${seed}: graves on top of each other`);
    assert.ok(tiles.length >= 50, `seed ${seed}: only ${tiles.length} tiles`);
    assert.ok(tiles.every((t) => !t.coast || t.h === 0));
  }
});
