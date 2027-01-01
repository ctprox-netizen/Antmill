// 4장 4번 노드 · 시가전 (구역 점령전): through the broken gate into the old capital, taken district by district. Four districts
// run up the town: the square inside the gate (the army's from the start), the market street, the nobles' street (the prison beside
// it) and the palace square. A line of houses closes each district off from the next but for three ways through: the broad street,
// a stout barricade across it and many behind it, and an alley at either side, weaker barricades and fewer men, out onto the side
// streets that run up the town between the house blocks and its outer rows. Only the army's own can hack a barricade down. The
// Crown's patrols walk the side streets of the districts it holds; three prisons hold the coalition's captured. A district is taken by standing at its banner with no one of the Crown there, long
// enough; then the coalition comes up into it and leaves some of its men to hold it. The Crown does not let go: now and then it
// comes out of the houses of the district last taken for its banner, and stood on long enough with no one to stop it, the banner
// is the Crown's again. The palace square's banner is taken once its captain is down: won.
import { strikeWorks, addUnitAt, hurt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army, type Soldier } from './army.ts';
import { CLASH, STREET, UNITS, type UnitKind } from './data.ts';
import { fromWorld, key, neighbours, rng, toWorld } from './hex.ts';
const fromWorldP = (p: { x: number; z: number }) => fromWorld(p.x, p.z);
import { walk, type Island, type Tile } from './island.ts';
import { LEGION_SQUAD, legionKindsOf, legionPeople } from './chapter4Clash.ts';

type P = { x: number; z: number };
// 왕도: an old town grown round, not laid out. Three ring streets wind round its middle (a green with old trees), crooked lanes run
// out from it, and the houses stand along them at their own angles, gardens and trees behind. Four districts, each a quarter of the
// round, taken round it: the square inside the gate (south west), the market (south east), the nobles' quarter (north east), the
// palace square (north west). Where a ring street passes from one district into the next, a barricade; between the palace square and
// the gate's quarter the rings stop short, no way through. At the lanes' dead ends, stores the coalition left there, where whoever of
// the army finds them is joined by a band of its fighters.
export const STREET_SCALE = 1.5; // 0.230.3: the town half again as big (houses, streets and squares), walked through close up
const S = STREET_SCALE;
const R = 40 * S; // the town's radius (its edge ragged)
const RINGS = [14 * S, 25 * S, 34 * S]; // the ring streets' radii
const RING_W = 1.9 * S * 1.15, LANE_W = 1.7 * S * 1.1; // half widths (the streets a little broader still)
const BAND = 1.7; // half a barricade's thickness along its street
const PLAZA = 5.5 * S; // the open square round each district's banner
export const LANES = [1, 0, 2]; // each line's ways through, as rings: the middle ring (the broad street), the inner, the outer
const MID = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25, -Math.PI * 0.75]; // each district's middle bearing (atan2(z, x))
const BORDER = [Math.PI / 2, 0, -Math.PI / 2]; // the district lines in taking order: k between district k and k + 1
const edgeOf = (a: number) => R * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7 + 2)); // the view's mist follows the same line
const ringR = (k: number, a: number) => RINGS[k] + (1.3 * Math.sin(a * 3 + k * 1.7) + 0.8 * Math.sin(a * 7 + k)) * S;
const districtOf = (p: P) => { const a = Math.atan2(p.z, p.x); return a > Math.PI / 2 ? 0 : a > 0 ? 1 : a > -Math.PI / 2 ? 2 : 3; };
// prisons: district, the ring they stand outside, how far round from the district's middle (radians); stores: district, a lane, its end (0 in, 1 out)
const PRISONS = [{ i: 1, ring: 1, off: 0.2 }, { i: 2, ring: 1, off: -0.42 }, { i: 2, ring: 2, off: 0.2 }];
const STORES = [{ i: 0, lane: 1, end: 0 }, { i: 1, lane: 0, end: 1 }, { i: 2, lane: 1, end: 0 }];

/** The town's houses (public/models/city.glb), as they stand: across and deep in world units, and how often each is chosen. */
export const HOUSE_DIMS: Record<string, { w: number; d: number; often: number }> = {
  townHouse: { w: 3.5, d: 3.7, often: 1 }, shopHouse: { w: 4.8, d: 3.9, often: 0.8 }, cornerHouse: { w: 4.0, d: 4.2, often: 1 },
  rowHouse: { w: 6.2, d: 3.6, often: 0.7 }, burntHouse: { w: 3.8, d: 3.7, often: 0.3 }, ruinHouse: { w: 4.5, d: 3.5, often: 0.3 },
};
export type StreetHouse = { x: number; z: number; yaw: number; name: string; w: number; d: number };
export interface Chapter4Street {
  island: Island; camp: Tile; square: Tile; // the army's start, the palace square's banner
  flags: Tile[]; // each district's banner
  barTiles: Tile[][]; // per barricade: index line * 3 + lane (LANES)
  bars: { at: P; dir: P; k: number; lane: number }[]; // each barricade's middle and the way through it (from district k into k + 1)
  prisons: { tile: Tile; door: Tile; district: number; spots: Tile[]; at: P; size: number }[];
  stores: { at: P; district: number }[];
  camps: { at: P; district: number }[]; // 0.230.5: the Crown's posts in the gardens and yards off the streets (none of the town left empty)
  lots: { x: number; z: number; face: P; along: P; district: number }[]; // the house spots along the streets: their middles, fronts and the street's run
  palace: { x: number; z: number; len: number; yaw: number };
  houses: StreetHouse[]; // each house where it stands (no two overlap, none over a street): its ground is wall, the rest a garden
  district: (p: P) => number; // which district a point is in
  ringAt: (k: number, a: number) => P; // a ring street's line at a bearing
  laneAt: (i: number, n: number, r: number) => P; // district i's lane n, this far out
}

