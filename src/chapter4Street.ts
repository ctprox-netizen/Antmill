// 4장 4번 노드 · 시가전: through the broken gate into the old capital, street by street up to the palace square. Houses stand
// shoulder to shoulder along the main street and the back lanes, cut by narrow alleys; the Crown has thrown three barricades
// across the whole town, one after another, each with its men behind it and crossbowmen on the rooftops before it (ladders lean
// against a few houses: the army can climb and clear them). A barricade falls to hacking; when it does, the men behind it and
// more out of the alleys ahead come at the army. Off the street between the first two stands the prison: its jailers down, an
// army man at its door long enough opens it, and the coalition's captured fighters walk out and fight beside the army (and
// after it, in the 포로 부대). Past the last barricade, the palace square: its guard down, the banner stood on, it is won.
import { addUnitAt, PRISON_SQUAD, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army, type Soldier } from './army.ts';
import { STREET, UNITS, type UnitKind } from './data.ts';
import { DIRS, key, neighbours, rng, toWorld } from './hex.ts';
import { type Island, type Tile } from './island.ts';
import { legionKindsOf, legionPeople } from './chapter4Clash.ts';

type P = { x: number; z: number };
// the same field as the ridge and the valley (outline, the way along it), so the view's mist and camera serve all three
const A = { x: -41, z: 14 }, B = { x: 41, z: -14 };
const W = 17, H = 9.4;
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x };
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;
const BAND = 1.4; // half a barricade's thickness along the street: no step from one side to the other misses it
// 넓은 마을: wide streets and open squares, big houses standing apart between them (a house is solid: nobody walks or shoots
// through it); before each barricade two flat-roofed watch houses with crossbowmen on top, a ladder up to each
export const AVENUES = [-8.7, 0, 8.7], AVENUE_HALF = 1.3; // paved streets along the way up (across offsets from the town's line)
const CROSS = [15, 35, 51, 64].map((s) => s * (LEN / 86.6)), CROSS_HALF = 1.3; // ...and across it
const HOUSE_R = 2.7; // a big house: its middle spot and the six round it
export interface Chapter4Street {
  island: Island; camp: Tile; square: Tile; // the army's start, the banner in the palace square
  street: (s: number) => number; // the main street's line: how far across from the field's line, this far along
  bars: number[]; // how far along each barricade stands
  barTiles: Tile[][];
  roofs: Tile[][]; // the rooftop posts before each barricade
  ladders: Tile[];
  prison: Tile; prisonDoor: Tile; // the prison's middle, and the street spot before its door
  alleys: Tile[][]; // the back-lane spots past each barricade the counterattack comes out of
  palace: P; length: number;
}

