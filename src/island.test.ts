import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeIsland, walk } from './island.ts';
import { BATTLE } from './data.ts';
import { key } from './hex.ts';

test('same seed gives the same island', () => {
  const a = makeIsland(7), b = makeIsland(7);
  assert.deepEqual([...a.tiles.values()], [...b.tiles.values()]);
});

test('every island is one walkable piece with houses, hills and a coast', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const isl = makeIsland(seed);
    const tiles = [...isl.tiles.values()];
    const start = tiles.find((t) => t.coast)!;
    for (const t of tiles) assert.ok(walk(isl, start, (x) => x === t), `seed ${seed}: ${key(t)} cut off`);
    assert.equal(isl.houses.length, BATTLE.houses, `seed ${seed}: houses`);
    assert.ok(tiles.length >= 50, `seed ${seed}: only ${tiles.length} tiles`);
    assert.ok(tiles.every((t) => !t.coast || t.h === 0));
  }
});