/** The town as it stands: laid out (layOut) with the palace square at the screen's eleven o'clock, then turned over left to right, so it
 *  stands at one o'clock, the way 왕궁 결전 then climbs; the army comes in at the bottom right and goes round by the left. */
export function makeChapter4Street(seed = 617): Chapter4Street {
  const m = layOut(seed), over = <T extends P>(p: T): T => ({ ...p, x: -p.x });
  const all = [...m.island.tiles.values()];
  for (const t of all) t.q = -t.q - t.r;
  m.island.tiles = new Map(all.map((t) => [key(t), t]));
  const palace = { ...over(m.palace), yaw: -m.palace.yaw };
  m.island.gate = { x: palace.x, z: palace.z };
  m.island.houses = m.island.houses?.map(over);
  return { ...m, palace, bars: m.bars.map((b) => ({ ...b, at: over(b.at), dir: over(b.dir) })), prisons: m.prisons.map((p) => ({ ...p, at: over(p.at) })),
    stores: m.stores.map((p) => ({ ...p, at: over(p.at) })), camps: m.camps.map((p) => ({ ...p, at: over(p.at) })),
    lots: m.lots.map((l) => ({ ...over(l), face: over(l.face), along: over(l.along) })), houses: m.houses.map((h) => ({ ...over(h), yaw: -h.yaw })),
    district: (p) => m.district(over(p)), ringAt: (k, a) => over(m.ringAt(k, a)), laneAt: (i, n, r) => over(m.laneAt(i, n, r)) };
}

