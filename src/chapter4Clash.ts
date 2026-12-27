import { routePeoples } from './route.ts';
// 4장 3번 노드 · 공성전: a long ridge runs from the coalition's camp (south-west) up to the old capital (north-east). Across it,
// short of the castle, stands a stone curtain wall with its gate on the road and a tower at either hand; the Black Crown holds it,
// shooters along the wall's walk, a garrison in each tower and a yard full of shields behind the gate. The coalition keeps coming
// up out of its camp and the mist, throws itself at the wall and dies there, and every so often drags a ram up the road to the
// gate; a blade with no one to fight below goes up a ladder after the wall's men, worn down up there. The wall never falls to them alone: the army climbs the towers' ladders and takes them (every man of a tower and its
// stretch of wall down: no more shots from there), and gets a ram to the gate alive. Through the gate, the commander rides out;
// with him down, the army takes the banner before the castle gate.
import { addUnitAt, hurt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { repOf, peoplesOf, type Army } from './army.ts';
import { BATTLE, CLASH, PEOPLES, UNITS, type Origin, type UnitKind } from './data.ts';
import { DIRS, dist as hexDist, key, neighbours, rng, toWorld, TILE } from './hex.ts';
import { type Island, type Tile } from './island.ts';

export const CLASH_FOE = { id: 'blackCrown', name: '검은왕관 본대' } as const;
export const CLASH_LEGION = '연합군';
export const LEGION_SQUAD = 12;
export const COMMANDER_NAME = '왕관 기사단장';

type P = { x: number; z: number };
/** A place one of the Crown's holds: on the wall's walk (its tower's stretch), in a tower, or in the yard (tower -1). */
export interface Post { x: number; z: number; kind: UnitKind; tower: number; wall?: boolean }
export interface Chapter4Clash {
  island: Island;
  camp: Tile; gate: Tile; // the army's start, the banner before the castle gate
  from: P; dir: P; length: number; // the ridge's line: from the camp end, its direction, how long
  crest: (s: number) => number; // the ridge's crest line: how far across from the line, this far along
  foeEntries: Tile[]; allyEntries: Tile[]; // marked spots along each side's edge (the mist banks stand over the Crown's)
  allyEdge: Tile[]; // every spot the coalition may come in at: the low edge short of the wall, and the camp
  gateAt: P; gateFacing: number; // where the castle's gatehouse stands past the field's end, and the way it looks (radians, y)
  wallAt: number; // how far along the ridge the curtain wall stands (its middle line, on the road)
  wallAlong: (across: number) => number; // the same, this far across (the wall runs a little aslant the ridge)
  wallHalf: number; // half the wall's thickness, along the ridge
  wallGate: Tile[]; // the curtain wall's gate (shut: a wall till it is broken)
  towers: Tile[]; // the middles of the two towers
  ladders: Tile[]; // the scaling ladders up to the towers, from outside
  stairs: Tile[]; // stone stairs up the wall's back, from the yard: the Crown's way up to its posts
  posts: Post[];
  ramFront: number; // how far along a ram stops, its head at the gate
}
// the ridge's ends in world units: the camp's end (south-west) and the gate's (north-east)
const A = { x: -41, z: 14 }, B = { x: 41, z: -14 }; // (widened left and right in 0.201)
const W = 17, H = 9.4; // the field's half-width and half-height in hex columns and rows: (c/W)^4 + (r/H)^4 <= 1 (view.ts's mist follows it)
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x }; // N: toward the south-east side
const K = LEN / 65.8; // spots along the ridge were first laid out for a ridge 65.8 long
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;
const V = { x: Math.cos(-Math.PI / 6), z: Math.sin(-Math.PI / 6) }, ROW = TILE * Math.sqrt(3); // the curtain's facing (normal to a row of hexes, constant q) and the rows' spacing along it
const WHALF = TILE * (Math.sqrt(3) / 2 + 2 / Math.sqrt(3)) + 0.13; // half its thickness: two rows, out to their points (and the ground's wobble)

