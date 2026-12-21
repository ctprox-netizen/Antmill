// 4장 4번 노드 · 시가전 (3라인 진격전): through the broken gate into the old capital. Two rows of houses split the town into
// three lanes up to the palace square: on the left the shooting lane (crossbowmen behind its barricades and up on the houses), in
// the middle the front lane (heavy foot, the stoutest barricades), on the right the riders' lane (lancers, the prison beside it).
// Each lane has two barricades; a couple of alleys through the rows let the army slip from one lane to the next. The coalition
// comes up every lane on its own and holds what it can, but it cannot break a barricade: only the army's own can hack one down,
// so the army picks the lane its men suit. The Crown pushes down every lane now and then. One lane through is enough to reach the
// square; each further lane broken draws some of the square's guard out to meet it. The captain down and the banner stood on: won.
import { addUnitAt, PRISON_SQUAD, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army, type Soldier } from './army.ts';
import { CLASH, STREET, UNITS, type UnitKind } from './data.ts';
import { DIRS, key, neighbours, rng, toWorld } from './hex.ts';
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
const ROW = [4.0, 7.0]; // the house rows between the lanes: this far across either side of the middle
const START = 8; // the gate end, open across, before the rows begin
const HOUSE_LEN = 6.5; // a row is cut into houses about this long

export interface Chapter4Street {
  island: Island; camp: Tile; square: Tile; // the army's start, the banner in the palace square
  street: (s: number) => number; // the town's middle line: how far across from the field's line, this far along
  bars: number[]; // how far along the barricades stand (the same in every lane)
  barTiles: Tile[][]; // per barricade, lane by lane: index lane * 2 + k
  roofs: Tile[][]; // the rooftop posts over the shooting lane, before each of its barricades
  ladders: Tile[];
  prison: Tile; prisonDoor: Tile;
  alleys: number[]; // how far along the alleys through the rows run
  laneOf: (p: P) => number; // which lane a point is in (0 left, 1 middle, 2 right)
  squareFrom: number;
  palace: P; length: number;
}

