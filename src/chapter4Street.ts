// 4장 4번 노드 · 시가전 (구역 점령전): through the broken gate into the old capital, taken district by district. Four districts
// run up the town: the square inside the gate (the army's from the start), the market street, the nobles' street (the prison beside
// it) and the palace square. A line of houses closes each district off from the next but for three ways through: the broad street,
// a stout barricade across it and many behind it, and an alley at either side, weaker barricades and fewer men, out onto the side
// streets that run up the town between the house blocks and its outer rows. Only the army's own can hack a barricade down. The
// Crown's patrols walk the side streets of the districts it holds; three prisons hold the coalition's captured. A district is taken by standing at its banner with no one of the Crown there, long
// enough; then the coalition comes up into it and leaves some of its men to hold it. The Crown does not let go: now and then it
// comes out of the houses of the district last taken for its banner, and stood on long enough with no one to stop it, the banner
// is the Crown's again. The palace square's banner is taken once its captain is down: won.
import { addUnitAt, PRISON_SQUAD, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army, type Soldier } from './army.ts';
import { CLASH, STREET, UNITS, type UnitKind } from './data.ts';
import { key, neighbours, rng, toWorld } from './hex.ts';
import { walk, type Island, type Tile } from './island.ts';
import { LEGION_SQUAD, legionKindsOf, legionPeople } from './chapter4Clash.ts';

type P = { x: number; z: number };
// the same field as the ridge and the valley (outline, the way along it), so the view's mist and camera serve all three
const A = { x: -41, z: 14 }, B = { x: 41, z: -14 };
const W = 17, H = 9.4;
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x };
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;
const BAND = 1.6; // half a barricade's thickness along the way: no step from one side to the other misses it
const LINE = 2.3; // half the thickness of the line of houses between two districts
const MAIN = 1.8, ALLEY = 8.5, ALLEY_W = 1.7; // the broad street's half width through a line; the alley, this far across, this half wide
const BLOCK = [3.4, 6.6], BLOCK_S = [3.5, 8.5]; // the house blocks round a district's square: across, and along from its middle
const OUTER = [10.6, 14.5]; // the outer rows of houses along the town's sides
const HOUSE_LEN = 6.5;
export const LANES = [0, ALLEY, -ALLEY]; // each line's ways through: the broad street, the alley on the one side, on the other
// the prisons: district, the far block (from the gate) or the near, the side (1: across > 0)
const PRISONS = [{ i: 1, far: true, side: 0 }, { i: 2, far: false, side: 1 }, { i: 2, far: true, side: 0 }];

export interface Chapter4Street {
  island: Island; camp: Tile; square: Tile; // the army's start, the palace square's banner
  street: (s: number) => number; // the town's middle line: how far across from the field's line, this far along
  at: (s: number, d?: number) => P;
  centres: number[]; // how far along each district's middle (its banner) is
  lines: number[]; // how far along each line of houses between two districts runs
  flags: Tile[]; // each district's banner
  barTiles: Tile[][]; // per barricade: index line * 3 + lane (LANES)
  prisons: { tile: Tile; door: Tile; district: number; spots: Tile[] }[];
  district: (p: P) => number; // which district a point is in
  palace: P; length: number;
}