export function makeChapter4Clash(seed = 431): Chapter4Clash {
  const random = rng(seed), wob = rng(seed * 7 + 3), ph = [0, 0, 0, 0].map(() => wob() * Math.PI * 2);
  const tiles = new Map<string, Tile>();
  const crest = (s: number) => 2.4 * Math.sin(s * 0.085 + ph[0]) + 1.2 * Math.sin(s * 0.21 + ph[1]);
  const saddle = (s: number) => Math.abs(s - 24 * K) < 3.5; // a low place on the crest
  const WALL = CLASH.wallAt * LEN;
  // 0.239.0: the curtain runs along a row of hexes (constant q), 11° off square to the ridge, two rows thick, so its faces are as
  // straight as the hexes' own edges and the wall as drawn stands on exactly the hexes that stop a man (square to the ridge it
  // cut the rows on a slant: a staircase of hexes under a straight wall, men standing inside its faces and climbing in them)
  const vv = (p: P) => p.x * V.x + p.z * V.z, Vt = (t: Tile) => vv(toWorld(t));
  const q0 = Math.round(vv({ x: A.x + U.x * WALL + N.x * crest(WALL), z: A.z + U.z * WALL + N.z * crest(WALL) }) / ROW - 0.5), wallV = ROW * (q0 + 0.5);
  const wallAlong = (a: number) => (wallV - vv(A) - a * vv(N)) / vv(U); // how far along the ridge the wall's middle line is, this far across
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    const edge = (c / W) ** 4 + (r / H) ** 4;
    if (edge > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), d = across(p) - crest(s), dd = Math.abs(d), dv = vv(p) - wallV;
    let h = dd < 4.2 ? 2 : dd < 9.5 ? 1 : 0;
    if (h === 2 && (saddle(s) || s < 7)) h = 1;
    if (dv > -8) h = 2; // before the wall and behind it: the ridge's top, levelled
    else if (dv > -14) h = Math.max(h, 1); // and a step down from it, so no cliff cuts the way up
    const clear = dv > -6 && dv < 4; // nothing to hide behind under the wall
    const road = dd < 1.3 && s > 3;
    const tree = !road && !clear && h === 1 && random() < 0.1, rock = !road && !clear && !tree && random() < (h === 2 ? 0.07 : 0.04);
    const mud = !road && !clear && !tree && !rock && h === 0 && random() < 0.06;
    tiles.set(key({ q, r }), { q, r, h, ramp: -1, coast: false, continental: true, tree, rock, wall: false,
      ...(mud ? { mud: true } : {}), ...(road ? { road: true, trail: 'dirt' as const } : {}) });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const at = (s: number, d: number) => ({ x: A.x + U.x * s + N.x * d, z: A.z + U.z * s + N.z * d });
  const S = (t: Tile) => along(toWorld(t)), X = (t: Tile) => across(toWorld(t));
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(v.x - p.x, v.z - p.z) ? t : m; });
  // the curtain wall: every tile in a band across the ridge, edge to edge, raised a level and cut off from the ground about it
  const band = [...tiles.values()].filter((t) => t.q === q0 || t.q === q0 + 1);
  const raise = (t: Tile) => { t.h = 2 + CLASH.wallRise; t.continental = false; t.rampart = true; t.curtain = true; t.tree = false; delete t.rock; delete t.mud; delete t.road; delete t.trail; };
  band.forEach(raise);
  const c0 = crest(WALL), mid = at(wallAlong(c0), c0);
  // its gate on the road: shut, a wall that nobody walks or shoots through till it is broken
  const gateMid = nearestOf(band, mid);
  const wallGate = band.filter((t) => Math.abs(X(t) - X(gateMid)) < 1.7); // across the wall's whole thickness
  for (const t of wallGate) { t.h = 2; t.continental = true; delete t.rampart; t.gate = true; t.wall = true; t.road = true; t.trail = 'dirt'; }
  // a tower at either hand: the band there thickened about its middle
  const towers = [-1, 1].map((k) => nearestOf(band.filter((t) => !t.gate), at(WALL, c0 + k * CLASH.towerOff)));
  for (const o of towers) for (const t of band) if (hexDist(t, o) <= 1 && !t.gate) { raise(t); t.tower = true; } // within the wall's thickness: its faces run straight
  // the scaling ladders: from the levelled ground outside up onto each tower (the only way up the wall)
  const ladders: Tile[] = [];
  for (const o of towers) {
    const foot = [...tiles.values()].filter((t) => !t.rampart && !t.gate && Vt(t) < wallV && neighbours(t).some((n) => tiles.get(key(n))?.tower && hexDist(n, o) <= 1))
      .sort((a, b) => Math.abs(X(a) - X(o)) - Math.abs(X(b) - X(o))).slice(0, 2);
    for (const t of foot) {
      const up = DIRS.findIndex((d) => !!tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))?.tower);
      t.ramp = up; t.ladder = true; t.tree = false; delete t.rock; delete t.mud;
      ladders.push(t);
    }
  }
  // stone stairs up the back of the wall: one behind each tower, one out along each stretch toward the field's edge
  const stairs: Tile[] = [];
  const behind = [...tiles.values()].filter((t) => !t.rampart && !t.gate && !t.ladder && Vt(t) > wallV && neighbours(t).some((n) => tiles.get(key(n))?.rampart));
  for (const o of towers) for (const off of [0, Math.sign(X(o) - c0) * 5]) {
    const want = X(o) + off, foot = behind.filter((t) => !stairs.includes(t) && stairs.every((s) => hexDist(s, t) > 2)).sort((a, b) => Math.abs(X(a) - want) - Math.abs(X(b) - want))[0];
    if (!foot) continue;
    const up = DIRS.findIndex((d) => { const n = tiles.get(key({ q: foot.q + d.q, r: foot.r + d.r })); return !!n?.rampart && Vt(n) <= Vt(foot); });
    if (up < 0) continue;
    foot.ramp = up; foot.ladder = true; foot.stair = true; foot.tree = false; delete foot.rock; delete foot.mud;
    stairs.push(foot);
  }
  // the old broken palisades on the slopes, left from earlier fighting, well short of the wall
  const slopes = [...tiles.values()].filter((t) => t.h === 1 && !t.road && !t.tree && !t.coast && S(t) < WALL - 12 && (S(t) > 10 || Math.abs(X(t) - crest(S(t))) > 3));
  for (let i = 0; i < 6 && slopes.length; i++) {
    const t = slopes.splice(Math.floor(random() * slopes.length), 1)[0];
    t.coastDefense = 'palisade'; t.wall = true; delete t.rock; delete t.mud;
  }
  const all = [...tiles.values()].filter((t) => !t.wall && !t.rampart);
  const nearest = (p: P) => nearestOf(all, p);
  const camp = nearest(at(5, 0)), gate = nearest(at(LEN - 4, crest(LEN - 4)));
  const edgeOn = (s: number, side: number) => {
    const ring = all.filter((t) => t.coast && !t.ladder && Math.sign(X(t) - crest(S(t))) === side);
    return ring.reduce((m, t) => (Math.abs(S(t) - s) < Math.abs(S(m) - s) ? t : m));
  };
  const short = (t: Tile) => S(t) < WALL - 10; // the coalition comes in well short of the wall
  const allyEntries = [8, 20, 32].flatMap((s) => [edgeOn(s * K, 1), edgeOn(s * K, -1)]).concat(camp);
  const foeEntries = [WALL + 5, LEN - 8].map((s) => edgeOn(s, -1)).concat(gate);
  const allyEdge = [...all.filter((t) => t.coast && t.h === 0 && !t.tree && short(t)), camp];
  for (const t of [camp, gate, ...foeEntries, ...allyEntries, ...allyEdge]) { delete t.rock; delete t.mud; }
  for (const t of [camp, gate, ...foeEntries, ...allyEntries]) t.tree = false;
  // the Crown's posts: a crossbowman on every stretch of the wall's walk that looks out over the ground before it, each tower's
  // garrison on its top, and two ranks of shields in the yard behind the gate
  const posts: Post[] = [];
  const outward = (t: Tile) => neighbours(t).some((n) => { const o = tiles.get(key(n)); return !!o && !o.rampart && !o.gate && Vt(o) < wallV; });
  // (every other spot along the walk: the castle keeps sending men up to it, so it starts no fuller than that)
  band.filter((t) => t.rampart && !t.tower && outward(t)).sort((a, b) => X(a) - X(b)).forEach((t, i) => { if (i % CLASH.wallEvery === 0) posts.push({ ...toWorld(t), kind: CLASH.wallKind, tower: X(t) < c0 ? 0 : 1, wall: true }); });
  towers.forEach((o, i) => {
    const top = [o, ...[...tiles.values()].filter((t) => t.tower && hexDist(t, o) === 1)];
    CLASH.towerKinds.forEach((kind, j) => { const w = toWorld(top[j % top.length]); posts.push({ x: w.x, z: w.z, kind, tower: i }); });
  });
  // the head of every ladder held: a shield and a pike on the tower where it comes up, to throw back whoever climbs
  for (const l of ladders) {
    const top = tiles.get(key({ q: l.q + DIRS[l.ramp].q, r: l.r + DIRS[l.ramp].r }));
    if (!top) continue;
    const i = towers.findIndex((o) => hexDist(o, top) <= 1), w = toWorld(top), f = toWorld(l), dx = w.x - f.x, dz = w.z - f.z, d = Math.hypot(dx, dz) || 1;
    CLASH.ladderKinds.forEach((kind, j) => posts.push({ x: w.x - (dx / d) * 0.25 + (-dz / d) * (j - 0.5) * 0.7, z: w.z - (dz / d) * 0.25 + (dx / d) * (j - 0.5) * 0.7, kind, tower: i }));
  }
  CLASH.yardKinds.forEach((kind, j) => {
    const row = j < 5 ? 0 : 1, n = row ? 3 : 5, k = row ? j - 5 : j, a = c0 + (k - (n - 1) / 2) * 1.15, p = at(wallAlong(a) + (WHALF + 1.3 + row * 1.3) / vv(U), a);
    posts.push({ ...p, kind, tower: -1 });
  });
  // past the gate's end: a forecourt level with the crest, the gatehouse on it, the castle's hill behind; open land elsewhere
  const gateAt = at(LEN + 5.5, crest(LEN));
  const massif = new Set<string>(), forecourt = new Map<string, number>();
  for (let r = -24; r <= 24; r++) for (let q = -56; q <= 56; q++) {
    const k = key({ q, r }); if (tiles.has(k)) continue;
    const p = toWorld({ q, r }), s = along(p), d = Math.abs(across(p) - crest(Math.min(s, LEN)));
    if (s > LEN - 6 && s < LEN + 9 && d < 16) forecourt.set(k, 2);
    else if (s >= LEN + 9 || (s > LEN - 14 && d < 26 && across(p) < 0)) massif.add(k);
  }
  const wallFace = { ux: V.x, uz: V.z, out: wallV - WHALF, in: wallV + WHALF };
  const island: Island = { seed, clash: true, wallFace, relief: 1.5, gate: gateAt, continental: true, field: 'plain', tiles, camp, graves: foeEntries.slice(0, -1), massif, seabed: forecourt }; // graves: the mist banks on the Crown's side, past the wall
  return { island, camp, gate, from: A, dir: U, length: LEN, crest, foeEntries, allyEntries, allyEdge, gateAt, gateFacing: Math.atan2(-U.x, -U.z),
    wallAt: wallAlong(c0), wallAlong, wallHalf: WHALF / vv(U), wallGate, towers, ladders, stairs, posts, ramFront: wallAlong(c0) - (WHALF - CLASH.door + 0.35) / vv(U) };
}

