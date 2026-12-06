// One island battle, simulated without any drawing. Every unit moves and fights on its own;
// tiles only decide where you can walk (cliffs need a ramp) and how high you stand.
import { BATTLE, SKILLS, UNITS, WAVES, wavesFor, type UnitKind } from './data.ts';
import { dist, fromWorld, key, neighbours, rng, toWorld } from './hex.ts';
import { linked, walk, type Island, type Tile } from './island.ts';
import type { Army, BattleResult } from './army.ts';

export interface Unit {
  id: number;
  side: 'ally' | 'enemy';
  kind: UnitKind;
  squad: number; // -1 for enemies
  hero: boolean;
  armyId: number; // soldier or hero id in the army, 0 for enemies
  hp: number;
  maxHp: number;
  x: number; z: number;
  tile: Tile; // the tile under it
  post: { x: number; z: number } | null; // allies: its place in the squad's formation
  march: boolean; // allies: walking to a new post, not stopping to fight
  foe: Unit | null;
  think: number; // seconds until it next looks around
  cd: number;
  stun: number;
  rising: number; // enemies: seconds left climbing out of the fog
  charged: boolean; // chargers: already spent the first blow
  fallen: boolean;
  kills: number;
  facing: number; // radians, 0 = +z
  route: { goal: string; from: Tile; path: Tile[] } | null;
}

export interface Squad { members: Unit[]; hero: Unit | null; heroId: number; skill: 'rally' | 'wall' | null; ready: number; buffUntil: number }

export type BattleEvent =
  | { type: 'attack'; id: number; target: number }
  | { type: 'shoot'; id: number; target: number }
  | { type: 'hit'; id: number }
  | { type: 'fall'; id: number }
  | { type: 'rise'; id: number }
  | { type: 'skill'; squad: number }
  | { type: 'house'; tile: Tile }
  | { type: 'fog'; tiles: string[]; wave: number }
  | { type: 'fogLift' }
  | { type: 'end'; won: boolean };

export interface Battle {
  island: Island;
  n: number; // which island of the run, from 1
  boss: boolean;
  waves: UnitKind[][];
  t: number;
  units: Unit[];
  squads: Squad[];
  houses: Map<string, number>; // house tile key -> hp
  wave: number; // index of the wave being fought or announced next
  phase: 'wait' | 'fog' | 'landing' | 'fight' | 'over';
  timer: number;
  landing: Tile[];
  fog: Set<string>; // tile keys (land and sea) under fog
  fogUntil: number;
  queue: UnitKind[];
  rallyUntil: Map<number, number>; // unit id -> time
  events: BattleEvent[];
  won: boolean | null;
  rand: () => number;
  nextId: number;
}

export function startBattle(island: Island, army: Army, seed: number, boss = false): Battle {
  const n = army.island;
  const waves = wavesFor(n).map((count) => {
    const chargers = Math.floor(count * WAVES.chargerShare);
    return [...Array(count)].map((_, i): UnitKind => (i % 3 === 1 && i / 3 < chargers ? 'charger' : 'skeleton'));
  });
  if (boss) waves[waves.length - 1].push('general');
  const b: Battle = {
    island, n, boss, waves, t: 0, units: [], squads: [], houses: new Map(island.houses.map((h) => [key(h), BATTLE.houseHp])),
    wave: 0, phase: 'wait', timer: BATTLE.firstWave, landing: [], fog: new Set(), fogUntil: 0, queue: [],
    rallyUntil: new Map(), events: [], won: null, rand: rng(seed), nextId: 1,
  };
  for (const q of army.squads) {
    const h = q.hero !== null ? army.heroes.find((x) => x.id === q.hero && !x.injured) ?? null : null;
    if (!h && !q.soldiers.length) continue;
    const sq = b.squads.length;
    const post = island.houses[sq % island.houses.length];
    const squad: Squad = { members: [], hero: null, heroId: h?.id ?? 0, skill: h?.skill ?? null, ready: 0, buffUntil: 0 };
    b.squads.push(squad);
    if (h) squad.hero = addUnit(b, 'ally', h.kind, post, sq, true, h.id);
    for (const id of q.soldiers) addUnit(b, 'ally', army.soldiers.find((s) => s.id === id)!.kind, post, sq, false, id);
    squad.members = b.units.filter((u) => u.squad === sq);
    order(b, sq, toWorld(post), true);
  }
  return b;
}

