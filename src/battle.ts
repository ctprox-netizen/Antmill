// One island battle, simulated without any drawing. Every unit moves and fights on its own;
// tiles only decide where you can walk (cliffs need a ramp) and how high you stand.
import { BATTLE, MELEE, SKILLS, UNITS, WAVES, wavesFor, type UnitKind } from './data.ts';
import { dist, fromWorld, key, neighbours, rng, toWorld } from './hex.ts';
import { linked, propAt, steps, walk, type Island, type Tile } from './island.ts';
import { heroPower, type Army, type BattleResult } from './army.ts';

export interface Unit {
  id: number;
  side: 'ally' | 'enemy';
  kind: UnitKind;
  hero: boolean;
  armyId: number; // soldier or hero id in the army, 0 for enemies
  hp: number;
  maxHp: number;
  x: number; z: number;
  tile: Tile; // the tile under it
  post: { x: number; z: number } | null; // allies: where it was told to stand
  march: boolean; // allies: walking to a new post, not stopping to fight
  foe: Unit | null;
  think: number; // seconds until it next looks around
  cd: number;
  stun: number;
  rising: number; // enemies: seconds left climbing out of the fog
  charged: boolean; // chargers: already spent the first blow
  fallen: boolean;
  kills: number;
  power: number; // health and damage multiplier (hero level)
  facing: number; // radians, 0 = +z
  route: { goal: string; from: Tile; path: Tile[] } | null;
  prog?: { x: number; z: number; t: number }; // where it was when it last checked it was getting anywhere
  ghost?: number; // seconds of ignoring trees, houses and cliff margins, to get unstuck
  ammo?: number; // throwers: throws left
  run?: number; // riders: distance galloped since the last blow
  grudge?: Unit; // whoever last shot it: a fighter with nothing else to do goes after them
  target?: Tile; // enemies: the house it is going for; kept until it falls, so it never dithers between two
}


export type BattleEvent =
  | { type: 'attack'; id: number; target: number }
  | { type: 'shoot'; id: number; target: number }
  | { type: 'hit'; id: number; by: number; dmg: number; ranged: boolean }
  | { type: 'fall'; id: number }
  | { type: 'rise'; id: number }
  | { type: 'skill'; id: number }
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
  houses: Map<string, number>; // house tile key -> hp
  wave: number; // index of the wave being fought or announced next
  phase: 'wait' | 'fog' | 'landing' | 'fight' | 'over';
  timer: number;
  landing: Tile[];
  fog: Set<string>; // tile keys (land and sea) under fog
  fogUntil: number;
  queue: UnitKind[];
  rallyUntil: Map<number, number>; // unit id -> time
  wallUntil: Map<number, number>;
  skills: Map<number, { skill: 'rally' | 'wall'; ready: number }>; // hero unit id -> its skill
  events: BattleEvent[];
  won: boolean | null;
  rand: () => number;
  nextId: number;
}

export function startBattle(island: Island, army: Army, seed: number, boss = false): Battle {
  const n = army.island;
  const waves = wavesFor(n).map((count) => {
    const chargers = Math.floor(count * WAVES.chargerShare);
    return [...Array(count)].map((_, i): UnitKind =>
      i % 3 === 1 && i / 3 < chargers ? 'charger'
      : n >= WAVES.shieldFrom && i % 4 === 2 ? 'shieldSkel'
      : n >= WAVES.archerFrom && i % 5 === 3 ? 'archerSkel'
      : n >= WAVES.armoredFrom && i % 6 === 4 ? 'armoredSkel'
      : 'skeleton');
  });
  if (boss) waves[waves.length - 1].push('general');
  const b: Battle = {
    island, n, boss, waves, t: 0, units: [], houses: new Map(island.houses.map((h) => [key(h), BATTLE.houseHp])),
    wave: 0, phase: 'wait', timer: BATTLE.firstWave, landing: [], fog: new Set(), fogUntil: 0, queue: [],
    rallyUntil: new Map(), wallUntil: new Map(), skills: new Map(), events: [], won: null, rand: rng(seed), nextId: 1,
  };
  // everyone starts together by the first house; the injured stay home
  const home = island.houses[0];
  for (const h of army.heroes) {
    if (h.injured) continue;
    const u = addUnit(b, 'ally', h.kind, home, true, h.id, heroPower(h));
    b.skills.set(u.id, { skill: h.skill, ready: 0 });
  }
  for (const s of army.soldiers) if (!s.injured) addUnit(b, 'ally', s.kind, home, false, s.id);
  order(b, b.units.map((u) => u.id), toWorld(home), true);
  return b;
}