export function makeChapter4Street(seed = 617): Chapter4Street {
  const random = rng(seed), wob = rng(seed * 3 + 7), ph = [0, 0, 0].map(() => wob() * Math.PI * 2);
  const street = (s: number) => 0.5 * Math.sin(s * 0.05 + ph[0]); // a planned town: its streets run nearly straight
  const bars = STREET.bars.map((f) => f * LEN), squareFrom = 0.8 * LEN;
  // the houses: in every stretch between the cross streets and the barricades long enough, one each side of the middle street and
  // one further out, nudged a little; now and then a garden instead
  const lines = [6, ...CROSS, ...bars, squareFrom].sort((x, y) => x - y);
  const houses: { s: number; d: number; id: number }[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const gap = lines[i + 1] - lines[i];
    if (gap < 7.2) continue;
    const mid = (lines[i] + lines[i + 1]) / 2;
    for (const d of [-13.2, -4.4, 4.4, 13.2]) if (random() < 0.85) houses.push({ s: mid + (random() - 0.5) * Math.max(0, gap - 7.2), d: d + (random() - 0.5) * 0.8, id: houses.length + 1 });
  }
  const houseAt = (s: number, d: number) => houses.find((h) => Math.hypot(h.s - s, h.d - d) < HOUSE_R);
  const tiles = new Map<string, Tile>();
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    if ((c / W) ** 4 + (r / H) ** 4 > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), dd = across(p) - street(s), d = Math.abs(dd);
    const avenue = AVENUES.some((a) => Math.abs(dd - a) < AVENUE_HALF), cross = CROSS.some((c) => Math.abs(s - c) < CROSS_HALF);
    const h = s > 6 && s < squareFrom ? houseAt(s, dd) : undefined;
    const t: Tile = { q, r, h: 0, ramp: -1, coast: false, continental: true, tree: false, wall: false };
    if (h) { t.wall = true; t.house = h.id; }
    else if (avenue || cross || s > squareFrom || s < 6) { t.road = true; t.trail = 'paved'; }
    else if (random() < 0.05) t.tree = true; // the gardens and the greens between the houses
    else if (random() < 0.03) t.rock = true;
    tiles.set(key({ q, r }), t);
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const S = (t: Tile) => along(toWorld(t)), X = (t: Tile) => across(toWorld(t)) - street(S(t));
  const at = (s: number, d = 0) => ({ x: A.x + U.x * s + N.x * (street(s) + d), z: A.z + U.z * s + N.z * (street(s) + d) });
  const all = [...tiles.values()];
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(v.x - p.x, v.z - p.z) ? t : m; });
  // the barricades: every open spot in a band across the whole town (a house in it stands as it is)
  const barTiles = bars.map((b, i) => {
    const band = all.filter((t) => Math.abs(S(t) - b) < BAND && !t.house);
    for (const t of band) { t.wall = true; t.barricade = i; t.tree = false; delete t.rock; }
    return band;
  });
  const houseTiles = (id: number) => all.filter((t) => t.house === id);
  const raise = (id: number, h: number) => { for (const t of houseTiles(id)) { t.wall = false; delete t.house; t.h = h; t.continental = false; t.rampart = true; if (h === 2) t.tower = true; } };
  // the prison: a house of its own between the first barricade and the second, taller (no way up), its door on the street
  const between = houses.filter((x) => x.s > bars[0] + 3 && x.s < bars[1] - 3).sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || x.s - y.s);
  const pr = between[0] ?? houses[0];
  const prisonTiles = houseTiles(pr.id), prison = nearestOf(prisonTiles, at(pr.s, pr.d));
  raise(pr.id, 2);
  const prisonDoor = nearestOf(all.filter((t) => !t.rampart && !t.wall && !t.tree), at(pr.s, pr.d + (pr.d > 0 ? -HOUSE_R - 1 : HOUSE_R + 1)));
  // the watch houses: the two inner houses nearest each barricade on the gate side, flat-roofed, crossbowmen on top, a ladder up
  const roofs: Tile[][] = [], ladders: Tile[] = [];
  bars.forEach((b, i) => {
    const watch = houses.filter((x) => x !== pr && x.s < b && x.s > b - 14 && Math.abs(x.d) < 8 && houseTiles(x.id).length).sort((x, y) => y.s - x.s).slice(0, 2);
    const pick: Tile[] = [];
    for (const w of watch) {
      const list = houseTiles(w.id);
      raise(w.id, 1);
      const mine = list.sort((p, q) => S(q) - S(p));
      for (const t of mine) if (pick.length < STREET.roofs[i] && pick.filter((o) => list.includes(o)).length < Math.ceil(STREET.roofs[i] / 2) && !pick.some((o) => Math.hypot(toWorld(o).x - toWorld(t).x, toWorld(o).z - toWorld(t).z) < 2)) pick.push(t);
      const foot = all.filter((t) => !t.rampart && !t.wall && !t.tree && S(t) < w.s && DIRS.some((d) => list.includes(tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))!)))
        .sort((p, q) => Math.abs(X(p)) - Math.abs(X(q)))[0];
      if (!foot) continue;
      foot.ramp = DIRS.findIndex((d) => list.includes(tiles.get(key({ q: foot.q + d.q, r: foot.r + d.r }))!));
      foot.ladder = true; delete foot.rock;
      ladders.push(foot);
    }
    roofs.push(pick);
  });
  const ground = all.filter((t) => !t.rampart && !t.wall);
  const camp = nearestOf(ground, at(4)), square = nearestOf(ground, at(LEN - 6));
  // where the counterattack comes out: back-lane and alley spots a little past each barricade
  const alleys = bars.map((b) => ground.filter((t) => S(t) > b + BAND + 2 && S(t) < b + 10 && Math.abs(X(t)) > 10));
  for (const t of [camp, square, prisonDoor]) { delete t.rock; t.tree = false; }
  const palace = at(LEN + 5.5);
  const island: Island = { seed, street: true, continental: true, relief: 1.9, field: 'plain', houses: houses.filter((h) => all.some((t) => t.house === h.id)).map((h) => ({ ...at(h.s, h.d), id: h.id })), tiles, camp, graves: [square], axis: U, gate: palace };
  return { island, camp, square, street, bars, barTiles, roofs, ladders, prison, prisonDoor, alleys, palace, length: LEN };
}

export interface StreetBattle {
  battle: Battle; map: Chapter4Street;
  defenders: Unit[][]; // the men behind each barricade
  wanted: Map<Unit, P>; // where an army man was sent past a standing barricade (held at it till it falls)
  held: Map<Unit, P>; // ...and the spot before it he was held at instead
  front: Tile[][]; // each barricade's open spots on the gate side, touching it
  jailers: Unit[];
  captain: Unit; squareGuard: Unit[];
  freed: Unit[];
  people: ReturnType<typeof legionPeople>;
  dead: Map<Unit, number>;
}
const encounters = new WeakMap<Battle, StreetBattle>();
export const streetFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && !u.prisoner && living(u);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