function addUnit(b: Battle, side: Unit['side'], kind: UnitKind, tile: Tile, squad: number, hero: boolean, armyId: number): Unit {
  const st = UNITS[kind];
  const c = toWorld(tile);
  const u: Unit = {
    id: b.nextId++, side, kind, squad, hero, armyId, hp: st.hp, maxHp: st.hp, x: c.x, z: c.z, tile, post: null,
    march: false, foe: null, think: 0, cd: 0, stun: 0, rising: 0, charged: false, fallen: false, kills: 0, facing: 0, route: null,
  };
  b.units.push(u);
  return u;
}

const alive = (u: Unit) => !u.fallen;
export const tileAt = (b: Battle, x: number, z: number) => b.island.tiles.get(key(fromWorld(x, z)));
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Send a squad to any point on the island: hero in the middle, melee in a line facing the threat, shooters behind. */
export function order(b: Battle, sq: number, c: { x: number; z: number }, instant = false) {
  const squad = b.squads[sq];
  const to = tileAt(b, c.x, c.z);
  if (!squad || !to) return;
  const members = squad.members.filter(alive);
  if (!members.length) return;
  const threat = toWorld(nearestThreat(b, to));
  let fx = threat.x - c.x, fz = threat.z - c.z;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl; fz /= fl;
  const px = -fz, pz = fx;
  const line = (list: Unit[], ahead: number) => list.forEach((u, i) => {
    const row = Math.floor(i / 4), inRow = Math.min(4, list.length - row * 4), col = (i % 4) - (inRow - 1) / 2;
    let p = { x: c.x + fx * (ahead - row * 0.55) + px * col * 0.6, z: c.z + fz * (ahead - row * 0.55) + pz * col * 0.6 };
    const t = tileAt(b, p.x, p.z);
    if (!t || (t !== to && !linked(t, to))) {
      p = { x: c.x + (b.rand() - 0.5) * 0.6, z: c.z + (b.rand() - 0.5) * 0.6 };
      if (tileAt(b, p.x, p.z) !== to) p = { ...c };
    }
    u.post = p;
  });
  line(members.filter((u) => !u.hero && !UNITS[u.kind].ranged), 0.5);
  line(members.filter((u) => u.hero), -0.1);
  line(members.filter((u) => UNITS[u.kind].ranged), -0.7);
  for (const u of members) {
    u.march = !instant;
    u.foe = null;
    if (instant) { u.x = u.post!.x; u.z = u.post!.z; u.tile = tileAt(b, u.x, u.z)!; u.facing = Math.atan2(fx, fz); }
  }
}

/** Where trouble comes from: the nearest enemy, else the fog, else the nearest shore. */
function nearestThreat(b: Battle, from: Tile): Tile {
  const enemies = b.units.filter((u) => alive(u) && u.side === 'enemy').map((u) => u.tile);
  const pool = enemies.length ? enemies : b.landing.length ? b.landing : [...b.island.tiles.values()].filter((t) => t.coast);
  return pool.reduce((best, t) => (dist(t, from) < dist(best, from) ? t : best));
}

export function useSkill(b: Battle, sq: number): boolean {
  const s = b.squads[sq];
  if (!s?.hero || !s.skill || s.hero.fallen || b.t < s.ready || b.phase === 'over') return false;
  const cfg = SKILLS[s.skill];
  s.ready = b.t + cfg.cooldown;
  s.buffUntil = b.t + cfg.duration;
  if (s.skill === 'rally')
    for (const u of b.units)
      if (alive(u) && u.side === 'ally' && d2(u, s.hero) <= SKILLS.rally.radius) b.rallyUntil.set(u.id, b.t + cfg.duration);
  b.events.push({ type: 'skill', squad: sq });
  return true;
}