export interface ClashBattle {
  battle: Battle; map: Chapter4Clash;
  nextAlly: number; nextFoe: number; nextRam: number; think: number;
  people: Origin; legionKinds: UnitKind[]; // the coalition's people (the army's best friends among the villages) and its fighters
  commander: Unit; guards: Unit[];
  held: (Unit | null)[]; // who holds each of map.posts (null: empty, to be filled from the castle while its tower stands)
  garrisons: Unit[][]; // each tower's men, its stretch of wall's included, in the order of map.towers (kept up as posts are filled)
  dead: Map<Unit, number>; // when a fighter of either host fell, to clear it away later
  ramId: number;
  bolt: number[]; // when each tower's great crossbow may loose again
  boost: SiegeBoost;
}
/** What the road before brought to the siege: carts through the forest (the first rams better manned, all of them sooner),
 *  and the engineers' one preparation (every ram an extra man and the gate mended at half the pace, or the great crossbows slower). */
export interface SiegeBoost { carts: number; strongRams: number; extraCrew: number; mend: number; boltEvery: number; ramEvery: number }
export function siegeBoost(marks?: { carts?: number; prep?: 0 | 1 }): SiegeBoost {
  const carts = Math.max(0, Math.min(3, marks?.carts ?? 0));
  return { carts, strongRams: carts, extraCrew: marks?.prep === 0 ? 1 : 0, mend: marks?.prep === 0 ? 0.5 : 1, boltEvery: marks?.prep === 1 ? 1.6 : 1, ramEvery: CLASH.ramEvery - CLASH.cartRamSooner * carts };
}
/** The towers' own men (their tops and the heads of their ladders) are the Crown's best: picked, armoured, holding. */
const postPower = (p: Post) => CLASH.foePower * (p.tower >= 0 && !p.wall ? CLASH.towerPower : 1);
const encounters = new WeakMap<Battle, ClashBattle>();
export const clashFor = (b: Battle) => encounters.get(b);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const living = (u: Unit) => !u.fallen;
/** The army's own: not the coalition's. */
const own = (u: Unit) => u.side === 'ally' && !u.legion && living(u);
const onRidge = (m: Chapter4Clash, s: number, d = 0) => ({ x: A.x + U.x * s + N.x * (m.crest(s) + d), z: A.z + U.z * s + N.z * (m.crest(s) + d) });
/** A spot this far along the ridge from the wall's middle line (before it: less than 0), this far across from the crest. */
const byWall = (m: Chapter4Clash, k: number, d = 0) => { const a = m.crest(m.wallAt + k) + d, s = m.wallAlong(a) + k; return { x: A.x + U.x * s + N.x * a, z: A.z + U.z * s + N.z * a }; };