function addUnit(b: Battle, side: Unit['side'], kind: UnitKind, tile: Tile, hero: boolean, armyId: number, power = 1): Unit {
  const st = UNITS[kind];
  const c = toWorld(tile);
  const u: Unit = {
    id: b.nextId++, side, kind, hero, armyId, hp: st.hp * power, maxHp: st.hp * power, x: c.x, z: c.z, tile, post: null,
    march: false, foe: null, think: 0, cd: 0, stun: 0, rising: 0, charged: false, fallen: false, kills: 0, power, facing: 0, route: null,
    ammo: st.ammo,
  };
  b.units.push(u);
  return u;
}

const alive = (u: Unit) => !u.fallen;
export const tileAt = (b: Battle, x: number, z: number) => b.island.tiles.get(key(fromWorld(x, z)));
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Send some allies to a point on the island, in formation: melee in front facing the threat, heroes next, shooters behind. */
export function order(b: Battle, ids: number[], c: { x: number; z: number }, instant = false) {
  const to = tileAt(b, c.x, c.z);
  if (!to) return;
  const members = b.units.filter((u) => ids.includes(u.id) && alive(u) && u.side === 'ally');
  if (!members.length) return;
  const threat = toWorld(nearestThreat(b, to));
  let fx = threat.x - c.x, fz = threat.z - c.z;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl; fz /= fl;
  const px = -fz, pz = fx;
  const line = (list: Unit[], ahead: number) => list.forEach((u, i) => {
    const W = 5, row = Math.floor(i / W), inRow = Math.min(W, list.length - row * W), col = (i % W) - (inRow - 1) / 2;
    let p = { x: c.x + fx * (ahead - row * 0.55) + px * col * 0.6, z: c.z + fz * (ahead - row * 0.55) + pz * col * 0.6 };
    const t = tileAt(b, p.x, p.z);
    if (!t || (t !== to && !linked(t, to))) {
      p = { x: c.x + (b.rand() - 0.5) * 0.6, z: c.z + (b.rand() - 0.5) * 0.6 };
      if (tileAt(b, p.x, p.z) !== to) p = { ...c };
    }
    u.post = offObstacles(b, p);
  });
  const melee = members.filter((u) => !u.hero && !UNITS[u.kind].ranged), heroes = members.filter((u) => u.hero);
  const back = (n: number) => Math.ceil(n / 5) * 0.55;
  line(melee, melee.length > 1 ? 0.5 : 0);
  line(heroes, melee.length > 1 ? 0.5 - back(melee.length) : 0);
  line(members.filter((u) => UNITS[u.kind].ranged), (melee.length > 1 ? 0.5 : 0) - back(melee.length) - back(heroes.length));
  spreadPosts(b, members, to);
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

/** A hero's skill reaches every ally around it. */
export function useSkill(b: Battle, heroId: number): boolean {
  const s = b.skills.get(heroId), h = b.units.find((u) => u.id === heroId);
  if (!s || !h || h.fallen || b.t < s.ready || b.phase === 'over') return false;
  const cfg = SKILLS[s.skill];
  s.ready = b.t + cfg.cooldown;
  const buff = s.skill === 'rally' ? b.rallyUntil : b.wallUntil;
  for (const u of b.units) if (alive(u) && u.side === 'ally' && d2(u, h) <= cfg.radius) buff.set(u.id, b.t + cfg.duration);
  b.events.push({ type: 'skill', id: heroId });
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
    const u = addUnit(b, 'enemy', b.queue.shift()!, t, false, 0);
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
  if (u.ghost) u.ghost = Math.max(0, u.ghost - dt);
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
  if (foe && inReach(u, foe)) {
    if (!shooting(u, foe) && u.cd > 0.3) circle(b, u, foe, dt);
    return strike(b, u, foe);
  }
  // close in to fight hand to hand; an undead archer with no houses left walks up until it can shoot
  if (foe && (!shooting(u, foe) || u.side === 'enemy')) return moveTo(b, u, foe, dt);
  // idle: nudges from neighbours are fine; only walk back once properly pushed out of place (no endless shuffling)
  if (u.side === 'ally') { if (u.post && d2(u, u.post) > 0.6) u.march = true; return; }
  if (!u.target || (b.houses.get(key(u.target)) ?? 0) <= 0) u.target = nearestHouse(b, u.tile) ?? undefined;
  const house = u.target;
  if (!house) { // nothing left to burn: hunt down whoever is left, however far
    let best: Unit | null = null;
    for (const o of b.units) if (alive(o) && o.side === 'ally' && (!best || d2(u, o) < d2(u, best))) best = o;
    if (best) u.foe = best;
    return;
  }
  const hc = toWorld(house);
  if (d2(u, hc) <= BATTLE.houseRadius + BATTLE.unitRadius + 0.3) return hitHouse(b, u, house);
  moveTo(b, u, hc, dt);
}

/** Pick a target: the closest foe in range (shooters) or within the leash (everyone else). */
function look(b: Battle, u: Unit) {
  const st = { ...UNITS[u.kind], ranged: shooting(u, null) };
  const marching = u.side === 'ally' && u.march; // only what it can hit without stopping
  const anchor = u.side === 'ally' && u.post && !st.ranged ? u.post : u;
  // close in a straight line is not enough: a foe the long way round a cliff would have it walk back and forth
  // once chasing, keep at it a little further than it would start a chase, so it never flips at the edge
  const cur = u.foe && alive(u.foe) && !st.ranged && !marching ? u.foe : null;
  const keep = cur && d2(anchor, cur) <= BATTLE.aggro * 1.5 && hops(b, u.tile, Math.ceil(BATTLE.aggro / 2) + 2).has(cur.tile);
  const near = st.ranged || marching ? null : hops(b, u.tile, Math.ceil(BATTLE.aggro / 2));
  let best: Unit | null = null, bd = Infinity;
  for (const o of b.units) {
    if (!alive(o) || o.side === u.side || o.rising > 0) continue;
    const d = d2(u, o);
    const ok = st.ranged ? d <= bowReach(u, o) : marching ? inReach(u, o) : d2(anchor, o) <= BATTLE.aggro && near!.has(o.tile);
    if (ok && d < bd) { best = o; bd = d; }
  }
  // shot at from beyond its leash with nothing closer to fight: go and get the shooter
  if (!best && !st.ranged && !marching && u.grudge && alive(u.grudge) && d2(u, u.grudge) <= BATTLE.aggro * 2) { best = u.grudge; bd = d2(u, best); }
  // stay on the current foe unless someone else is clearly closer (the margin stops it flipping between two)
  if (keep && !(best && best !== cur && bd < d2(u, cur!) - BATTLE.retarget)) return;
  u.foe = best;
}

/** Tiles within n steps' walk. */
function hops(b: Battle, from: Tile, n: number) {
  const seen = new Set([from]);
  let edge = [from];
  for (let i = 0; i < n; i++) edge = edge.flatMap((t) => steps(b.island, t).filter((m) => !seen.has(m) && seen.add(m)));
  return seen;
}

/** Is it fighting at range against this foe right now? Throwers stop when out of throws; blade-and-bow draws the blade up close. */
function shooting(u: Unit, o: Unit | null) {
  const st = UNITS[u.kind];
  if (!st.ranged) return false;
  if (st.ammo !== undefined && (u.ammo ?? 0) <= 0) return false;
  return !(o && st.closeIn && d2(u, o) < st.closeIn);
}

const bowReach = (u: Unit, o: Unit) => UNITS[u.kind].range + Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightRange;
const reach = (u: Unit, o: Unit) => (shooting(u, o) ? bowReach(u, o) : UNITS[u.kind].ranged ? MELEE : UNITS[u.kind].range);

function inReach(u: Unit, o: Unit) {
  if (shooting(u, o)) return d2(u, o) <= reach(u, o);
  return d2(u, o) <= reach(u, o) + BATTLE.unitRadius && (u.tile === o.tile || linked(u.tile, o.tile));
}

/** Walk toward a point: straight when the way is open, else tile by tile. */
function moveTo(b: Battle, u: Unit, to: { x: number; z: number }, dt: number) {
  // Safety net: trees, houses, cliff margins and crowds can wedge a unit; if it got nowhere, let it slip through for a moment.
  if (!u.prog || b.t - u.prog.t > 1.5) {
    if (u.prog && b.t - u.prog.t < 3 && d2(u, u.prog) < 0.3) u.ghost = 1;
    u.prog = { x: u.x, z: u.z, t: b.t };
  }
  const ghost = (u.ghost ?? 0) > 0;
  const goal = tileAt(b, to.x, to.z);
  let aim = to;
  if (goal && goal !== u.tile && !linked(u.tile, goal)) {
    const k = key(goal);
    const stale = !u.route || u.route.goal !== k || !u.route.path.length || (u.route.from !== u.tile && !u.route.path.includes(u.tile));
    if (stale) u.route = { goal: k, from: u.tile, path: walk(b.island, u.tile, (t) => t === goal, (t) => t !== goal && standingHouse(b, t)) ?? walk(b.island, u.tile, (t) => t === goal) ?? [] };
    const route = u.route!;
    while (route.path.length && route.path[0] === u.tile) { route.path.shift(); route.from = u.tile; }
    const next = route.path[0];
    if (!next) { u.route = null; return; }
    if (next !== u.tile && !linked(u.tile, next)) { u.route = null; return; } // knocked off the path; re-plan next tick
    aim = toWorld(next);
    // Heading straight for the next tile would clip a third tile (round a cliff corner): go via our own centre.
    for (let f = 0.1; f < 1; f += 0.1) {
      const px = u.x + (aim.x - u.x) * f, pz = u.z + (aim.z - u.z) * f, probe = tileAt(b, px, pz);
      if ((probe !== u.tile && probe !== next) || (!ghost && !clearOfCliffs(b, probe, px, pz))) { aim = toWorld(u.tile); break; }
    }
  }
  let dx = aim.x - u.x, dz = aim.z - u.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) return;
  const st = UNITS[u.kind];
  const v = Math.min(d, st.speed * (st.mounted && u.tile.ramp >= 0 ? BATTLE.slopeSlow : 1) * dt);
  // a tree or house in the way: walk around it instead of into it
  for (const o of ghost ? [] : [...solidsNear(b, u.x, u.z), ...solidsNear(b, u.x + (dx / d) * 0.6, u.z + (dz / d) * 0.6)]) {
    const ox = o.x - u.x, oz = o.z - u.z, od = Math.hypot(ox, oz);
    if (od > o.r + BATTLE.unitRadius + 0.15 || ox * dx + oz * dz <= 0 || d < od || d2(aim, o) < o.r + 0.5) continue; // not when it is the goal
    const side = ox * dz - oz * dx > 0 ? 1 : -1; // pass on the side the goal already leans to
    dx = (-oz * side) / od * d; dz = (ox * side) / od * d;
    break;
  }
  u.facing = Math.atan2(dx, dz);
  const was = u.x + u.z;
  if (st.mounted) u.run = (u.run ?? 0) + v;
  place(b, u, u.x + (dx / d) * v, u.z + (dz / d) * v);
  if (u.x + u.z === was) { // wedged against a cliff corner: step back toward the middle of its tile
    const c = toWorld(u.tile);
    place(b, u, u.x + (c.x - u.x) * 0.3, u.z + (c.z - u.z) * 0.3);
  }
}