function layOut(seed: number): Chapter4Street {
  const random = rng(seed);
  const ringAt = (k: number, a: number) => { const r = ringR(k, a); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
  const laneA = (i: number, n: number, r: number) => MID[i] + (n ? 0.36 : -0.36) + 0.07 * Math.sin(r / S * 0.21 + i * 2 + n * 3);
  const laneAt = (i: number, n: number, r: number) => { const a = laneA(i, n, r); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
  // the streets, as lines of points: the rings (stopping short either side of the palace square's line with the gate's quarter), the lanes
  type Line = { pts: P[]; w: number };
  const lines: Line[] = [];
  RINGS.forEach((_, k) => { const stop = 4.5 * S / RINGS[k], pts: P[] = []; for (let a = Math.PI - stop; a >= -Math.PI + stop; a -= 0.03) pts.push(ringAt(k, a)); lines.push({ pts, w: RING_W }); });
  for (let i = 0; i < 4; i++) for (const n of [0, 1]) { const pts: P[] = []; for (let r = 9 * S; r <= 37.5 * S; r += 0.6) pts.push(laneAt(i, n, r)); lines.push({ pts, w: LANE_W }); }
  const segDist = (p: P, a: P, b: P) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); };
  const onStreet = (p: P) => lines.some((L) => { for (let j = 1; j < L.pts.length; j++) if (segDist(p, L.pts[j - 1], L.pts[j]) < L.w) return true; return false; });
  const fl = (i: number) => (i < 3 ? ringAt(1, MID[i]) : { x: Math.cos(MID[3]) * 21 * S, z: Math.sin(MID[3]) * 21 * S });
  const flagsAt = [0, 1, 2, 3].map(fl);
  const plazaR = (i: number) => (i < 3 ? PLAZA : 9.5 * S);
  const palaceAt = { x: Math.cos(MID[3]) * 33 * S, z: Math.sin(MID[3]) * 33 * S }, palaceYaw = Math.atan2(-palaceAt.x, -palaceAt.z), palaceLen = 15 * S;
  const inPalace = (p: P) => { const dx = p.x - palaceAt.x, dz = p.z - palaceAt.z, f = { x: Math.sin(palaceYaw), z: Math.cos(palaceYaw) };
    const fw = dx * f.x + dz * f.z, sd = dx * f.z - dz * f.x; return Math.abs(sd) < palaceLen / 2 + 0.5 && fw < 4.6 * S && fw > -6 * S; };
  const tiles = new Map<string, Tile>();
  for (let r = -Math.ceil(17 * S); r <= Math.ceil(17 * S); r++) for (let q = -Math.ceil(24 * S); q <= Math.ceil(24 * S); q++) {
    const p = toWorld({ q, r }), a = Math.atan2(p.z, p.x), d = Math.hypot(p.x, p.z);
    if (d > edgeOf(a)) continue;
    const t: Tile = { q, r, h: 0, ramp: -1, coast: false, continental: true, tree: false, wall: false };
    const i = districtOf(p), plaza = flagsAt.some((f, j) => Math.hypot(f.x - p.x, f.z - p.z) < plazaR(j) && districtOf(p) === j);
    if (inPalace(p)) t.wall = true;
    else if (plaza || onStreet(p)) { t.road = true; t.trail = 'paved'; }
    else { t.wall = true; t.house = 500 + i; }
    tiles.set(key({ q, r }), t);
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const all = [...tiles.values()];
  const near = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => (near(toWorld(t), p) < near(toWorld(m), p) ? t : m));
  const open = (t?: Tile) => !!t && !t.wall && !t.rampart;
  const nb = (t: Tile) => neighbours(t).map((o) => tiles.get(key(o))).filter((o): o is Tile => !!o);
  // the barricades: where each ring crosses each district line, every open spot within its band
  const barTiles: Tile[][] = [], bars: Chapter4Street['bars'] = [];
  BORDER.forEach((ba, k) => LANES.forEach((ring, lane) => {
    const c = ringAt(ring, ba), dir = { x: Math.sin(ba), z: -Math.cos(ba) }; // round the rings toward the bearing falling
    const band = all.filter((t) => { if (!open(t)) return false; const w = toWorld(t), al = (w.x - c.x) * dir.x + (w.z - c.z) * dir.z, sd = (w.x - c.x) * -dir.z + (w.z - c.z) * dir.x;
      return Math.abs(al) < BAND && Math.abs(sd) < RING_W + 1.2; });
    for (const t of band) { t.wall = true; t.barricade = k * 3 + lane; delete t.road; }
    barTiles[k * 3 + lane] = band; bars.push({ at: c, dir, k, lane });
  }));
  // the prisons: a few house spots just outside a ring, raised, their door on the ring
  const prisons = PRISONS.map((pp) => {
    const a = MID[pp.i] + pp.off, on = ringAt(pp.ring, a), out = { x: on.x + Math.cos(a) * 4.2 * S, z: on.z + Math.sin(a) * 4.2 * S };
    const core = nearestOf(all.filter((t) => t.house !== undefined), out), spots = [core, ...nb(core).filter((o) => o.house !== undefined && near(toWorld(o), out) < 3.6 * S)];
    for (const t of spots) { t.wall = true; delete t.house; t.rampart = true; t.tower = true; }
    const door = nearestOf(all.filter((t) => open(t) && t.barricade === undefined && districtOf(toWorld(t)) === pp.i && nb(t).some((o) => spots.includes(o))), on);
    const at = spots.map(toWorld).reduce((m, p) => ({ x: m.x + p.x / spots.length, z: m.z + p.z / spots.length }), { x: 0, z: 0 });
    return { tile: core, door, district: pp.i, spots, at, size: 4.4 * S };
  });
  const ground = all.filter((t) => open(t) && t.barricade === undefined);
  const flags = flagsAt.map((f) => nearestOf(ground, f));
  const camp = nearestOf(ground, ringAt(2, MID[0])), square = flags[3];
  const stores = STORES.map((s0) => { const p = laneAt(s0.i, s0.lane, s0.end ? 37 * S : 9.5 * S); return { at: toWorld(nearestOf(ground.filter((t) => districtOf(toWorld(t)) === s0.i), p)), district: s0.i }; });
  // the house spots: every house tile, its front to the open spots nearest it (the street beside it, or the nearest within two steps
  // for one behind); some of those behind, gardens with a tree instead
  const lots: Chapter4Street['lots'] = [];
  const roads = all.filter((o) => o.road || o.barricade !== undefined).map(toWorld);
  for (const t of all) {
    if (t.house === undefined) continue;
    const w = toWorld(t), opens = nb(t).filter((o) => o.road || o.barricade !== undefined);
    if (!opens.length && random() < 0.4) { t.tree = true; continue; }
    const toward = opens.length ? opens.map(toWorld) : roads.filter((p) => near(p, w) < 6.5);
    const f = toward.reduce((m, p) => ({ x: m.x + p.x - w.x, z: m.z + p.z - w.z }), { x: 0, z: 0 }), l = Math.hypot(f.x, f.z);
    const face = l > 0.01 ? { x: f.x / l, z: f.z / l } : { x: Math.cos(random() * 6.3), z: Math.sin(random() * 6.3) };
    lots.push({ x: w.x, z: w.z, face, along: { x: -face.z, z: face.x }, district: districtOf(w) });
  }
  // the houses on their lots, big ones (0.230.3): by the streets first, the biggest that fits on house ground clear of the others;
  // a lot nothing fits on stays behind them, and house ground no house stands on is a garden (its tree drawn), never bare wall
  const houses: StreetHouse[] = [];
  const corners = (h: StreetHouse) => { const ax = Math.cos(h.yaw), az = -Math.sin(h.yaw), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => ({ x: h.x + ax * h.w / 2 * i + fx * h.d / 2 * j, z: h.z + az * h.w / 2 * i + fz * h.d / 2 * j })); };
  const axes = (h: StreetHouse) => [[Math.cos(h.yaw), -Math.sin(h.yaw)], [Math.sin(h.yaw), Math.cos(h.yaw)]];
  const apart = (f: StreetHouse, g: StreetHouse) => {
    const cf = corners(f), cg = corners(g);
    for (const [ux, uz] of [...axes(f), ...axes(g)]) {
      const pf = cf.map((q) => q.x * ux + q.z * uz), pg = cg.map((q) => q.x * ux + q.z * uz);
      if (Math.max(...pf) <= Math.min(...pg) + 0.1 || Math.max(...pg) <= Math.min(...pf) + 0.1) return true;
    }
    return false;
  };
  const onHouseGround = (h: StreetHouse) => {
    const ax = Math.cos(h.yaw), az = -Math.sin(h.yaw), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const x = h.x + ax * h.w * 0.42 * i / 2 + fx * h.d * 0.42 * j / 2, z = h.z + az * h.w * 0.42 * i / 2 + fz * h.d * 0.42 * j / 2;
      const t = tiles.get(key(fromWorldP({ x, z })));
      if (!t || t.house === undefined) return false;
    }
    return true;
  };
  const byStreet = (l: Chapter4Street['lots'][number]) => { const t = tiles.get(key(fromWorldP(l))); return !!t && nb(t).some((o) => o.road || o.barricade !== undefined); };
  const kinds = Object.entries(HOUSE_DIMS);
  for (const lot of [...lots].sort((a, b) => Number(byStreet(b)) - Number(byStreet(a)))) {
    const yaw = Math.atan2(lot.face.x, lot.face.z) + (random() - 0.5) * 0.2;
    const order = kinds.map(([name, k]) => ({ name, k, r: k.w * (0.6 + random() * 0.8) * k.often })).sort((a, b) => b.r - a.r);
    for (const { name, k } of order) {
      const fwd = 0.9 - k.d / 2, h: StreetHouse = { x: lot.x + lot.face.x * fwd, z: lot.z + lot.face.z * fwd, yaw, name, w: k.w, d: k.d };
      if (onHouseGround(h) && houses.every((g) => apart(h, g))) { houses.push(h); break; }
    }
  }
  for (const t of all) if (t.house !== undefined && !t.tree) {
    const w = toWorld(t);
    if (!houses.some((h) => { const ax = Math.cos(h.yaw), az = -Math.sin(h.yaw), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), dx = w.x - h.x, dz = w.z - h.z;
      return Math.abs(dx * ax + dz * az) <= h.w / 2 + 0.6 && Math.abs(dx * fx + dz * fz) <= h.d / 2 + 0.6; })) { if (random() < 0.5) t.tree = true; else t.yard = true; }
  }
  // the Crown's posts: on the widest open ground of each district (squares, broad crossings) it holds, well apart and off the banners, prisons and stores
  const keep = [...flags.map(toWorld), ...prisons.map((p) => toWorld(p.door)), ...stores.map((s) => s.at)];
  const yardList = all.filter((t) => !t.wall && t.barricade === undefined && !t.rampart), camps: { at: P; district: number }[] = [];
  const room = (t: Tile) => { const w = toWorld(t); return yardList.filter((o) => { const v = toWorld(o); return Math.hypot(v.x - w.x, v.z - w.z) < 2.6; }).length; };
  const ranked = yardList.map((t) => ({ t, w: toWorld(t), n: room(t) })).sort((a, c) => c.n - a.n);
  for (let i = 1; i < STREET.districts.length; i++) {
    for (const { w } of ranked) {
      if (camps.filter((c) => c.district === i).length >= (STREET.camps[i] ?? 0)) break;
      if (districtOf(w) !== i || keep.some((k) => Math.hypot(k.x - w.x, k.z - w.z) < 7) || camps.some((c) => Math.hypot(c.at.x - w.x, c.at.z - w.z) < 9)) continue;
      camps.push({ at: w, district: i });
    }
  }
  for (const t of [camp, ...prisons.map((p) => p.door), ...flags]) delete t.rock;
  // the ground: paved under the streets and the houses alike, earth under the gardens
  for (const t of all) if (!t.tree) t.trail = 'paved';
  const island: Island = { seed, street: true, continental: true, relief: 1.9, field: 'plain', tiles, camp, graves: [square], axis: { x: Math.SQRT1_2, z: -Math.SQRT1_2 }, gate: palaceAt,
    houses: houses.map((h, j) => ({ x: h.x, z: h.z, id: 600 + j, len: h.w, dep: h.d })) };
  return { island, camp, square, flags, barTiles, bars, prisons, stores, camps, lots, palace: { ...palaceAt, len: palaceLen, yaw: palaceYaw }, houses, district: districtOf, ringAt, laneAt };
}

