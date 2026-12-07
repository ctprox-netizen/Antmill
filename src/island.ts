// Island generation and walking. Pure: same seed, same island.
import { BATTLE } from './data.ts';
import { DIRS, add, dist, key, neighbours, ring, rng, toWorld, type Hex } from './hex.ts';

export interface Tile extends Hex {
  h: number; // ground level 0..2
  ramp: number; // -1, or the direction (DIRS index) of the higher neighbour this ramp climbs to
  coast: boolean; // level 0 and touching the sea
  tree: boolean;
}

export interface Island {
  seed: number;
  tiles: Map<string, Tile>;
  camp: Tile; // where the army starts
  graves: Tile[]; // where each pack of the dead rises, across the island from the camp
}

export function makeIsland(seed: number): Island {
  const rand = rng(seed);
  const R = BATTLE.islandRadius;
  const land = new Set<string>();
  // Rough coastline: always land inside, coin flips near the rim.
  for (const h of ring(R - 1)) {
    const d = dist(h, { q: 0, r: 0 });
    if (d <= R - 3 || rand() < (d === R - 2 ? 0.75 : 0.45)) land.add(key(h));
  }
  // Keep the biggest piece; no lakes.
  const main = largestComponent(land);
  for (const h of ring(R - 1)) {
    const k = key(h);
    if (!main.has(k) && neighbours(h).every((n) => main.has(key(n)))) main.add(k);
  }

  const tiles = new Map<string, Tile>();
  for (const k of main) {
    const [q, r] = k.split(',').map(Number);
    tiles.set(k, { q, r, h: 0, ramp: -1, coast: false, tree: false });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));

  // Hills: one or two raised blobs, never on the coast, never steeper than one level per step.
  const inland = [...tiles.values()].filter((t) => !t.coast);
  const hills = 1 + Math.floor(rand() * 2);
  for (let i = 0; i < hills; i++) {
    const c = inland[Math.floor(rand() * inland.length)];
    for (const t of inland) {
      const d = dist(t, c);
      t.h = Math.max(t.h, d <= 1 ? 2 : d <= 2 ? 1 : 0);
    }
  }
  for (let pass = 0; pass < 3; pass++)
    for (const t of tiles.values())
      for (const n of neighbours(t)) {
        const o = tiles.get(key(n));
        if (o && t.h > o.h + 1) t.h = o.h + 1;
      }

  // Ramps: join every raised area to the level below, until the whole island is one walkable piece.
  for (let guard = 0; guard < 50; guard++) {
    const reach = reachable(tiles, [...tiles.values()].find((t) => t.coast)!);
    const cut = [...tiles.values()].filter((t) => !reach.has(key(t)));
    if (!cut.length) break;
    // a cut-off tile next to a reachable tile exactly one level lower: turn the low one into a ramp
    const options: [Tile, number][] = [];
    for (const hi of cut)
      DIRS.forEach((_, d) => {
        const lo = tiles.get(key(add(hi, DIRS[(d + 3) % 6])));
        if (lo && reach.has(key(lo)) && lo.h === hi.h - 1 && lo.ramp < 0) options.push([lo, d]);
      });
    if (!options.length) break; // never seen; the island tests would catch a cut-off piece
    const [lo, d] = options[Math.floor(rand() * options.length)];
    lo.ramp = d;
  }

  // The army starts on open inland ground; the dead rise in packs on the far side, a walk away and apart from each other.
  const open = [...tiles.values()].filter((t) => !t.coast && t.ramp < 0);
  const rim = open.filter((t) => dist(t, { q: 0, r: 0 }) >= R - 2);
  // among the rim, only spots with a long way across to the far side
  const reach = new Map((rim.length ? rim : open).map((t) => [t, walkDist(tiles, t)]));
  const span = (t: Tile) => Math.max(...[...reach.get(t)!.entries()].filter(([o]) => dist(o, t) >= 6 && open.includes(o)).map(([, d]) => d), 0);
  const best = Math.max(...[...reach.keys()].map(span));
  const pool = [...reach.keys()].filter((t) => span(t) >= best - 1);
  const camp = pool[Math.floor(rand() * pool.length)];
  const far = reach.get(camp)!;
  const byFar = open.filter((t) => far.has(t)).sort((x, y) => far.get(y)! - far.get(x)!);
  const graves: Tile[] = [];
  // as far as it goes: a long walk, well across the island as the crow flies, and the packs apart
  for (const [away, gap] of [[6, 4], [5, 3], [4, 2], [4, 1], [3, 1]])
    for (const t of byFar)
      if (graves.length < BATTLE.packs && far.get(t)! >= 4 && dist(t, camp) >= away && graves.every((o) => dist(o, t) >= gap) && !graves.includes(t)) graves.push(t);
  if (!graves.length) graves.push(byFar[0] ?? camp);
  const keep = new Set([camp, ...graves].flatMap((t) => [t, ...neighbours(t).map((n) => tiles.get(key(n)))]));
  for (const t of open) if (!keep.has(t) && rand() < 0.12) t.tree = true;

  return { seed, tiles, camp, graves };
}

