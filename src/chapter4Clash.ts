// 4장 3번 노드 · 성문 앞 대회전: an open field before the old capital's gate. The coalition and the Black Crown feed a
// running battle down three roads, each side from its own camp; the army (the player's) fights through it, takes the
// foe's outposts so the coalition comes on from them, draws out the Crown's commander, and takes the banner at the gate.
import { addUnitAt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army } from './army.ts';
import { BATTLE, CLASH, UNITS, type UnitKind } from './data.ts';
import { key, neighbours, rng, toWorld, type Hex } from './hex.ts';
import { type Island, type Tile } from './island.ts';

export const CLASH_FOE = { id: 'blackCrown', name: '검은왕관 본대' } as const;
export const CLASH_LEGION = '연합군';
export const LEGION_SQUAD = 12;
export const COMMANDER_NAME = '왕관 기사단장';

type P = { x: number; z: number };
export interface Chapter4Clash {
  island: Island;
  allyCamp: Tile; foeBanner: Tile;
  lanes: P[][]; // each road, from the coalition's camp to the Crown's banner
  outposts: Tile[]; // one on each road, on the Crown's side of the field
  allySpawn: Tile[]; foeSpawn: Tile[]; // where each road's reinforcements come in, at the field's ends
  commander: Tile;
}
const at = (x: number, r: number): Hex => ({ q: Math.round(x - r / 2), r });
const col = (t: Hex) => t.q + t.r / 2;
const LANE_X = [-7, 0, 7];

export function makeChapter4Clash(seed = 431): Chapter4Clash {
  const random = rng(seed), wob = rng(seed * 7 + 3), ph = [0, 0, 0, 0].map(() => wob() * Math.PI * 2);
  const tiles = new Map<string, Tile>();
  const half = (r: number) => Math.round(11.2 + 0.9 * Math.sin(r * 0.5 + ph[0]) - (Math.abs(r) >= 10 ? Math.abs(r) - 9 : 0) * 1.3);
  // the roads, as points (column, row) from our camp to the gate
  const roads: [number, number][][] = [
    [[-1.5, 10], [-6, 7], [-7, 2], [-7, -3], [-5, -7], [-1, -10]],
    [[0, 10], [0, 5], [0, 0], [0, -4], [0, -7], [0, -10]],
    [[1.5, 10], [6, 7], [7, 2], [7, -3], [5, -7], [1, -10]],
  ];
  const segDist = (x: number, r: number, road: [number, number][]) => {
    let m = Infinity;
    for (let i = 1; i < road.length; i++) {
      const [ax, ar] = road[i - 1], [bx, br] = road[i], dx = bx - ax, dr = br - ar;
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (r - ar) * dr) / (dx * dx + dr * dr)));
      m = Math.min(m, Math.hypot(x - ax - dx * k, (r - ar - dr * k) * 0.87));
    }
    return m;
  };
  for (let r = -11; r <= 11; r++) for (let q = -24; q <= 24; q++) {
    const x = q + r / 2, a = Math.abs(x);
    if (a > half(r)) continue;
    const road = roads.some((w) => segDist(x, r, w) < 0.75);
    const lane = Math.min(...LANE_X.map((l) => Math.abs(x - l)));
    // two low ridges between the roads, and rising ground on the flanks: all of it gentle, walkable
    const ridge = r >= -6 && r <= 5 && Math.abs(a - 3.6 - 0.5 * Math.sin(r * 0.7 + ph[1])) <= 1.1 + 0.4 * Math.sin(r * 0.9 + ph[2]);
    const flank = a >= half(r) - 1.5 && r > -9 && r < 9;
    const h = !road && (ridge || flank) ? 1 : 0;
    // the stream across the middle of the field, forded where the roads cross it
    const stream = !road && r === Math.round(1 + 0.8 * Math.sin(x * 0.4 + ph[3])) && lane > 1.2;
    const camp = r >= 8 || r <= -8;
    const tree = !road && !camp && !stream && h === 1 && random() < (flank ? 0.3 : 0.16);
    const rock = !road && !camp && !stream && !tree && random() < (h ? 0.12 : 0.03);
    tiles.set(key({ q, r }), { q, r, h, ramp: -1, coast: false, continental: true, tree, rock, wall: false,
      ...(stream ? { mud: true } : {}), ...(road ? { road: true, trail: 'dirt' as const } : {}) });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const get = (x: number, r: number) => { const t = tiles.get(key(at(x, r))); if (!t) throw new Error(`clash: no ground at ${x},${r}`); return t; };
  const block = (t: Tile) => { t.coastDefense = 'palisade'; t.wall = true; t.tree = false; delete t.rock; delete t.road; delete t.trail; delete t.mud; };
  for (const t of tiles.values()) {
    const a = Math.abs(col(t));
    if (t.r === -8 && a >= 2.5 && a <= 4.5) block(t); // the Crown's camp fence, open at the middle road and the two sides
    if (t.r === 8 && a >= 2.5 && a <= 4) block(t); // ours
  }
  // broken palisades out on the field, off the roads and the stream
  const debris = [...tiles.values()].filter((t) => !t.road && !t.mud && !t.wall && !t.tree && t.h === 0 && t.r >= -4 && t.r <= 4 && Math.abs(col(t)) > 1.5 && Math.abs(col(t)) < 9.5);
  for (let i = 0; i < 6 && debris.length; i++) block(debris.splice(Math.floor(random() * debris.length), 1)[0]);
  const lanes = roads.map((w) => w.map(([x, r]) => toWorld(get(x, r))));
  const allyCamp = get(0, 9), foeBanner = get(0, -10);
  const outposts = [get(-7, -3), get(0, -4), get(7, -3)];
  const allySpawn = [get(-3, 11), get(0, 11), get(3, 11)], foeSpawn = [get(-3, -11), get(0, -11), get(3, -11)];
  for (const t of [allyCamp, foeBanner, ...outposts, ...allySpawn, ...foeSpawn]) { t.tree = false; delete t.rock; t.h = 0; }
  // beyond the field: the castle's hill behind the Crown, open country elsewhere, all of it in mist
  const massif = new Set<string>();
  for (let r = -24; r <= 26; r++) for (let q = -44; q <= 44; q++) {
    const k = key({ q, r }); if (tiles.has(k)) continue;
    if (r < -12) massif.add(k);
  }
  const island: Island = { seed, clash: true, continental: true, field: 'plain', tiles, camp: allyCamp, graves: foeSpawn, massif };
  return { island, allyCamp, foeBanner, lanes, outposts, allySpawn, foeSpawn, commander: get(0, -9) };
}