export interface StreetBattle {
  battle: Battle; map: Chapter4Street;
  defenders: Unit[][]; // the men behind each barricade
  guards: Unit[][]; // each district's men round its banner
  front: Tile[][]; // each barricade's open spots on the gate side, touching it
  wanted: Map<Unit, P>; // where an army man was sent that no way leads to yet (held at a barricade till it falls)
  held: Map<Unit, P>; // ...and the spot he was held at instead
  seen: WeakMap<Unit, P>; // the last order looked at, so the way is not sought every frame
  jailers: Unit[][]; // each prison's
  patrols: { units: Unit[]; route: P[]; at: number }[]; // the Crown's men walking the side streets of a district, round and round
  captain: Unit;
  freed: Unit[];
  people: ReturnType<typeof legionPeople>; legionKinds: UnitKind[];
  nextAlly: number; nextCounter: number;
  legionThink: number; // when the coalition's men are next sent on (an ally walks only by order: they are given one, as on the ridge)
  palaceAt: number; // when the army first came into the palace square (its guard comes on in two waves from then)
  garrison: Map<Unit, number>; // the coalition men left to hold a district
  taken: number; lost: number; // districts taken and lost back, for the record
  dead: Map<Unit, number>;
}
const encounters = new WeakMap<Battle, StreetBattle>();
export const streetFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && living(u);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

