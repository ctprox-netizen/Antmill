// 4장 3번 노드 · 능선 대회전: a long ridge runs from the coalition's camp (south-west) up to the old capital's gate
// (north-east). The Black Crown keeps coming up its north-west slope out of the mist, and out of the gate; the coalition up
// its south-east slope and out of its camp; they clash wherever they meet. The entries near the army are drawn the most,
// so the fighting goes on around it and moves up the ridge with it. Far up the ridge the commander rides out of the gate;
// with him down, the army takes the banner at the gate.
import { addUnitAt, order, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army } from './army.ts';
import { BATTLE, CLASH, UNITS, type UnitKind } from './data.ts';
import { key, neighbours, rng, toWorld } from './hex.ts';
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
  foeEntries: Tile[]; allyEntries: Tile[]; // where each side's bands come in (the gate is the Crown's last, the camp ours)
  gateAt: P; gateFacing: number; // where the gatehouse stands past the field's end, and the way it looks (radians, y)
}
// the ridge's ends in world units: the camp's end (south-west) and the gate's (north-east)
const A = { x: -30, z: 13.5 }, B = { x: 30, z: -13.5 };
const LEN = Math.hypot(B.x - A.x, B.z - A.z), U = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN }, N = { x: -U.z, z: U.x }; // N: toward the south-east side
const along = (p: P) => (p.x - A.x) * U.x + (p.z - A.z) * U.z;
const across = (p: P) => (p.x - A.x) * N.x + (p.z - A.z) * N.z;

export function makeChapter4Clash(seed = 431): Chapter4Clash {
  const random = rng(seed), wob = rng(seed * 7 + 3), ph = [0, 0, 0, 0].map(() => wob() * Math.PI * 2);
  const tiles = new Map<string, Tile>();
  const crest = (s: number) => 2.4 * Math.sin(s * 0.085 + ph[0]) + 1.2 * Math.sin(s * 0.21 + ph[1]);
  const saddle = (s: number) => Math.abs(s - 24) < 3.5 || Math.abs(s - 45) < 3.5; // two low places on the crest
  for (let r = -10; r <= 10; r++) for (let q = -20; q <= 20; q++) {
    const c = q + r / 2, p = toWorld({ q, r });
    const edge = (c / 12.6) ** 4 + (r / 9.4) ** 4;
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
  // a few broken palisades on the slopes, left from earlier fighting
  const slopes = [...tiles.values()].filter((t) => t.h === 1 && !t.road && !t.tree && !t.coast);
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
  const foeEntries = [10, 22, 34, 46, 57].map((s) => edgeOn(s, -1)).concat(gate);
  const allyEntries = [8, 20, 32, 44, 55].map((s) => edgeOn(s, 1)).concat(camp);
  for (const t of [camp, gate, ...foeEntries, ...allyEntries]) { t.tree = false; delete t.rock; delete t.mud; }
  // past the gate's end: a forecourt level with the crest, the gatehouse on it, the castle's hill behind; open land elsewhere
  const gateAt = at(LEN + 5.5, crest(LEN));
  const massif = new Set<string>(), forecourt = new Map<string, number>();
  for (let r = -24; r <= 24; r++) for (let q = -44; q <= 44; q++) {
    const k = key({ q, r }); if (tiles.has(k)) continue;
    const p = toWorld({ q, r }), s = along(p), d = Math.abs(across(p) - crest(Math.min(s, LEN)));
    if (s > LEN - 6 && s < LEN + 9 && d < 16) forecourt.set(k, 2);
    else if (s >= LEN + 9 || (s > LEN - 14 && d < 26 && across(p) < 0)) massif.add(k);
  }
  const island: Island = { seed, clash: true, relief: 1.5, gate: gateAt, continental: true, field: 'plain', tiles, camp, graves: foeEntries.slice(0, -1), massif, seabed: forecourt }; // graves: the Crown's edge entries (the mist banks stand over them), not the gate
  return { island, camp, gate, from: A, dir: U, length: LEN, foeEntries, allyEntries, gateAt, gateFacing: Math.atan2(-U.x, -U.z) };
}

export interface ClashBattle {
  battle: Battle; map: Chapter4Clash;
  next: number; waves: number; think: number;
  commander: Unit; guards: Unit[];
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
  b.clash = { commander: commander.id, out: false, gate: map.gateAt, facing: map.gateFacing };
  const enc: ClashBattle = { battle: b, map, next: CLASH.first, waves: 0, think: 0, commander, guards, dead: new Map() };
  encounters.set(b, enc);
  return enc;
}

/** How far up the ridge the army has come (world units from the camp's end). */
export function armyAlong(c: ClashBattle) {
  const men = c.battle.units.filter(own);
  return men.length ? men.reduce((a, u) => a + along(u), 0) / men.length : 0;
}

/** Draw entries for a side's bands: the ones near where the fight is wanted come up most, the far ones now and then. */
function draw(c: ClashBattle, entries: Tile[], aim: number, n: number) {
  const b = c.battle, pool = entries.map((t) => ({ t, w: Math.exp(-Math.abs(along(toWorld(t)) - aim) / CLASH.near) + 0.12 }));
  const out: Tile[] = [];
  while (out.length < n && pool.length) {
    let r = b.rand() * pool.reduce((a, e) => a + e.w, 0), i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
    out.push(pool.splice(i, 1)[0].t);
  }
  return out;
}

function band(c: ClashBattle, side: 'ally' | 'enemy', at: Tile, n: number) {
  const b = c.battle, kinds = side === 'ally' ? CLASH.legionKinds : CLASH.foeKinds, s = toWorld(at);
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(b.rand() * kinds.length)];
    const a = i * 2.4, r = 0.3 + 0.35 * Math.sqrt(i), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    const t = tileAt(b, x, z);
    if (!t || t.wall) continue;
    const u = addUnitAt(b, side, kind, x, z, side === 'ally' ? CLASH.legionPower : CLASH.foePower);
    u.tier = UNITS[kind].tier ?? 1;
    const k = Math.sign(across(u)) || 1;
    u.facing = Math.atan2(-k * N.x, -k * N.z); // facing up the slope, toward the crest
    if (side === 'ally') { u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; u.post = null; }
  }
}