export function makeChapter4Street(seed = 617): Chapter4Street {
  const random = rng(seed), wob = rng(seed * 3 + 7), ph = [0, 0, 0].map(() => wob() * Math.PI * 2);
  const street = (s: number) => 0.5 * Math.sin(s * 0.05 + ph[0]);
  const bars = STREET.bars.map((f) => f * LEN), squareFrom = 0.8 * LEN;
  const alleys = [0.2 * LEN, (bars[0] + bars[1]) / 2]; // one short of the first barricades, one between
  const mid = (ROW[0] + ROW[1]) / 2;
  const laneOfD = (d: number) => (d < -mid ? 0 : d > mid ? 2 : 1);
  // the rows are cut into houses between the alleys and the barricades' lines (no house straddles one), each piece evenly
  const cuts = [START, ...alleys, ...bars, squareFrom].sort((a, b) => a - b);
  const houseIdx = (s: number) => { const i = cuts.findIndex((c, j) => s >= c && s < cuts[j + 1]); if (i < 0) return 0; const n = Math.max(1, Math.round((cuts[i + 1] - cuts[i]) / HOUSE_LEN)); return i * 10 + Math.min(n - 1, Math.floor(((s - cuts[i]) / (cuts[i + 1] - cuts[i])) * n)) + 1; };
  const tiles = new Map<string, Tile>();
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    if ((c / W) ** 4 + (r / H) ** 4 > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), dd = across(p) - street(s), d = Math.abs(dd);
    const row = s > START && s < squareFrom && d > ROW[0] && d < ROW[1] && !alleys.some((a) => Math.abs(s - a) < 1.4);
    const t: Tile = { q, r, h: 0, ramp: -1, coast: false, continental: true, tree: false, wall: false };
    if (row) { t.wall = true; t.house = (dd > 0 ? 100 : 0) + houseIdx(s); }
    else if (s < START || s > squareFrom || STREET.lanes.some((l) => Math.abs(dd - l.d) < 1.3) || alleys.some((a) => Math.abs(s - a) < 1.3)) { t.road = true; t.trail = 'paved'; }
    else if (random() < 0.05) t.tree = true;
    else if (random() < 0.03) t.rock = true;
    tiles.set(key({ q, r }), t);
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const S = (t: Tile) => along(toWorld(t)), X = (t: Tile) => across(toWorld(t)) - street(S(t));
  const at = (s: number, d = 0) => ({ x: A.x + U.x * s + N.x * (street(s) + d), z: A.z + U.z * s + N.z * (street(s) + d) });
  const all = [...tiles.values()];
  const near = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => (near(toWorld(t), p) < near(toWorld(m), p) ? t : m));
  // the barricades: in each lane, every open spot in a band across it (the rows hold the rest of the line)
  const barTiles: Tile[][] = [];
  STREET.lanes.forEach((_, lane) => bars.forEach((b, k) => {
    const band = all.filter((t) => Math.abs(S(t) - b) < BAND && t.house === undefined && laneOfD(X(t)) === lane);
    for (const t of band) { t.wall = true; t.barricade = lane * 2 + k; t.tree = false; delete t.rock; }
    barTiles[lane * 2 + k] = band;
  }));
  const houseTiles = (id: number) => all.filter((t) => t.house === id);
  const raise = (id: number, h: number) => { for (const t of houseTiles(id)) { t.wall = false; delete t.house; t.h = h; t.continental = false; t.rampart = true; if (h === 2) t.tower = true; } };
  const houseAt = (s: number, side: number) => { const id = (side > 0 ? 100 : 0) + houseIdx(s); return houseTiles(id).length ? id : null; };
  // the prison: a house of the right-hand row between the first barricade and the second, taller, its door on the riders' lane
  const pm = (bars[0] + bars[1]) / 2;
  const prId = houseAt(pm + 3.5, 1) ?? houseAt(pm - 3.5, 1) ?? houseAt(pm + 7, 1)!;
  const prTiles = houseTiles(prId), prison = nearestOf(prTiles, at(pm, mid));
  raise(prId, 2);
  const prisonDoor = nearestOf(all.filter((t) => !t.wall && !t.rampart && !t.tree && X(t) > ROW[1] - 0.3 && S(t) > bars[0] + BAND && S(t) < bars[1] - BAND), toWorld(prison));
  // the shooting lane's watch houses: the left row's house just short of each barricade, flat-roofed, crossbowmen on top, a ladder
  // up from the left lane
  const roofs: Tile[][] = [], ladders: Tile[] = [];
  bars.forEach((b, k) => {
    const id = houseAt(b - 2, -1);
    if (id === null) { roofs.push([]); return; }
    const list = houseTiles(id).sort((p, q) => S(q) - S(p));
    raise(id, 1);
    const pick: Tile[] = [];
    for (const t of list) if (pick.length < STREET.lanes[0].roofs[k] && !pick.some((o) => near(toWorld(o), toWorld(t)) < 2)) pick.push(t);
    roofs.push(pick);
    const side = (t: Tile) => DIRS.findIndex((d) => list.includes(tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))!));
    const foot = all.filter((t) => !t.rampart && !t.wall && !t.tree && X(t) < -ROW[1] + 0.3 && S(t) < b - BAND && side(t) >= 0).sort((p, q) => S(p) - S(q))[0];
    if (foot) { foot.ramp = side(foot); foot.ladder = true; delete foot.rock; ladders.push(foot); }
  });
  const ground = all.filter((t) => !t.rampart && !t.wall);
  const camp = nearestOf(ground, at(4)), square = nearestOf(ground, at(LEN - 6));
  for (const t of [camp, square, prisonDoor]) { delete t.rock; t.tree = false; }
  const palace = at(LEN + 5.5);
  // each house's middle and size, for the view
  const ids = [...new Set(all.flatMap((t) => (t.house !== undefined ? [t.house] : [])))];
  const houses = ids.map((id) => {
    const l = houseTiles(id), ss = l.map(S), xs = l.map(X), sm = (Math.min(...ss) + Math.max(...ss)) / 2, xm = (Math.min(...xs) + Math.max(...xs)) / 2;
    return { ...at(sm, xm), id, len: Math.max(...ss) - Math.min(...ss) + 2.2, dep: Math.max(...xs) - Math.min(...xs) + 2.0 };
  });
  const island: Island = { seed, street: true, continental: true, relief: 1.9, field: 'plain', tiles, camp, graves: [square], axis: U, gate: palace, houses };
  return { island, camp, square, street, bars, barTiles, roofs, ladders, prison, prisonDoor, alleys, palace, length: LEN, squareFrom,
    laneOf: (p: P) => laneOfD(across(p) - street(along(p))) };
}

