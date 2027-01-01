// 4장 5번 노드 · 왕궁 결전: the last fight of the chapter, in two parts on one field.
// 1단계 계단 돌파: the army comes into the palace courtyard from the south. A broad stair climbs to the terrace before the palace's
// great doors, a narrow stair at either side; the Crown holds the yard, the stairs and the terrace (its crossbows along it), and more
// come out onto the terrace from the side doors now and then while the great doors stand. The doors are hacked down like a barricade.
// 2단계 알현실: the doors down, the king stands from his throne at the far end of the hall. His moves:
//  검은 칙령: a long line marked on the floor (orange), then he runs it down, striking whoever is on it.
//  근위대 소집: guards come out of two of the hall's four side doors.
//  왕관의 위압: once, below half: the army about him thrown back and held a moment.
//  최후의 왕좌: below 30%, back to his throne behind a shield held by four priests at the braziers; it breaks when they are down.
//  샹들리에: one of the hall's chandeliers marked (orange ring) and brought down on whoever stands under it, the king too.
// The king down: won.
import { addUnitAt, hurt, order, place, startBattle, strikeWorks, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army } from './army.ts';
import { THRONE, UNITS, type UnitKind } from './data.ts';
import { LEGION_SQUAD, legionKindsOf, legionPeople } from './chapter4Clash.ts';
import { key, neighbours, toWorld } from './hex.ts';
import { type Island, type Tile } from './island.ts';

type P = { x: number; z: number };
// the field, in world units: the army goes north (toward -z)
const K = 1.5; // the palace's scale: a king's seat, laid out large
const YARD = { z0: 11 * K, z1: 34 * K, w: 14 * K }; // the courtyard
const SIDE = { z0: 12 * K, z1: 33 * K, x0: 17 * K, x1: 24 * K }; // a walled side yard either side (|x| x0..x1), out of reach
const STAIR = { z0: 2 * K, z1: 11 * K, main: 6.5 * K, sideIn: 9.6 * K, sideOut: 13 * K }; // the stairs: the broad one in the middle, a narrow one at either side
const TERRACE = { z0: -3 * K, z1: 2 * K, w: 14 * K };
const FACADE = { z0: -5.2 * K, z1: -3 * K, door: 1.5 * K }; // the palace front, the great doors across the middle of it
const DOOR_FACE = [-2, -1, 0, 1, 2].map((x) => ({ x, z: -3.7 }));
const HALL = { z0: -36 * K, z1: -5.2 * K, w: 12 * K }; // the throne hall
const TOP = 3; // the terrace's and the hall's level
const PILLARS = [-13, -26, -39].flatMap((z) => [-1, 1].map((s) => ({ x: s * 15, z }))); // along the walls only, clear of the priests: twenty of them hid the fight
const NAVE_FIRES = [-13, -19.5, -26, -32.5, -39].flatMap((z) => [-1, 1].map((s) => ({ x: s * 5.9, z: z + 3.2 }))); // down the nave
const BRAZIERS = [{ x: -12.2, z: -22.7 }, { x: 12.2, z: -22.7 }, { x: -12.2, z: -35.7 }, { x: 12.2, z: -35.7 }]; // between the rows: where the priests stand
const CHANDELIERS = [-15, -24.5, -34].flatMap((z) => [{ x: -4.8, z }, { x: 4.8, z }]);
const SIDE_DOORS = [{ x: -16.5, z: -16.2 }, { x: 16.5, z: -16.2 }, { x: -16.5, z: -29.2 }, { x: 16.5, z: -29.2 }];
const SEAT = { x: 0, z: -47.25 }, THRONE_AT = { x: 0, z: -50.4 };
const DAIS = { z: -44.4, w: 6.75 };