/** Everything the Crown holds the town with at the start (for the prep screen and the record; the counterattacks after come besides). */
export function streetHost() {
  const kinds: UnitKind[] = [...STREET.gates.flatMap((g) => [g.main, ...g.alleys].flatMap((x) => x.defenders)), ...STREET.districts.flatMap((d) => [...d.guard, ...d.patrols.flat()]),
    ...STREET.jailers.flat(), ...STREET.campKinds.flat(), STREET.captain];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** The furthest district the army holds (0, the gate end, always). */
export const frontDistrict = (b: Battle) => { const d = b.street?.districts ?? []; let i = 0; while (i + 1 < d.length && d[i + 1].ours) i++; return i; };

export function startStreetBattle(army: Army, seed = 617): StreetBattle {
  const map = makeChapter4Street(seed);
  const selected = { ...army, soldiers: army.soldiers.filter((s) => (s.squad ?? 1) > 0).slice(0, STREET.deployed), route: { ...army.route, chapter: 4, realm: 'west' as const } };
  const b = startBattle(map.island, selected, seed, false, false, undefined, { waves: [], tiers: [] });
  b.island = map.island;
  b.foeMight = 1; b.huts = undefined; b.features = undefined; b.tactics = [];
  b.waves = [[]]; b.tiers = [[]]; b.wave = 0; b.nextWave = Infinity; // no ordinary waves: the town holds its own
  const sq = toWorld(map.square);
  b.flag = { ...sq, tile: map.square, held: 0 };
  const facing = Math.atan2(1, 1); // toward the gate's quarter, roughly
  const open = (p: P) => { const t = tileAt(b, p.x, p.z); return !!t && !t.wall && !t.rampart; };
  const openNear = (p: P, fallback: P) => { for (const r of [0, 0.7, 1.3, 2]) for (let a = 0; a < 8; a++) { const q = { x: p.x + Math.cos(a * 0.8) * r, z: p.z + Math.sin(a * 0.8) * r }; if (open(q)) return q; } return fallback; };
  const post = (kind: UnitKind, p: P, power = STREET.foePower) => {
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = facing;
    u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'screen';
    return u;
  };
  // behind each barricade its men, in ranks of three
  const defenders: Unit[][] = [];
  STREET.gates.forEach((g, k) => [g.main, ...g.alleys].forEach((gate, lane) => {
    const bar = map.bars[k * 3 + lane], n = bar.dir, sd = { x: -n.z, z: n.x };
    defenders[k * 3 + lane] = gate.defenders.map((kind, j, list) => {
      const row = Math.floor(j / 3), m = Math.min(3, list.length - row * 3), side = (j % 3) - (m - 1) / 2, d = BAND + 0.9 + row * 1.2;
      const u = post(kind, openNear({ x: bar.at.x + n.x * d + sd.x * side * 1.0, z: bar.at.z + n.z * d + sd.z * side * 1.0 }, sq));
      u.facing = Math.atan2(-n.x, -n.z); u.home = { x: u.x, z: u.z };
      return u;
    });
  }));
  // round each district's banner its guard
  const guards = STREET.districts.map((d, i) => d.guard.map((kind, j, l) => {
    const f = toWorld(map.flags[i]), a = (j / Math.max(1, l.length)) * Math.PI * 2, r = i === STREET.districts.length - 1 ? 2.2 : 1.6;
    return post(kind, openNear({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r }, f));
  }));
  // each post's men round its fire
  const campMen = map.camps.map((cp, n) => (STREET.campKinds[n % STREET.campKinds.length]).map((kind, j, l) => {
    const a = (j / l.length) * Math.PI * 2 + n; return post(kind, openNear({ x: cp.at.x + Math.cos(a) * 1.1, z: cp.at.z + Math.sin(a) * 1.1 }, cp.at)); }));
  void campMen;
  const jailers = map.prisons.map((p, n) => { const door = toWorld(p.door); return (STREET.jailers[n] ?? []).map((kind, j, l) => post(kind, openNear({ x: door.x + (j - (l.length - 1) / 2) * 0.9, z: door.z + ((j % 2) - 0.5) * 0.9 }, door))); });
  // the patrols: round the district's streets, crossing to crossing (the outer ring, or the inner block by turns)
  const reach = (p: P, i: number) => { const f = map.flags[i]; const list = [...map.island.tiles.values()].filter((t) => !t.wall && !t.rampart && map.district(toWorld(t)) === i)
    .sort((x, y) => dist(toWorld(x), p) - dist(toWorld(y), p)); const t = list.slice(0, 6).find((o) => o === f || walk(map.island, o, (z) => z === f)); return t ? toWorld(t) : toWorld(f); };
  const last = STREET.districts.length - 1;
  const patrols = STREET.districts.flatMap((d, i) => d.patrols.map((kinds, n) => {
    const m = MID[i], ring = i === last ? [0, 1, 2, 3].map((j) => { const a = m + (j - 1.5) * 0.4, r = (j % 3 ? 26 : 16) * S; return { x: -Math.cos(a) * r, z: Math.sin(a) * r }; })
      : n % 2 ? [map.laneAt(i, 0, 14 * S), map.ringAt(0, m), map.laneAt(i, 1, 14 * S), map.laneAt(i, 1, 25 * S), map.ringAt(1, m + 0.15), map.laneAt(i, 0, 25 * S)]
        : [map.laneAt(i, 0, 25 * S), map.ringAt(1, m - 0.15), map.laneAt(i, 1, 25 * S), map.laneAt(i, 1, 34 * S), map.ringAt(2, m), map.laneAt(i, 0, 34 * S)];
    let route = ring.map((p) => reach(p, i));
    if (n % 2) route = route.reverse();
    const start = route[(n * 2) % route.length];
    const units = kinds.map((kind, j) => { const u = addUnitAt(b, 'enemy', kind, start.x + (j % 2) * 0.8, start.z + Math.floor(j / 2) * 0.8, STREET.foePower); u.tier = UNITS[kind].tier ?? 1; u.facing = facing; return u; });
    const at = ((n * 2) + 1) % route.length;
    for (const u of units) u.roam = { ...route[at], sight: STREET.patrolSight };
    return { units, route, at };
  }));
  const captain = post(STREET.captain, { x: sq.x - 1.2, z: sq.z - 1.2 }, STREET.captainPower);
  captain.captain = true;
  const nearestTo = (list: Tile[], p: P) => list.reduce((m, t) => (dist(toWorld(t), p) < dist(toWorld(m), p) ? t : m));
  b.street = {
    bars: map.barTiles.map((list, i) => {
      const k = Math.floor(i / 3), lane = i % 3, gate = lane ? STREET.gates[k].alleys[lane - 1] : STREET.gates[k].main;
      const w = toWorld(nearestTo(list, map.bars[i].at));
      return { x: w.x, z: w.z, hp: gate.hp, max: gate.hp, broken: false, lane, k };
    }),
    prisons: map.prisons.map((p) => ({ ...toWorld(p.door), held: 0, freed: false })),
    stores: map.stores.map((p) => ({ ...p.at, taken: false })),
    districts: map.flags.map((t, i) => ({ ...toWorld(t), ours: i === 0, held: 0, retake: 0 })),
    counter: null,
  };
  const people = legionPeople(army, () => 0);
  const front = map.barTiles.map((list, i) => [...new Set(list.flatMap((t) => neighbours(t).map((n) => map.island.tiles.get(key(n)))
    .filter((o): o is Tile => { if (!o || o.wall || o.rampart || o.barricade !== undefined) return false; const w = toWorld(o), bar = map.bars[i]; return (w.x - bar.at.x) * bar.dir.x + (w.z - bar.at.z) * bar.dir.z < 0; })))]);
  const c: StreetBattle = { battle: b, map, defenders, guards, front, wanted: new Map(), held: new Map(), seen: new WeakMap(), jailers, patrols, captain, freed: [],
    people, legionKinds: legionKindsOf(people), nextAlly: 1, nextCounter: Infinity, palaceAt: Infinity, legionThink: 0, garrison: new Map(), taken: 0, lost: 0, dead: new Map() };
  encounters.set(b, c);
  return c;
}

/** Where the coalition's men who are not holding a district go: the next district's banner once a way into it is open, or short of
 *  the broad street's barricade into it. */
function frontPoint(c: StreetBattle): P {
  const b = c.battle, st = b.street!, i = frontDistrict(b), k = i;
  if (k >= c.map.bars.length / 3) return st.districts[i];
  if (st.bars.some((x) => x.k === k && x.broken)) return st.districts[k + 1];
  const bar = c.map.bars[k * 3];
  return { x: bar.at.x - bar.dir.x * (BAND + 0.8), z: bar.at.z - bar.dir.z * (BAND + 0.8) }; // right up to it: they hack at it too (0.230.5)
}

/** One coalition fighter comes in at the gate end: to hold a district taken that wants men, else for the front. */
function arrive(c: StreetBattle) {
  const b = c.battle, kind = c.legionKinds[Math.floor(b.rand() * c.legionKinds.length)];
  // in at the gate while the army holds only the gate's quarter; after, up through the streets taken, out by the banner last taken
  const f = frontDistrict(b), cp = f > 0 ? b.street!.districts[f] : toWorld(c.map.camp), a = b.rand() * Math.PI * 2, r = f > 0 ? 3.6 + b.rand() * 3 : b.rand() * 1.5;
  const p = { x: cp.x + Math.cos(a) * r, z: cp.z + Math.sin(a) * r }, t = tileAt(b, p.x, p.z);
  if (!t || t.wall || t.rampart) return;
  const u = addUnitAt(b, 'ally', kind, p.x, p.z, STREET.legionPower * (CLASH.peoplePower[c.people] ?? 1));
  u.tier = UNITS[kind].tier ?? 1; u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null;
  u.facing = Math.atan2(-1, -1);
  const st = b.street!, want = st.districts.findIndex((d, i) => i > 0 && d.ours && [...c.garrison].filter(([g, j]) => j === i && living(g)).length < STREET.garrison);
  if (want > 0) c.garrison.set(u, want);
  u.roam = { ...(want > 0 ? st.districts[want] : frontPoint(c)), sight: STREET.sight };
  const d = STREET.mistWalk;
  if (f > 0) { u.rising = 0.6; b.events.push({ type: 'rise', id: u.id }); } // out of the streets behind
  else { u.walkIn = { x: p.x - d * Math.SQRT1_2, z: p.z + d * Math.SQRT1_2, t: d / 2.3 }; u.rising = u.walkIn.t; } // in from the gate, at the town's south west corner
}

/** The Crown comes back for a district: out of its houses at the spot made ready, for its banner. */
function counter(c: StreetBattle, i: number, from: P) {
  const b = c.battle, f = b.street!.districts[i];
  STREET.counters[i]?.forEach((kind, j) => {
    const p = { x: from.x + Math.cos(j * 1.7) * 0.8, z: from.z + Math.sin(j * 1.7) * 0.8 }, t = tileAt(b, p.x, p.z);
    const at = !t || t.wall || t.rampart ? from : p;
    const u = addUnitAt(b, 'enemy', kind, at.x, at.z, STREET.foePower);
    u.tier = UNITS[kind].tier ?? 1; u.facing = Math.atan2(f.x - at.x, f.z - at.z);
    u.rising = 0.6; b.events.push({ type: 'rise', id: u.id });
    u.roam = { x: f.x, z: f.z, sight: STREET.sight };
  });
}

/** Where in district i the Crown's men come out of the houses: an open spot off to the side, some way from the banner, with a way to it. */
function counterSpot(c: StreetBattle, i: number): P | null {
  const b = c.battle, f = c.map.flags[i], fw = toWorld(f), list = [...b.island.tiles.values()].filter((t) => {
    if (t.wall || t.rampart || c.map.district(toWorld(t)) !== i) return false;
    const r = dist(toWorld(t), fw);
    return r > 6 && r < 13;
  });
  for (let n = 0; n < 6 && list.length; n++) {
    const t = list.splice(Math.floor(b.rand() * list.length), 1)[0];
    if (walk(b.island, t, (o) => o === f)) return toWorld(t);
  }
  return null;
}

const barSwing = new WeakMap<Unit, number>(); // when each soldier at a barricade next swings at it (for the drawing)
/** A barricade gives way: its spots open, every walker plans again, its men come out. */
function breakBar(c: StreetBattle, i: number) {
  const b = c.battle, bar = b.street!.bars[i];
  bar.broken = true; bar.hp = 0;
  for (const t of c.map.barTiles[i]) { t.wall = false; delete t.barricade; }
  for (const u of b.units) u.route = null;
  b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: true });
  for (const u of c.defenders[i]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.foe = null; u.think = 0; }
  // whoever was held for want of a way goes on where they were sent
  for (const [u, p] of c.wanted) { if (living(u) && c.held.get(u) === u.post) u.post = p; c.seen.delete(u); }
  c.wanted.clear(); c.held.clear();
}