export function makeChapter4Street(seed = 617): Chapter4Street {
  const random = rng(seed), wob = rng(seed * 3 + 7), ph = [0, 0, 0].map(() => wob() * Math.PI * 2);
  const street = (s: number) => 0.5 * Math.sin(s * 0.05 + ph[0]);
  const centres = STREET.districts.map((d) => d.s * LEN), lines = centres.slice(1).map((c, i) => (c + centres[i]) / 2);
  const last = centres.length - 1;
  const districtOf = (s: number) => lines.filter((l) => s >= l).length;
  const tiles = new Map<string, Tile>();
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    if ((c / W) ** 4 + (r / H) ** 4 > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), dd = across(p) - street(s), d = Math.abs(dd), side = dd > 0 ? 1 : 0;
    const t: Tile = { q, r, h: 0, ramp: -1, coast: false, continental: true, tree: false, wall: false };
    const k = lines.findIndex((l) => Math.abs(s - l) < LINE), i = districtOf(s), off = s - centres[i];
    let house: number | undefined;
    if (k >= 0) { if (d >= MAIN && Math.abs(d - ALLEY) >= ALLEY_W) house = 300 + k * 10 + (dd < -ALLEY ? 0 : dd < 0 ? 1 : dd < ALLEY ? 2 : 3); }
    else if (d >= OUTER[0] && d < OUTER[1] && s > 3) house = 600 + side * 100 + Math.floor(s / HOUSE_LEN);
    else if (i < last && d >= BLOCK[0] && d < BLOCK[1] && Math.abs(off) >= BLOCK_S[0] && Math.abs(off) < BLOCK_S[1] && (i > 0 || off > 0)) house = 500 + i * 10 + (off > 0 ? 2 : 0) + side;
    if (house !== undefined) { t.wall = true; t.house = house; }
    else if (d < 1.3 || s > centres[last] - 6 || (k >= 0 && Math.abs(d - ALLEY) < ALLEY_W) || Math.abs(off) < 2.2 && d < BLOCK[0]
      || (s > 3 && Math.abs(d - ALLEY) < 1.0) || (i > 0 && Math.abs(off) < 1.0 && d < OUTER[0])) { t.road = true; t.trail = 'paved'; } // the side streets, and a lane across each district
    else if (random() < 0.03) t.rock = true;
    tiles.set(key({ q, r }), t);
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const S = (t: Tile) => along(toWorld(t)), X = (t: Tile) => across(toWorld(t)) - street(S(t));
  const at = (s: number, d = 0) => ({ x: A.x + U.x * s + N.x * (street(s) + d), z: A.z + U.z * s + N.z * (street(s) + d) });
  const all = [...tiles.values()];
  const near = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => (near(toWorld(t), p) < near(toWorld(m), p) ? t : m));
  // the barricades: across each line's two ways through, every open spot in a band (the houses hold the rest of the line)
  const barTiles: Tile[][] = [];
  lines.forEach((l, k) => LANES.forEach((dc, lane) => {
    const band = all.filter((t) => Math.abs(S(t) - l) < BAND && t.house === undefined && Math.abs(X(t) - dc) < (lane ? ALLEY_W : MAIN) + 0.8);
    for (const t of band) { t.wall = true; t.barricade = k * 2 + lane; delete t.rock; }
    barTiles[k * 3 + lane] = band;
  }));
  const houseTiles = (id: number) => all.filter((t) => t.house === id);
  // the prisons: house blocks raised, each its door on its district's square
  const pr = PRISONS.map(({ i, far, side }) => {
    const spots = houseTiles(500 + i * 10 + (far ? 2 : 0) + side), sg = far ? 1 : -1;
    const pc = centres[i] + sg * (BLOCK_S[0] + BLOCK_S[1]) / 2, pd = (side ? 1 : -1) * (BLOCK[0] + BLOCK[1]) / 2;
    for (const t of spots) { t.wall = false; delete t.house; t.h = 2; t.continental = false; t.rampart = true; t.tower = true; }
    return { i, sg, pc, pd, spots, tile: nearestOf(spots, at(pc, pd)) };
  });
  const ground = all.filter((t) => !t.rampart && !t.wall);
  const prisons = pr.map((p) => ({ tile: p.tile, district: p.i, spots: p.spots,
    door: nearestOf(ground.filter((t) => Math.abs(X(t)) < BLOCK[0] && (S(t) - centres[p.i]) * p.sg > 1 && Math.sign(X(t)) === Math.sign(p.pd)), at(p.pc - p.sg, p.pd * 0.45)) }));
  const flags = centres.map((c) => nearestOf(ground, at(c, 0)));
  const camp = nearestOf(ground, at(4)), square = flags[last];
  for (const t of [camp, ...prisons.map((p) => p.door), ...flags]) delete t.rock;
  const palace = at(LEN + 5.5);
  // each house's middle and size, for the view
  const ids = [...new Set(all.flatMap((t) => (t.house !== undefined ? [t.house] : [])))];
  const houses = ids.map((id) => {
    const l = houseTiles(id), ss = l.map(S), xs = l.map(X), sm = (Math.min(...ss) + Math.max(...ss)) / 2, xm = (Math.min(...xs) + Math.max(...xs)) / 2;
    return { ...at(sm, xm), id, len: Math.max(...ss) - Math.min(...ss) + 2.2, dep: Math.max(...xs) - Math.min(...xs) + 2.0 };
  });
  const island: Island = { seed, street: true, continental: true, relief: 1.9, field: 'plain', tiles, camp, graves: [square], axis: U, gate: palace, houses };
  return { island, camp, square, street, at, centres, lines, flags, barTiles, prisons, palace, length: LEN,
    district: (p: P) => districtOf(along(p)) };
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
  garrison: Map<Unit, number>; // the coalition men left to hold a district
  taken: number; lost: number; // districts taken and lost back, for the record
  dead: Map<Unit, number>;
}
const encounters = new WeakMap<Battle, StreetBattle>();
export const streetFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && !u.prisoner && living(u);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