export interface Chapter4Throne {
  island: Island; camp: Tile;
  doorTiles: Tile[]; doorFront: Tile[]; // the great doors' spots, and the open spots before them on the terrace
  doorFace: P[]; // the points along their face men strike at
  stairs: { z0: number; z1: number; main: number; sideIn: number; sideOut: number };
  hall: typeof HALL; facade: typeof FACADE; yard: typeof YARD; terrace: typeof TERRACE; side: typeof SIDE; dais: typeof DAIS;
  pillars: P[]; fires: P[]; braziers: P[]; chandeliers: P[]; sideDoors: P[]; seat: P; throneAt: P;
}

const levelAt = (z: number) => (z > STAIR.z1 ? 0 : z <= STAIR.z0 ? TOP : Math.min(TOP, Math.max(1, Math.ceil((STAIR.z1 - z) / (3 * K)))));

export function makeChapter4Throne(seed = 619): Chapter4Throne {
  const tiles = new Map<string, Tile>();
  const near = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
  for (let r = -22; r <= 21; r++) for (let q = -26; q <= 26; q++) {
    const p = toWorld({ q, r }), ax = Math.abs(p.x);
    let t: Tile | null = null;
    const base = (h: number): Tile => ({ q, r, h, ramp: -1, coast: false, continental: true, tree: false, wall: false });
    if (p.z > YARD.z0 && p.z <= YARD.z1 && ax < YARD.w) { t = base(0); t.trail = 'paved'; t.road = true; }
    else if (p.z > SIDE.z0 - 1 && p.z <= YARD.z1 && ax >= YARD.w && ax < SIDE.x0) { t = base(0); t.wall = true; } // the wall between the courtyard and a side yard
    else if (p.z > SIDE.z0 && p.z <= SIDE.z1 && ax >= SIDE.x0 && ax < SIDE.x1) { t = base(0); t.trail = 'paved'; t.road = true; }
    else if (p.z > STAIR.z0 && p.z <= STAIR.z1 && ax < STAIR.sideOut) {
      t = base(levelAt(p.z)); t.trail = 'paved'; t.road = true; t.stair = true;
      if (ax >= STAIR.main && ax < STAIR.sideIn) { t.wall = true; delete t.road; delete t.stair; } // the stone flanks between the stairs
    } else if (p.z > TERRACE.z0 && p.z <= TERRACE.z1 && ax < TERRACE.w) { t = base(TOP); t.trail = 'paved'; t.road = true; }
    else if (p.z > FACADE.z0 && p.z <= FACADE.z1 && ax < TERRACE.w) { t = base(TOP); t.wall = true; t.trail = 'paved'; if (ax < FACADE.door) t.gate = true; }
    else if (p.z > HALL.z0 && p.z <= HALL.z0 + 0 + (HALL.z1 - HALL.z0) && ax < HALL.w) {
      t = base(TOP); t.hall = true; t.trail = 'paved'; t.road = true;
      if (ax < 3) t.carpet = true;
      if (p.z < DAIS.z && ax < DAIS.w) t.h = TOP + 1; // the dais
      if (near(p, THRONE_AT) < 1.6) { t.wall = true; delete t.road; }
      if (PILLARS.some((c) => near(p, c) < 1.3) || BRAZIERS.some((c) => near(p, c) < 0.9)) { t.wall = true; delete t.road; delete t.carpet; }
    }
    if (t) tiles.set(key({ q, r }), t);
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));
  const all = [...tiles.values()];
  const nearestOf = (list: Tile[], p: P) => list.reduce((m, t) => (near(toWorld(t), p) < near(toWorld(m), p) ? t : m));
  const doorTiles = all.filter((t) => t.gate);
  const doorFront = [...new Set(doorTiles.flatMap((t) => neighbours(t).map((n) => tiles.get(key(n))).filter((o): o is Tile => !!o && !o.wall && toWorld(o).z > FACADE.z1 - 0.1)))];
  const camp = nearestOf(all.filter((t) => !t.wall), { x: 0, z: 30 * K });
  const island: Island = { seed, throne: true, continental: true, relief: 0.75, field: 'plain', tiles, camp, graves: [nearestOf(all.filter((t) => !t.wall), SEAT)], axis: { x: 0, z: -1 }, gate: { x: 0, z: FACADE.z0 } };
  return { island, camp, doorTiles, doorFront, doorFace: DOOR_FACE, stairs: STAIR, hall: HALL, facade: FACADE, yard: YARD, terrace: TERRACE, side: SIDE, dais: DAIS,
    pillars: PILLARS, fires: NAVE_FIRES, braziers: BRAZIERS, chandeliers: CHANDELIERS, sideDoors: SIDE_DOORS, seat: SEAT, throneAt: THRONE_AT };
}