/** A prison opened: the coalition's captured fighters walk out, a 포로 squad on their own. */
function freePrison(c: StreetBattle, n: number) {
  const b = c.battle, st = b.street!.prisons[n], kinds = c.legionKinds.filter((k) => !UNITS[k].ranged);
  st.freed = true;
  const pm = toWorld(c.map.prisons[n].tile), ol = Math.hypot(st.x - pm.x, st.z - pm.z) || 1, ox = (st.x - pm.x) / ol, oz = (st.z - pm.z) / ol;
  // they join the army's own band (the squad most of it marches in), under the player's orders, and stay on after the fight
  const tally = new Map<number, number>(); for (const u of b.units) if (own(u)) tally.set(u.squad ?? 1, (tally.get(u.squad ?? 1) ?? 0) + 1);
  const squad = [...tally].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 1;
  for (let i = 0; i < STREET.prisoners; i++) {
    const kind = kinds[Math.floor(b.rand() * kinds.length)] ?? 'swordsman';
    const side = (i - (STREET.prisoners - 1) / 2) * 0.8, out = 1.3 + (i % 2) * 0.7; // out of the door onto the street, never through the walls
    const u = addUnitAt(b, 'ally', kind, st.x + ox * out - oz * side, st.z + oz * out + ox * side, 1);
    u.tier = UNITS[kind].tier ?? 1; u.squad = squad; u.post = null;
    u.walkIn = { x: st.x, z: st.z, t: 1.0 }; u.rising = 1.0;
    u.facing = Math.atan2(ox, oz);
    b.events.push({ type: 'rise', id: u.id });
    c.freed.push(u);
  }
}