/** Everything the Crown holds the streets with (for the prep screen and the record). */
export function streetHost() {
  const kinds: UnitKind[] = [...STREET.defenders.flat(), ...STREET.roofs.flatMap((n) => Array<UnitKind>(n).fill(STREET.roofKind)), ...STREET.counter.flat(), ...STREET.jailers, ...STREET.square, STREET.captain];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** The barricade standing nearest the gate end, if any. */
export const currentBar = (b: Battle) => b.street?.bars.findIndex((x) => !x.broken) ?? -1;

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
  const post = (kind: UnitKind, p: P, power = STREET.foePower) => {
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = facing;
    u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'screen';
    return u;
  };
  const spotBehind = (s: number, j: number) => { // behind it, a few to each avenue, the middle two the most
    const av = [AVENUES[1], AVENUES[2], AVENUES[0], AVENUES[3]][j % 4], row = Math.floor(j / 4);
    for (let k = 0; k < 8; k++) { const ss = s + BAND + 1.8 + row * 1.2 + (k % 3) * 0.5, dd = av + ((k % 2) - 0.5) * 0.9; const p = { x: A.x + U.x * ss + N.x * (map.street(ss) + dd), z: A.z + U.z * ss + N.z * (map.street(ss) + dd) }; const t = tileAt(b, p.x, p.z); if (t && !t.wall && !t.rampart) return p; }
    return toWorld(map.square);
  };
  const defenders = map.bars.map((s, i) => STREET.defenders[i].map((kind, j, list) => post(kind, spotBehind(s, j))));
  map.roofs.forEach((list) => list.forEach((t) => post(STREET.roofKind, toWorld(t))));
  const door = toWorld(map.prisonDoor);
  const openNear = (p: P) => { for (const r of [0, 0.6, 1.2]) for (let a = 0; a < 6; a++) { const q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, t = tileAt(b, q.x, q.z); if (t && !t.wall && !t.rampart) return q; } return door; };
  const jailers = STREET.jailers.map((kind, j) => post(kind, openNear({ x: door.x + U.x * (j - 1.5) * 1.0, z: door.z + U.z * (j - 1.5) * 1.0 })));
  const captain = post(STREET.captain, { x: sq.x + U.x * 1.2, z: sq.z + U.z * 1.2 }, STREET.captainPower);
  captain.captain = true;
  const squareGuard = STREET.square.map((kind, j, l) => post(kind, { x: sq.x - U.x * 1.4 + N.x * (j - (l.length - 1) / 2) * 1.1, z: sq.z - U.z * 1.4 + N.z * (j - (l.length - 1) / 2) * 1.1 }));
  b.street = { bars: map.barTiles.map((list, i) => { const w = toWorld(nearestTo(list, at0(map, map.bars[i]))); return { x: w.x, z: w.z, hp: STREET.barHp[i], max: STREET.barHp[i], broken: false }; }),
    prison: { ...door, held: 0, freed: false } };
  const c: StreetBattle = { battle: b, map, defenders, wanted: new Map(), held: new Map(), front: map.barTiles.map((list, i) => [...new Set(list.flatMap((t) => neighbours(t).map((n) => map.island.tiles.get(key(n))).filter((o): o is Tile => !!o && !o.wall && !o.rampart && o.barricade === undefined && along(toWorld(o)) < map.bars[i])))]), jailers, captain, squareGuard, freed: [], people: legionPeople(army, () => 0), dead: new Map() };
  encounters.set(b, c);
  return c;
}
const at0 = (m: Chapter4Street, s: number) => ({ x: A.x + U.x * s + N.x * m.street(s), z: A.z + U.z * s + N.z * m.street(s) });
const nearestTo = (list: Tile[], p: P) => list.reduce((m, t) => (dist(toWorld(t), p) < dist(toWorld(m), p) ? t : m));