type Act = { k: 'edict'; wind: number; from: P; to: P; hit: Set<number>; facing: number } | { k: 'chand'; i: number; at: number } | null;
export interface ThroneBattle {
  battle: Battle; map: Chapter4Throne; king: Unit; guards: Unit[]; priests: Unit[];
  nextWave: number; act: Act; chandAct: { i: number; at: number } | null;
  at: Record<string, number>; // when each of the king's moves next comes
  awed: boolean; shieldHp: number; // the health he is held at while the shield stands
  seatHold: P | null; // where he is held while he winds up or sits
  broke: number; // when the shield broke (for the record)
  sideKinds: UnitKind[]; sideAt: number; // the side yards' fight: the coalition's kinds there, when it is next looked at
  dead: Map<Unit, number>;
}
const encounters = new WeakMap<Battle, ThroneBattle>();
export const throneFor = (b: Battle) => encounters.get(b);
const living = (u: Unit) => !u.fallen;
const own = (u: Unit) => u.side === 'ally' && !u.legion && !u.sideshow && living(u);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** Set a unit down at a spot outright (place() only steps to a neighbouring tile). */
const jump = (b: Battle, u: Unit, x: number, z: number) => { const t = tileAt(b, x, z); if (!t || t.wall) return; u.x = x; u.z = z; u.tile = t; u.route = null; };

/** Everything of the Crown in the palace at the start (the waves and the summoned besides). */
export function throneHost() {
  const kinds: UnitKind[] = [...THRONE.yard, ...THRONE.stairs, ...THRONE.sideStairs.flat(), ...THRONE.terrace, ...THRONE.doorGuard, ...THRONE.guard, 'crownKing'];
  return { waves: [kinds], tiers: [kinds.map((k) => UNITS[k].tier ?? 1)] };
}