/** Use instead of step() for this field. */
export function stepStreetBattle(c: StreetBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  const st = b.street!, last = st.districts.length - 1;
  const standing = st.bars.map((_, i) => i).filter((i) => !st.bars[i].broken);
  // an army man sent where no way leads yet is held at the nearest barricade he can reach, as near where he was sent as may be
  for (const u of b.units) {
    if (!own(u) || !u.post || u.rising > 0 || c.seen.get(u) === u.post) continue;
    c.seen.set(u, u.post);
    if (u.post === c.held.get(u)) continue;
    const goal = tileAt(b, u.post.x, u.post.z);
    if (!goal || goal === u.tile || (!goal.wall && walk(b.island, u.tile, (t) => t === goal))) continue;
    const p = u.post;
    const spots = standing.flatMap((i) => c.front[i]).sort((x, y) => dist(toWorld(x), p) - dist(toWorld(y), p));
    const reach = spots.find((t) => t === u.tile || walk(b.island, u.tile, (o) => o === t));
    if (!reach) continue;
    c.wanted.set(u, p); u.post = toWorld(reach); c.held.set(u, u.post); c.seen.set(u, u.post); u.route = null;
  }
  // each standing barricade, hacked at by every army man close to it (not the coalition)
  for (const i of standing) {
    const bar = st.bars[i], tiles = c.map.barTiles[i].map(toWorld);
    const { took, at: hackers } = strikeWorks(b, b.units.filter((u) => own(u) || u.legion), tiles,
      { deep: 1.5, near: STREET.hackReach + 0.6, shot: 5, dmg: (u, ranged) => (ranged ? STREET.hackRanged : STREET.hack) * UNITS[u.kind].cooldown * (u.legion ? STREET.legionHack : 1) }, dt);
    // the men behind it do not stand by: the melee jab over it at whoever hacks within their reach (shooters shoot as ever)
    for (const d of c.defenders[i]) {
      if (!living(d) || !d.guard || UNITS[d.kind].ranged || d.rising > 0) continue;
      const near = hackers.filter((u) => living(u) && dist(u, d) <= STREET.jabReach).sort((p, q) => dist(p, d) - dist(q, d))[0];
      if (!near) continue;
      if (b.t < (barSwing.get(d) ?? 0)) continue;
      barSwing.set(d, b.t + UNITS[d.kind].cooldown * (0.9 + b.rand() * 0.3));
      d.facing = Math.atan2(near.x - d.x, near.z - d.z);
      b.events.push({ type: 'bar', by: d.id, x: near.x, z: near.z });
      hurt(b, near, d.power * UNITS[d.kind].dmg * STREET.jab, d, false);
    }
    if (took > 0) {
      const before = bar.hp;
      bar.hp = Math.max(0, bar.hp - took);
      if (Math.floor(before / 8) !== Math.floor(bar.hp / 8)) b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: false });
      if (bar.hp <= 0) breakBar(c, i);
    }
  }
  // the districts' banners: the next one taken by the army standing at it alone; the one last taken, won back by the Crown the same way
  const frontBefore = frontDistrict(b);
  const inRing = (d: P, who: (u: Unit) => boolean) => b.units.filter((u) => who(u) && u.rising <= 0 && dist(u, d) <= STREET.flagR).length;
  for (let i = 1; i <= last; i++) {
    const d = st.districts[i];
    const ours = inRing(d, (u) => own(u)), helpers = inRing(d, (u) => !!u.legion && living(u)), foes = inRing(d, (u) => u.side === 'enemy' && living(u));
    if (!d.ours) {
      if (i !== frontBefore + 1 || (i === last && living(c.captain))) { d.held = Math.max(0, d.held - dt * 2); continue; }
      if (ours > 0 && foes === 0) d.held += dt * (ours >= STREET.captureMany ? STREET.captureFast : 1);
      else if (foes > 0 && ours === 0) d.held = Math.max(0, d.held - dt * 2);
      if (d.held >= (i === last ? STREET.finalCapture : STREET.capture)) {
        d.ours = true; d.held = 0; d.retake = 0; c.taken++;
        b.events.push({ type: 'gate', x: d.x, z: d.z, broken: true });
        for (const u of c.guards[i]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.roam = { x: d.x, z: d.z, sight: STREET.sight }; } // they fight on where they stood, not back to the next banner
      }
    } else if (i === frontBefore) {
      if (foes > 0 && ours + helpers === 0) d.retake += dt; else d.retake = Math.max(0, d.retake - dt * 2);
      if (d.retake >= STREET.retake) {
        d.ours = false; d.held = 0; d.retake = 0; c.lost++;
        for (const [g, j] of c.garrison) if (j === i) { c.garrison.delete(g); if (living(g) && g.roam) { g.roam.x = st.districts[i - 1].x; g.roam.z = st.districts[i - 1].z; } }
      }
    }
  }
  const front = frontDistrict(b);
  if (st.districts[last].ours) { b.flag!.held = STREET.finalCapture; b.phase = 'over'; b.won = true; b.events.push({ type: 'end', won: true }); return; }
  b.flag!.held = st.districts[last].held;
  // the Crown's counterattacks on the district last taken: made ready (and shown) a little before they come
  if (front !== frontBefore) { st.counter = null; c.nextCounter = front >= 1 ? b.t + STREET.counterFirst : Infinity; }
  if (front >= 1 && front < last) {
    if (!st.counter && b.t >= c.nextCounter - STREET.counterWarn) {
      const p = counterSpot(c, front);
      if (p) st.counter = { at: c.nextCounter, district: front, ...p }; else c.nextCounter = b.t + STREET.counterEvery;
    }
    if (st.counter && b.t >= st.counter.at) { counter(c, st.counter.district, st.counter); st.counter = null; c.nextCounter = b.t + STREET.counterEvery; }
  }
  // the coalition comes in at the gate; those holding a district stay at its banner while it is theirs, the rest go for the front
  while (b.t >= c.nextAlly) {
    c.nextAlly += STREET.allyEvery * (0.5 + b.rand());
    if (b.units.filter((u) => u.legion && living(u)).length < STREET.allyCap) arrive(c);
  }
  const fp = frontPoint(c);
  for (const u of b.units) if (u.legion && living(u) && u.roam) {
    const j = c.garrison.get(u), p = j !== undefined && st.districts[j].ours ? st.districts[j] : fp;
    if (j !== undefined && !st.districts[j].ours) c.garrison.delete(u);
    u.roam.x = p.x; u.roam.z = p.z;
  }
  if (b.t >= c.legionThink) {
    c.legionThink = b.t + 1;
    for (const u of b.units) {
      if (!u.legion || !living(u) || !u.roam || u.rising > 0) continue;
      const to = u.roam;
      if (dist(u, to) < 1.5 || (u.march && u.post && dist(u.post, to) < 0.5) || !tileAt(b, to.x, to.z)) continue; // there, or on its way
      order(b, [u.id], { x: to.x, z: to.z }, false, true); // an attack-move: whoever of the Crown is met on the way is fought
    }
  }
  // each prison: its jailers down and an army man at its door, long enough
  st.prisons.forEach((p, n) => {
    if (p.freed) return;
    const at = b.units.some((u) => own(u) && u.rising <= 0 && dist(u, p) <= 1.8), guarded = c.jailers[n].some(living);
    p.held = at && !guarded ? p.held + dt : Math.max(0, p.held - dt);
    if (p.held >= STREET.freeTime) freePrison(c, n);
  });
  // the stores: the first of the army to reach one is joined there by a band of the coalition, for the front
  for (const s of st.stores) {
    if (s.taken || !b.units.some((u) => own(u) && u.rising <= 0 && dist(u, s) <= 2.2)) continue;
    s.taken = true;
    for (let j = 0; j < STREET.storeBand; j++) {
      const kind = c.legionKinds[Math.floor(b.rand() * c.legionKinds.length)], a = j * 2.1, p = { x: s.x + Math.cos(a) * 0.7, z: s.z + Math.sin(a) * 0.7 }, t = tileAt(b, p.x, p.z);
      const at = !t || t.wall || t.rampart ? s : p;
      const u = addUnitAt(b, 'ally', kind, at.x, at.z, STREET.legionPower * (CLASH.peoplePower[c.people] ?? 1));
      u.tier = UNITS[kind].tier ?? 1; u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null;
      u.roam = { ...frontPoint(c), sight: STREET.sight }; u.rising = 0.6; b.events.push({ type: 'rise', id: u.id });
    }
  }
  // the patrols: on to the next corner once the first of them still walking is there (one fighting holds the rest only while it fights)
  for (const pa of c.patrols) {
    const men = pa.units.filter(living); if (!men.length) continue;
    const goal = pa.route[pa.at];
    if (men.some((u) => dist(u, goal) < 1.8)) { pa.at = (pa.at + 1) % pa.route.length; }
    const next = pa.route[pa.at];
    men.forEach((u, j) => { if (u.roam) { u.roam.x = next.x + (j % 2) * 0.7; u.roam.z = next.z + Math.floor(j / 2) * 0.7; } });
  }
  // the palace square: its guard and captain go for whoever of the army comes into it
  // the palace square: once the army is in it, the first half of its guard comes on; the rest with the captain when the first is all
  // but down, or after a while
  if (c.palaceAt === Infinity && b.units.some((o) => own(o) && c.map.district(o) === last)) c.palaceAt = b.t;
  if (c.palaceAt < Infinity) {
    const g = c.guards[last], half = Math.ceil(g.length / 2), first = g.slice(0, half), second = [...g.slice(half), c.captain];
    const go = (list: Unit[]) => { for (const u of list) if (living(u) && u.guard) { u.guard = false; u.home = undefined; u.guardRole = undefined; } };
    go(first);
    if (first.filter(living).length <= 1 || b.t - c.palaceAt >= STREET.palaceSecond) go(second);
  }
  if (!b.units.some(own)) { b.phase = 'over'; b.won = false; b.events.push({ type: 'end', won: false }); }
  for (const u of b.units) if (u.fallen && (u.side === 'enemy' || u.legion) && !c.dead.has(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > STREET.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) { c.dead.delete(u); c.garrison.delete(u); } }
  }
}

/** The freed who lived: they join the army as soldiers after the fight (room allowing). */
export function freedSoldiers(c: StreetBattle, nextId: () => number): Soldier[] {
  return c.freed.filter(living).map((u) => ({ id: nextId(), kind: u.kind, tier: UNITS[u.kind].tier ?? 1, xp: 0, squad: 1 }));
}
