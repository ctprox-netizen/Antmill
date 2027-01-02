// 제보받은 버그 (2027-01-02): 튜토리얼 성문 구간 프레임 드랍, 바다 위 선 대형(우클릭 드래그) 끊김.
// Picking raycast the terrain mesh (~12,800 triangles a pick on continental ground, up to 82 picks
// when a line order's ends are pulled in from the sea). rayGround marches the heightfield instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, rayGround } from './ground.ts';
import { makeIsland } from './island.ts';
import { escapeIsland } from './escapeTutorial.ts';
import { fromWorld, key, toWorld } from './hex.ts';

const rayAt = (x: number, z: number, island: ReturnType<typeof makeIsland>) => {
  // a camera-like ray: from up and to the south, aimed at the point's ground height
  const o = { x: x - 14, y: groundAt(island, x, z) + 18, z: z + 14 };
  const d = { x: x - o.x, y: groundAt(island, x, z) - o.y, z: z - o.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return rayGround(island, o, { x: d.x / l, y: d.y / l, z: d.z / l });
};

test('rayGround: lands on the drawn ground over an island tile', () => {
  const island = makeIsland(4243, 'coast');
  const c = toWorld(island.camp);
  const hit = rayAt(c.x, c.z, island);
  assert.ok(hit);
  assert.ok(Math.abs(hit.y - groundAt(island, hit.x, hit.z)) < 0.05, `hit y ${hit.y}`);
  assert.equal(island.tiles.get(key(fromWorld(hit.x, hit.z))), island.camp);
});

test('rayGround: the tutorial gate (continental) hits its camp tile', () => {
  const island = escapeIsland('gate');
  const c = toWorld(island.camp);
  const hit = rayAt(c.x, c.z, island);
  assert.ok(hit);
  assert.equal(island.tiles.get(key(fromWorld(hit.x, hit.z))), island.camp);
});

test('rayGround: over the sea the point falls off the tile grid (pick returns null there)', () => {
  const island = makeIsland(4243, 'coast');
  const hit = rayAt(60, 60, island);
  assert.ok(!hit || !island.tiles.has(key(fromWorld(hit.x, hit.z))));
});

test('rayGround: a level or rising ray hits nothing', () => {
  const island = makeIsland(4243, 'coast');
  assert.equal(rayGround(island, { x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 }), null);
  assert.equal(rayGround(island, { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }), null);
});