export function step(b: Battle, dt: number) {
  if (b.phase === 'over' || dt <= 0) return;
  b.t += dt;
  waves(b, dt);
  if (b.fog.size && b.fogUntil && b.t >= b.fogUntil) { b.fog.clear(); b.fogUntil = 0; b.events.push({ type: 'fogLift' }); }
  for (const u of b.units) if (alive(u)) act(b, u, dt);
  separate(b);

  if (!b.units.some((u) => alive(u) && u.side === 'ally')) end(b, false);
  else if (b.wave >= b.waves.length) end(b, true);
}

function end(b: Battle, won: boolean) {
  b.phase = 'over';
  b.won = won;
  b.events.push({ type: 'end', won });
}

function waves(b: Battle, dt: number) {
  b.timer -= dt;
  if (b.phase === 'wait' && b.timer <= 0) {
    b.landing = pickLanding(b);
    b.fog = new Set(b.landing.flatMap((t) => [key(t), ...neighbours(t).map(key).filter((k) => !b.island.tiles.has(k))]));
    b.fogUntil = 0;
    b.phase = 'fog';
    b.timer = BATTLE.fogWarning;
    b.events.push({ type: 'fog', tiles: [...b.fog], wave: b.wave });
  } else if (b.phase === 'fog' && b.timer <= 0) {
    b.queue = [...b.waves[b.wave]];
    b.phase = 'landing';
    b.timer = 0;
    b.fogUntil = b.t + BATTLE.fogLingers;
  } else if (b.phase === 'landing' && b.timer <= 0) {
    const t = b.landing[Math.floor(b.rand() * b.landing.length)];
    const u = addUnit(b, 'enemy', b.queue.shift()!, t, -1, false, 0);
    place(b, u, u.x + (b.rand() - 0.5) * 1.2, u.z + (b.rand() - 0.5) * 1.2);
    u.rising = 1.2;
    u.facing = Math.atan2(-u.x, -u.z); // face inland
    b.events.push({ type: 'rise', id: u.id });
    b.timer = BATTLE.spawnEvery;
    if (!b.queue.length) b.phase = 'fight';
  } else if (b.phase === 'fight' && !b.units.some((u) => alive(u) && u.side === 'enemy')) {
    b.wave++;
    b.phase = 'wait';
    b.timer = BATTLE.waveBreak;
  }
}

function pickLanding(b: Battle): Tile[] {
  const coast = [...b.island.tiles.values()].filter((t) => t.coast && !t.house);
  const prev = b.landing[0];
  const far = prev ? coast.filter((t) => dist(t, prev) >= 4) : coast;
  const pool = far.length ? far : coast;
  const c = pool[Math.floor(b.rand() * pool.length)];
  const next = neighbours(c).map((n) => b.island.tiles.get(key(n))).filter((t): t is Tile => !!t && t.coast && linked(t, c));
  return [c, ...next].slice(0, 3);
}

function act(b: Battle, u: Unit, dt: number) {
  if (u.rising > 0) { u.rising -= dt; return; }
  if (u.stun > 0) { u.stun -= dt; return; }
  u.cd -= dt;
  u.think -= dt;
  if (u.think <= 0) { u.think = 0.25 + b.rand() * 0.1; look(b, u); }

  if (u.side === 'ally' && u.march) {
    if (d2(u, u.post!) < 0.3) u.march = false;
    else { // keep walking, but hit whatever stands in reach on the way
      moveTo(b, u, u.post!, dt);
      if (u.foe && alive(u.foe) && u.cd <= 0 && inReach(u, u.foe)) strike(b, u, u.foe);
      return;
    }
  }
  const foe = u.foe && alive(u.foe) ? u.foe : null;
  if (foe && inReach(u, foe)) return strike(b, u, foe);
  if (foe && !UNITS[u.kind].ranged) return moveTo(b, u, foe, dt);
  if (u.side === 'ally') { if (u.post && d2(u, u.post) > 0.15) moveTo(b, u, u.post, dt); return; }
  const house = nearestHouse(b, u.tile);
  if (!house) return;
  const hc = toWorld(house);
  if (d2(u, hc) <= BATTLE.houseRadius + BATTLE.unitRadius + 0.3) return hitHouse(b, u, house);
  moveTo(b, u, hc, dt);
}