/** Steps from a tile to every tile it can walk to. */
function walkDist(tiles: Map<string, Tile>, from: Tile) {
  const out = new Map([[from, 0]]);
  let edge = [from];
  while (edge.length) {
    const next: Tile[] = [];
    for (const t of edge) for (const n of neighbours(t)) {
      const o = tiles.get(key(n));
      if (o && !out.has(o) && linked(t, o)) { out.set(o, out.get(t)! + 1); next.push(o); }
    }
    edge = next;
  }
  return out;
}

/** Can a unit step straight from a to neighbouring b? Same level, or along a ramp. */
export function linked(a: Tile, b: Tile): boolean {
  if (dist(a, b) !== 1) return false;
  if (a.h === b.h) return true;
  const climbs = (lo: Tile, hi: Tile) =>
    lo.ramp >= 0 && hi.h === lo.h + 1 && key(add(lo, DIRS[lo.ramp])) === key(hi);
  return climbs(a, b) || climbs(b, a);
}

export function steps(island: Island, t: Tile): Tile[] {
  const out: Tile[] = [];
  for (const n of neighbours(t)) {
    const o = island.tiles.get(key(n));
    if (o && linked(t, o)) out.push(o);
  }
  return out;
}

/** Shortest walk from a to the nearest tile that satisfies goal (breadth-first; islands are small). */
export function walk(island: Island, from: Tile, goal: (t: Tile) => boolean, blocked?: (t: Tile) => boolean): Tile[] | null {
  if (goal(from)) return [];
  const prev = new Map<string, Tile | null>([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const t = queue.shift()!;
    for (const n of steps(island, t)) {
      const k = key(n);
      if (prev.has(k)) continue;
      prev.set(k, t);
      if (goal(n)) {
        const path = [n];
        for (let p = t; p !== from; p = prev.get(key(p))!) path.unshift(p);
        return path;
      }
      if (!blocked?.(n)) queue.push(n);
    }
  }
  return null;
}

/** Ground height at a tile's centre, for drawing (ramps sit halfway up). */

function reachable(tiles: Map<string, Tile>, start: Tile) {
  const seen = new Set([key(start)]);
  const queue = [start];
  while (queue.length) {
    const t = queue.shift()!;
    for (const n of neighbours(t)) {
      const o = tiles.get(key(n));
      if (o && !seen.has(key(o)) && linked(t, o)) { seen.add(key(o)); queue.push(o); }
    }
  }
  return seen;
}

function largestComponent(cells: Set<string>) {
  let best = new Set<string>();
  const seen = new Set<string>();
  for (const k of cells) {
    if (seen.has(k)) continue;
    const comp = new Set([k]);
    const queue = [k];
    seen.add(k);
    while (queue.length) {
      const [q, r] = queue.shift()!.split(',').map(Number);
      for (const n of neighbours({ q, r })) {
        const nk = key(n);
        if (cells.has(nk) && !seen.has(nk)) { seen.add(nk); comp.add(nk); queue.push(nk); }
      }
    }
    if (comp.size > best.size) best = comp;
  }
  return best;
}

/** Where a tile's tree or rock stands: off centre, toward one corner, so paths through the centre slide past it. */
export function propAt(t: Tile) {
  const c = toWorld(t), a = Math.PI / 6 + (((t.q * 7 + t.r * 3) % 6) + 6) % 6 * (Math.PI / 3);
  return { x: c.x + Math.cos(a) * 0.6, z: c.z + Math.sin(a) * 0.6 };
}