/** What stands at the gate from the start, for the prep screen and the record (the bands that come later are endless). */
export function clashHost() {
  const kinds: UnitKind[] = ['crownKnight', ...Array<UnitKind>(CLASH.guards).fill('crownGuard')];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** The coalition's people: the one of the three the army stands best with; with none ahead, any of those level at the top. */
export function legionPeople(army: Army, rand: () => number): Origin {
  const top = Math.max(...peoplesOf(army).map((o) => repOf(army, o))), best = peoplesOf(army).filter((o) => repOf(army, o) === top);
  const cultures = routePeoples(army.route), active = best.filter(o => cultures.includes(o)), pool = active.length ? active : best;
  // The first culture on chapter 4's route is the honored ally chosen at chapter transition.
  return (army.route.chapter === 4 ? cultures.find(o => pool.includes(o)) ?? pool[0] : pool[Math.floor(rand() * pool.length)]) ?? 'coast';
}
/** What that people sends: its 2티어 foot most of all, its 3티어 now and then; few shooters (no 3티어 ones), and no riders
 *  (they would outrun the line). */
export function legionKindsOf(o: Origin): UnitKind[] {
  const of = (t: number, ranged: boolean) => (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].origin === o && (UNITS[k].tier ?? 1) === t && !UNITS[k].mounted && !!UNITS[k].ranged === ranged);
  const melee = of(2, false);
  // Equal category shares regardless of the number of branches in a culture's tree.
  const weighted = (pool: UnitKind[], weight: number) => pool.flatMap(k => Array<UnitKind>(Math.round(12 * weight / pool.length)).fill(k));
  return melee.length ? [...weighted(melee, 6), ...weighted(of(2, true), 1), ...weighted(of(3, false), 2)] : [...CLASH.legionKinds];
}