const EDGE = BATTLE.unitRadius * 0.8;

/** Standing at a point on tile t keeps the body off higher ground it cannot climb (no sinking into a cliff wall). */
function clearOfCliffs(b: Battle, t: Tile, px: number, pz: number) {
  for (let a = 0; a < 6; a++) {
    const o = tileAt(b, px + Math.cos(a + 0.5) * EDGE, pz + Math.sin(a + 0.5) * EDGE);
    if (o && o !== t && o.h > t.h && !linked(t, o)) return false;
  }
  return true;
}

/** Move a unit to a point if it may stand there (on the island, not across a cliff); otherwise slide along the edge. */
export function place(b: Battle, u: Unit, x: number, z: number) {
  const ok = (px: number, pz: number) => {
    const t = tileAt(b, px, pz);
    if (!t || (t !== u.tile && !linked(u.tile, t))) return null;
    return u.ghost || clearOfCliffs(b, t, px, pz) ? t : null;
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
    for (const c of a.ghost ? [] : solidsNear(b, a.x, a.z)) {
      const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz);
      const min = c.r + BATTLE.unitRadius;
      if (d < min) place(b, a, c.x + (d ? dx / d : 1) * min, c.z + (d ? dz / d : 0) * min);
    }
  }
}

/** Nudge posts apart so no two bodies are told to stand in the same place (they'd shove each other forever). */
function spreadPosts(b: Battle, members: Unit[], to: Tile) {
  const ok = (p: { x: number; z: number }) => { const t = tileAt(b, p.x, p.z); return !!t && (t === to || linked(t, to)); };
  const gap = BATTLE.unitRadius * 2 + 0.04;
  for (let it = 0; it < 20; it++) {
    let moved = false;
    for (let i = 0; i < members.length; i++)
      for (let j = i + 1; j < members.length; j++) {
        const a = members[i].post!, c = members[j].post!;
        let dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz);
        if (d >= gap) continue;
        if (d < 1e-6) { dx = Math.cos(i + j); dz = Math.sin(i + j); d = 1; }
        const push = (gap - d) / 2, nx = dx / d, nz = dz / d;
        const na = { x: a.x - nx * push, z: a.z - nz * push }, nc = { x: c.x + nx * push, z: c.z + nz * push };
        if (ok(na)) members[i].post = na;
        if (ok(nc)) members[j].post = nc;
        moved = true;
      }
    for (const u of members) { const p = offObstacles(b, u.post!); if (ok(p)) u.post = p; }
    if (!moved) break;
  }
}

