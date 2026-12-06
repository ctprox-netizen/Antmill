// One island battle, simulated without any drawing. The renderer reads units and drains events.
import { BATTLE, SKILLS, UNITS, type UnitKind } from './data.ts';
import { dist, key, neighbours, rng, toWorld } from './hex.ts';
import { linked, steps, walk, type Island, type Tile } from './island.ts';
import type { Army, BattleResult } from './army.ts';

export interface Unit {
  id: number;
  side: 'ally' | 'enemy';
  kind: UnitKind;
  squad: number; // -1 for enemies
  hero: boolean;
  soldierId: number; // army soldier id, 0 for heroes and enemies
  hp: number;
  maxHp: number;
  tile: Tile; // the tile it stands on or is walking into
  x: number; z: number; // world position on the ground
  post: Tile | null; // allies: where its squad told it to stand
  march: boolean; // allies: walking to a new post, not stopping to fight
  cd: number;
  stun: number;
  rising: number; // enemies: seconds left climbing out of the fog
  charged: boolean; // chargers: already spent the first blow
  think: number; // seconds until it next looks around
  fallen: boolean;
  kills: number;
  facing: number; // radians, 0 = +z
}

export interface Squad { heroId: number; hero: Unit; skill: 'rally' | 'wall'; ready: number; buffUntil: number }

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

const SLOT = [[0, -0.45], [0.42, 0.3], [-0.42, 0.3]];

export function startBattle(island: Island, army: Army, seed: number): Battle {
  const b: Battle = {
    island, t: 0, units: [], squads: [], houses: new Map(island.houses.map((h) => [key(h), BATTLE.houseHp])),
    wave: 0, phase: 'wait', timer: BATTLE.firstWave, landing: [], fog: new Set(), fogUntil: 0, queue: [],
    rallyUntil: new Map(), events: [], won: null, rand: rng(seed), nextId: 1,
  };
  army.heroes.forEach((h, i) => {
    if (h.injured) return;
    const post = island.houses[i % island.houses.length];
    const hero = addUnit(b, 'ally', h.kind, post, b.squads.length, true, 0);
    const sq = b.squads.length;
    b.squads.push({ heroId: h.id, hero, skill: h.skill, ready: 0, buffUntil: 0 });
    for (const id of army.squads[i]) {
      const s = army.soldiers.find((x) => x.id === id)!;
      addUnit(b, 'ally', s.kind, post, sq, false, s.id);
    }
    order(b, sq, post, true);
  });
  return b;
}

function addUnit(b: Battle, side: Unit['side'], kind: UnitKind, tile: Tile, squad: number, hero: boolean, soldierId: number): Unit {
  const st = UNITS[kind];
  const u: Unit = {
    id: b.nextId++, side, kind, squad, hero, soldierId, hp: st.hp, maxHp: st.hp, tile, x: 0, z: 0, post: null,
    march: false, think: 0, cd: 0, stun: 0, rising: 0, charged: false, fallen: false, kills: 0, facing: 0,
  };
  const p = slotPos(b, u, tile);
  u.x = p.x; u.z = p.z;
  b.units.push(u);
  return u;
}

const alive = (u: Unit) => !u.fallen;
export const unitsOn = (b: Battle, t: Tile) => b.units.filter((u) => alive(u) && u.tile === t);
const hasRoom = (b: Battle, t: Tile, u?: Unit) => unitsOn(b, t).filter((o) => o !== u).length < BATTLE.tileCap;

function slotPos(b: Battle, u: Unit, t: Tile) {
  const taken = new Set(unitsOn(b, t).filter((o) => o !== u).map((o) => slotOf(b, o)));
  let s = 0;
  while (taken.has(s) && s < SLOT.length - 1) s++;
  slots.set(u, s);
  const w = toWorld(t);
  return { x: w.x + SLOT[s][0], z: w.z + SLOT[s][1] };
}
const slots = new WeakMap<Unit, number>();
const slotOf = (_b: Battle, u: Unit) => slots.get(u) ?? 0;