export interface ClashBattle {
  battle: Battle; map: Chapter4Clash;
  lane: Map<Unit, number>; // each coalition or Crown fighter's road
  way: Map<Unit, number>; // a Crown fighter's next point down its road
  next: number; waves: number; think: number;
  commander: Unit; guards: Unit[];
  dead: Map<Unit, number>; // when a fighter of either side fell, to clear it away later
  homeHeld: number;
}
const encounters = new WeakMap<Battle, ClashBattle>();
export const clashFor = (b: Battle) => encounters.get(b);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const living = (u: Unit) => !u.fallen;
/** The army's own: not the coalition's. */
const own = (u: Unit) => u.side === 'ally' && !u.legion && living(u);

/** What the field puts in: the Crown at the start (outposts and the commander's yard), for the codex and the prep screen. */
export function clashHost() {
  const kinds: UnitKind[] = [...Array(3)].flatMap(() => ['crownShield', 'crownPike', 'crownCrossbow'] as UnitKind[]);
  kinds.push('crownKnight', ...Array<UnitKind>(CLASH.guards).fill('crownGuard'));
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

export function startClashBattle(army: Army, seed = 431): ClashBattle {
  const map = makeChapter4Clash(seed);
  const selected = { ...army, soldiers: army.soldiers.filter((s) => (s.squad ?? 1) > 0).slice(0, CLASH.deployed), route: { ...army.route, chapter: 4, realm: 'west' as const } };
  const b = startBattle(map.island, selected, seed, false, false, undefined, { waves: [], tiers: [] });
  b.island = map.island;
  b.foeMight = 1; b.huts = undefined; b.features = undefined; b.tactics = [];
  b.waves = [[]]; b.tiers = [[]]; b.wave = 0; b.nextWave = Infinity; // no ordinary waves; this field brings its own and decides the end
  const banner = toWorld(map.foeBanner);
  b.flag = { ...banner, tile: map.foeBanner, held: 0 };
  const foe = (kind: UnitKind, p: P, power: number, guard: boolean) => {
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = 0;
    if (guard) { u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = 'screen'; }
    return u;
  };
  // each outpost: a shield, a pike and a crossbow standing by it
  map.outposts.forEach((t) => {
    const o = toWorld(t);
    (['crownShield', 'crownPike', 'crownCrossbow'] as UnitKind[]).forEach((k, i) => foe(k, { x: o.x + (i - 1) * 0.9, z: o.z - (k === 'crownCrossbow' ? 0.9 : 0) }, CLASH.foePower, true));
  });
  const c = toWorld(map.commander);
  const commander = foe('crownKnight', c, CLASH.commanderPower, true);
  commander.captain = true;
  const guards = [...Array(CLASH.guards)].map((_, i) => foe('crownGuard', { x: c.x + (i - 1.5) * 1.0, z: c.z + 1.1 }, CLASH.foePower, true));
  const home = toWorld(map.allyCamp);
  b.clash = { outposts: map.outposts.map((t) => ({ ...toWorld(t), owner: 'enemy' as const, held: 0 })), home: { ...home, held: 0 }, commander: commander.id, out: false };
  const enc: ClashBattle = { battle: b, map, lane: new Map(), way: new Map(), next: CLASH.first, waves: 0, think: 0, commander, guards, dead: new Map(), homeHeld: 0 };
  encounters.set(b, enc);
  return enc;
}

function spawn(c: ClashBattle, side: 'ally' | 'enemy', lane: number, n: number) {
  const b = c.battle, kinds = side === 'ally' ? CLASH.legionKinds : CLASH.foeKinds;
  const s = toWorld((side === 'ally' ? c.map.allySpawn : c.map.foeSpawn)[lane]);
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(b.rand() * kinds.length)];
    const x = s.x + (i - (n - 1) / 2) * 0.9, z = s.z + (b.rand() - 0.5) * 0.6;
    if (!tileAt(b, x, z)) continue;
    const u = addUnitAt(b, side, kind, x, z, side === 'ally' ? CLASH.legionPower : CLASH.foePower);
    u.tier = UNITS[kind].tier ?? 1;
    u.facing = side === 'ally' ? Math.PI : 0;
    c.lane.set(u, lane);
    if (side === 'ally') { u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null; }
    else { c.way.set(u, c.map.lanes[lane].length - 2); u.home = c.map.lanes[lane][c.map.lanes[lane].length - 2]; }
  }
}

