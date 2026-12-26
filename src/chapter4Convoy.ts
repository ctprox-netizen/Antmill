// 4장 2번 노드 · 공성 자재 호위: the coalition's siege train (a ram's parts, scaling ladders) comes up a forest valley toward the
// old capital's wall. The army walks it through: the train rolls only with the army close by, and stops while one of the Crown
// stands at it. The Crown waits in the woods on either side and breaks out as it passes; now and then riders come down the
// road behind it for the carts. Every cart that comes through makes the siege's rams better (route.ch4.carts).
import { addUnitAt, startBattle, step, tileAt, type Battle, type Feature, type Unit } from './battle.ts';
import { type Army } from './army.ts';
import { CONVOY, UNITS, type UnitKind } from './data.ts';
import { key, neighbours, rng, toWorld } from './hex.ts';
import { type Island, type Tile } from './island.ts';

type P = { x: number; z: number };
// the same field as the siege's ridge (its outline, the way along it), so the view's mist and camera serve both
const A = { x: -41, z: 14 }, B = { x: 41, z: -14 };
const W = 17, H = 9.4;
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x };
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;

export interface Chapter4Convoy {
  island: Island; camp: Tile;
  road: (s: number) => number; // the road's line: how far across from the field's line, this far along
  at: (s: number, d?: number) => P; // the spot this far along the valley and this far across from the road (either side)
  ambushPoints: P[]; raidPoints: P[];
  line: { at: P; s: number }; // 목적지 수비선: its middle on the road, and how far along the valley
  path: P[]; // the train's way, start to end
  creek: { p: P; w: number }[]; // a stream down out of the woods on one side, across the valley floor under the road's bridge and away into the woods on the other: its line and width
  edges: [Tile[], Tile[]]; // the woods' outer edge on either side (-1, +1): where ambushers come out of the forest
  length: number;
}

export function makeChapter4Convoy(seed = 211): Chapter4Convoy {
  const random = rng(seed), wob = rng(seed * 5 + 1), ph = [0, 0, 0].map(() => wob() * Math.PI * 2);
  const road = (s: number) => 3.2 * Math.sin(s * 0.07 + ph[0]) + 1.4 * Math.sin(s * 0.19 + ph[1]);
  const tiles = new Map<string, Tile>();
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    if ((c / W) ** 4 + (r / H) ** 4 > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), d = Math.abs(across(p) - road(s));
    const h = d < 4.6 ? 0 : d < 8.8 ? 1 : 2; // the valley floor, the wooded slopes, the forest above
    const onRoad = d < 1.3;
    const tree = !onRoad && (h === 0 ? d > 2.6 && random() < 0.06 : random() < (h === 1 ? 0.42 : 0.4));
    const rock = !onRoad && !tree && random() < 0.035;
    tiles.set(key({ q, r }), { q, r, h, ramp: -1, coast: false, continental: true, tree, rock, wall: false,
      ...(onRoad ? { road: true, trail: 'dirt' as const } : {}) });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const at = (s: number, d = 0) => ({ x: A.x + U.x * s + N.x * (road(s) + d), z: A.z + U.z * s + N.z * (road(s) + d) });
  const all = [...tiles.values()];
  const nearest = (p: P) => all.filter((t) => !t.wall).reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(v.x - p.x, v.z - p.z) ? t : m; });
  const camp = nearest(at(4));
  // the train's way: along the road from just past the camp to the valley's far end (toward the wall)
  const path: P[] = [];
  for (let s = 7; s <= LEN - 6; s += 1.6) path.push(at(s));
  for (const p of path) { const t = tileAt({ island: { tiles } } as unknown as Battle, p.x, p.z); if (t) { t.tree = false; delete t.rock; } }
  for (const t of all) if (t.road) { t.tree = false; delete t.rock; }
  camp.tree = false; delete camp.rock;
  // the creek: winding across the valley halfway along, from one edge of the field to the other; no tree or rock stands in it
  const cr = rng(seed * 13 + 7), cph = [cr(), cr(), cr()].map((v) => v * Math.PI * 2), cs = LEN * 0.52, creek: { p: P; w: number }[] = [];
  for (let d = -30; d <= 30; d += 0.1) {
    const s = cs + 1.6 * Math.sin(d * 0.21 + cph[0]) * Math.min(1, Math.abs(d) / 3) + 0.7 * Math.sin(d * 0.53 + cph[1]) * Math.min(1, Math.abs(d) / 3);
    const p = at(s, d);
    if (!tileAt({ island: { tiles } } as unknown as Battle, p.x, p.z)) { if (creek.length) break; continue; }
    creek.push({ p, w: 0.75 + 0.25 * Math.sin(d * 0.37 + cph[2]) + (Math.abs(d) < 5 ? 0.25 : 0) });
  }
  for (const { p } of creek) for (const [ox, oz] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) {
    const t = tileAt({ island: { tiles } } as unknown as Battle, p.x + ox, p.z + oz); if (t) { t.tree = false; delete t.rock; }
  }
  const edges: [Tile[], Tile[]] = [-1, 1].map((k) => all.filter((t) => t.coast && Math.sign(across(toWorld(t)) - road(along(toWorld(t)))) === k && along(toWorld(t)) > 8 && along(toWorld(t)) < LEN - 4)) as [Tile[], Tile[]];
  for (const e of edges) for (const t of e) { t.tree = false; delete t.rock; }
  // Carry the wooded slope out under the mist so entrants don't climb a cliff at the map edge.
  const seabed = new Map<string,number>();
  for (const edge of edges) for (const t of edge) {
    for (let q=-4;q<=4;q++) for(let r=-4;r<=4;r++) {
      const k=key({q:t.q+q,r:t.r+r});
      if(!tiles.has(k)) seabed.set(k,t.h);
    }
  }
  const island: Island = { seed, seabed, convoy: true, continental: true, relief: 1.2, field: 'forest', tiles, camp, graves: [nearest(at(LEN - 5))], axis: U }; // graves: the valley's far end, where the army faces
  // Progress is measured along the bends, not by the index of a road sample.
  const distances = [0];
  for (let i=1;i<path.length;i++)
    distances.push(distances[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z));
  const pointAt = (fraction:number) => {
    const d = fraction * distances[distances.length-1];
    const i = Math.max(1,distances.findIndex(v=>v>=d));
    const a=path[i-1], b=path[i], k=(d-distances[i-1])/(distances[i]-distances[i-1]);
    return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
  };
  return { island, camp, road, at, path, creek, edges, length: LEN,
    ambushPoints: CONVOY.ambushAt.map(pointAt), raidPoints: CONVOY.raidAt.map(pointAt),
    line: (() => { const p = pointAt(CONVOY.lineAt); return { at: p, s: along(p) }; })() };
}

