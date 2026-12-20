// 4장 3번 노드 · 능선 대회전: a long ridge runs from the coalition's camp (south-west) up to the old capital's gate
// (north-east). The Black Crown keeps coming up its north-west slope out of the mist, and out of the gate; the coalition up
// its south-east slope and out of its camp; they clash wherever they meet. The entries near the army are drawn the most,
// so the fighting goes on around it and moves up the ridge with it. Far up the ridge the commander rides out of the gate;
// with him down, the army takes the banner at the gate.
import { addUnitAt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { repOf, type Army } from './army.ts';
import { BATTLE, CLASH, PEOPLES, UNITS, type Origin, type UnitKind } from './data.ts';
import { dist as hexDist, key, neighbours, rng, toWorld } from './hex.ts';
import { type Island, type Tile } from './island.ts';

export const CLASH_FOE = { id: 'blackCrown', name: '검은왕관 본대' } as const;
export const CLASH_LEGION = '연합군';
export const LEGION_SQUAD = 12;
export const COMMANDER_NAME = '왕관 기사단장';

type P = { x: number; z: number };
export interface Chapter4Clash {
  island: Island;
  camp: Tile; gate: Tile; // the army's start, the banner before the gate
  from: P; dir: P; length: number; // the ridge's line: from the camp end, its direction, how long
  foeEntries: Tile[]; allyEntries: Tile[]; // marked spots along each side's edge (the mist banks stand over the Crown's)
  foeEdge: Tile[]; allyEdge: Tile[]; // every spot each side's fighters may come in at: its low edge, and the gate or the camp
  gateAt: P; gateFacing: number; // where the gatehouse stands past the field's end, and the way it looks (radians, y)
  outposts: Tile[]; // the middles of the Crown's small camps on the crest, nearest the army first
}
// the ridge's ends in world units: the camp's end (south-west) and the gate's (north-east)
const A = { x: -41, z: 14 }, B = { x: 41, z: -14 }; // (widened left and right in 0.201)
const W = 17, H = 9.4; // the field's half-width and half-height in hex columns and rows: (c/W)^4 + (r/H)^4 <= 1 (view.ts's mist follows it)
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x }; // N: toward the south-east side
const K = LEN / 65.8; // spots along the ridge were first laid out for a ridge 65.8 long
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;

