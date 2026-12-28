// 1~3장 전장의 구조물 (0.240.0): on an ordinary field, a few works either side can use: a low stone wall across the way (a gap
// in it), a wooden watchtower to one side (its one ladder on the near side), a stream across the middle (one or two bridges).
// Laid on hexes and checked like the village's houses: every spot still reached, the ways in still as wide.
import { FEATURE } from './data.ts';
import { DIRS, TILE, dist, fromWorld, key, neighbours, rng, toWorld } from './hex.ts';
import { approachLanes, steps, type Island, type Tile } from './island.ts';

const free = (t?: Tile) => !!t && !t.wall && !t.mud && t.ramp < 0 // (a tree or a boulder where a work goes is cleared) && !t.ladder && !t.road && !t.trail
  && !t.coastDefense && !t.low && !t.watch && !t.stream && !t.coast;

function everyReached(isl: Island) {
  const seen = new Set<Tile>([isl.camp]), q = [isl.camp];
  while (q.length) for (const n of steps(isl, q.pop()!)) if (!seen.has(n)) { seen.add(n); q.push(n); }
  for (const t of isl.tiles.values()) if (!t.wall && !seen.has(t)) return false;
  return true;
}

/** Lay the works on an ordinary field (not a boss's arena, a hill to hold or take, a ring or an escort: those keep their own ground). */
/** 개발자 패널: 망루·돌담·개울을 항상(true)·없음(false)으로; 비우면 무작위. */
export const DEV_FEATURES: { wall?: boolean; tower?: boolean; stream?: boolean } = {};