export function startThroneBattle(army: Army, seed = 619): ThroneBattle {
  const map = makeChapter4Throne(seed);
  const selected = { ...army, soldiers: army.soldiers.filter((s) => (s.squad ?? 1) > 0).slice(0, THRONE.deployed), route: { ...army.route, chapter: 4, realm: 'west' as const } };
  const b = startBattle(map.island, selected, seed, false, false, undefined, { waves: [], tiers: [] });
  b.island = map.island;
  b.foeMight = 1; b.huts = undefined; b.features = undefined; b.tactics = [];
  b.waves = [[]]; b.tiers = [[]]; b.wave = 0; b.nextWave = Infinity;
  const open = (p: P) => { const t = tileAt(b, p.x, p.z); return !!t && !t.wall; };
  const openNear = (p: P) => { for (const r of [0, 0.7, 1.3, 2]) for (let a = 0; a < 8; a++) { const q = { x: p.x + Math.cos(a * 0.8) * r, z: p.z + Math.sin(a * 0.8) * r }; if (open(q)) return q; } return p; };
  const south = 0; // facing the army (toward +z)
  const post = (kind: UnitKind, p: P, power = THRONE.foePower) => {
    const q = openNear(p), u = addUnitAt(b, 'enemy', kind, q.x, q.z, power);
    u.tier = UNITS[kind].tier ?? 1; u.facing = south;
    u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = UNITS[kind].ranged ? 'shooter' : 'screen';
    return u;
  };
  const row = (kinds: UnitKind[], z: number, w: number, x0 = 0) => kinds.map((k, j) => post(k, { x: x0 + (kinds.length > 1 ? (j / (kinds.length - 1) - 0.5) * w : 0), z }));
  // the yard: loose, in two knots either side of the way up; they come at the army as it comes in
  row(THRONE.yard, 15 * K, 14 * K).forEach((u) => { u.guard = false; u.home = undefined; u.guardRole = undefined; u.roam = { x: u.x, z: u.z + 4 * K, sight: THRONE.sight }; });
  row(THRONE.stairs, 6.2 * K, 9 * K);
  THRONE.sideStairs.forEach((kinds, s) => row(kinds, 6 * K, 1.6 * K, (s ? 1 : -1) * 11.3 * K));
  row(THRONE.terrace, 0.6 * K, 22 * K);
  row(THRONE.doorGuard, -1.4 * K, 5.5 * K);
  // the hall: the king on his throne, his guard round the dais
  const king = addUnitAt(b, 'enemy', 'crownKing', SEAT.x, SEAT.z, THRONE.kingPower);
  king.tier = 4; king.facing = south; king.home = { ...SEAT }; king.guard = true; king.captain = true;
  const guards = THRONE.guard.map((k, j) => post(k, { x: (j - 1.5) * 1.6, z: DAIS.z + 1.5 }));
  b.throne = {
    phase: 1, doors: { x: 0, z: (FACADE.z0 + FACADE.z1) / 2, hp: THRONE.doorHp, max: THRONE.doorHp, broken: false }, king: king.id, riseUntil: Infinity, shield: false,
    priests: [], braziers: BRAZIERS.map((p) => ({ ...p })), chandeliers: CHANDELIERS.map((p) => ({ ...p, fallen: false })), sideDoors: SIDE_DOORS.map((p) => ({ ...p })),
    edict: null, seat: { ...SEAT }, throneAt: { ...THRONE_AT },
  };
  b.flag = { x: SEAT.x, z: SEAT.z, tile: tileAt(b, SEAT.x, SEAT.z)!, held: 0 };
  const c: ThroneBattle = { battle: b, map, king, guards, priests: [], nextWave: THRONE.waveFirst, act: null, chandAct: null, at: {}, awed: false, shieldHp: 0, seatHold: null, broke: 0, dead: new Map(), sideKinds: legionKindsOf(legionPeople(army, () => 0)).filter((k) => !UNITS[k].ranged), sideAt: 0 };
  encounters.set(b, c);
  return c;
}

const kingSays = (b: Battle, k: Unit, move: import('./battle.ts').GeneralMove, extra: Partial<{ x: number; z: number; facing: number; r: number; len: number; target: number }> = {}) =>
  b.events.push({ type: 'boss', id: k.id, move, ...extra });

/** The side yards: the coalition coming in at their south end and the Crown out of the palace at their north, kept at it.
 *  Melee only (nobody shoots over the wall), not the army's to order or to count. */
function sideFight(c: ThroneBattle) {
  const b = c.battle;
  for (const s of [-1, 1]) {
    const inYard = (u: Unit) => living(u) && u.sideshow && Math.sign(u.x) === s;
    for (const side of ['ally', 'enemy'] as const) {
      const here = b.units.filter((u) => inYard(u) && u.side === side);
      if (here.length < THRONE.sideEach && b.rand() < 0.5) {
        const kinds = side === 'ally' ? c.sideKinds : THRONE.sideCrown, kind = kinds[Math.floor(b.rand() * kinds.length)];
        const p = { x: s * (SIDE.x0 + 1.5 + b.rand() * (SIDE.x1 - SIDE.x0 - 3)), z: side === 'ally' ? SIDE.z1 - 1.5 : SIDE.z0 + 1.5 }, t = tileAt(b, p.x, p.z);
        if (kind && t && !t.wall) {
          const u = addUnitAt(b, side, kind, p.x, p.z, 1);
          u.tier = UNITS[kind].tier ?? 1; u.sideshow = true; u.summoned = true; u.facing = side === 'ally' ? Math.PI : 0; u.post = null;
          if (side === 'ally') { u.legion = true; u.armyId = -2; u.squad = LEGION_SQUAD; }
          u.roam = { x: p.x, z: side === 'ally' ? SIDE.z0 + 2 : SIDE.z1 - 2, sight: 6 };
          u.rising = 0.6; b.events.push({ type: 'rise', id: u.id });
        }
      }
      // the coalition's men are allies and walk only by order: sent on up the yard
      if (side === 'ally') for (const u of here) if (u.rising <= 0 && !(u.march && u.post)) order(b, [u.id], { x: u.roam!.x, z: u.roam!.z }, false, true);
    }
  }
}