export function makeChapter4Clash(seed = 431): Chapter4Clash {
  const random = rng(seed), wob = rng(seed * 7 + 3), ph = [0, 0, 0, 0].map(() => wob() * Math.PI * 2);
  const tiles = new Map<string, Tile>();
  const crest = (s: number) => 2.4 * Math.sin(s * 0.085 + ph[0]) + 1.2 * Math.sin(s * 0.21 + ph[1]);
  const saddle = (s: number) => Math.abs(s - 24 * K) < 3.5 || Math.abs(s - 45 * K) < 3.5; // two low places on the crest
  for (let r = -10; r <= 10; r++) for (let q = -26; q <= 26; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    const edge = (c / W) ** 4 + (r / H) ** 4;
    if (edge > 1 + 0.06 * Math.sin(c * 0.9 + r * 0.7 + ph[2])) continue;
    const s = along(p), d = across(p) - crest(s), dd = Math.abs(d);
    let h = dd < 4.2 ? 2 : dd < 9.5 ? 1 : 0;
    if (h === 2 && (saddle(s) || s < 7)) h = 1;
    const road = dd < 1.3 && s > 3;
    const tree = !road && h === 1 && random() < 0.1, rock = !road && !tree && random() < (h === 2 ? 0.07 : 0.04);
    const mud = !road && !tree && !rock && h === 0 && random() < 0.06;
    tiles.set(key({ q, r }), { q, r, h, ramp: -1, coast: false, continental: true, tree, rock, wall: false,
      ...(mud ? { mud: true } : {}), ...(road ? { road: true, trail: 'dirt' as const } : {}) });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  // the Crown's two small camps on the crest, short of the gate: a ring of stakes, open where the road runs through and here
  // and there between
  const onCrest = (s: number) => [...tiles.values()].reduce((m, t) => {
    const f = (x: Tile) => Math.abs(along(toWorld(x)) - s) + Math.abs(across(toWorld(x)) - crest(along(toWorld(x))));
    return f(t) < f(m) ? t : m;
  });
  const outposts = CLASH.outposts.map((f) => onCrest(f * LEN));
  for (const o of outposts) {
    o.tree = false; delete o.rock; delete o.mud;
    const near = [...tiles.values()].filter((t) => hexDist(t, o) <= 2);
    const ring = near.filter((t) => hexDist(t, o) === 2).sort((a, b) => Math.atan2(toWorld(a).z - toWorld(o).z, toWorld(a).x - toWorld(o).x) - Math.atan2(toWorld(b).z - toWorld(o).z, toWorld(b).x - toWorld(o).x));
    ring.forEach((t, i) => { if (!t.road && i % 4 !== 1) { t.coastDefense = 'palisade'; t.wall = true; t.tree = false; delete t.rock; delete t.mud; } });
    for (const t of near) if (!t.wall) { t.tree = false; delete t.rock; delete t.mud; }
  }
  const camped = (t: Tile) => outposts.some((o) => hexDist(t, o) <= 3);
  // a few broken palisades on the slopes, left from earlier fighting
  const slopes = [...tiles.values()].filter((t) => t.h === 1 && !t.road && !t.tree && !t.coast && !camped(t));
  for (let i = 0; i < 7 && slopes.length; i++) {
    const t = slopes.splice(Math.floor(random() * slopes.length), 1)[0];
    t.coastDefense = 'palisade'; t.wall = true; delete t.rock; delete t.mud;
  }
  const all = [...tiles.values()].filter((t) => !t.wall);
  const nearest = (p: P) => all.reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(v.x - p.x, v.z - p.z) ? t : m; });
  const at = (s: number, d: number) => ({ x: A.x + U.x * s + N.x * d, z: A.z + U.z * s + N.z * d });
  const camp = nearest(at(5, 0)), gate = nearest(at(LEN - 4, crest(LEN - 4)));
  // the entries: edge tiles of the low ground, strung along the ridge on either side
  const edgeOn = (s: number, side: number) => {
    const ring = all.filter((t) => t.coast && t.h === 0 && Math.sign(across(toWorld(t)) - crest(along(toWorld(t)))) === side);
    return ring.reduce((m, t) => (Math.abs(along(toWorld(t)) - s) < Math.abs(along(toWorld(m)) - s) ? t : m));
  };
  const foeEntries = [10, 22, 34, 46, 57].map((s) => edgeOn(s * K, -1)).concat(gate);
  const allyEntries = [8, 20, 32, 44, 55].map((s) => edgeOn(s * K, 1)).concat(camp);
  const edge = (side: number) => all.filter((t) => t.coast && t.h === 0 && !t.tree && Math.sign(across(toWorld(t)) - crest(along(toWorld(t)))) === side);
  const foeEdge = [...edge(-1), gate], allyEdge = [...edge(1), camp];
  for (const t of [camp, gate, ...foeEntries, ...allyEntries, ...foeEdge, ...allyEdge]) { delete t.rock; delete t.mud; }
  for (const t of [camp, gate, ...foeEntries, ...allyEntries]) t.tree = false;
  // past the gate's end: a forecourt level with the crest, the gatehouse on it, the castle's hill behind; open land elsewhere
  const gateAt = at(LEN + 5.5, crest(LEN));
  const massif = new Set<string>(), forecourt = new Map<string, number>();
  for (let r = -24; r <= 24; r++) for (let q = -56; q <= 56; q++) {
    const k = key({ q, r }); if (tiles.has(k)) continue;
    const p = toWorld({ q, r }), s = along(p), d = Math.abs(across(p) - crest(Math.min(s, LEN)));
    if (s > LEN - 6 && s < LEN + 9 && d < 16) forecourt.set(k, 2);
    else if (s >= LEN + 9 || (s > LEN - 14 && d < 26 && across(p) < 0)) massif.add(k);
  }
  const island: Island = { seed, clash: true, relief: 1.5, gate: gateAt, continental: true, field: 'plain', tiles, camp, graves: foeEntries.slice(0, -1), massif, seabed: forecourt }; // graves: the Crown's edge entries (the mist banks stand over them), not the gate
  return { island, camp, gate, from: A, dir: U, length: LEN, foeEntries, allyEntries, foeEdge, allyEdge, gateAt, gateFacing: Math.atan2(-U.x, -U.z), outposts };
}