export interface ConvoyBattle {
  battle: Battle; map: Chapter4Convoy;
  ambush: number; raid: number; // the next ambush and ride still to come
  dead: Map<Unit, number>;
  lost: number; // carts lost so far (for the screen to tell)
  line: Unit[]; // 목적지 수비선's men the train waits on: those behind the barricades and their captain
  elite: Unit | null; hill: Unit[]; // the captain; the crossbows on the slopes (not waited on)
  lineHit: boolean; lineDown: boolean; // the train has come up to the line; the line is cleared (for the screen to tell)
  riders: boolean; // the riders out of the mist at the line have come
}
const encounters = new WeakMap<Battle, ConvoyBattle>();
export const convoyFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && living(u);

/** What waits in the woods, all told (for the prep screen and the record). */
export function convoyHost() {
  const kinds: UnitKind[] = [];
  CONVOY.ambushBand.forEach((n, i) => { for (let j = 0; j < n * (i ? 2 : 1); j++) kinds.push(CONVOY.footKinds[j % CONVOY.footKinds.length]); });
  for (let i = 0; i < CONVOY.raidAt.length * CONVOY.raidBand; i++) kinds.push(CONVOY.raidKind);
  kinds.push(...CONVOY.lineFoot, CONVOY.lineElite, ...CONVOY.lineHill);
  for (let i = 0; i < CONVOY.lineRiders * 2; i++) kinds.push(CONVOY.raidKind);
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** How many of the train's carts still roll. */
export const convoyCarts = (b: Battle) => (b.shrine && b.shrine.hp > 0 ? Math.ceil((b.shrine.hp / b.shrine.max) * CONVOY.carts - 1e-6) : 0);
/** How far along its way the train has come, 0..1. */
export function convoyProgress(b: Battle) {
  const p = b.cart;
  if (!p || !b.shrine) return 0;
  if (p.i >= p.path.length) return 1;
  let total = 0, done = 0;
  for (let i = 1; i < p.path.length; i++) {
    const seg = Math.hypot(p.path[i].x - p.path[i - 1].x, p.path[i].z - p.path[i - 1].z);
    total += seg;
    if (i < p.i) done += seg; else if (i === p.i) done += Math.max(0, seg - Math.hypot(p.path[i].x - b.shrine.x, p.path[i].z - b.shrine.z));
  }
  return total ? done / total : 1;
}

export function startConvoyBattle(army: Army, seed = 211): ConvoyBattle {
  const map = makeChapter4Convoy(seed);
  const selected = { ...army, soldiers: army.soldiers.filter((s) => (s.squad ?? 1) > 0).slice(0, CONVOY.deployed), route: { ...army.route, chapter: 4, realm: 'west' as const } };
  const b = startBattle(map.island, selected, seed, false, false, undefined, { waves: [], tiers: [] }, 'escort');
  b.island = map.island;
  b.foeMight = 1; b.huts = undefined; b.features = undefined; b.tactics = [];
  b.waves = [[]]; b.tiers = [[]]; b.wave = 0; b.nextWave = Infinity; // no ordinary waves: the woods bring their own
  const max = CONVOY.carts * CONVOY.cartHp, start = map.path[0];
  b.shrine = { x: start.x, z: start.z, tile: tileAt(b, start.x, start.z) ?? map.camp, hp: max, max };
  b.cart = { path: map.path, i: 1 };
  const c: ConvoyBattle = { battle: b, map, ambush: 0, raid: 0, dead: new Map(), lost: 0, line: [], elite: null, hill: [], lineHit: false, lineDown: false, riders: false };
  encounters.set(b, c);
  buildLine(c);
  return c;
}

/** 목적지 수비선: two loose rows of barricades and stakes across the valley floor, the road left open between them; the men
 *  spread out behind them (not in a block), their captain on the road a little back, crossbows up on the slopes either side.
 *  Each stands its ground (u.guard) and fights whoever comes to it. */
function buildLine(c: ConvoyBattle) {
  const b = c.battle, { s } = c.map.line, turn = Math.atan2(N.z, N.x);
  const FOOT: Record<'barricade' | 'spikes', [number, number][]> = { barricade: [[-0.42, 0.3], [0, 0.3], [0.42, 0.3]], spikes: [[-0.42, 0.26], [0, 0.26], [0.42, 0.26]] };
  const feats: Feature[] = [];
  ([[0, -3.8, 'spikes'], [0.3, -2.4, 'barricade'], [-0.2, 2.4, 'barricade'], [0.2, 3.8, 'spikes'], [2.7, -3.1, 'barricade'], [2.5, 3.2, 'barricade']] as [number, number, 'barricade' | 'spikes'][])
    .forEach(([ahead, d, kind]) => {
      const p = c.map.at(s + ahead, d), t = tileAt(b, p.x, p.z);
      if (!t || t.wall || t.tree) return;
      feats.push({ kind, x: p.x, z: p.z, turn, parts: FOOT[kind].map(([o, r]) => ({ x: p.x + Math.cos(turn) * o, z: p.z + Math.sin(turn) * o, r })) });
    });
  b.features = feats;
  const firm = (p: P) => { for (let r = 0; r <= 1.6; r += 0.4) for (let k = 0; k < 8; k++) { const q = { x: p.x + Math.cos(k * 0.785) * r, z: p.z + Math.sin(k * 0.785) * r }, t = tileAt(b, q.x, q.z); if (t && !t.wall && !t.tree && !t.rock && !feats.some((f) => f.parts.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 0.4))) return q; } return p; };
  const put = (kind: UnitKind, ahead: number, d: number, power = CONVOY.foePower) => {
    const p = firm(c.map.at(s + ahead + (b.rand() - 0.5) * 0.5, d + (b.rand() - 0.5) * 0.4));
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = Math.atan2(-U.x, -U.z) + (b.rand() - 0.5) * 0.5;
    u.guard = true; u.home = { x: u.x, z: u.z }; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'reserve';
    return u;
  };
  // behind the barricades, spread out: two behind the first row either side, two behind the second
  const spots: [number, number][] = [[1.1, -3.3], [1.3, -1.8], [1.0, 1.9], [1.2, 3.4], [3.6, -3.0], [3.5, 3.1]];
  CONVOY.lineFoot.forEach((k, i) => c.line.push(put(k, ...spots[i % spots.length])));
  c.elite = put(CONVOY.lineElite, 2.4, 0.2, CONVOY.elitePower); c.elite.captain = true; c.elite.tier = 4;
  c.line.push(c.elite);
  // up on the slopes either side, over the barricades
  CONVOY.lineHill.forEach((k, i) => c.hill.push(put(k, 0.6 + 1.6 * (i >> 1), (i % 2 ? 1 : -1) * (5.8 + (b.rand() - 0.5) * 1.2))));
}