/** Send a squad to stand around a tile: hero and melee in front, crossbows behind. */
export function order(b: Battle, sq: number, to: Tile, instant = false) {
  const squad = b.squads[sq];
  if (!squad || squad.hero.fallen) return;
  const members = b.units.filter((u) => alive(u) && u.squad === sq && u.side === 'ally');
  const threat = nearestThreat(b, to);
  const around = steps(b.island, to).sort((x, y) => dist(x, threat) - dist(y, threat));
  const front = [to, ...around.slice(0, 2)];
  const back = [...around.slice(2).reverse(), to];
  const load = new Map<Tile, number>();
  const room = (t: Tile) => (load.get(t) ?? unitsOn(b, t).filter((u) => u.squad !== sq || u.side !== 'ally').length) < BATTLE.tileCap;
  const spill = [...b.island.tiles.values()].sort((x, y) => dist(x, to) - dist(y, to));
  const take = (list: Tile[]) => {
    const t = [...list, ...spill].find(room)!;
    load.set(t, (load.get(t) ?? unitsOn(b, t).filter((u) => u.squad !== sq || u.side !== 'ally').length) + 1);
    return t;
  };
  const sorted = [...members].sort((x, y) => rank(x) - rank(y));
  for (const u of sorted) {
    u.post = take(UNITS[u.kind].ranged ? back : front);
    u.march = !instant;
    if (instant) { u.tile = u.post; const p = slotPos(b, u, u.tile); u.x = p.x; u.z = p.z; }
  }
}
const rank = (u: Unit) => (u.hero ? 0 : UNITS[u.kind].ranged ? 2 : 1);

/** Where trouble comes from: the nearest enemy, else the fog, else the nearest shore. */
function nearestThreat(b: Battle, from: Tile): Tile {
  const enemies = b.units.filter((u) => alive(u) && u.side === 'enemy').map((u) => u.tile);
  const pool = enemies.length ? enemies : b.landing.length ? b.landing : [...b.island.tiles.values()].filter((t) => t.coast);
  return pool.reduce((best, t) => (dist(t, from) < dist(best, from) ? t : best));
}

export function useSkill(b: Battle, sq: number): boolean {
  const s = b.squads[sq];
  if (!s || s.hero.fallen || b.t < s.ready || b.phase === 'over') return false;
  const cfg = SKILLS[s.skill];
  s.ready = b.t + cfg.cooldown;
  s.buffUntil = b.t + cfg.duration;
  if (s.skill === 'rally')
    for (const u of b.units)
      if (alive(u) && u.side === 'ally' && dist(u.tile, s.hero.tile) <= SKILLS.rally.radius) b.rallyUntil.set(u.id, b.t + cfg.duration);
  b.events.push({ type: 'skill', squad: sq });
  return true;
}

export function step(b: Battle, dt: number) {
  if (b.phase === 'over') return;
  b.t += dt;
  waves(b, dt);
  if (b.fog.size && b.fogUntil && b.t >= b.fogUntil) { b.fog.clear(); b.fogUntil = 0; b.events.push({ type: 'fogLift' }); }
  for (const u of b.units) if (alive(u)) act(b, u, dt);

  if (b.squads.every((s) => s.hero.fallen)) end(b, false);
  else if (b.wave >= BATTLE.waves.length) end(b, true);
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
    const n = BATTLE.waves[b.wave];
    const chargers = Math.floor(n * 0.3);
    b.queue = [...Array(n)].map((_, i) => (i % Math.ceil(n / Math.max(1, chargers)) === 1 ? 'charger' : 'skeleton'));
    b.phase = 'landing';
    b.timer = 0;
    b.fogUntil = b.t + BATTLE.fogLingers;
  } else if (b.phase === 'landing' && b.timer <= 0) {
    const free = b.landing.filter((t) => hasRoom(b, t));
    if (free.length) {
      const t = free[Math.floor(b.rand() * free.length)];
      const u = addUnit(b, 'enemy', b.queue.shift()!, t, -1, false, 0);
      u.rising = 1.2;
      u.facing = Math.atan2(-toWorld(t).x, -toWorld(t).z); // face inland
      b.events.push({ type: 'rise', id: u.id });
    }
    b.timer = BATTLE.spawnEvery;
    if (!b.queue.length) b.phase = 'fight';
  } else if (b.phase === 'fight' && !b.units.some((u) => alive(u) && u.side === 'enemy')) {
    b.wave++;
    b.phase = 'wait';
    b.timer = BATTLE.waveBreak;
  }
}

function pickLanding(b: Battle): Tile[] {
  const coast = [...b.island.tiles.values()].filter((t) => t.coast);
  const prev = b.landing[0];
  const options = prev ? coast.filter((t) => dist(t, prev) >= 4) : coast;
  const c = (options.length ? options : coast)[Math.floor(b.rand() * (options.length || coast.length))];
  return [c, ...steps(b.island, c).filter((t) => t.coast)].slice(0, 3);
}