export interface ClashBattle {
  battle: Battle; map: Chapter4Clash;
  nextAlly: number; nextFoe: number; think: number;
  people: Origin; legionKinds: UnitKind[]; // the coalition's people (the army's best friends among the villages) and its fighters
  commander: Unit; guards: Unit[];
  garrisons: Unit[][]; // each camp's men, in the order of map.outposts
  dead: Map<Unit, number>; // when a fighter of either host fell, to clear it away later
}
const encounters = new WeakMap<Battle, ClashBattle>();
export const clashFor = (b: Battle) => encounters.get(b);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const living = (u: Unit) => !u.fallen;
/** The army's own: not the coalition's. */
const own = (u: Unit) => u.side === 'ally' && !u.legion && living(u);

/** What stands at the gate from the start, for the prep screen and the record (the bands that come later are endless). */
export function clashHost() {
  const kinds: UnitKind[] = ['crownKnight', ...Array<UnitKind>(CLASH.guards).fill('crownGuard')];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

/** The coalition's people: the one of the three the army stands best with; with none ahead, any of those level at the top. */
export function legionPeople(army: Army, rand: () => number): Origin {
  const top = Math.max(...PEOPLES.map((o) => repOf(army, o))), best = PEOPLES.filter((o) => repOf(army, o) === top);
  return best[Math.floor(rand() * best.length)] ?? 'coast';
}
/** What that people sends: its 2티어 foot most of all, its 3티어 now and then; few shooters (no 3티어 ones), and no riders
 *  (they would outrun the line). */
export function legionKindsOf(o: Origin): UnitKind[] {
  const of = (t: number, ranged: boolean) => (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].origin === o && (UNITS[k].tier ?? 1) === t && !UNITS[k].mounted && !!UNITS[k].ranged === ranged);
  const melee = of(2, false);
  return melee.length ? [...melee, ...melee, ...melee, ...of(2, true), ...of(3, false)] : [...CLASH.legionKinds];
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
    u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = 'screen';
    return u;
  };
  const commander = post('crownKnight', { x: g.x + map.dir.x * 0.8, z: g.z + map.dir.z * 0.8 }, CLASH.commanderPower);
  commander.captain = true;
  const side = { x: -map.dir.z, z: map.dir.x };
  const guards = [...Array(CLASH.guards)].map((_, i) => post('crownGuard', { x: g.x - map.dir.x * 1.2 + side.x * (i - 1.5) * 1.05, z: g.z - map.dir.z * 1.2 + side.z * (i - 1.5) * 1.05 }, CLASH.foePower));
  // each small camp: a handful about its middle, holding it; they go for whoever comes close, and no further
  const garrisons = map.outposts.map((o) => {
    const m = toWorld(o);
    return CLASH.garrison.map((kind, i) => {
      const a = (i / CLASH.garrison.length) * Math.PI * 2, r = i === 0 ? 0 : 2.1;
      const u = post(kind, { x: m.x + Math.cos(a) * r, z: m.z + Math.sin(a) * r }, CLASH.foePower);
      u.outpost = true; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'reserve';
      return u;
    });
  });
  b.clash = { commander: commander.id, out: false, gate: map.gateAt, facing: map.gateFacing, outposts: map.outposts.map((o) => ({ ...toWorld(o), taken: false })), from: map.from, dir: map.dir };
  const people = legionPeople(army, b.rand);
  const enc: ClashBattle = { battle: b, map, people, legionKinds: legionKindsOf(people), nextAlly: CLASH.first, nextFoe: CLASH.first, think: 0, commander, guards, garrisons, dead: new Map() };
  encounters.set(b, enc);
  // the fight is already on when the army comes up: both hosts at it along the middle of the ridge
  for (let i = 0; i < CLASH.preseed * 2; i++) {
    const side = i % 2 ? 'enemy' : 'ally', f = 0.2 + 0.55 * ((Math.floor(i / 2) + b.rand() * 0.8) / CLASH.preseed);
    const sAt = f * map.length, k = side === 'ally' ? 1 : -1, d = k * (1.2 + b.rand() * 3.5);
    const p = { x: A.x + U.x * sAt + N.x * d, z: A.z + U.z * sAt + N.z * d }, t = tileAt(b, p.x, p.z);
    if (t && !t.wall) arrive(enc, side, t, false);
  }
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