/** A spot to stand on, moved out of any house or tree it falls inside. */
function offObstacles(b: Battle, p: { x: number; z: number }) {
  const t = tileAt(b, p.x, p.z);
  for (const o of solidsNear(b, p.x, p.z)) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + BATTLE.unitRadius + 0.05;
    if (d >= min) continue;
    // straight out if that is standable ground, else the nearest way round that is (a house can back onto a cliff)
    const a0 = d ? Math.atan2(dz, dx) : 0;
    for (let k = 0; k <= 12; k++) {
      const ang = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
      const q = { x: o.x + Math.cos(ang) * min, z: o.z + Math.sin(ang) * min }, qt = tileAt(b, q.x, q.z);
      if (t && qt && (qt === t || linked(t, qt)) && clearOfCliffs(b, qt, q.x, q.z)) { p = q; break; }
    }
  }
  return p;
}

/** Solid things a body at this point could bump into: the tree or rock on its tile, and standing houses nearby. */
function solidsNear(b: Battle, x: number, z: number): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [];
  const t = tileAt(b, x, z);
  if (t?.tree) out.push({ ...propAt(t), r: BATTLE.treeRadius });
  for (const h of b.island.houses) {
    if ((b.houses.get(key(h)) ?? 0) <= 0) continue;
    const c = toWorld(h);
    if (Math.hypot(c.x - x, c.z - z) < BATTLE.houseRadius + 1.5) out.push({ ...c, r: BATTLE.houseRadius });
  }
  return out;
}