function act(b: Battle, u: Unit, dt: number) {
  const st = UNITS[u.kind];
  if (u.rising > 0) { u.rising -= dt; return; }
  if (u.stun > 0) { u.stun -= dt; return; }
  u.cd -= dt;

  // Still walking onto its tile?
  const goal = slotTarget(u);
  const dx = goal.x - u.x, dz = goal.z - u.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.05) {
    const v = Math.min(d, st.speed * 2 * dt); // 2 world units per tile
    u.x += (dx / d) * v; u.z += (dz / d) * v;
    u.facing = Math.atan2(dx, dz);
    if (d > 0.6) return; // close enough to start a fight from
  }

  u.think -= dt;
  if (u.think > 0) return;
  u.think = 0.1;

  if (u.side === 'ally' && u.march) {
    if (u.tile === u.post) u.march = false;
    else return void moveToward(b, u, (t) => t === u.post);
  }

  const foe = pickFoe(b, u);
  if (foe && inReach(u, foe)) return strike(b, u, foe);
  if (u.side === 'enemy') {
    if (foe) return void moveToward(b, u, (t) => t === foe.tile || (dist(t, foe.tile) === 1 && linked(t, foe.tile)));
    const house = nearestHouse(b, u.tile);
    if (!house) return;
    if (dist(u.tile, house) <= 1 && (u.tile === house || linked(u.tile, house))) return hitHouse(b, u, house);
    return void moveToward(b, u, (t) => t === house || (dist(t, house) === 1 && linked(t, house)));
  }
  if (foe && !st.ranged) return void moveToward(b, u, (t) => t === foe.tile || (dist(t, foe.tile) === 1 && linked(t, foe.tile)));
  if (u.post && u.tile !== u.post) moveToward(b, u, (t) => t === u.post);
}

const slotPosCache = new WeakMap<Unit, { tile: Tile; x: number; z: number }>();
function slotTarget(u: Unit) {
  const c = slotPosCache.get(u);
  if (c && c.tile === u.tile) return c;
  const w = toWorld(u.tile);
  const s = SLOT[slots.get(u) ?? 0];
  const p = { tile: u.tile, x: w.x + s[0], z: w.z + s[1] };
  slotPosCache.set(u, p);
  return p;
}

function moveToward(b: Battle, u: Unit, goal: (t: Tile) => boolean): boolean {
  // Go around crowded tiles if possible; otherwise walk up to the crowd and wait there.
  const path = walk(b.island, u.tile, goal, (t) => !hasRoom(b, t, u) && !goal(t)) ?? walk(b.island, u.tile, goal);
  const next = path?.[0];
  if (!next || !hasRoom(b, next, u)) return false;
  u.tile = next;
  slotPos(b, u, next);
  return true;
}

function pickFoe(b: Battle, u: Unit): Unit | null {
  const st = UNITS[u.kind];
  const from = u.side === 'ally' && !st.ranged && u.post ? u.post : u.tile;
  let best: Unit | null = null, bd = Infinity;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const reach = st.ranged ? st.range + Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightRange : BATTLE.aggro;
    const d = dist(st.ranged ? u.tile : from, o.tile);
    if (d <= reach && dist(u.tile, o.tile) < bd) { best = o; bd = dist(u.tile, o.tile); }
  }
  return best;
}

function inReach(u: Unit, o: Unit) {
  const st = UNITS[u.kind];
  if (st.ranged) return dist(u.tile, o.tile) <= st.range + Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightRange;
  return u.tile === o.tile || (dist(u.tile, o.tile) === 1 && linked(u.tile, o.tile));
}

function strike(b: Battle, u: Unit, o: Unit) {
  u.facing = Math.atan2(o.x - u.x, o.z - u.z);
  if (u.cd > 0) return;
  const st = UNITS[u.kind];
  u.cd = st.cooldown;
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
  if (o.side === 'enemy' && b.fog.has(key(o.tile))) dmg *= BATTLE.fogDamageTaken;
  if (o.side === 'ally' && b.squads[o.squad]?.skill === 'wall' && b.squads[o.squad].buffUntil > b.t) dmg *= SKILLS.wall.takenMul;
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
  u.facing = Math.atan2(toWorld(house).x - u.x, toWorld(house).z - u.z);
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
    kills: new Map(allies.filter((u) => u.soldierId).map((u) => [u.soldierId, u.kills])),
    fallen: allies.filter((u) => u.fallen && u.soldierId).map((u) => u.soldierId),
    fallenHeroes: b.squads.filter((s) => s.hero.fallen).map((s) => s.heroId),
    housesStanding: [...b.houses.values()].filter((hp) => hp > 0).length,
  };
}