/** The great doors give way: the hall opens, the king stands. */
function openDoors(c: ThroneBattle) {
  const b = c.battle, th = b.throne!;
  th.doors.broken = true; th.doors.hp = 0; th.phase = 2;
  for (const t of c.map.doorTiles) { t.wall = false; t.road = true; t.trail = 'paved'; t.carpet = Math.abs(toWorld(t).x) < 2; }
  for (const u of b.units) u.route = null;
  b.events.push({ type: 'gate', x: th.doors.x, z: th.doors.z, broken: true });
  th.riseUntil = b.t + THRONE.rise;
  c.at.edict = b.t + THRONE.rise + THRONE.edictFirst; c.at.summon = b.t + THRONE.rise + THRONE.summonFirst; c.at.chand = b.t + THRONE.rise + THRONE.chandFirst;
  for (const u of c.guards) if (living(u)) { u.guard = false; u.home = undefined; u.guardRole = undefined; }
  // whoever of the Crown still on the terrace falls back into the hall with the army after them
  for (const u of b.units) if (u.side === 'enemy' && living(u) && u.guard && !u.sideshow && u !== c.king) { u.guard = false; u.home = undefined; u.guardRole = undefined; }
}

/** Guards out of two of the side doors. */
function summon(c: ThroneBattle) {
  const b = c.battle, th = b.throne!;
  const up = b.units.filter((u) => u.side === 'enemy' && living(u) && !u.sideshow && u !== c.king && !c.priests.includes(u)).length;
  if (up >= THRONE.summonCap) return;
  const doors = [...th.sideDoors].sort(() => b.rand() - 0.5).slice(0, 2);
  kingSays(b, c.king, 'summon');
  for (const d of doors) THRONE.summon.forEach((kind, j) => {
    const p = { x: d.x + (d.x > 0 ? -0.9 : 0.9), z: d.z + (j - 0.5) * 0.9 }, t = tileAt(b, p.x, p.z);
    if (!t || t.wall) return;
    const u = addUnitAt(b, 'enemy', kind, p.x, p.z, THRONE.foePower);
    u.tier = UNITS[kind].tier ?? 1; u.facing = d.x > 0 ? -Math.PI / 2 : Math.PI / 2; u.rising = 0.6; b.events.push({ type: 'rise', id: u.id });
  });
}

/** 최후의 왕좌: back to the throne, the priests come to the braziers. */
function raiseShield(c: ThroneBattle) {
  const b = c.battle, th = b.throne!, k = c.king;
  th.shield = true; c.shieldHp = k.hp; c.act = null; th.edict = null;
  jump(b, k, SEAT.x, SEAT.z); k.facing = 0; k.home = { ...SEAT }; k.guard = true; k.foe = null; k.route = null;
  kingSays(b, k, 'throne', { x: SEAT.x, z: SEAT.z });
  c.priests = th.braziers.map((br, n) => {
    const p = { x: br.x + (br.x > 0 ? -1.3 : 1.3), z: br.z + 0.6 };
    const u = addUnitAt(b, 'enemy', 'crownPriest', p.x, p.z, THRONE.priestPower);
    u.tier = 3; u.home = { x: u.x, z: u.z }; u.guard = true; u.guardRole = 'shooter'; u.facing = Math.atan2(SEAT.x - u.x, SEAT.z - u.z);
    u.rising = 0.8; b.events.push({ type: 'rise', id: u.id });
    th.priests[n] = { ...p, id: u.id, alive: true };
    return u;
  });
}