const standingHouse = (b: Battle, t: Tile) => t.house && (b.houses.get(key(t)) ?? 0) > 0;

function strike(b: Battle, u: Unit, o: Unit) {
  u.facing = Math.atan2(o.x - u.x, o.z - u.z);
  if (u.cd > 0) return;
  const st = UNITS[u.kind];
  const shoot = shooting(u, o);
  const blow = !shoot && st.melee ? st.melee : st; // a thrower or archer fighting hand to hand
  u.cd = blow.cooldown * (0.9 + b.rand() * 0.2);
  b.events.push({ type: shoot ? 'shoot' : 'attack', id: u.id, target: o.id });
  if (shoot && u.ammo !== undefined) u.ammo--;
  let dmg = u.power * blow.dmg * (1 + Math.max(0, u.tile.h - o.tile.h) * BATTLE.heightDmg);
  if ((b.rallyUntil.get(u.id) ?? 0) > b.t) dmg *= SKILLS.rally.dmgMul;
  // a rider charges whenever it has galloped in across level ground; a foot charger only once
  const charging = st.charge && !shoot && (st.mounted
    ? (u.run ?? 0) >= BATTLE.chargeRun && u.tile.h === o.tile.h && u.tile.ramp < 0 && o.tile.ramp < 0
    : !u.charged);
  if (st.mounted) u.run = 0;
  if (charging) {
    u.charged = true;
    if (UNITS[o.kind].antiCharge) {
      u.stun = BATTLE.chargeStun;
      hurt(b, u, UNITS[o.kind].dmg * BATTLE.spearVsChargeMul, o, false);
      return;
    }
    dmg *= BATTLE.chargeHitMul;
  }
  hurt(b, o, dmg, u, shoot);
  // a great swing carries on into whoever else stands in front, within reach
  for (let n = shoot ? 0 : st.cleave ?? 0, i = 0; n > 0 && i < b.units.length; i++) {
    const x = b.units[i];
    if (x === o || !alive(x) || x.side === u.side || x.rising > 0 || d2(u, x) > st.range + BATTLE.unitRadius * 2) continue;
    if (Math.cos(Math.atan2(x.x - u.x, x.z - u.z) - u.facing) < 0.3) continue;
    hurt(b, x, dmg * 0.6, u, false);
    n--;
  }
}