export interface StreetBattle {
  battle: Battle; map: Chapter4Street;
  defenders: Unit[][]; // the men behind each barricade (index lane * 2 + k)
  front: Tile[][]; // each barricade's open spots on the gate side, touching it
  wanted: Map<Unit, P>; // where an army man was sent that no way leads to yet (held at a barricade till it falls)
  held: Map<Unit, P>; // ...and the spot he was held at instead
  seen: WeakMap<Unit, P>; // the last order looked at, so the way is not sought every frame
  jailers: Unit[];
  captain: Unit; squareGuard: Unit[];
  freed: Unit[];
  people: ReturnType<typeof legionPeople>; legionKinds: UnitKind[];
  nextAlly: number; allyLane: number; nextPush: number[];
  pushers: Unit[][]; // the Crown's men pushing down each lane
  through: boolean[]; // each lane broken all the way through
  lanes: WeakMap<Unit, number>; // which lane a coalition man came up
  dead: Map<Unit, number>;
}
const encounters = new WeakMap<Battle, StreetBattle>();
export const streetFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && !u.prisoner && living(u);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const onLane = (m: Chapter4Street, lane: number, s: number, side = 0) => {
  const d = m.street(s) + STREET.lanes[lane].d + side;
  return { x: A.x + U.x * s + N.x * d, z: A.z + U.z * s + N.z * d };
};

/** Everything the Crown holds the streets with at the start (for the prep screen and the record; the pushes after are endless). */
export function streetHost() {
  const kinds: UnitKind[] = [...STREET.lanes.flatMap((l) => [...l.defenders.flat(), ...Array<UnitKind>(l.roofs[0] + l.roofs[1]).fill(STREET.roofKind)]), ...STREET.jailers, ...STREET.square, STREET.captain];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** The barricade standing nearest the gate in a lane (its index in b.street.bars), or -1 with the lane broken through. */
export const laneBar = (b: Battle, lane: number) => b.street?.bars.findIndex((x) => x.lane === lane && !x.broken) ?? -1;
/** How many barricades each lane has lost. */
export const laneProgress = (b: Battle) => STREET.lanes.map((_, l) => b.street?.bars.filter((x) => x.lane === l && x.broken).length ?? 0);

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
  // behind each barricade its lane's men, in ranks of three
  const defenders: Unit[][] = [];
  STREET.lanes.forEach((l, lane) => map.bars.forEach((s, k) => {
    defenders[lane * 2 + k] = l.defenders[k].map((kind, j, list) => {
      const row = Math.floor(j / 3), n = Math.min(3, list.length - row * 3), side = (j % 3) - (n - 1) / 2;
      return post(kind, openNear(onLane(map, lane, s + BAND + 1.8 + row * 1.2, side * 1.1), sq));
    });
  }));
  map.roofs.forEach((list) => list.forEach((t) => post(STREET.roofKind, toWorld(t))));
  const door = toWorld(map.prisonDoor);
  const jailers = STREET.jailers.map((kind, j) => post(kind, openNear({ x: door.x + U.x * (j - 1.5), z: door.z + U.z * (j - 1.5) }, door)));
  const captain = post(STREET.captain, { x: sq.x + U.x * 1.2, z: sq.z + U.z * 1.2 }, STREET.captainPower);
  captain.captain = true;
  const squareGuard = STREET.square.map((kind, j, l) => post(kind, openNear({ x: sq.x - U.x * 1.4 + N.x * (j - (l.length - 1) / 2) * 1.6, z: sq.z - U.z * 1.4 + N.z * (j - (l.length - 1) / 2) * 1.6 }, sq)));
  const nearestTo = (list: Tile[], p: P) => list.reduce((m, t) => (dist(toWorld(t), p) < dist(toWorld(m), p) ? t : m));
  b.street = {
    bars: map.barTiles.map((list, i) => {
      const lane = Math.floor(i / 2), k = i % 2, w = toWorld(nearestTo(list, onLane(map, lane, map.bars[k]))), hp = STREET.lanes[lane].barHp[k];
      return { x: w.x, z: w.z, hp, max: hp, broken: false, lane, k };
    }),
    prison: { ...door, held: 0, freed: false },
  };
  const people = legionPeople(army, () => 0);
  const front = map.barTiles.map((list, i) => [...new Set(list.flatMap((t) => neighbours(t).map((n) => map.island.tiles.get(key(n)))
    .filter((o): o is Tile => !!o && !o.wall && !o.rampart && o.barricade === undefined && along(toWorld(o)) < map.bars[i % 2])))]);
  const c: StreetBattle = { battle: b, map, defenders, front, wanted: new Map(), held: new Map(), seen: new WeakMap(), jailers, captain, squareGuard, freed: [],
    people, legionKinds: legionKindsOf(people), nextAlly: 1, allyLane: 0, nextPush: STREET.lanes.map((_, i) => STREET.pushEvery * (0.6 + 0.25 * i)),
    pushers: STREET.lanes.map(() => []), through: STREET.lanes.map(() => false), lanes: new WeakMap(), dead: new Map() };
  encounters.set(b, c);
  return c;
}