/** The coalition fights whatever is near; with nothing near, it goes for the nearest of the Crown's, or up the ridge. */
function legionStep(c: ClashBattle) {
  const b = c.battle;
  const men = b.units.filter((u) => u.legion && living(u) && u.rising <= 0);
  const foes = b.units.filter((o) => o.side === 'enemy' && living(o) && o.rising <= 0 && !(o.guard && !b.clash!.out));
  for (const u of men) {
    if (u.target && living(u.target) && dist(u, u.target) <= BATTLE.aggro * 1.5) continue;
    u.target = null;
    let n: Unit | null = null;
    for (const o of foes) if (dist(u, o) <= BATTLE.aggro && (!n || dist(u, o) < dist(u, n))) n = o;
    if (n) { u.target = n; u.march = u.amove = false; }
  }
  if (b.t < c.think) return;
  c.think = b.t + CLASH.rethink;
  const ahead = Math.min(c.map.length - 8, armyAlong(c) + 10);
  const up = { x: A.x + U.x * ahead, z: A.z + U.z * ahead };
  for (const u of men) if (!u.target) {
    let n: Unit | null = null;
    for (const o of foes) if (dist(u, o) < 26 && (!n || dist(u, o) < dist(u, n))) n = o;
    const to = n ?? up;
    if (tileAt(b, to.x, to.z)) order(b, [u.id], to, false, true);
  }
}

/** Use instead of step() for this field. */
export function stepClashBattle(c: ClashBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  const st = b.clash!, climbed = armyAlong(c);
  if (b.t >= c.next) {
    c.next = b.t + CLASH.every; c.waves++;
    const allies = b.units.filter((u) => u.legion && living(u)).length;
    const foes = b.units.filter((u) => u.side === 'enemy' && living(u)).length;
    const more = Math.floor(c.waves / CLASH.foeGrowEvery);
    draw(c, c.map.allyEntries, climbed - 2, CLASH.bands).forEach((t, i) => { if (allies + i * CLASH.allyBand < CLASH.allyCap) band(c, 'ally', t, CLASH.allyBand); });
    draw(c, c.map.foeEntries, climbed + 8, CLASH.bands).forEach((t, i) => { if (foes + i * CLASH.foeBand < CLASH.foeCap) band(c, 'enemy', t, CLASH.foeBand + more); });
  }
  legionStep(c);
  // far enough up the ridge, or close by the gate: the commander rides out with his guard
  if (!st.out && (climbed >= CLASH.rouse * c.map.length || b.units.some((u) => own(u) && dist(u, b.flag!) < 12))) {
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