/** Where a road's coalition is making for: its outpost while the Crown holds it, then the gate. */
function laneGoal(c: ClashBattle, lane: number): P {
  const o = c.battle.clash!.outposts[lane];
  if (o.owner === 'enemy') return o;
  const road = c.map.lanes[lane];
  return living(c.commander) ? road[road.length - 2] : road[road.length - 1];
}

function legionStep(c: ClashBattle) {
  const b = c.battle;
  const men = b.units.filter((u) => u.legion && living(u) && u.rising <= 0);
  const foes = b.units.filter((o) => o.side === 'enemy' && living(o) && o.rising <= 0);
  for (const u of men) {
    if (u.target && living(u.target) && dist(u, u.target) <= BATTLE.aggro * 1.5) continue;
    u.target = null;
    let n: Unit | null = null;
    for (const o of foes) if (dist(u, o) <= BATTLE.aggro && (!n || dist(u, o) < dist(u, n))) n = o;
    if (n) { u.target = n; u.march = u.amove = false; }
  }
  if (b.t < c.think) return;
  c.think = b.t + CLASH.rethink;
  for (let l = 0; l < 3; l++) {
    const free = men.filter((u) => !u.target && c.lane.get(u) === l);
    if (free.length) order(b, free.map((u) => u.id), laneGoal(c, l), false, true);
  }
}