export function startClashBattle(army: Army, seed = 431): ClashBattle {
  const map = makeChapter4Clash(seed);
  const selected = { ...army, soldiers: army.soldiers.filter((s) => (s.squad ?? 1) > 0).slice(0, CLASH.deployed), route: { ...army.route, chapter: 4, realm: 'west' as const } };
  const b = startBattle(map.island, selected, seed, false, false, undefined, { waves: [], tiers: [] });
  b.island = map.island;
  b.foeMight = 1; b.huts = undefined; b.features = undefined; b.tactics = [];
  b.waves = [[]]; b.tiers = [[]]; b.wave = 0; b.nextWave = Infinity; // no ordinary waves; this field brings its own and decides the end
  const g = toWorld(map.gate);
  b.flag = { ...g, tile: map.gate, held: 0 };
  const post = (kind: UnitKind, p: P, power: number) => {
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = Math.atan2(-map.dir.x, -map.dir.z);
    u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'screen';
    return u;
  };
  const commander = post('crownKnight', { x: g.x + map.dir.x * 0.8, z: g.z + map.dir.z * 0.8 }, CLASH.commanderPower);
  commander.captain = true;
  const side = { x: -map.dir.z, z: map.dir.x };
  const guards = [...Array(CLASH.guards)].map((_, i) => post('crownGuard', { x: g.x - map.dir.x * 1.2 + side.x * (i - 1.5) * 1.05, z: g.z - map.dir.z * 1.2 + side.z * (i - 1.5) * 1.05 }, CLASH.foePower));
  // the wall manned: every post held from the start (they hold their places and strike whatever comes in reach)
  const held: (Unit | null)[] = map.posts.map((p) => post(p.kind, p, postPower(p)));
  const garrisons = map.towers.map((_, i) => held.filter((u, j): u is Unit => !!u && map.posts[j].tower === i));
  b.clash = { commander: commander.id, out: false, gate: map.gateAt, facing: map.gateFacing, outposts: map.towers.map((o) => ({ ...toWorld(o), taken: false })), from: map.from, dir: map.dir,
    rams: [], gateHp: CLASH.gateHp, gateMax: CLASH.gateHp, breached: false };
  // the shut gate as solid as it is drawn: the gate's one hex leaves the arch's mouth open to walk in, so a row of posts (not drawn)
  // stands across it where the doors hang; down when the gate gives way (turn GATE_BAR marks them)
  const wf = map.island.wallFace;
  if (wf) {
    const nx = -wf.uz, nz = wf.ux, gp = toWorld(map.wallGate[0]), ga = gp.x * nx + gp.z * nz, s0 = wf.out + CLASH.door;
    b.props ??= [];
    for (let k = -2.4; k <= 2.41; k += 0.6) b.props.push({ x: wf.ux * s0 + nx * (ga + k), z: wf.uz * s0 + nz * (ga + k), r: 0.42, kind: 'post', turn: GATE_BAR });
  }
  // 위임: the work in order, read from the fight as it stands (so a changed map still serves): a tower still held, up its
  // ladder; both taken, by a ram on its way to shield it; the gate down, the banner
  b.autoGoal = () => {
    const st = b.clash!;
    if (st.breached) return b.flag ?? null;
    const mid = b.units.filter((u) => own(u) && u.rising <= 0), at = mid.length ? { x: mid.reduce((a, u) => a + u.x, 0) / mid.length, z: mid.reduce((a, u) => a + u.z, 0) / mid.length } : st.from ?? st.gate;
    const tower = st.outposts!.filter((o) => !o.taken).sort((p, q) => dist(p, at) - dist(q, at))[0];
    if (tower) return tower;
    const ram = st.rams!.filter((r) => r.wreck === undefined).sort((p, q) => q.s - p.s)[0];
    return ram ?? st.gate;
  };
  const people = legionPeople(army, b.rand);
  const enc: ClashBattle = { battle: b, map, people, legionKinds: legionKindsOf(people), nextAlly: CLASH.first, nextFoe: CLASH.refill, nextRam: CLASH.ramFirst + CLASH.ramEvery, think: 0,
    commander, guards, held, garrisons, dead: new Map(), ramId: 0, bolt: [], boost: siegeBoost(army.route.ch4) };
  enc.nextRam = CLASH.ramFirst + enc.boost.ramEvery;
  encounters.set(b, enc);
  // the siege is already on when the army comes up: the coalition at the foot of the wall, and a ram on its way up the road
  for (let i = 0; i < CLASH.preseed; i++) {
    const p = byWall(map, -map.wallHalf - 0.6 - b.rand() * 6, (b.rand() - 0.5) * 18), t = tileAt(b, p.x, p.z);
    if (t && !t.wall && !t.rampart && !t.ladder) arrive(enc, t, false);
  }
  launchRam(enc, map.wallAt - 34); // (in the bolts' reach about when the army comes up)
  return enc;
}

/** How far up the ridge the army has come (world units from the camp's end). */
export function armyAlong(c: ClashBattle) {
  const men = c.battle.units.filter(own);
  return men.length ? men.reduce((a, u) => a + along(u), 0) / men.length : 0;
}

/** Draw an edge spot for the next arrival: the ones near where the fight is wanted come up most, the far ones now and then. */
function draw(c: ClashBattle, entries: Tile[], aim: number) {
  const b = c.battle, w = entries.map((t) => Math.exp(-Math.abs(along(toWorld(t)) - aim) / CLASH.near) + 0.06);
  let r = b.rand() * w.reduce((a, x) => a + x, 0), i = 0;
  while (i < w.length - 1 && (r -= w[i]) > 0) i++;
  return entries[i];
}

/** Where a coalition man heads: the foot of the wall, somewhere along it; once the gate is down, through it for the yard. */
function siegeAim(c: ClashBattle, wide = true): P {
  const b = c.battle, m = c.map;
  if (b.clash!.breached) return byWall(m, m.wallHalf + 0.8 + b.rand() * (m.length - m.wallAt - 7), (b.rand() - 0.5) * 8);
  for (let k = 0; k < 8; k++) {
    const p = byWall(m, -m.wallHalf - 0.8 - b.rand() * 3.5, (b.rand() - 0.5) * (wide ? 22 : 10)), t = tileAt(b, p.x, p.z); // blades by the gate and its rams, shooters all along
    if (t && !t.wall && !t.rampart && !t.ladder) return p;
  }
  return byWall(m, -m.wallHalf - 1);
}

/** One coalition fighter comes in at a spot, on its own: out of the mist past the edge or the camp, walking (`walk`), or
 *  already on the field (the siege that is on when the army comes up). */