/** Pick a target: the closest foe in range (shooters) or within the leash (everyone else). */
function look(b: Battle, u: Unit) {
  const st = UNITS[u.kind];
  const marching = u.side === 'ally' && u.march; // only what it can hit without stopping
  const anchor = u.side === 'ally' && u.post && !st.ranged ? u.post : u;
  let best: Unit | null = null, bd = Infinity;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const d = d2(u, o);
    const ok = st.ranged ? d <= reach(u, o) : marching ? inReach(u, o) : d2(anchor, o) <= BATTLE.aggro;
    if (ok && d < bd) { best = o; bd = d; }
  }
  u.foe = best;
}

const reach = (u: Unit, o: Unit) => UNITS[u.kind].range + (UNITS[u.kind].ranged ? Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightRange : 0);

function inReach(u: Unit, o: Unit) {
  if (UNITS[u.kind].ranged) return d2(u, o) <= reach(u, o);
  return d2(u, o) <= reach(u, o) + BATTLE.unitRadius && (u.tile === o.tile || linked(u.tile, o.tile));
}

/** Walk toward a point: straight when the way is open, else tile by tile. */
function moveTo(b: Battle, u: Unit, to: { x: number; z: number }, dt: number) {
  const goal = tileAt(b, to.x, to.z);
  let aim = to;
  if (goal && goal !== u.tile && !linked(u.tile, goal)) {
    const k = key(goal);
    const stale = !u.route || u.route.goal !== k || !u.route.path.length || (u.route.from !== u.tile && !u.route.path.includes(u.tile));
    if (stale) u.route = { goal: k, from: u.tile, path: walk(b.island, u.tile, (t) => t === goal) ?? [] };
    const route = u.route!;
    while (route.path.length && route.path[0] === u.tile) { route.path.shift(); route.from = u.tile; }
    const next = route.path[0];
    if (!next) { u.route = null; return; }
    if (next !== u.tile && !linked(u.tile, next)) { u.route = null; return; } // knocked off the path; re-plan next tick
    aim = toWorld(next);
    // Heading straight for the next tile would clip a third tile (round a cliff corner): go via our own centre.
    for (let f = 0.1; f < 1; f += 0.1) {
      const probe = tileAt(b, u.x + (aim.x - u.x) * f, u.z + (aim.z - u.z) * f);
      if (probe !== u.tile && probe !== next) { aim = toWorld(u.tile); break; }
    }
  }
  const dx = aim.x - u.x, dz = aim.z - u.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) return;
  const v = Math.min(d, UNITS[u.kind].speed * dt);
  u.facing = Math.atan2(dx, dz);
  const was = u.x + u.z;
  place(b, u, u.x + (dx / d) * v, u.z + (dz / d) * v);
  if (u.x + u.z === was) { // wedged against a cliff corner: step back toward the middle of its tile
    const c = toWorld(u.tile);
    place(b, u, u.x + (c.x - u.x) * 0.3, u.z + (c.z - u.z) * 0.3);
  }
}

const EDGE = BATTLE.unitRadius * 0.8;

/** Move a unit to a point if it may stand there (on the island, not across a cliff); otherwise slide along the edge. */
export function place(b: Battle, u: Unit, x: number, z: number) {
  const ok = (px: number, pz: number) => {
    const t = tileAt(b, px, pz);
    if (!t || (t !== u.tile && !linked(u.tile, t))) return null;
    // keep the body off higher ground it cannot climb, so it doesn't sink into a cliff wall
    for (let a = 0; a < 6; a++) {
      const o = tileAt(b, px + Math.cos(a + 0.5) * EDGE, pz + Math.sin(a + 0.5) * EDGE);
      if (o && o !== t && o.h > t.h && !linked(t, o)) return null;
    }
    return t;
  };
  for (const [px, pz] of [[x, z], [x, u.z], [u.x, z]]) {
    const t = ok(px, pz);
    if (t) { u.x = px; u.z = pz; u.tile = t; return; }
  }
}