/** Where a lane's fight is: just short of its standing barricade, or the square once it is through. */
function laneFront(c: StreetBattle, lane: number): P {
  const k = laneBar(c.battle, lane);
  return k < 0 ? toWorld(c.map.square) : onLane(c.map, lane, c.map.bars[k % 2] - BAND - 2);
}

/** One coalition fighter comes up a lane from the gate end, on its own, for that lane's front. */
function arrive(c: StreetBattle, lane: number) {
  const b = c.battle, kind = c.legionKinds[Math.floor(b.rand() * c.legionKinds.length)];
  const p = onLane(c.map, lane, 3 + b.rand() * 2, (b.rand() - 0.5) * 1.6), t = tileAt(b, p.x, p.z);
  if (!t || t.wall || t.rampart) return;
  const u = addUnitAt(b, 'ally', kind, p.x, p.z, STREET.legionPower * (CLASH.peoplePower[c.people] ?? 1));
  u.tier = UNITS[kind].tier ?? 1; u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null;
  u.facing = Math.atan2(U.x, U.z);
  u.roam = { ...laneFront(c, lane), sight: STREET.sight };
  c.lanes.set(u, lane);
  const d = STREET.mistWalk;
  u.walkIn = { x: p.x - U.x * d, z: p.z - U.z * d, t: d / 2.3 }; u.rising = u.walkIn.t;
}

/** The Crown pushes down a lane: a few out from past its standing barricade (or from the square), for the gate end. */
function push(c: StreetBattle, lane: number) {
  const b = c.battle, k = laneBar(b, lane), s = k < 0 ? c.map.squareFrom + 2 : c.map.bars[k % 2] + BAND + 4;
  c.pushers[lane] = c.pushers[lane].filter(living);
  STREET.lanes[lane].push.forEach((kind, j) => {
    if (c.pushers[lane].length >= STREET.pushCap) return;
    const p = onLane(c.map, lane, s + b.rand() * 2, (j - 1) * 1.1), t = tileAt(b, p.x, p.z);
    if (!t || t.wall || t.rampart) return;
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, STREET.foePower);
    u.tier = UNITS[kind].tier ?? 1; u.facing = Math.atan2(-U.x, -U.z);
    u.walkIn = { x: p.x + U.x * 4, z: p.z + U.z * 4, t: 4 / 2.3 }; u.rising = u.walkIn.t;
    u.roam = { ...onLane(c.map, lane, 6), sight: STREET.sight };
    c.pushers[lane].push(u);
  });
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
  // a lane through: past the first, some of the square's guard come out down it
  if (laneBar(b, bar.lane) < 0 && !c.through[bar.lane]) {
    c.through[bar.lane] = true;
    if (c.through.filter(Boolean).length >= 2) {
      const out = c.squareGuard.filter((u) => living(u) && u.guard).slice(0, STREET.drawOut);
      for (const u of out) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.roam = { ...onLane(c.map, bar.lane, c.map.bars[1] - 4), sight: STREET.sight }; }
    }
  }
}

