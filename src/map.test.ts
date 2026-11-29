import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, nextDig, pathTo, walkToward, reach, idx, DUG, ROCK, FOOD, type Grid } from './map.ts';

// . soil  h hard  # rock  _ dug
function fromRows(rows: string[]): Grid {
  const w = rows[0].length, h = rows.length;
  const t = new Uint8Array(w * h);
  rows.forEach((r, y) => [...r].forEach((c, x) => (t[y * w + x] = '.h#_'.indexOf(c))));
  return { w, h, t, seen: new Uint8Array(w * h) };
}

test('digs around rock toward the flag', () => {
  const g = fromRows([
    '_#..',
    '_#..',
    '_...',
  ]);
  assert.equal(nextDig(g, idx(g, 3, 0), reach(g, 0)), idx(g, 1, 2));
});

test('goes around hard soil when that is cheaper', () => {
  const g = fromRows([
    '_hh.',
    '_...',
  ]);
  assert.equal(nextDig(g, idx(g, 3, 0), reach(g, 0)), idx(g, 1, 1));
});

test('digs from the colony, not from a nearer cut-off cave', () => {
  const g = fromRows([
    '_....._.',
  ]);
  // the cave at x=6 is closer to the flag at x=7, but ants live at x=0
  assert.equal(nextDig(g, idx(g, 7, 0), reach(g, 0)), idx(g, 1, 0));
  // and a flag inside the cave is still worth digging to
  assert.equal(nextDig(g, idx(g, 6, 0), reach(g, 0)), idx(g, 1, 0));
});

test('reached or walled-in flags return null', () => {
  const g = fromRows(['_#.', '_##']);
  assert.equal(nextDig(g, idx(g, 0, 0), reach(g, 0)), null);
  assert.equal(nextDig(g, idx(g, 2, 0), reach(g, 0)), null);
});

test('workers walk through dug tiles only', () => {
  const g = fromRows(['___', '#._']);
  assert.deepEqual(pathTo(g, idx(g, 0, 0), (i) => i === idx(g, 1, 1)), { path: [idx(g, 1, 0)], target: idx(g, 1, 1) });
  assert.deepEqual(pathTo(g, idx(g, 0, 0), (i) => i === idx(g, 2, 0))?.path, [idx(g, 1, 0)]);
  assert.equal(pathTo(g, idx(g, 0, 0), () => false), null);
});

test('occupied tiles are not picked as standing spots, blocked tiles are walked around', () => {
  const g = fromRows(['___', '__.']);
  // (2,0) is taken, so stand at (1,1) next to the target (2,1)
  assert.deepEqual(pathTo(g, idx(g, 0, 0), (i) => i === idx(g, 2, 1), { canEnd: (i) => i !== idx(g, 2, 0) })?.path, [idx(g, 1, 0), idx(g, 1, 1)]);
  // (2,0) is only reachable through the blocked (1,0): get as close as possible around it
  assert.deepEqual(walkToward(g, idx(g, 0, 0), idx(g, 2, 0), { block: (i) => i === idx(g, 1, 0) }), [idx(g, 0, 1), idx(g, 1, 1)]);
});

test('walkToward stops at the closest dug tile', () => {
  const g = fromRows(['___..', '.#...', '.....']);
  assert.deepEqual(walkToward(g, idx(g, 0, 0), idx(g, 4, 2)), [idx(g, 1, 0), idx(g, 2, 0)]);
});

test('generated map: closed border, open start chamber', () => {
  let s = 1;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = generate(30, 40, rand);
  for (let x = 0; x < g.w; x++) assert.equal(g.t[x], ROCK);
  assert.equal(g.t[idx(g, 15, 20)], DUG);
  assert.equal(g.seen[idx(g, 15, 20)], 2);
});

test('generated map: rival colony far away, nests in between, both hidden', () => {
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = generate(48, 80, rand);
  const [cx, cy, rx, ry] = [24, 40, g.rival % 48, Math.floor(g.rival / 48)];
  assert.ok(Math.hypot(rx - cx, ry - cy) > 25);
  assert.equal(g.t[g.rival], DUG);
  assert.equal(g.seen[g.rival], 0);
  assert.equal(g.nests.length, 5);
  for (const n of g.nests) assert.equal(g.t[n], DUG);
});

test('generated map: hidden empty caverns away from the start', () => {
  let s = 3;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = generate(64, 112, rand);
  assert.ok(g.caverns.length >= 6, `only ${g.caverns.length} caverns`);
  for (const cells of g.caverns) {
    assert.ok(cells.length >= 5);
    for (const c of cells) {
      assert.equal(g.t[c], DUG);
      assert.equal(g.seen[c], 0);
      assert.ok(Math.hypot((c % 64) - 32, Math.floor(c / 64) - 56) > 5);
    }
  }
});

test('generated map: visible food next to the start', () => {
  for (let seed = 1; seed < 30; seed++) {
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const g = generate(30, 40, rand);
    assert.ok(g.t.some((t, i) => t === FOOD && g.seen[i]), `seed ${seed}`);
  }
});