/** The edge spot nearest a place along the ridge. */
const nearestEdge = (edge: Tile[], to: Tile) => edge.reduce((m, t) => (Math.abs(along(toWorld(t)) - along(toWorld(to))) < Math.abs(along(toWorld(m)) - along(toWorld(to))) ? t : m));

/** The far side's low edge, for a fighter of this side, about this far along the ridge. */
function crossTo(c: ClashBattle, side: 'ally' | 'enemy', s: number): P {
  const edge = side === 'enemy' ? c.map.allyEdge.filter((t) => t !== c.map.camp) : c.map.foeEdge.filter((t) => t !== c.map.gate);
  const at = Math.max(4, Math.min(c.map.length - 6, s));
  return toWorld(edge.reduce((m, t) => (Math.abs(along(toWorld(t)) - at) < Math.abs(along(toWorld(m)) - at) ? t : m)));
}

/** One fighter comes in at a spot, on its own: no band, no ranks; out of the mist past the edge, walking (`walk`), or already
 *  on the field (the fight that is on when the army comes up). */
function arrive(c: ClashBattle, side: 'ally' | 'enemy', at: Tile, walk = true) {
  const b = c.battle, kinds = side === 'ally' ? c.legionKinds : CLASH.foeKinds, s = toWorld(at);
  const kind = kinds[Math.floor(b.rand() * kinds.length)];
  const a = b.rand() * Math.PI * 2, r = b.rand() * 0.6, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
  const t = tileAt(b, x, z);
  if (!t || t.wall) return;
  const u = addUnitAt(b, side, kind, x, z, side === 'ally' ? CLASH.legionPower * (CLASH.peoplePower[c.people] ?? 1) : CLASH.foePower);
  u.tier = UNITS[kind].tier ?? 1;
  const k = Math.sign(across(u)) || 1;
  u.facing = Math.atan2(-k * N.x, -k * N.z); // facing up the slope, toward the crest
  if (side === 'ally') { u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null; }
  // each heads straight across the ridge for the far side's low edge, a little up or down from where it came in (from the
  // gate: down the ridge), and fights only what it meets on the way
  u.roam = { ...crossTo(c, side, along(u) + (at === c.map.gate ? -12 : (b.rand() - 0.5) * 8)), sight: CLASH.sight };
  if (walk) { // from out in the mist: past the gate, back past the camp's end, or straight out from its own side's edge
    const m = c.map, g = toWorld(m.gate);
    const out = at === m.gate ? { x: m.gateAt.x - x, z: m.gateAt.z - z } : at === m.camp ? { x: -U.x, z: -U.z } : { x: k * N.x, z: k * N.z };
    const l = Math.hypot(out.x, out.z) || 1, d = at === m.gate ? Math.hypot(m.gateAt.x - g.x, m.gateAt.z - g.z) : CLASH.mistWalk;
    u.walkIn = { x: x + (out.x / l) * d, z: z + (out.z / l) * d, t: d / 2.3 };
    u.rising = u.walkIn.t;
    u.facing = Math.atan2(-out.x, -out.z);
  }
}