/** One of the Crown out of the woods at an edge spot, walking in from deeper in the forest. */
function comeOut(c: ConvoyBattle, at: Tile, kind: UnitKind) {
  const b = c.battle, s = toWorld(at), a = b.rand() * Math.PI * 2, r = b.rand() * 0.7;
  const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, t = tileAt(b, x, z);
  if (!t || t.wall) return null;
  const u = addUnitAt(b, 'enemy', kind, x, z, CONVOY.foePower);
  u.tier = UNITS[kind].tier ?? 1;
  // Start beyond the edge on the ray from the cart, then walk toward it.
  const dx = b.shrine!.x - x, dz = b.shrine!.z - z, l = Math.hypot(dx, dz) || 1, d = CONVOY.mistWalk;
  u.walkIn = { x: x - (dx / l) * d, z: z - (dz / l) * d, t: d / 2.3 };
  u.rising = u.walkIn.t;
  u.facing = Math.atan2(dx, dz);
  return u;
}

/** The woods' edge spots on one side nearest a point along the valley. */
function edgeNear(c: ConvoyBattle, side: 0 | 1, s: number, n: number) {
  return [...c.map.edges[side]].sort((p, q) => Math.abs(along(toWorld(p)) - s) - Math.abs(along(toWorld(q)) - s)).slice(0, Math.max(1, n));
}

