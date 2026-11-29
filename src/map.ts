export const SOIL = 0, HARD = 1, ROCK = 2, DUG = 3, FOOD = 4, MINERAL = 5;
/** Seconds one worker needs to dig a tile. */
export const DIG_TIME = [1, 3, Infinity, 0, 1, 2];

export type Grid = { w: number; h: number; t: Uint8Array; seen: Uint8Array };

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

export function reveal(g: Grid, x: number, y: number, r: number) {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if (inside(g, x + dx, y + dy) && dx * dx + dy * dy <= r * r) g.seen[idx(g, x + dx, y + dy)] = 1;
}

export function generate(w: number, h: number, rand = Math.random): Grid {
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
  for (let n = 0; n < area / 200; n++) blob(FOOD, 6, ...at(6));
  // one food patch touching the start chamber, so the first minutes never stall
  const [fx, fy] = [[cx + 3, cy], [cx - 3, cy], [cx, cy + 2], [cx, cy - 2]][(rand() * 4) | 0];
  g.t[idx(g, fx, fy)] = FOOD;
  blob(FOOD, 8, fx, fy);
  for (let n = 0; n < area / 700; n++) blob(MINERAL, 5, ...at(maxD * 0.35)); // rare stuff lies far out

  for (let x = 0; x < w; x++) g.t[x] = g.t[idx(g, x, h - 1)] = ROCK;
  for (let y = 0; y < h; y++) g.t[idx(g, 0, y)] = g.t[idx(g, w - 1, y)] = ROCK;

  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 2; x <= cx + 2; x++) g.t[idx(g, x, y)] = DUG;
  reveal(g, cx, cy, 4);
  return g;
}

/**
 * Next tile to dig on the cheapest route from the dug area to the flag.
 * Returns null when the flag is reached or cannot be reached.
 */
export function nextDig(g: Grid, flag: number): number | null {
  if (g.t[flag] === DUG || g.t[flag] === ROCK) return null;
  const dist = new Float64Array(g.w * g.h).fill(Infinity);
  const heap: [number, number][] = [[DIG_TIME[g.t[flag]], flag]];
  dist[flag] = heap[0][0];
  while (heap.length) {
    const [d, u] = pop(heap);
    if (d > dist[u]) continue;
    for (const v of neighbors(g, u)) {
      if (g.t[v] === DUG) return u; // u touches the colony: dig it first
      const nd = d + DIG_TIME[g.t[v]];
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