function arrive(c: ClashBattle, at: Tile, walk = true, kind?: UnitKind) {
  const b = c.battle, kinds = c.legionKinds, s = toWorld(at);
  kind ??= kinds[Math.floor(b.rand() * kinds.length)];
  const a = b.rand() * Math.PI * 2, r = b.rand() * 0.6, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
  const t = tileAt(b, x, z);
  if (!t || t.wall || t.rampart) return null;
  const u = addUnitAt(b, 'ally', kind, x, z, CLASH.legionPower * (CLASH.peoplePower[c.people] ?? 1));
  u.tier = UNITS[kind].tier ?? 1;
  const k = Math.sign(across(u)) || 1;
  u.facing = Math.atan2(U.x, U.z); // facing up the ridge, toward the wall
  u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null;
  u.roam = { ...siegeAim(c, !!UNITS[kind].ranged), sight: CLASH.sight };
  if (walk) { // from out in the mist: back past the camp's end, or straight out from its own side's edge
    const out = at === c.map.camp ? { x: -U.x, z: -U.z } : { x: k * N.x, z: k * N.z };
    const l = Math.hypot(out.x, out.z) || 1, d = CLASH.mistWalk;
    u.walkIn = { x: x + (out.x / l) * d, z: z + (out.z / l) * d, t: d / 2.3 };
    u.rising = u.walkIn.t;
    u.facing = Math.atan2(-out.x, -out.z);
  }
  return u;
}

/** One of the Crown's comes out of the castle to fill an empty post: out of its gate at the field's end, on foot across the
 *  yard, and up the stone stairs at the wall's back to the walk or a tower (or only into the yard). Slow to come, a long walk:
 *  the wall is thinned while the army keeps at it. Killed on the way, the post waits for the next. */
function refill(c: ClashBattle, i: number) {
  const b = c.battle, p = c.map.posts[i], g = toWorld(c.map.gate);
  const u = addUnitAt(b, 'enemy', p.kind, g.x + (b.rand() - 0.5) * 1.2, g.z + (b.rand() - 0.5) * 1.2, postPower(p));
  u.tier = UNITS[p.kind].tier ?? 1; u.facing = Math.atan2(-U.x, -U.z);
  u.home = { x: p.x, z: p.z }; u.guard = true; u.guardRole = UNITS[p.kind].ranged ? 'shooter' : 'screen';
  const d = dist(c.map.gateAt, g); u.walkIn = { x: c.map.gateAt.x, z: c.map.gateAt.z, t: d / 2.3 }; u.rising = u.walkIn.t;
  c.held[i] = u;
  if (p.tower >= 0) c.garrisons[p.tower].push(u);
}

/** The coalition sets a ram on the road, this far along, its crew with it. */
function launchRam(c: ClashBattle, s = 4) {
  const b = c.battle, m = c.map, id = ++c.ramId, free = (v: number) => { const t = tileAt(b, onRidge(m, v).x, onRidge(m, v).z); return !!t && !t.wall && !t.rampart && !t.tree; };
  for (let k = 0; k < 20 && !free(s); k++) s += 0.8; // its start blocked (a broken palisade, a tree): a little further up the road
  const p = onRidge(m, s);
  b.clash!.rams!.push({ id, s, x: p.x, z: p.z, yaw: Math.atan2(U.x, U.z) });
  const melee = c.legionKinds.filter((k) => !UNITS[k].ranged);
  const strong = c.boost.strongRams > 0 && s >= 4 ? (c.boost.strongRams--, CLASH.cartCrew) : 0; // a ram the carts brought: better made, better manned
  const crewMax = CLASH.ramCrew + c.boost.extraCrew + strong;
  b.clash!.rams!.at(-1)!.crewMax = crewMax; // the bar over it counts its crew against this
  for (let j = 0; j < crewMax; j++) {
    const spot = tileAt(b, p.x, p.z) ?? m.camp, u = arrive(c, spot, s < 8, melee[Math.floor(b.rand() * melee.length)] ?? c.legionKinds[0]);
    if (u) { u.crew = id; u.roam = undefined; u.hold = true; }
  }
}

