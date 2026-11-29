export const SOIL = 0, HARD = 1, ROCK = 2, DUG = 3, FOOD = 4, MINERAL = 5;
/** Seconds one worker needs to dig a tile. */
export const DIG_TIME = [1, 3, Infinity, 0, 1, 2];

export type Grid = { w: number; h: number; t: Uint8Array; seen: Uint8Array };
/**
 * A generated map: the player's queen sits at the centre.
 * `caverns` are empty caves (each a list of tiles, centre first); what goes in them is decided later.
 */
export type World = Grid & { rival: number; nests: number[]; caverns: number[][] };

export const idx = (g: Grid, x: number, y: number) => y * g.w + x;
const inside = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h;

export function neighbors(g: Grid, i: number): number[] {
  const x = i % g.w, y = (i / g.w) | 0, out: number[] = [];
  if (x > 0) out.push(i - 1);
  if (x < g.w - 1) out.push(i + 1);
  if (y > 0) out.push(i - g.w);
  if (y < g.h - 1) out.push(i + g.w);
  return out;
}

/** `g.seen` levels: never seen, terrain shape only, everything. */
export const UNSEEN = 0, TERRAIN = 1, FULL = 2;

export function reveal(g: Grid, x: number, y: number, r: number, level = FULL) {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if (inside(g, x + dx, y + dy) && dx * dx + dy * dy <= r * r) {
        const i = idx(g, x + dx, y + dy);
        g.seen[i] = Math.max(g.seen[i], level);
      }
}

export function generate(w: number, h: number, rand = Math.random, nestCount = 5, cavernCount = Math.round((w * h) / 700)): World {
  const g: Grid = { w, h, t: new Uint8Array(w * h), seen: new Uint8Array(w * h) };
  const cx = w >> 1, cy = h >> 1, maxD = Math.hypot(cx, cy);
  const blob = (type: number, steps: number, x: number, y: number) => {
    for (let s = 0; s < steps; s++) {
      if (inside(g, x, y) && g.t[idx(g, x, y)] === SOIL) g.t[idx(g, x, y)] = type;
      const d = (rand() * 4) | 0;
      x += [1, -1, 0, 0][d];
      y += [0, 0, 1, -1][d];
    }
  };
  const at = (minD: number) => {
    for (;;) {
      const x = (rand() * w) | 0, y = (rand() * h) | 0;
      if (Math.hypot(x - cx, y - cy) >= minD) return [x, y] as const;
    }
  };
  const area = w * h;
  for (let n = 0; n < area / 60; n++) blob(ROCK, 25, ...at(5));
  for (let n = 0; n < area / 50; n++) blob(HARD, 30, ...at(4));
  for (let n = 0; n < area / 120; n++) blob(FOOD, 6, ...at(6));
  // one food patch touching the start chamber, so the first minutes never stall
  const [fx, fy] = [[cx + 3, cy], [cx - 3, cy], [cx, cy + 2], [cx, cy - 2]][(rand() * 4) | 0];
  g.t[idx(g, fx, fy)] = FOOD;
  blob(FOOD, 8, fx, fy);
  for (let n = 0; n < area / 700; n++) blob(MINERAL, 5, ...at(maxD * 0.35)); // rare stuff lies far out

  for (let x = 0; x < w; x++) g.t[x] = g.t[idx(g, x, h - 1)] = ROCK;
  for (let y = 0; y < h; y++) g.t[idx(g, 0, y)] = g.t[idx(g, w - 1, y)] = ROCK;

  const carve = (x0: number, y0: number, rw: number, rh: number) => {
    for (let y = y0 - rh; y <= y0 + rh; y++) for (let x = x0 - rw; x <= x0 + rw; x++) g.t[idx(g, x, y)] = DUG;
  };
  // somewhere inside the border, at least `minD` from the start
  const spot = (minD: number, maxD = Infinity, ok = (_x: number, _y: number) => true) => {
    for (let tries = 0; tries < 500; tries++) {
      const x = 4 + ((rand() * (w - 8)) | 0), y = 3 + ((rand() * (h - 6)) | 0);
      const d = Math.hypot(x - cx, y - cy);
      if (d >= minD && d <= maxD && ok(x, y)) return [x, y] as const;
    }
    return null;
  };

  const [rx, ry] = spot(maxD * 0.6) ?? [4, 3]; // the corner is always far enough
  carve(rx, ry, 2, 1);
  for (const [fx, fy] of [[rx + 3, ry], [rx - 3, ry]]) { g.t[idx(g, fx, fy)] = FOOD; blob(FOOD, 8, fx, fy); }

  const nests: number[] = [];
  for (let n = 0; n < nestCount; n++) {
    const at = spot(10, Math.hypot(rx - cx, ry - cy) - 6, (x, y) => Math.hypot(x - rx, y - ry) >= 8);
    if (!at) break; // small maps get fewer nests
    carve(at[0], at[1], 1, 1);
    nests.push(idx(g, at[0], at[1]));
  }

  const caverns: number[][] = [];
  const centres = [[rx, ry, 7], ...nests.map((n) => [n % w, (n / w) | 0, 6])];
  for (let n = 0; n < cavernCount; n++) {
    const at = spot(9, Infinity, (x, y) => centres.every(([px, py, r]) => Math.hypot(x - px, y - py) >= r));
    if (!at) break;
    const [x0, y0] = at, rw = 2 + rand() * 2, rh = 1.5 + rand() * 1.5;
    const cells = [idx(g, x0, y0)];
    for (let y = Math.floor(y0 - rh); y <= y0 + rh; y++)
      for (let x = Math.floor(x0 - rw); x <= x0 + rw; x++) {
        const k = ((x - x0) / rw) ** 2 + ((y - y0) / rh) ** 2;
        if ((x !== x0 || y !== y0) && x > 1 && y > 1 && x < w - 2 && y < h - 2 && k <= 0.8 + rand() * 0.4) cells.push(idx(g, x, y));
      }
    for (const c of cells) g.t[c] = DUG;
    caverns.push(cells);
    centres.push([x0, y0, 9]);
  }

  carve(cx, cy, 2, 1);
  reveal(g, cx, cy, 4);
  return { ...g, rival: idx(g, rx, ry), nests, caverns };
}