/** The Crown's reinforcements walk down their road toward our camp, point by point; whatever comes near, they fight. */
function foeMarch(c: ClashBattle) {
  for (const [u, i] of c.way) {
    if (!living(u)) { c.way.delete(u); continue; }
    if (i > 0 && u.home && dist(u, u.home) < 1.6) {
      const road = c.map.lanes[c.lane.get(u)!];
      c.way.set(u, i - 1); u.home = road[i - 1];
    }
  }
}

function outposts(c: ClashBattle, dt: number) {
  const b = c.battle, st = b.clash!;
  st.outposts.forEach((o) => {
    const mine = b.units.some((u) => own(u) && u.rising <= 0 && dist(u, o) <= CLASH.outpostReach);
    const ours = mine || b.units.some((u) => u.legion && living(u) && dist(u, o) <= CLASH.outpostReach);
    const theirs = b.units.some((u) => u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, o) <= CLASH.outpostGuard);
    if (o.owner === 'enemy') {
      o.held = mine && !theirs ? o.held + dt : Math.max(0, o.held - dt);
      if (o.held >= CLASH.capture) { o.owner = 'ally'; o.held = 0; }
    } else {
      o.held = theirs && !ours ? o.held + dt : Math.max(0, o.held - dt);
      if (o.held >= CLASH.recapture) { o.owner = 'enemy'; o.held = 0; }
    }
  });
  if (!st.out && st.outposts.filter((o) => o.owner === 'ally').length >= CLASH.need) {
    st.out = true; // the commander rides out with his guard
    for (const u of [c.commander, ...c.guards]) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; u.foe = null; u.think = 0; }
  }
}

/** Use instead of step() for this field. */
export function stepClashBattle(c: ClashBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  if (b.t >= c.next) {
    c.next = b.t + CLASH.every; c.waves++;
    const allies = b.units.filter((u) => u.legion && living(u)).length;
    const foes = b.units.filter((u) => u.side === 'enemy' && living(u)).length;
    const more = Math.floor(c.waves / CLASH.foeGrowEvery);
    for (let l = 0; l < 3; l++) {
      if (allies + l * CLASH.allyPer < CLASH.allyCap) spawn(c, 'ally', l, CLASH.allyPer);
      if (foes + l * CLASH.foePer < CLASH.foeCap) spawn(c, 'enemy', l, CLASH.foePer + (l === 1 ? CLASH.foeCentre : 0) + more);
    }
  }
  legionStep(c);
  foeMarch(c);
  outposts(c, dt);
  // the end: the commander down and the banner stood on; or the army gone, or the Crown standing on our camp
  const flag = b.flag!, st = b.clash!;
  const onFlag = b.units.some((u) => own(u) && dist(u, flag) <= 1.6);
  const guarded = b.units.some((u) => u.side === 'enemy' && living(u) && u.rising <= 0 && dist(u, flag) <= 2.6);
  flag.held = !living(c.commander) && onFlag && !guarded ? Math.min(CLASH.banner, flag.held + dt) : 0;
  const atHome = b.units.some((u) => u.side === 'enemy' && living(u) && dist(u, st.home) <= CLASH.outpostReach);
  const homeKept = b.units.some((u) => u.side === 'ally' && living(u) && dist(u, st.home) <= CLASH.outpostGuard);
  st.home.held = atHome && !homeKept ? st.home.held + dt : Math.max(0, st.home.held - dt);
  const end = (won: boolean) => { b.phase = 'over'; b.won = won; b.events.push({ type: 'end', won }); };
  if (flag.held >= CLASH.banner) end(true);
  else if (!b.units.some(own) || st.home.held >= CLASH.campLoss) end(false);
  // clear the long dead of both hosts out of the reckoning (the army's own stay, for the count after)
  for (const u of b.units) if (u.fallen && !c.dead.has(u) && (u.legion || u.side === 'enemy')) c.dead.set(u, b.t);
  if (c.dead.size > 40) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > CLASH.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) { c.dead.delete(u); c.lane.delete(u); } }
  }
}