/** Use instead of step() for this field. */
export function stepThroneBattle(c: ThroneBattle, dt: number) {
  const b = c.battle;
  if (b.phase === 'over' || !Number.isFinite(dt) || dt <= 0) return;
  const k = c.king, th = b.throne!;
  const hold = c.seatHold;
  step(b, dt);
  if ((b.phase as Battle['phase']) === 'over') return;
  // the king held where he winds up (or seated behind his shield): whatever the field did, he is put back
  if (hold && living(k)) jump(b, k, hold.x, hold.z);
  if (th.phase === 1) {
    // the great doors, hacked at by every army man at them
    const { took } = strikeWorks(b, b.units.filter(own), c.map.doorFace,
      { deep: 0, near: THRONE.hackReach + 1.5, shot: 5, dmg: (u, ranged) => (ranged ? THRONE.hackRanged : THRONE.hack) * UNITS[u.kind].cooldown }, dt);
    if (took > 0) {
      const before = th.doors.hp;
      th.doors.hp = Math.max(0, th.doors.hp - took);
      if (Math.floor(before / 10) !== Math.floor(th.doors.hp / 10)) b.events.push({ type: 'gate', x: th.doors.x, z: th.doors.z, broken: false });
      if (th.doors.hp <= 0) openDoors(c);
    }
    // more out of the side doors onto the terrace while the great doors stand
    if (th.phase === 1 && b.t >= c.nextWave) {
      c.nextWave = b.t + THRONE.waveEvery;
      for (const s of [-1, 1]) THRONE.wave.forEach((kind, j) => {
        const p = { x: s * 12.6 * K, z: 0.3 + (j - 1) * 0.9 }, t = tileAt(b, p.x, p.z);
        if (!t || t.wall) return;
        const u = addUnitAt(b, 'enemy', kind, p.x, p.z, THRONE.foePower);
        u.tier = UNITS[kind].tier ?? 1; u.facing = Math.PI / 2 * -s; u.rising = 0.6; b.events.push({ type: 'rise', id: u.id });
        u.roam = { x: 0, z: 4 * K, sight: THRONE.sight };
      });
    }
    if (b.t >= c.sideAt) { c.sideAt = b.t + THRONE.sideEvery; sideFight(c); }
    // the king, out of reach behind the doors, is not to be worn down by anything
    k.hp = k.maxHp;
  } else if (living(k)) {
    if (b.t < th.riseUntil) { k.hp = k.maxHp; jump(b, k, SEAT.x, SEAT.z); k.facing = 0; }
    else {
      if (k.guard && !th.shield) { k.guard = false; k.home = undefined; }
      if (th.shield) {
        // held behind the shield: he heals a little, up to the mark, while the priests stand
        c.shieldHp = Math.min(k.maxHp * (THRONE.throneAt + 0.1), c.shieldHp + k.maxHp * THRONE.throneHeal * dt);
        k.hp = Math.max(k.hp, c.shieldHp);
        c.priests.forEach((p, n) => { if (!living(p) && th.priests[n].alive) th.priests[n].alive = false; });
        if (c.priests.every((p) => !living(p))) {
          th.shield = false; c.broke = b.t; k.guard = false; k.home = undefined; k.stun = Math.max(k.stun, THRONE.broken);
          kingSays(b, k, 'shieldBreak');
        }
      } else if (k.hp < k.maxHp * THRONE.throneAt && !c.priests.length) raiseShield(c);
      // 왕관의 위압: once, below half
      if (!c.awed && !th.shield && k.hp < k.maxHp * THRONE.aweAt) {
        c.awed = true; c.act = null; th.edict = null; c.seatHold = null;
        kingSays(b, k, 'awe', { x: k.x, z: k.z, r: THRONE.aweReach });
        for (const u of b.units) {
          if (u.side !== 'ally' || !living(u) || u.rising > 0) continue;
          const d = dist(u, k);
          if (d > THRONE.aweReach) continue;
          const nx = (u.x - k.x) / (d || 1), nz = (u.z - k.z) / (d || 1), push = THRONE.awePush * (1 - d / THRONE.aweReach * 0.5);
          for (let s = push; s > 0.2; s -= 0.3) { const t = tileAt(b, u.x + nx * s, u.z + nz * s); if (t && !t.wall && Math.abs(t.h - u.tile.h) <= 1) { place(b, u, u.x + nx * s, u.z + nz * s); break; } }
          u.stun = Math.max(u.stun, THRONE.aweStun * (u.hero ? 0.5 : 1));
        }
      }
      // 검은 칙령
      const a = c.act;
      if (a?.k === 'edict') {
        if (b.t < a.wind) { c.seatHold = { x: a.from.x, z: a.from.z }; k.facing = a.facing; k.cd = Math.max(k.cd, 0.3); }
        else {
          c.seatHold = null;
          const dx = a.to.x - k.x, dz = a.to.z - k.z, d = Math.hypot(dx, dz), s = Math.min(d, THRONE.edictSpeed * dt);
          if (d < 0.15 || k.stun > 0) { c.act = null; th.edict = null; kingSays(b, k, 'edict', { x: k.x, z: k.z }); }
          else {
            const nx = k.x + (dx / d) * s, nz = k.z + (dz / d) * s, t = tileAt(b, nx, nz);
            if (!t || t.wall) { c.act = null; th.edict = null; }
            else {
              place(b, k, nx, nz); k.facing = a.facing; k.cd = Math.max(k.cd, 0.4); k.foe = null;
              for (const o of b.units) {
                if (o.side === k.side || !living(o) || o.rising > 0 || a.hit.has(o.id) || dist(o, k) > THRONE.edictWidth) continue;
                a.hit.add(o.id);
                b.events.push({ type: 'attack', id: k.id, target: o.id, charge: true });
                hurt(b, o, UNITS[k.kind].dmg * k.power * THRONE.edictDmg, k, false);
                if (living(o)) o.stun = Math.max(o.stun, THRONE.edictStun * (o.hero ? 0.6 : 1));
              }
            }
          }
        }
      } else if (!th.shield && k.stun <= 0 && b.t >= (c.at.edict ?? Infinity)) {
        c.at.edict = b.t + 2;
        // the thickest knot of the army in range, run through and a little past
        let best: Unit | null = null, score = 0;
        for (const o of b.units) {
          if (o.side === k.side || !living(o) || o.rising > 0) continue;
          const d = dist(o, k);
          if (d < THRONE.edictFrom || d > THRONE.edictRange) continue;
          const n = b.units.filter((x) => x.side === o.side && living(x) && dist(x, o) <= 2).length;
          if (n > score) { score = n; best = o; }
        }
        if (best) {
          const dx = best.x - k.x, dz = best.z - k.z, d = Math.hypot(dx, dz), len = d + THRONE.edictOver;
          let end = { x: k.x, z: k.z }, last = k.tile;
          for (let s = 0.4; s <= len; s += 0.4) {
            const p = { x: k.x + (dx / d) * s, z: k.z + (dz / d) * s }, t = tileAt(b, p.x, p.z);
            if (!t || t.wall || Math.abs(t.h - last.h) > 1) break;
            end = p; last = t;
          }
          if (dist(end, k) > THRONE.edictFrom) {
            const facing = Math.atan2(dx, dz);
            c.act = { k: 'edict', wind: b.t + THRONE.edictWind, from: { x: k.x, z: k.z }, to: end, hit: new Set(), facing };
            c.seatHold = { x: k.x, z: k.z };
            c.at.edict = b.t + THRONE.edictEvery;
            th.edict = { x0: k.x, z0: k.z, x1: end.x, z1: end.z, until: b.t + THRONE.edictWind };
            kingSays(b, k, 'edictAim', { x: end.x, z: end.z, facing, len: dist(end, k) });
          }
        }
      }
      if (th.shield) c.seatHold = { ...SEAT };
      else if (c.act?.k !== 'edict') c.seatHold = null;
      // 근위대 소집
      if (b.t >= (c.at.summon ?? Infinity)) { c.at.summon = b.t + THRONE.summonEvery; summon(c); }
    }
    // 샹들리에
    const ca = c.chandAct;
    if (ca && b.t >= ca.at) {
      const ch = th.chandeliers[ca.i];
      ch.fallen = true; ch.warnUntil = undefined; c.chandAct = null;
      kingSays(b, k, 'chand', { x: ch.x, z: ch.z, r: THRONE.chandRadius });
      for (const o of b.units) {
        if (!living(o) || o.rising > 0 || dist(o, ch) > THRONE.chandRadius) continue;
        if (o === k) { if (!th.shield && b.t >= th.riseUntil) { hurt(b, k, k.maxHp * THRONE.chandKing, k, false, true); k.stun = Math.max(k.stun, THRONE.chandKingStun); } continue; }
        hurt(b, o, THRONE.chandDmg * (o.side === 'enemy' ? 1.2 : o.hero ? 0.6 : 1), k, false, true);
        if (living(o)) o.stun = Math.max(o.stun, 1);
      }
      // where it lies, the floor is cluttered but walkable
    } else if (!ca && b.t >= th.riseUntil && b.t >= (c.at.chand ?? Infinity)) {
      c.at.chand = b.t + 2;
      let best = -1, score = 0;
      th.chandeliers.forEach((ch, i) => {
        if (ch.fallen) return;
        const n = b.units.filter((o) => own(o) && o.rising <= 0 && dist(o, ch) <= THRONE.chandRadius + 0.6).length;
        const s = n + (dist(k, ch) <= THRONE.chandRadius + 1 ? 0.5 : 0);
        if (n > 0 && s > score) { score = s; best = i; }
      });
      if (best >= 0) {
        c.at.chand = b.t + THRONE.chandEvery;
        const ch = th.chandeliers[best];
        c.chandAct = { i: best, at: b.t + THRONE.chandWind }; ch.warnUntil = b.t + THRONE.chandWind;
        kingSays(b, k, 'chandAim', { x: ch.x, z: ch.z, r: THRONE.chandRadius });
      }
    }
  }
  if (!living(k)) {
    b.phase = 'over'; b.won = true;
    const by = b.units.filter(own).sort((p, q) => dist(p, k) - dist(q, k))[0];
    if (by) b.events.push({ type: 'finisher', id: k.id, by: by.id, ranged: !!UNITS[by.kind].ranged });
    b.events.push({ type: 'end', won: true });
    return;
  }
  if (!b.units.some(own)) { b.phase = 'over'; b.won = false; b.events.push({ type: 'end', won: false }); return; }
  for (const u of b.units) if (u.fallen && (u.side === 'enemy' || u.sideshow) && !c.dead.has(u) && u !== k && !c.priests.includes(u)) c.dead.set(u, b.t);
  if (c.dead.size > 30) {
    const gone = new Set([...c.dead].filter(([, t]) => b.t - t > THRONE.prune).map(([u]) => u));
    if (gone.size) { b.units = b.units.filter((u) => !gone.has(u)); for (const u of gone) c.dead.delete(u); }
  }
}

/** For the HUD: the king's share of health, and the state of the fight. */
export function throneStatus(c: ThroneBattle) {
  const th = c.battle.throne!;
  return { phase: th.phase, door: th.doors.hp / th.doors.max, king: c.king.hp / c.king.maxHp, shield: th.shield, priests: th.priests.filter((p) => p.alive).length, rising: c.battle.t < th.riseUntil };
}