/** The rams: up the road at their crews' pace, the head of the column at the gate beating on it; with no crew left, wrecked. */
function ramStep(c: ClashBattle, dt: number) {
  const b = c.battle, st = b.clash!, m = c.map;
  for (const r of st.rams!) {
    if (r.wreck !== undefined) continue;
    const crew = b.units.filter((u) => u.crew === r.id && living(u));
    if (!crew.length) { r.wreck = b.t; b.events.push({ type: 'ramDown', x: r.x, z: r.z }); continue; }
    const ready = crew.filter((u) => u.rising <= 0), pull = Math.min(1.5, ready.length / CLASH.ramCrew);
    const ahead = st.rams!.some((o) => o !== r && o.wreck === undefined && o.s > r.s && o.s - r.s < 3.6); // no closer than its length behind another
    if (r.s < m.ramFront && !ahead) r.s = Math.min(m.ramFront, r.s + CLASH.ramSpeed * pull * dt);
    const p = onRidge(m, r.s), q = onRidge(m, Math.min(r.s + 0.5, m.length));
    r.x = p.x; r.z = p.z; r.yaw = Math.atan2(q.x - p.x, q.z - p.z);
    // the crew: two at either side, walking it along; under the army's shields if two of its own stand close
    // each keeps its own place at the ram (a fallen or new hand never reshuffles the rest), and walks to it rather than jumping
    const taken = new Set(crew.map((u) => u.crewSlot).filter((n) => n !== undefined));
    for (const u of ready) if (u.crewSlot === undefined) { let n = 0; while (taken.has(n)) n++; u.crewSlot = n; taken.add(n); }
    ready.forEach((u) => {
      const j = u.crewSlot!, side = j % 2 ? 1 : -1, back = Math.floor(j / 2) * 1.1 - 0.4, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw);
      const at = { x: r.x + fz * side * 0.75 - fx * back, z: r.z - fx * side * 0.75 - fz * back };
      u.post = at; u.target = null; u.march = u.amove = false;
      const dx = at.x - u.x, dz = at.z - u.z, d = Math.hypot(dx, dz), stepLen = Math.min(d, (CLASH.ramSpeed * 1.5 + 2.5) * dt);
      const nx = d > 0 ? u.x + dx / d * stepLen : u.x, nz = d > 0 ? u.z + dz / d * stepLen : u.z;
      const tt = tileAt(b, nx, nz);
      if (tt && !tt.wall && !tt.rampart) { u.x = nx; u.z = nz; u.tile = tt; }
      u.facing = r.yaw;
      u.cover = b.units.filter((o) => own(o) && dist(o, u) < 2.6).length >= 2;
    });
    // at the gate: beat on it (with both towers standing, only under the army's shields does it tell)
    if (!st.breached && r.s >= m.ramFront - 0.01 && ready.length) {
      const before = st.gateHp!, towersUp = st.outposts!.every((o) => !o.taken), shielded = ready.some((u) => u.cover);
      st.gateHp = Math.max(0, before - (towersUp && !shielded ? 0 : pull) * dt);
      r.hitAt = b.t;
      if (Math.floor(before / 1.5) !== Math.floor(st.gateHp / 1.5)) b.events.push({ type: 'gate', x: r.x, z: r.z, broken: false });
      if (st.gateHp <= 0) breach(c);
    }
  }
  st.rams = st.rams!.filter((r) => r.wreck === undefined || b.t - r.wreck < 6);
  // no ram at it: the gate shored up again while a tower stands
  if (!st.breached && st.outposts!.some((o) => !o.taken) && !st.rams!.some((r) => r.hitAt !== undefined && b.t - r.hitAt < 1))
    st.gateHp = Math.min(st.gateMax!, st.gateHp! + CLASH.gateMend * c.boost.mend * dt);
  // each standing tower's great crossbow: a heavy bolt at the nearest of a ram's crew in reach, now and then
  st.outposts!.forEach((o, i) => {
    if (o.taken || b.t < (c.bolt[i] ?? 0)) return;
    const shooter = c.garrisons[i].find((u) => living(u) && u.rising <= 0 && UNITS[u.kind].ranged && !c.map.posts[c.held.indexOf(u)]?.wall) ?? c.garrisons[i].find((u) => living(u) && u.rising <= 0);
    if (!shooter) return;
    let prey: Unit | null = null;
    for (const u of b.units) if (u.crew !== undefined && living(u) && u.rising <= 0 && dist(u, o) < CLASH.towerReach && (!prey || dist(u, o) < dist(prey, o))) prey = u;
    if (!prey) return;
    c.bolt[i] = b.t + CLASH.towerEvery * c.boost.boltEvery * (0.85 + 0.3 * b.rand());
    b.events.push({ type: 'shoot', id: shooter.id, target: prey.id });
    hurt(b, prey, CLASH.towerBolt, shooter, true, true);
  });
}

const GATE_BAR = 77;
/** The gate gives way: the way through is open, every walker plans its way again, and the coalition pours in. */
function breach(c: ClashBattle) {
  const b = c.battle, st = b.clash!;
  st.breached = true;
  for (const t of c.map.wallGate) t.wall = false;
  if (b.props) b.props = b.props.filter((o) => o.turn !== GATE_BAR);
  const g = toWorld(c.map.wallGate[0]);
  b.events.push({ type: 'gate', x: g.x, z: g.z, broken: true });
  for (const u of b.units) {
    u.route = null;
    if (u.crew !== undefined) { u.crew = undefined; u.hold = false; u.cover = false; }
    if (u.legion) u.roam = { ...siegeAim(c), sight: CLASH.sight };
  }
}

/** The coalition fights whatever it meets on the ground near it; otherwise it makes for the wall's foot (or, the gate down,
 *  the yard), and a man idle by a ram short of hands takes a place at it. One who gets up on the wall is thrown down. */
function legionStep(c: ClashBattle, dt: number) {
  const b = c.battle, st = b.clash!;
  for (const u of b.units) if (u.legion && living(u) && u.tile.rampart) { u.hp -= u.maxHp * CLASH.legionWallDrain * dt; if (u.hp <= 0) { u.hp = 0; u.fallen = true; } }
  const men = b.units.filter((u) => u.legion && living(u) && u.rising <= 0 && u.crew === undefined);
  const gateMen = new Set([c.commander, ...c.guards]);
  const all = b.units.filter((o) => o.side === 'enemy' && living(o) && o.rising <= 0 && !(gateMen.has(o) && !st.out));
  const foes = all.filter((o) => !o.tile.rampart);
  for (const u of men) {
    // a shooter at the wall's foot looses at the men on it; a blade with no one near on the ground goes up a ladder after them
    const shot = UNITS[u.kind].ranged ? (UNITS[u.kind].range ?? 6) : 0, climb = shot ? 0 : CLASH.legionClimb;
    if (u.target && living(u.target) && dist(u, u.target) <= CLASH.sight * 1.3 && (!u.target.tile.rampart || dist(u, u.target) <= Math.max(shot, climb))) continue;
    u.target = null;
    let n: Unit | null = null;
    for (const o of foes) if (dist(u, o) <= BATTLE.aggro && (!n || dist(u, o) < dist(u, n))) n = o;
    if (!n) for (const o of all) if (o.tile.rampart && dist(u, o) <= Math.max(shot, climb) && (!n || dist(u, o) < dist(u, n))) n = o;
    if (n) { u.target = n; u.march = u.amove = false; }
  }
  if (b.t < c.think) return;
  c.think = b.t + CLASH.rethink;
  for (const u of men) if (!u.target) {
    const ram = UNITS[u.kind].ranged || st.breached ? undefined : st.rams!.find((r) => r.wreck === undefined && dist(u, r) < 5 && b.units.filter((o) => o.crew === r.id && living(o)).length < CLASH.ramCrew);
    if (ram) { u.crew = ram.id; u.roam = undefined; u.hold = true; u.march = u.amove = false; continue; }
    let n: Unit | null = null;
    for (const o of foes) if (dist(u, o) < CLASH.sight && (!n || dist(u, o) < dist(u, n))) n = o;
    if (u.roam && st.breached && dist(u, u.roam) < 1.5) u.roam = { ...siegeAim(c), sight: CLASH.sight };
    if (st.breached) u.roam = { x: b.flag!.x, z: b.flag!.z, sight: CLASH.sight }; // the gate down: in through it with the army, on to the banner
    const to = n ?? u.roam;
    if (!to || !tileAt(b, to.x, to.z)) continue;
    if (!n && (dist(u, to) < 1.2 || (u.march && u.post && dist(u.post, to) < 0.5))) continue; // there already, or on its way
    order(b, [u.id], to, false, true);
  }
}