export function addFeatures(isl: Island, seed: number, layout = isl.inlandLayout): Island {
  if (!isl.graves.length) return isl;
  const rand = rng(seed * 31 + 7);
  const c = toWorld(isl.camp), gs = isl.graves.map(toWorld);
  const e = { x: gs.reduce((a, p) => a + p.x, 0) / gs.length, z: gs.reduce((a, p) => a + p.z, 0) / gs.length };
  const L = Math.hypot(e.x - c.x, e.z - c.z) || 1, u = { x: (e.x - c.x) / L, z: (e.z - c.z) / L }, n = { x: -u.z, z: u.x };
  const at = (s: number, d: number) => isl.tiles.get(key(fromWorld(c.x + u.x * s * L + n.x * d, c.z + u.z * s * L + n.z * d)));
  const clearOf = (t: Tile) => dist(t, isl.camp) > 2 && isl.graves.every((g) => dist(t, g) > 2);
  const lanes0 = isl.graves.map((g) => approachLanes(isl, g));
  const sound = () => everyReached(isl) && isl.graves.every((g, i) => approachLanes(isl, g) >= Math.min(3, lanes0[i]));
  const flat = layout !== 'river' && layout !== 'wetland' && layout !== 'gorge' && layout !== 'village' && isl.continental;
  const want = { wall: rand() < FEATURE.wallChance, tower: rand() < FEATURE.towerChance, stream: flat && rand() < FEATURE.streamChance };
  for (const k of ['wall', 'tower', 'stream'] as const) { const f = DEV_FEATURES[k]; if (f !== undefined) want[k] = f && (k !== 'stream' || !!flat); } // 개발자 패널
  const got = { wall: false, tower: false, stream: false };
  const lay = () => {
  // the low wall: a run of hexes square to the way across, a gap in it
  if (want.wall && !got.wall) for (let k = 0; k < 30; k++) {
    const s = 0.34 + rand() * 0.24, d0 = (rand() - 0.5) * 6, run: Tile[] = [];
    for (let d = -9; d <= 9; d += TILE * 0.6) { const t = at(s, d0 + d); if (t && !run.includes(t)) run.push(t); }
    // the longest unbroken stretch of the run on one level, each hex beside the last: the wall runs whole, not in scraps
    let best: Tile[] = [], cur: Tile[] = [];
    for (const t of run) {
      const last = cur[cur.length - 1];
      if (free(t) && clearOf(t) && last && t.h === last.h && dist(t, last) === 1) cur.push(t); else cur = free(t) && clearOf(t) ? [t] : [];
      if (cur.length > best.length) best = [...cur];
    }
    if (best.length < 5) continue;
    const gap = 2 + Math.floor(rand() * (best.length - 4)); // one way through it, at least two hexes of wall either side
    const wall = best.filter((_, i) => i !== gap);
    const was = wall.map((t) => ({ t, tree: t.tree, rock: t.rock }));
    for (const t of wall) { t.wall = true; t.low = true; t.tree = false; delete t.rock; }
    if (sound()) { got.wall = true; break; }
    for (const { t, tree, rock } of was) { t.wall = false; delete t.low; t.tree = tree; if (rock) t.rock = true; }
  }
  // the watchtower: off to one side, a little past the middle, its ladder on the side toward the camp
  if (want.tower && !got.tower) for (let k = 0; k < 40; k++) {
    const t = at(0.36 + rand() * 0.32, (rand() < 0.5 ? -1 : 1) * (1.5 + rand() * 5.5));
    if (!t || !free(t) || !clearOf(t)) continue;
    const round = neighbours(t).map((h) => isl.tiles.get(key(h)));
    if (round.some((o) => !o || o.wall || o.h > t.h || o.watch)) continue;
    const foot = round.map((o, i) => ({ o: o!, i })).filter(({ o }) => free(o) && o.h === t.h)
      .sort((a, b) => { const pa = toWorld(a.o), pb = toWorld(b.o); return Math.hypot(pa.x - c.x, pa.z - c.z) - Math.hypot(pb.x - c.x, pb.z - c.z); })[0];
    if (!foot) continue;
    const up = (foot.i + 3) % 6; // from the foot back to the tower
    const was = [t, foot.o].map((o) => ({ o, tree: o.tree, rock: o.rock }));
    t.watch = true; t.watchBase = t.h; t.h += 2; t.tree = false; delete t.rock;
    foot.o.ladder = true; foot.o.ramp = up;
    foot.o.tree = false; delete foot.o.rock;
    if (DIRS[up].q + foot.o.q === t.q && DIRS[up].r + foot.o.r === t.r && sound()) { got.tower = true; break; }
    t.h = t.watchBase; delete t.watch; delete t.watchBase; delete foot.o.ladder; foot.o.ramp = -1;
    for (const { o, tree, rock } of was) { o.tree = tree; if (rock) o.rock = true; }
  }
  // the stream: across the middle on the low ground, winding a little, a bridge or two where the ways cross it
  if (want.stream && !got.stream) {
    const ph = rand() * Math.PI * 2, s0 = (0.47 + rand() * 0.1) * L, bed: Tile[] = [];
    for (const t of isl.tiles.values()) {
      const p = toWorld(t), s = (p.x - c.x) * u.x + (p.z - c.z) * u.z, d = (p.x - c.x) * n.x + (p.z - c.z) * n.z;
      if (Math.abs(s - s0 - 1.4 * Math.sin(d * 0.3 + ph)) < TILE * 0.95 && t.h === 0 && clearOf(t) && !t.wall && !t.low && !t.road && !t.trail && !t.ladder && !t.watch && t.ramp < 0
        && !neighbours(t).some((h) => { const o = isl.tiles.get(key(h)); return o?.watch || o?.ladder || o?.low; })) bed.push(t); // (nor against the low wall: its end would hang over the water) // (clear of the watchtower and its ladder)
    }
    if (bed.length >= 6) {
      const across = (t: Tile) => { const p = toWorld(t); return (p.x - c.x) * n.x + (p.z - c.z) * n.z; };
      const inBed = new Set(bed);
      const bank = (t: Tile, j: number) => { const o = isl.tiles.get(key({ q: t.q + DIRS[j % 6].q, r: t.r + DIRS[j % 6].r })); return !!o && !inBed.has(o) && !o.wall && !o.watch && !o.ladder && o.h === t.h; };
      const lowNear = (t: Tile) => [...isl.tiles.values()].some((o) => o.low && dist(o, t) <= 2); // a bridge's rails reach well into its banks: none where a wall's end would run into them
      const spans = (t: Tile) => !lowNear(t) && [0, 1, 2].some((j) => bank(t, j) && bank(t, j + 3)); // a bridge joins two banks on its own level, straight across
      const sorted = bed.filter(spans).sort((a, b) => Math.abs(across(a)) - Math.abs(across(b)));
      const bridges = sorted.slice(0, 1);
      const far = sorted.find((t) => dist(t, sorted[0]) >= 4 && Math.sign(across(t)) !== Math.sign(across(sorted[0]) || 1));
      if (far && bed.length >= 10) bridges.push(far);
      if (bridges.length) for (const t of bed) { t.stream = true; t.tree = false; delete t.rock; delete t.mud; }
      for (const t of bridges) t.bridge = true;
      got.stream = bridges.length > 0;
    }
  }
  };
  lay();
  if (!got.wall && !got.tower && !got.stream) { want.wall = DEV_FEATURES.wall !== false; want.tower = DEV_FEATURES.tower !== false; lay(); } // never a bare field (개발자 패널의 '없음'은 지킨다)
  return isl;
}