/** The prison opened: the coalition's captured fighters walk out, a 포로 squad on their own. */
function freePrison(c: StreetBattle) {
  const b = c.battle, st = b.street!.prison, kinds = c.legionKinds.filter((k) => !UNITS[k].ranged);
  st.freed = true;
  const pm = toWorld(c.map.prison);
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
  const st = b.street!;
  const standing = st.bars.map((_, i) => i).filter((i) => laneBar(b, st.bars[i].lane) === i);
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
  // each lane's standing barricade, hacked at by every army man close to it (not the coalition)
  for (const i of standing) {
    const bar = st.bars[i], tiles = c.map.barTiles[i].map(toWorld);
    let blows = 0;
    for (const u of b.units) {
      if (!(own(u) || (u.prisoner && living(u))) || u.rising > 0) continue;
      if (Math.abs(along(u) - c.map.bars[bar.k]) > BAND + 3.5) continue;
      if (tiles.some((p) => dist(p, u) <= STREET.hackReach) || c.front[i].includes(u.tile)) blows += UNITS[u.kind].ranged ? STREET.hackRanged : STREET.hack;
    }
    if (blows > 0) {
      const before = bar.hp;
      bar.hp = Math.max(0, bar.hp - blows * dt);
      if (Math.floor(before / 8) !== Math.floor(bar.hp / 8)) b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: false });
      if (bar.hp <= 0) breakBar(c, i);
    }
  }
  // the coalition up every lane in turn; its men kept heading for their lane's front
  while (b.t >= c.nextAlly) {
    c.nextAlly += STREET.allyEvery * (0.5 + b.rand());
    if (b.units.filter((u) => u.legion && living(u)).length < STREET.allyCap) arrive(c, c.allyLane);
    c.allyLane = (c.allyLane + 1) % STREET.lanes.length;
  }
  for (const u of b.units) if (u.legion && living(u) && u.roam) { const f = laneFront(c, c.lanes.get(u) ?? 1); u.roam.x = f.x; u.roam.z = f.z; }
  // the Crown pushes down each lane now and then
  STREET.lanes.forEach((_, lane) => { if (b.t >= c.nextPush[lane]) { c.nextPush[lane] = b.t + STREET.pushEvery * (0.8 + 0.4 * b.rand()); push(c, lane); } });
  // the prison: its jailers down and an army man at its door, long enough
  if (!st.prison.freed) {
    const at = b.units.some((u) => own(u) && u.rising <= 0 && dist(u, st.prison) <= 1.8), guarded = c.jailers.some(living);
    st.prison.held = at && !guarded ? st.prison.held + dt : Math.max(0, st.prison.held - dt);
    if (st.prison.held >= STREET.freeTime) freePrison(c);
  }
  // the square: its guard goes for whoever of the army comes into it
  if (b.units.some((o) => own(o) && along(o) > c.map.squareFrom - 2)) for (const u of [c.captain, ...c.squareGuard]) if (living(u) && u.guard) { u.guard = false; u.home = undefined; u.guardRole = undefined; }
  // the end: the captain down and the banner stood on; or the army gone
  const flag = b.flag!;
  const onFlag = b.units.some((u) => own(u) && dist(u, flag) <= 1.6);
  const guarded = b.units.some((u) => u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, flag) <= 2.6);
  flag.held = !living(c.captain) && onFlag && !guarded ? Math.min(STREET.banner, flag.held + dt) : 0;
  const end = (won: boolean) => { b.phase = 'over'; b.won = won; b.events.push({ type: 'end', won }); };
  if (flag.held >= STREET.banner) end(true);
  else if (!b.units.some(own)) end(false);
  for (const u of b.units) if (u.fallen && (u.side === 'enemy' || u.legion) && !c.dead.has(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > STREET.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u); }
  }
}

/** The freed who lived, as 포로 for the army's 포로 부대 (room allowing). */
export function freedSoldiers(c: StreetBattle, nextId: () => number): Soldier[] {
  return c.freed.filter(living).map((u) => ({ id: nextId(), kind: u.kind, tier: UNITS[u.kind].tier ?? 1, xp: 0, squad: 1 }));
}