/** Use instead of step() for this field. */
export function stepClashBattle(c: ClashBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  const st = b.clash!, climbed = armyAlong(c);
  // the coalition: one at a time, at uneven gaps, from anywhere along its edge short of the wall; a ram now and then
  const gap = (every: number) => every * (0.35 + 1.3 * b.rand());
  while (b.t >= c.nextAlly) {
    c.nextAlly += gap(CLASH.allyEvery);
    if (b.units.filter((u) => u.legion && living(u)).length < CLASH.allyCap) arrive(c, draw(c, c.map.allyEdge, Math.max(climbed, c.map.wallAt - 20)));
  }
  if (b.t >= c.nextRam) { c.nextRam = b.t + c.boost.ramEvery; if (!st.breached) launchRam(c); }
  // the Crown: an empty post filled from the castle, while its tower stands (the yard's while the gate does); once the gate is
  // down, more come out of the castle into the yard, loose
  while (b.t >= c.nextFoe) {
    c.nextFoe += gap(st.breached ? CLASH.breachEvery : CLASH.refill);
    // till the gate is down: the yard and the wall's walk always; a tower's own top only while it stands
    const open = (p: Post) => !st.breached && (p.tower < 0 || p.wall || !st.outposts![p.tower].taken);
    const empty = c.map.posts.map((_, i) => i).filter((i) => (!c.held[i] || !living(c.held[i]!)) && open(c.map.posts[i]));
    if (empty.length) refill(c, empty[Math.floor(b.rand() * empty.length)]);
    else if (st.breached && living(c.commander) && b.units.filter((u) => u.side === 'enemy' && living(u) && !u.guard).length < CLASH.breachCap) { // the commander down, the castle sends no more
      const kind = CLASH.foeKinds[Math.floor(b.rand() * CLASH.foeKinds.length)], g = toWorld(c.map.gate);
      const u = addUnitAt(b, 'enemy', kind, g.x, g.z, CLASH.foePower);
      u.tier = UNITS[kind].tier ?? 1; u.facing = Math.atan2(-U.x, -U.z);
      u.roam = { ...byWall(c.map, c.map.wallHalf + 1.5), sight: CLASH.sight };
      const d = dist(c.map.gateAt, g); u.walkIn = { x: c.map.gateAt.x, z: c.map.gateAt.z, t: d / 2.3 }; u.rising = u.walkIn.t;
    }
  }
  // a tower is taken when every man of it on the wall near it is down (one still on his way up from the castle, or far out along the walk, not counted)
  c.garrisons.forEach((men, i) => {
    const o = st.outposts![i];
    if (!o.taken && men.every((u) => !living(u) || !u.tile.rampart || dist(u, toWorld(c.map.towers[i])) > CLASH.takeReach)) { o.taken = true; b.events.push({ type: 'outpost', x: o.x, z: o.z }); }
  });
  ramStep(c, dt);
  legionStep(c, dt);
  // close by the banner: the commander rides out with his guard
  if (!st.out && b.units.some((u) => own(u) && u.rising <= 0 && dist(u, b.flag!) < CLASH.rouseNear)) {
    st.out = true;
    for (const u of [c.commander, ...c.guards]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.foe = null; u.think = 0; }
  }
  // the end: the commander down and the banner stood on; or the army gone
  const flag = b.flag!;
  const onFlag = b.units.some((u) => own(u) && dist(u, flag) <= 1.6);
  const guarded = b.units.some((u) => u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, flag) <= 2.6);
  flag.held = !living(c.commander) && onFlag && !guarded ? Math.min(CLASH.banner, flag.held + dt) : 0;
  const end = (won: boolean) => { b.phase = 'over'; b.won = won; b.events.push({ type: 'end', won }); };
  if (flag.held >= CLASH.banner) end(true);
  else if (!b.units.some(own)) end(false);
  // clear the long dead of both hosts out of the reckoning (the army's own stay, for the count after)
  for (const u of b.units) if (u.fallen && !c.dead.has(u) && (u.legion || u.side === 'enemy')) c.dead.set(u, b.t);
  if (c.dead.size > 40) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > CLASH.prune).map(([u]) => u));
    if (gone.size) {
      b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u);
      c.garrisons = c.garrisons.map((g) => g.filter((u) => !gone.has(u))); // a pruned man is long dead: a garrison of none is a taken tower
      c.held = c.held.map((u) => (u && gone.has(u) ? null : u));
    }
  }
}