/** Both hosts: each fighter crosses the ridge for the far side and fights only what it meets on the way (within
 *  CLASH.sight), so the fight spreads all along the crest rather than piling up in one or two places. Across, it works its way
 *  along the far edge: the coalition up toward the gate, the Crown down toward the camp. */
function legionStep(c: ClashBattle) {
  const b = c.battle;
  const men = b.units.filter((u) => u.legion && living(u) && u.rising <= 0);
  const gateMen = new Set([c.commander, ...c.guards]);
  const foes = b.units.filter((o) => o.side === 'enemy' && living(o) && o.rising <= 0 && !(gateMen.has(o) && !b.clash!.out));
  for (const u of men) {
    if (u.target && living(u.target) && dist(u, u.target) <= CLASH.sight * 1.3) continue;
    u.target = null;
    let n: Unit | null = null;
    for (const o of foes) if (!o.guard && dist(u, o) <= BATTLE.aggro && (!n || dist(u, o) < dist(u, n))) n = o;
    if (n) { u.target = n; u.march = u.amove = false; }
  }
  if (b.t < c.think) return;
  c.think = b.t + CLASH.rethink;
  for (const u of b.units) if (u.roam && u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, u.roam) < 2.5)
    u.roam = { ...crossTo(c, 'enemy', along(u) - 10), sight: CLASH.sight };
  for (const u of men) if (!u.target) {
    if (u.roam && dist(u, u.roam) < 2.5) u.roam = { ...crossTo(c, 'ally', along(u) + 10), sight: CLASH.sight };
    let n: Unit | null = null;
    for (const o of foes) if (!o.guard && dist(u, o) < CLASH.sight && (!n || dist(u, o) < dist(u, n))) n = o; // the camps' men they fight only when by them
    const to = n ?? u.roam;
    if (to && tileAt(b, to.x, to.z) && !(u.march && !n && u.post && dist(u.post, to) < 0.5)) order(b, [u.id], to, false, true);
  }
}

/** Use instead of step() for this field. */
export function stepClashBattle(c: ClashBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  const st = b.clash!, climbed = armyAlong(c);
  // one at a time, at uneven gaps, each side from anywhere along its edge
  const gap = (every: number) => every * (0.35 + 1.3 * b.rand());
  while (b.t >= c.nextAlly) {
    c.nextAlly += gap(CLASH.allyEvery);
    if (b.units.filter((u) => u.legion && living(u)).length < CLASH.allyCap) arrive(c, 'ally', draw(c, c.map.allyEdge, climbed - 2));
  }
  while (b.t >= c.nextFoe) {
    c.nextFoe += gap(CLASH.foeEvery / (1 + b.t / CLASH.foeRamp));
    if (b.units.filter((u) => u.side === 'enemy' && living(u) && !u.guard).length < CLASH.foeCap) {
      // a camp still standing sends out its own now and then
      const camps = c.map.outposts.filter((_, i) => !st.outposts![i].taken);
      const edge = st.marching ? c.map.foeEdge.filter((t) => along(toWorld(t)) > CLASH.marchSafe) : c.map.foeEdge; // 행군 중: none come in by the army
      arrive(c, 'enemy', camps.length && b.rand() < CLASH.fromCamp * camps.length ? nearestEdge(edge, draw(c, camps, climbed + 8)) : draw(c, edge, climbed + 8)); // a standing camp draws more in out of the mist by it
    }
  }
  c.garrisons.forEach((men, i) => {
    const o = st.outposts![i];
    if (!o.taken && men.every((u) => !living(u))) { o.taken = true; b.events.push({ type: 'outpost', x: o.x, z: o.z }); }
  });
  legionStep(c);
  // far enough up the ridge, or close by the gate: the commander rides out with his guard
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
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u); }
  }
}