/** Everything the Crown holds the town with at the start (for the prep screen and the record; the counterattacks after come besides). */
export function streetHost() {
  const kinds: UnitKind[] = [...STREET.gates.flatMap((g) => [g.main, ...g.alleys].flatMap((x) => x.defenders)), ...STREET.districts.flatMap((d) => [...d.guard, ...d.patrols.flat()]),
    ...STREET.jailers.flat(), STREET.captain];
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
  const facing = Math.atan2(-U.x, -U.z);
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
    const dc = LANES[lane];
    defenders[k * 3 + lane] = gate.defenders.map((kind, j, list) => {
      const row = Math.floor(j / 3), n = Math.min(3, list.length - row * 3), side = (j % 3) - (n - 1) / 2;
      return post(kind, openNear(map.at(map.lines[k] + BAND + 1.8 + row * 1.2, dc + side * 1.1), sq));
    });
  }));
  // round each district's banner its guard
  const guards = STREET.districts.map((d, i) => d.guard.map((kind, j, l) => {
    const f = toWorld(map.flags[i]), a = (j / Math.max(1, l.length)) * Math.PI * 2, r = i === STREET.districts.length - 1 ? 2.2 : 1.6;
    return post(kind, openNear({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r }, f));
  }));
  const jailers = map.prisons.map((p, n) => { const door = toWorld(p.door); return (STREET.jailers[n] ?? []).map((kind, j, l) => post(kind, openNear({ x: door.x + U.x * (j - (l.length - 1) / 2), z: door.z + U.z * (j - (l.length - 1) / 2) }, door))); });
  // the patrols: round the district's side streets, the two ends of each and the lane across between them
  const reach = (p: P, i: number) => { const f = map.flags[i]; const list = [...map.island.tiles.values()].filter((t) => !t.wall && !t.rampart && map.district(toWorld(t)) === i)
    .sort((x, y) => dist(toWorld(x), p) - dist(toWorld(y), p)); const t = list.slice(0, 6).find((o) => o === f || walk(map.island, o, (z) => z === f)); return t ? toWorld(t) : toWorld(f); };
  const patrols = STREET.districts.flatMap((d, i) => d.patrols.map((kinds, n) => {
    const c = map.centres[i], e = i === STREET.districts.length - 1 ? 6 : 7.5, w = i === STREET.districts.length - 1 ? 6 : ALLEY;
    let route = [map.at(c - e, w), map.at(c + e, w), map.at(c + e, -w), map.at(c - e, -w)].map((p) => reach(p, i));
    if (n % 2) route = route.reverse();
    const start = route[(n * 2) % route.length];
    const units = kinds.map((kind, j) => { const u = addUnitAt(b, 'enemy', kind, start.x + (j % 2) * 0.8, start.z + Math.floor(j / 2) * 0.8, STREET.foePower); u.tier = UNITS[kind].tier ?? 1; u.facing = facing; return u; });
    const at = ((n * 2) + 1) % route.length;
    for (const u of units) u.roam = { ...route[at], sight: STREET.patrolSight };
    return { units, route, at };
  }));
  const captain = post(STREET.captain, { x: sq.x + U.x * 1.2, z: sq.z + U.z * 1.2 }, STREET.captainPower);
  captain.captain = true;
  const nearestTo = (list: Tile[], p: P) => list.reduce((m, t) => (dist(toWorld(t), p) < dist(toWorld(m), p) ? t : m));
  b.street = {
    bars: map.barTiles.map((list, i) => {
      const k = Math.floor(i / 3), lane = i % 3, gate = lane ? STREET.gates[k].alleys[lane - 1] : STREET.gates[k].main;
      const w = toWorld(nearestTo(list, map.at(map.lines[k], LANES[lane])));
      return { x: w.x, z: w.z, hp: gate.hp, max: gate.hp, broken: false, lane, k };
    }),
    prisons: map.prisons.map((p) => ({ ...toWorld(p.door), held: 0, freed: false })),
    districts: map.flags.map((t, i) => ({ ...toWorld(t), ours: i === 0, held: 0, retake: 0 })),
    counter: null,
  };
  const people = legionPeople(army, () => 0);
  const front = map.barTiles.map((list, i) => [...new Set(list.flatMap((t) => neighbours(t).map((n) => map.island.tiles.get(key(n)))
    .filter((o): o is Tile => !!o && !o.wall && !o.rampart && o.barricade === undefined && along(toWorld(o)) < map.lines[Math.floor(i / 3)])))]);
  const c: StreetBattle = { battle: b, map, defenders, guards, front, wanted: new Map(), held: new Map(), seen: new WeakMap(), jailers, patrols, captain, freed: [],
    people, legionKinds: legionKindsOf(people), nextAlly: 1, nextCounter: Infinity, garrison: new Map(), taken: 0, lost: 0, dead: new Map() };
  encounters.set(b, c);
  return c;
}