/** Between blows, a melee fighter edges round its foe instead of standing still. Odd ids circle one way, even the other. */
function circle(b: Battle, u: Unit, o: Unit, dt: number) {
  const dx = u.x - o.x, dz = u.z - o.z, r = Math.hypot(dx, dz);
  if (r < 0.2) return;
  const a = Math.atan2(dx, dz) + ((u.id % 2 ? 1 : -1) * BATTLE.circleSpeed * dt) / r;
  place(b, u, o.x + Math.sin(a) * r, o.z + Math.cos(a) * r);
}

export function hurt(b: Battle, o: Unit, dmg: number, by: Unit, ranged: boolean) {
  const ot = UNITS[o.kind], bt = UNITS[by.kind];
  const armor = 1 - (1 - (ot.armor ?? 1)) * (1 - (bt.pierce ?? 0));
  dmg *= armor;
  if (bt.light) dmg *= armor; // light blades skid off armour
  if (ranged && ot.shield) dmg *= ot.shield;
  if (ranged) o.grudge = by;
  if (!ranged && ot.shield && bt.shieldBreak) dmg *= bt.shieldBreak;
  if (o.side === 'enemy' && b.fog.has(key(o.tile))) dmg *= BATTLE.fogDamageTaken;
  if ((b.wallUntil.get(o.id) ?? 0) > b.t) dmg *= SKILLS.wall.takenMul;
  o.hp -= dmg;
  b.events.push({ type: 'hit', id: o.id, by: by.id, dmg, ranged });
  // a heavy melee blow shoves the target back (less if armoured); place() keeps it off cliffs
  if (o.hp > 0 && !ranged && dmg >= BATTLE.heavyHit) {
    const dx = o.x - by.x, dz = o.z - by.z, l = Math.hypot(dx, dz) || 1;
    const push = BATTLE.knockback * Math.min(1.5, dmg / BATTLE.heavyHit) * (UNITS[o.kind].armor ?? 1);
    place(b, o, o.x + (dx / l) * push, o.z + (dz / l) * push);
  }
  if (o.hp <= 0) {
    o.hp = 0;
    o.fallen = true;
    by.kills++;
    b.events.push({ type: 'fall', id: o.id });
  }
}

/** The standing house the shortest walk away. */
function nearestHouse(b: Battle, from: Tile): Tile | null {
  const path = walk(b.island, from, (t) => t.house && (b.houses.get(key(t)) ?? 0) > 0);
  return path ? path.at(-1) ?? from : null;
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
    heroKills: new Map(allies.filter((u) => u.hero).map((u) => [u.armyId, u.kills])),
    fallen: allies.filter((u) => u.fallen && !u.hero).map((u) => u.armyId),
    fallenHeroes: allies.filter((u) => u.fallen && u.hero).map((u) => u.armyId),
    housesStanding: [...b.houses.values()].filter((hp) => hp > 0).length,
  };
}