/** A barricade gives way: its spots open, every walker plans again, its men come out, more from the alleys ahead. */
function breakBar(c: StreetBattle, i: number) {
  const b = c.battle, bar = b.street!.bars[i];
  bar.broken = true; bar.hp = 0;
  for (const t of c.map.barTiles[i]) { t.wall = false; delete t.barricade; }
  for (const u of b.units) { u.route = null; }
  b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: true });
  for (const u of c.defenders[i]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.foe = null; u.think = 0; }
  const spots = c.map.alleys[i];
  STREET.counter[i].forEach((kind, j) => {
    if (!spots.length) return;
    const t = spots[Math.floor(b.rand() * spots.length)], w = toWorld(t);
    const u = addUnitAt(b, 'enemy', kind, w.x, w.z, STREET.foePower);
    u.tier = UNITS[kind].tier ?? 1;
    const out = Math.sign(across(w) - c.map.street(along(w))) || 1, d = STREET.mistWalk * (0.4 + 0.12 * j);
    u.walkIn = { x: w.x + N.x * out * d, z: w.z + N.z * out * d, t: d / 2.3 }; u.rising = u.walkIn.t;
    u.facing = Math.atan2(-N.x * out, -N.z * out);
  });
  // whoever was held at it goes on where they were sent
  for (const [u, p] of c.wanted) if (living(u) && (currentBar(b) < 0 || along(p) < c.map.bars[currentBar(b)] - 0.8)) { u.post = p; c.wanted.delete(u); }
}

/** The prison opened: the coalition's captured fighters walk out, a 포로 squad on their own. */
function freePrison(c: StreetBattle) {
  const b = c.battle, st = b.street!.prison, kinds = legionKindsOf(c.people).filter((k) => !UNITS[k].ranged);
  st.freed = true;
  const pm = toWorld(c.map.prison);
  for (let i = 0; i < STREET.prisoners; i++) {
    const kind = kinds[i % kinds.length] ?? 'swordsman';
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
  const st = b.street!, k = currentBar(b);
  if (k >= 0) {
    const bar = st.bars[k], s = c.map.bars[k], tiles = c.map.barTiles[k].map(toWorld);
    // nobody is sent past it: whoever was is held at it (and goes on when it falls)
    for (const u of b.units) {
      if (!own(u) || !u.post || u.post === c.held.get(u) || along(u.post) < s - BAND - 1.6) continue;
      c.wanted.set(u, u.post);
      const p = u.post, front = c.front[k]; // the open spots right before it: the one nearest where he was sent
      if (front.length) { const t = front.reduce((m, o) => (dist(toWorld(o), p) < dist(toWorld(m), p) ? o : m)); u.post = toWorld(t); }
      c.held.set(u, u.post); u.route = null;
    }
    // hacked at by every army man close to it
    let blows = 0;
    for (const u of b.units) {
      if (!(own(u) || (u.prisoner && living(u))) || u.rising > 0) continue;
      if (Math.abs(along(u) - s) > BAND + 3) continue;
      const near = tiles.some((p) => dist(p, u) <= STREET.hackReach) || c.front[k].includes(u.tile);
      if (near) blows += UNITS[u.kind].ranged ? STREET.hackRanged : STREET.hack;
    }
    if (blows > 0) {
      const before = bar.hp;
      bar.hp = Math.max(0, bar.hp - blows * dt);
      if (Math.floor(before / 8) !== Math.floor(bar.hp / 8)) b.events.push({ type: 'gate', x: bar.x, z: bar.z, broken: false });
      if (bar.hp <= 0) breakBar(c, k);
    }
  }
  // the prison: its jailers down and an army man at its door, long enough
  if (!st.prison.freed) {
    const at = b.units.some((u) => own(u) && u.rising <= 0 && dist(u, st.prison) <= 1.8), guarded = c.jailers.some(living);
    st.prison.held = at && !guarded ? st.prison.held + dt : Math.max(0, st.prison.held - dt);
    if (st.prison.held >= STREET.freeTime) freePrison(c);
  }
  // the square: its guard goes for whoever comes into it
  if (k < 0) for (const u of [c.captain, ...c.squareGuard]) if (living(u) && u.guard && b.units.some((o) => own(o) && dist(o, b.flag!) < 12)) { u.guard = false; u.home = undefined; u.guardRole = undefined; }
  // the end: the captain down and the banner stood on; or the army gone
  const flag = b.flag!;
  const onFlag = b.units.some((u) => own(u) && dist(u, flag) <= 1.6);
  const guarded = b.units.some((u) => u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, flag) <= 2.6);
  flag.held = !living(c.captain) && onFlag && !guarded ? Math.min(STREET.banner, flag.held + dt) : 0;
  const end = (won: boolean) => { b.phase = 'over'; b.won = won; b.events.push({ type: 'end', won }); };
  if (flag.held >= STREET.banner) end(true);
  else if (!b.units.some(own)) end(false);
  for (const u of b.units) if (u.fallen && u.side === 'enemy' && !c.dead.has(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > STREET.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u); }
  }
}

/** The freed who lived, as 포로 for the army's 포로 부대 (room allowing). */
export function freedSoldiers(c: StreetBattle, nextId: () => number): Soldier[] {
  return c.freed.filter(living).map((u) => ({ id: nextId(), kind: u.kind, tier: UNITS[u.kind].tier ?? 1, xp: 0, squad: 1 }));
}