/** Units push each other apart, and off houses. A unit busy fighting gives less ground. */
function separate(b: Battle) {
  const r = BATTLE.unitRadius * 2;
  const live = b.units.filter((u) => alive(u) && u.rising <= 0);
  const firm = new Map(live.map((u) => [u, u.foe && alive(u.foe) && inReach(u, u.foe) ? 0.35 : 0.65]));
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = i + 1; j < live.length; j++) {
      const o = live[j];
      const dx = o.x - a.x, dz = o.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
      const overlap = r - d, wa = firm.get(a)!, wo = firm.get(o)!, sum = wa + wo;
      place(b, a, a.x - nx * overlap * (wa / sum), a.z - nz * overlap * (wa / sum));
      place(b, o, o.x + nx * overlap * (wo / sum), o.z + nz * overlap * (wo / sum));
    }
    const solid = a.tile.tree ? BATTLE.treeRadius : a.tile.house && (b.houses.get(key(a.tile)) ?? 0) > 0 ? BATTLE.houseRadius : 0;
    if (solid) {
      const c = toWorld(a.tile);
      const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz);
      const min = solid + BATTLE.unitRadius;
      if (d < min) place(b, a, c.x + (d ? dx / d : 1) * min, c.z + (d ? dz / d : 0) * min);
    }
  }
}

function strike(b: Battle, u: Unit, o: Unit) {
  u.facing = Math.atan2(o.x - u.x, o.z - u.z);
  if (u.cd > 0) return;
  const st = UNITS[u.kind];
  u.cd = st.cooldown * (0.9 + b.rand() * 0.2);
  b.events.push({ type: st.ranged ? 'shoot' : 'attack', id: u.id, target: o.id });
  let dmg = st.dmg * (1 + Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightDmg);
  if ((b.rallyUntil.get(u.id) ?? 0) > b.t) dmg *= SKILLS.rally.dmgMul;
  if (st.charge && !u.charged) {
    u.charged = true;
    if (UNITS[o.kind].antiCharge) {
      u.stun = BATTLE.chargeStun;
      hurt(b, u, UNITS[o.kind].dmg * BATTLE.spearVsChargeMul, o);
      return;
    }
    dmg *= BATTLE.chargeHitMul;
  }
  hurt(b, o, dmg, u);
}

function hurt(b: Battle, o: Unit, dmg: number, by: Unit) {
  dmg *= UNITS[o.kind].armor ?? 1;
  if (o.side === 'enemy' && b.fog.has(key(o.tile))) dmg *= BATTLE.fogDamageTaken;
  const sq = b.squads[o.squad];
  if (o.side === 'ally' && sq?.skill === 'wall' && sq.buffUntil > b.t) dmg *= SKILLS.wall.takenMul;
  o.hp -= dmg;
  b.events.push({ type: 'hit', id: o.id });
  if (o.hp <= 0) {
    o.hp = 0;
    o.fallen = true;
    by.kills++;
    b.events.push({ type: 'fall', id: o.id });
  }
}

function nearestHouse(b: Battle, from: Tile): Tile | null {
  let best: Tile | null = null;
  for (const h of b.island.houses) if ((b.houses.get(key(h)) ?? 0) > 0 && (!best || dist(h, from) < dist(best, from))) best = h;
  return best;
}

function hitHouse(b: Battle, u: Unit, house: Tile) {
  const c = toWorld(house);
  u.facing = Math.atan2(c.x - u.x, c.z - u.z);
  if (u.cd > 0) return;
  u.cd = UNITS[u.kind].cooldown;
  b.events.push({ type: 'attack', id: u.id, target: 0 });
  const hp = (b.houses.get(key(house)) ?? 0) - UNITS[u.kind].dmg;
  b.houses.set(key(house), hp);
  if (hp <= 0) b.events.push({ type: 'house', tile: house });
}

export function result(b: Battle): BattleResult {
  const allies = b.units.filter((u) => u.side === 'ally');
  return {
    won: !!b.won,
    kills: new Map(allies.filter((u) => !u.hero).map((u) => [u.armyId, u.kills])),
    fallen: allies.filter((u) => u.fallen && !u.hero).map((u) => u.armyId),
    fallenHeroes: allies.filter((u) => u.fallen && u.hero).map((u) => u.armyId),
    housesStanding: [...b.houses.values()].filter((hp) => hp > 0).length,
  };
}