/** Where the coalition's men who are not holding a district go: the next district's banner once a way into it is open, or short of
 *  the broad street's barricade into it. */
function frontPoint(c: StreetBattle): P {
  const b = c.battle, st = b.street!, i = frontDistrict(b), k = i;
  if (k >= c.map.lines.length) return st.districts[i];
  if (st.bars.some((x) => x.k === k && x.broken)) return st.districts[k + 1];
  return c.map.at(c.map.lines[k] - BAND - 2.5, 0);
}

/** One coalition fighter comes in at the gate end: to hold a district taken that wants men, else for the front. */
function arrive(c: StreetBattle) {
  const b = c.battle, kind = c.legionKinds[Math.floor(b.rand() * c.legionKinds.length)];
  const p = c.map.at(3 + b.rand() * 2, (b.rand() - 0.5) * 2), t = tileAt(b, p.x, p.z);
  if (!t || t.wall || t.rampart) return;
  const u = addUnitAt(b, 'ally', kind, p.x, p.z, STREET.legionPower * (CLASH.peoplePower[c.people] ?? 1));
  u.tier = UNITS[kind].tier ?? 1; u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null;
  u.facing = Math.atan2(U.x, U.z);
  const st = b.street!, want = st.districts.findIndex((d, i) => i > 0 && d.ours && [...c.garrison].filter(([g, j]) => j === i && living(g)).length < STREET.garrison);
  if (want > 0) c.garrison.set(u, want);
  u.roam = { ...(want > 0 ? st.districts[want] : frontPoint(c)), sight: STREET.sight };
  const d = STREET.mistWalk;
  u.walkIn = { x: p.x - U.x * d, z: p.z - U.z * d, t: d / 2.3 }; u.rising = u.walkIn.t;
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
    const w = toWorld(t), d = Math.abs(across(w) - c.map.street(along(w))), r = dist(w, fw);
    return d > BLOCK[1] && d < OUTER[0] && r > 5 && r < 11;
  });
  for (let n = 0; n < 6 && list.length; n++) {
    const t = list.splice(Math.floor(b.rand() * list.length), 1)[0];
    if (walk(b.island, t, (o) => o === f)) return toWorld(t);
  }
  return null;
}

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
  const pm = toWorld(c.map.prisons[n].tile);
  for (let i = 0; i < STREET.prisoners; i++) {
    const kind = kinds[Math.floor(b.rand() * kinds.length)] ?? 'swordsman';
    const a = i * 2.4, r = 0.3 + 0.25 * Math.sqrt(i);
    const u = addUnitAt(b, 'ally', kind, st.x + Math.cos(a) * r, st.z + Math.sin(a) * r, 1);
    u.tier = UNITS[kind].tier ?? 1; u.prisoner = true; u.squad = PRISON_SQUAD; u.form = 'square'; u.post = null;
    u.walkIn = { x: pm.x, z: pm.z, t: 1.2 }; u.rising = 1.2;
    u.facing = Math.atan2(st.x - pm.x, st.z - pm.z);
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
    let blows = 0;
    for (const u of b.units) {
      if (!(own(u) || (u.prisoner && living(u))) || u.rising > 0) continue;
      if (Math.abs(along(u) - c.map.lines[bar.k]) > BAND + 3.5) continue;
      if (tiles.some((p) => dist(p, u) <= STREET.hackReach) || c.front[i].includes(u.tile)) blows += UNITS[u.kind].ranged ? STREET.hackRanged : STREET.hack;
    }
    if (blows > 0) {
      const before = bar.hp;
      bar.hp = Math.max(0, bar.hp - blows * dt);
      if (Math.floor(before / 8) !== Math.floor(bar.hp / 8)) b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: false });
      if (bar.hp <= 0) breakBar(c, i);
    }
  }
  // the districts' banners: the next one taken by the army standing at it alone; the one last taken, won back by the Crown the same way
  const frontBefore = frontDistrict(b);
  const inRing = (d: P, who: (u: Unit) => boolean) => b.units.filter((u) => who(u) && u.rising <= 0 && dist(u, d) <= STREET.flagR).length;
  for (let i = 1; i <= last; i++) {
    const d = st.districts[i];
    const ours = inRing(d, (u) => own(u) || (!!u.prisoner && living(u))), helpers = inRing(d, (u) => !!u.legion && living(u)), foes = inRing(d, (u) => u.side === 'enemy' && living(u));
    if (!d.ours) {
      if (i !== frontBefore + 1 || (i === last && living(c.captain))) { d.held = Math.max(0, d.held - dt * 2); continue; }
      if (ours > 0 && foes === 0) d.held += dt * (ours >= STREET.captureMany ? STREET.captureFast : 1);
      else if (foes > 0 && ours === 0) d.held = Math.max(0, d.held - dt * 2);
      if (d.held >= (i === last ? STREET.finalCapture : STREET.capture)) {
        d.ours = true; d.held = 0; d.retake = 0; c.taken++;
        b.events.push({ type: 'gate', x: d.x, z: d.z, broken: true });
        for (const u of c.guards[i]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; if (i < last) u.roam = { ...st.districts[i + 1], sight: STREET.sight }; }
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
  // each prison: its jailers down and an army man at its door, long enough
  st.prisons.forEach((p, n) => {
    if (p.freed) return;
    const at = b.units.some((u) => own(u) && u.rising <= 0 && dist(u, p) <= 1.8), guarded = c.jailers[n].some(living);
    p.held = at && !guarded ? p.held + dt : Math.max(0, p.held - dt);
    if (p.held >= STREET.freeTime) freePrison(c, n);
  });
  // the patrols: on to the next corner once the first of them still walking is there (one fighting holds the rest only while it fights)
  for (const pa of c.patrols) {
    const men = pa.units.filter(living); if (!men.length) continue;
    const goal = pa.route[pa.at];
    if (men.some((u) => dist(u, goal) < 1.8)) { pa.at = (pa.at + 1) % pa.route.length; }
    const next = pa.route[pa.at];
    men.forEach((u, j) => { if (u.roam) { u.roam.x = next.x + (j % 2) * 0.7; u.roam.z = next.z + Math.floor(j / 2) * 0.7; } });
  }
  // the palace square: its guard and captain go for whoever of the army comes into it
  if (b.units.some((o) => own(o) && c.map.district(o) === last)) for (const u of [c.captain, ...c.guards[last]]) if (living(u) && u.guard) { u.guard = false; u.home = undefined; u.guardRole = undefined; }
  if (!b.units.some(own)) { b.phase = 'over'; b.won = false; b.events.push({ type: 'end', won: false }); }
  for (const u of b.units) if (u.fallen && (u.side === 'enemy' || u.legion) && !c.dead.has(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > STREET.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) { c.dead.delete(u); c.garrison.delete(u); } }
  }
}

/** The freed who lived, as 포로 for the army's 포로 부대 (room allowing). */
export function freedSoldiers(c: StreetBattle, nextId: () => number): Soldier[] {
  return c.freed.filter(living).map((u) => ({ id: nextId(), kind: u.kind, tier: UNITS[u.kind].tier ?? 1, xp: 0, squad: 1 }));
}