/** Use instead of step() for this field. */
export function stepConvoyBattle(c: ConvoyBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  const before = convoyCarts(b), held = { x: b.shrine!.x, z: b.shrine!.z, i: b.cart!.i };
  step(b, dt);
  // 목적지 수비선: the train halts short of it while one of its men stands
  if (!c.lineDown) {
    if (c.line.every((u) => !living(u))) c.lineDown = true;
    else if (along(b.shrine!) > c.map.line.s - 2.2) { c.lineHit = true; b.shrine!.x = held.x; b.shrine!.z = held.z; b.cart!.i = held.i; }
  }
  // at the line: riders out of the mist from both sides
  if (c.lineHit && !c.riders) {
    c.riders = true;
    for (const side of [0, 1] as const) {
      const spots = edgeNear(c, side, c.map.line.s - 1, 2);
      for (let j = 0; j < CONVOY.lineRiders; j++) comeOut(c, spots[j % spots.length], CONVOY.raidKind);
    }
  }
  if (convoyCarts(b) < before) c.lost += before - convoyCarts(b);
  if ((b.phase as Battle['phase']) === 'over') return;
  const prog = convoyProgress(b), sh = b.shrine!, s = along(sh);
  // an ambush as the train passes: out of the woods ahead of it, from one side first, then both
  while (c.ambush < CONVOY.ambushAt.length && prog >= CONVOY.ambushAt[c.ambush]) {
    const n = CONVOY.ambushBand[c.ambush], sides: (0 | 1)[] = c.ambush === 0 ? [b.rand() < 0.5 ? 0 : 1] : [0, 1];
    for (const side of sides) {
      const spots = edgeNear(c, side, s + 10, 4);
      for (let j = 0; j < n; j++) {
        const spot = spots[j % spots.length];
        comeOut(c, spot, CONVOY.footKinds[(j + c.ambush) % CONVOY.footKinds.length]);
      }
    }
    c.ambush++;
  }
  // riders down the road behind the train, for the carts
  while (c.raid < CONVOY.raidAt.length && prog >= CONVOY.raidAt[c.raid]) {
    const side = (b.rand() < 0.5 ? 0 : 1) as 0 | 1, spots = edgeNear(c, side, Math.max(9, s - 12), 2);
    for (let j = 0; j < CONVOY.raidBand; j++) {
      const spot = spots[j % spots.length];
      comeOut(c, spot, CONVOY.raidKind);
    }
    c.raid++;
  }
  if (!b.units.some(own)) { b.phase = 'over'; b.won = false; b.events.push({ type: 'end', won: false }); }
  // clear the long dead foe out of the reckoning
  for (const u of b.units) if (u.fallen && u.side === 'enemy' && !c.dead.has(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > CONVOY.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u); }
  }
}