/** Dug tiles connected to `from` (the colony's own tunnels). */
export function reach(g: Grid, from: number): Uint8Array {
  const home = new Uint8Array(g.w * g.h);
  bfs(g, from, (u) => { home[u] = 1; return false; });
  return home;
}

/**
 * Next tile to dig on the cheapest route from the colony's tunnels (`home`) to the flag.
 * Other dug tiles (nests, caves, enemy tunnels) cost as much as soil, so tunnels don't seek them out.
 * Returns null when the flag is reached or cannot be reached.
 */
export function nextDig(g: Grid, flag: number, home: Uint8Array): number | null {
  if (home[flag] || g.t[flag] === ROCK) return null;
  const dist = new Float64Array(g.w * g.h).fill(Infinity);
  const cost = (i: number) => (g.t[i] === DUG ? DIG_TIME[SOIL] : DIG_TIME[g.t[i]]);
  const heap: [number, number][] = [[cost(flag), flag]];
  dist[flag] = heap[0][0];
  while (heap.length) {
    const [d, u] = pop(heap);
    if (d > dist[u]) continue;
    for (const v of neighbors(g, u)) {
      if (home[v]) return g.t[u] === DUG ? null : u; // u touches the colony: dig it first
      const nd = d + cost(v);
      if (nd < dist[v]) {
        dist[v] = nd;
        push(heap, [nd, v]);
      }
    }
  }
  return null;
}

type Opts = { canEnd?: (i: number) => boolean; block?: (i: number) => boolean };

/** Walk through dug tiles from `from` until standing next to a tile that matches `goal`. */
export function pathTo(g: Grid, from: number, goal: (i: number) => boolean, o: Opts = {}): { path: number[]; target: number } | null {
  const canEnd = o.canEnd ?? (() => true);
  const r = bfs(g, from, (u) => (u === from || canEnd(u)) && neighbors(g, u).some(goal), o.block);
  if (r.end < 0) return null;
  return { path: trace(r.prev, from, r.end), target: neighbors(g, r.end).find(goal)! };
}

/** Walk through dug tiles to the reachable tile (that `canEnd` allows) closest to `goal`. */
export function walkToward(g: Grid, from: number, goal: number, o: Opts = {}): number[] {
  const canEnd = o.canEnd ?? (() => true);
  const gx = goal % g.w, gy = (goal / g.w) | 0;
  const d = (i: number) => Math.hypot((i % g.w) - gx, ((i / g.w) | 0) - gy);
  let best = from;
  const { prev } = bfs(g, from, (u) => { if (canEnd(u) && d(u) < d(best)) best = u; return false; }, o.block);
  return trace(prev, from, best);
}

function bfs(g: Grid, from: number, stop: (u: number) => boolean, block: (i: number) => boolean = () => false) {
  const prev = new Int32Array(g.w * g.h).fill(-1);
  const q = [from];
  prev[from] = from;
  for (let k = 0; k < q.length; k++) {
    const u = q[k];
    if (stop(u)) return { prev, end: u };
    for (const v of neighbors(g, u))
      if (prev[v] < 0 && g.t[v] === DUG && !block(v)) {
        prev[v] = u;
        q.push(v);
      }
  }
  return { prev, end: -1 };
}

function trace(prev: Int32Array, from: number, end: number): number[] {
  const path = [];
  for (let p = end; p !== from; p = prev[p]) path.push(p);
  return path.reverse();
}

function push(h: [number, number][], e: [number, number]) {
  h.push(e);
  for (let i = h.length - 1; i > 0; ) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}
function pop(h: [number, number][]): [number, number] {
  const top = h[0], last = h.pop()!;
  if (h.length) {
    h[0] = last;
    for (let i = 0; ; ) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}
