import Phaser from 'phaser';
import { generate, nextDig, pathTo, walkToward, reach, idx, neighbors, DIG_TIME, SOIL, DUG, ROCK, FOOD, MINERAL, TERRAIN, FULL, type World } from './map.ts';
import { makeSpriteTextures } from './sprites.ts';
import { nextUnit, popCap, canAfford, type Stock } from './colony.ts';
import { DATA, type Mode, type RoomKind, type UnitKind } from './data.ts';

const TILE = 16;
const COLS = 64, ROWS = 112;
const COLOR = [0x6b4a2f, 0x4d3624, 0x3b3530, 0x241a12, 0x5f7a35, 0x4f8a99];
const ROOM_COLOR: Record<RoomKind, number> = { nursery: 0xc9a27a, barracks: 0x8f3a22 };
const FOG = 0x0b0806;
const CAVE_HINT = 0x1d1712; // unexplored cavern: shape only, a shade lighter than fog
const DANGER_RADIUS = 8; // idle workers avoid this close to where a nestmate died
const MIN_ZOOM = 0.35, MAX_ZOOM = 4; // 0.35: the whole map width fits a phone
const MAX_FLAGS = 3;
const WALK = 4; // tiles per second
const TAP_SLOP = 10;
const RETRY = 1; // seconds an idle ant waits before looking for work again
const GIVE_UP = 1; // seconds stuck behind a busy ant before picking other work
const ATTACK_EVERY = 1; // seconds between bites
const FREE = -1;
const PLAYER = 0, RIVAL = 1, WILD = 2;

type Side = typeof PLAYER | typeof RIVAL | typeof WILD;
type Task =
  | { kind: 'dig'; target: number; flag: number }
  | { kind: 'gather' | 'build'; target: number }
  | { kind: 'move' };
type Ant = {
  id: number; side: Side; kind: UnitKind; sprite: Phaser.GameObjects.Image;
  tile: number; path: number[]; task: Task | null; wait: number;
  moving: boolean; // holds both its tile and path[0] while stepping
  blocked: number; hp: number; cool: number;
  home: number; // beetles guard this tile
  dead: boolean;
};
type Room = { kind: RoomKind; tile: number; progress: number; done: boolean }; // tile -1: not on the map
type Colony = {
  side: typeof PLAYER | typeof RIVAL; queen: Ant; stock: Stock; rooms: Room[];
  flags: Set<number>; attack: number | null; layTimer: number; mode: Mode;
  explore: number[]; // where idle workers are tunnelling when nothing else needs doing
  plan: { kind: RoomKind; tile: number } | null; // auto mode: a room being dug out, built once it's clear
  danger: number[]; // where nestmates died lately: idle workers keep away (player flags still go there)
};

export type Save = {
  v: 2; time: number; auto: boolean; t: number[]; seen: number[]; rival: number; nests: number[]; caverns: number[][];
  colonies: { stock: Stock; rooms: Room[]; flags: number[]; attack: number | null; layTimer: number; mode: Mode }[];
  ants: { side: Side; kind: UnitKind; tile: number; hp: number; home: number }[];
};

export type Hud = {
  mode: () => Mode;
  setMode: (m: Mode) => void;
  tool: () => string | undefined;
  speed: () => number;
  render: (s: { stock: Stock; pop: number; cap: number; flags: number }) => void;
  pickRoom: (stock: Stock) => Promise<RoomKind | null>;
  end: (win: boolean) => void;
  toast: (msg: string) => void;
  auto: () => boolean;
  setAuto: (on: boolean) => void;
};

/** Tile offsets within radius r. */
const disc = (r: number) => {
  const out: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) out.push([dx, dy]);
  return out;
};
const FULL_DISC = disc(DATA.vision.full), TERRAIN_DISC = disc(DATA.vision.terrain);

export class MapScene extends Phaser.Scene {
  g!: World;
  tiles!: Phaser.GameObjects.Graphics;
  roomG!: Phaser.GameObjects.Graphics;
  hpG!: Phaser.GameObjects.Graphics;
  ants: Ant[] = []; // index === id; dead ants stay so ids never shift
  colonies: Colony[] = [];
  flagImg = new Map<number, Phaser.GameObjects.Image>();
  attackImg: Phaser.GameObjects.Image | null = null;
  progress = new Map<number, number>();
  occ = new Int32Array(COLS * ROWS).fill(FREE); // one ant per tile
  cave = new Uint8Array(COLS * ROWS); // tiles inside a cavern
  vis = new Uint8Array(COLS * ROWS); // what the player's ants see right now
  pinchD = 0;
  pinched = false; // fingers still down after a pinch: no pan, no tap
  think = 0;
  autoTimer = 0;
  elapsed = 0; // game seconds played
  over = false;

  constructor(private hud: Hud, private saved: Save | null) {
    super('map');
  }

  get me() {
    return this.colonies[PLAYER];
  }

  create() {
    makeSpriteTextures(this);
    this.tiles = this.add.graphics();
    this.roomG = this.add.graphics().setDepth(1);
    this.hpG = this.add.graphics().setDepth(5);
    if (this.saved) this.restore(this.saved);
    else this.fresh();
    for (const c of this.g.caverns.flat()) this.cave[c] = 1;
    this.draw();
    this.drawRooms();

    const cam = this.cameras.main;
    cam.setBounds(0, 0, COLS * TILE, ROWS * TILE).setZoom(2).centerOn(...this.center(this.me.queen.tile));
    this.input.addPointer(1); // second finger for pinch zoom
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const { pointer1: a, pointer2: b } = this.input;
      if (a.isDown && b.isDown) {
        const d = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (this.pinchD) this.zoomBy(d / this.pinchD);
        this.pinchD = d;
        this.pinched = true;
        return;
      }
      this.pinchD = 0;
      if (!p.isDown || this.pinched) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoomBy(dy > 0 ? 0.9 : 1.1));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.pinched) {
        if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinched = false;
        return;
      }
      if (p.getDistance() > TAP_SLOP || this.over) return;
      const x = Math.floor(p.worldX / TILE), y = Math.floor(p.worldY / TILE);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
      const i = idx(this.g, x, y), t = this.hud.tool();
      if (t === 'dig') this.toggleFlag(i);
      else if (t === 'target') {
        this.setAttack(this.me.attack === i ? null : i);
        if (this.me.attack !== null && !pathTo(this.g, this.me.queen.tile, (j) => j === i))
          this.hud.toast('아직 길이 없습니다. 굴이 이어질 때까지 병정은 굴 파는 일꾼을 따라갑니다.');
      }
      else if (t === 'room') this.placeRoom(i);
    });
    this.renderHud();
  }

  zoomBy(f: number) {
    const cam = this.cameras.main;
    cam.setZoom(Phaser.Math.Clamp(cam.zoom * f, MIN_ZOOM, MAX_ZOOM));
  }

  // --- setup, save, load ---------------------------------------------------

  fresh() {
    this.g = generate(COLS, ROWS, Math.random, DATA.nests.count);
    const home = idx(this.g, COLS >> 1, ROWS >> 1), rival = this.g.rival;
    this.colonies = [
      this.colony(PLAYER, home, DATA.start.food, []),
      this.colony(RIVAL, rival, DATA.rival.food, (['barracks', 'nursery', 'nursery'] as const).map((kind) => ({ kind, tile: -1, progress: 0, done: true }))),
    ];
    for (const d of [-2, -1, 1, 2].slice(0, DATA.start.workers)) this.spawn(PLAYER, 'worker', home + d);
    for (const d of [-2, -1, 1, 2].slice(0, DATA.rival.workers)) this.spawn(RIVAL, 'worker', rival + d);
    for (const n of this.g.nests)
      for (const d of [0, 1, -1, COLS].slice(0, DATA.nests.beetles)) this.spawn(WILD, 'beetle', n + d, n);
  }

  colony(side: Colony['side'], tile: number, food: number, rooms: Room[]): Colony {
    const queen = this.spawn(side, 'queen', tile);
    return { side, queen, stock: { food, mineral: 0 }, rooms, flags: new Set(), attack: null, layTimer: 0, mode: 'expand', explore: [], danger: [], plan: null };
  }

  save(): Save {
    return {
      v: 2, time: this.elapsed, auto: this.hud.auto(), t: [...this.g.t], seen: [...this.g.seen], rival: this.g.rival, nests: this.g.nests, caverns: this.g.caverns,
      colonies: this.colonies.map((c) => ({
        stock: c.stock, rooms: c.rooms, flags: [...c.flags], attack: c.attack, layTimer: c.layTimer, mode: this.modeOf(c),
      })),
      ants: this.alive().map((a) => ({ side: a.side, kind: a.kind, tile: a.tile, hp: a.hp, home: a.home })),
    };
  }

  restore(s: Save) {
    this.elapsed = s.time ?? 0;
    this.g = { w: COLS, h: ROWS, t: Uint8Array.from(s.t), seen: Uint8Array.from(s.seen), rival: s.rival, nests: s.nests, caverns: s.caverns };
    for (const a of s.ants) this.spawn(a.side, a.kind, a.tile, a.home).hp = a.hp;
    this.colonies = s.colonies.map((c, side) => ({
      ...c, side: side as Colony['side'], flags: new Set(c.flags), explore: [], danger: [], plan: null,
      queen: this.ants.find((a) => a.kind === 'queen' && a.side === side)!,
    }));
    for (const f of this.me.flags) this.flagImg.set(f, this.flagSprite(f));
    this.setAttack(this.me.attack);
    this.hud.setMode(s.colonies[PLAYER].mode);
    this.hud.setAuto(s.auto ?? true);
  }

  // --- helpers -------------------------------------------------------------

  center(i: number): [number, number] {
    return [(i % COLS) * TILE + TILE / 2, Math.floor(i / COLS) * TILE + TILE / 2];
  }

  dist(i: number, j: number) {
    return Math.hypot((i % COLS) - (j % COLS), Math.floor(i / COLS) - Math.floor(j / COLS));
  }

  spawn(side: Side, kind: UnitKind, tile: number, home = tile): Ant {
    const id = this.ants.length;
    this.occ[tile] = id;
    const key = side === RIVAL ? 'r' + kind : kind;
    const sprite = this.add.image(...this.center(tile), key).setDepth(kind === 'queen' ? 2 : 3);
    const ant: Ant = {
      id, side, kind, sprite, tile, path: [], task: null, wait: 0, moving: false, blocked: 0,
      hp: DATA.units[kind].hp, cool: 0, home, dead: false,
    };
    this.ants.push(ant);
    return ant;
  }

  alive = () => this.ants.filter((a) => !a.dead);
  modeOf = (c: Colony): Mode => (c.side === PLAYER ? this.hud.mode() : c.mode);
  built = (c: Colony) => c.rooms.filter((r) => r.done).map((r) => r.kind);
  brood = (side: Side) => this.alive().filter((a) => a.side === side && a.kind !== 'queen');

  renderHud() {
    const cap = popCap(this.built(this.me));
    this.hud.render({ stock: this.me.stock, pop: this.brood(PLAYER).length, cap, flags: this.me.flags.size });
  }

  // Tiles some ant is already headed to; nobody else picks them as a standing spot.
  dests() {
    return new Set(this.ants.filter((a) => !a.dead && a.path.length).map((a) => a.path[a.path.length - 1]));
  }

  idle = (b: Ant | undefined) => !!b && !b.dead && !b.moving && !b.task && !b.path.length && b.kind !== 'queen';

  /**
   * Path options for ant `a`: stand only on free, unclaimed tiles (an idle nestmate there
   * trades places on arrival); never walk through a queen.
   */
  opts(a: Ant) {
    const taken = this.dests();
    const queens = this.colonies.map((c) => c.queen.tile);
    const ok = (o: number) => o === FREE || o === a.id || (this.idle(this.ants[o]) && this.ants[o].side === a.side);
    return {
      canEnd: (i: number) => ok(this.occ[i]) && !taken.has(i),
      block: (i: number) => queens.includes(i),
    };
  }

  /**
   * Closest living enemy of `side` within `range` of `from`; the player only knows what its ants see now.
   * With `walkFrom`, only enemies standing in tunnels connected to that tile count.
   */
  nearestEnemy(side: Side, from: number, range: number, walkFrom?: number): Ant | undefined {
    const ok = walkFrom === undefined ? null : reach(this.g, walkFrom);
    let best: Ant | undefined;
    for (const b of this.ants) {
      if (b.dead || b.side === side || (side === PLAYER && !this.vis[b.tile]) || (ok && !ok[b.tile])) continue;
      const d = this.dist(from, b.tile);
      if (d <= range && (!best || d < this.dist(from, best.tile))) best = b;
    }
    return best;
  }

  // --- drawing -------------------------------------------------------------

  draw() {
    const { g } = this;
    this.tiles.clear();
    for (let i = 0; i < g.t.length; i++) {
      const x = (i % COLS) * TILE, y = Math.floor(i / COLS) * TILE;
      const s = g.seen[i], t = g.t[i], res = t === FOOD || t === MINERAL;
      if (s === FULL) this.tiles.fillStyle(COLOR[t]).fillRect(x, y, TILE, TILE);
      else if (s === TERRAIN) {
        // shape only: resources look like plain soil, and the whole tile is dimmed
        this.tiles.fillStyle(COLOR[res ? SOIL : t]).fillRect(x, y, TILE, TILE);
        this.tiles.fillStyle(0x000000, 0.45).fillRect(x, y, TILE, TILE);
      } else this.tiles.fillStyle(this.cave[i] ? CAVE_HINT : FOG).fillRect(x, y, TILE, TILE);
      if (s !== FULL && t === MINERAL) this.tiles.fillStyle(COLOR[MINERAL], 0.25).fillRect(x + 6, y + 6, 4, 4);
    }
  }

  drawRooms() {
    this.roomG.clear();
    const plan = this.me.plan;
    if (plan) {
      const [x, y] = this.center(plan.tile).map((v) => v - TILE / 2);
      this.roomG.lineStyle(1, ROOM_COLOR[plan.kind], 0.5).strokeRect(x + 2.5, y + 2.5, TILE * 2 - 5, TILE * 2 - 5);
    }
    for (const r of this.me.rooms) {
      const [x, y] = this.center(r.tile).map((v) => v - TILE / 2);
      const k = Math.min(1, r.progress / DATA.rooms[r.kind].buildTime);
      this.roomG.fillStyle(ROOM_COLOR[r.kind], r.done ? 0.45 : 0.15 + 0.2 * k).fillRect(x, y, TILE * 2, TILE * 2);
      this.roomG.lineStyle(1, ROOM_COLOR[r.kind], r.done ? 1 : 0.6).strokeRect(x + 0.5, y + 0.5, TILE * 2 - 1, TILE * 2 - 1);
    }
  }

  drawUnits() {
    this.hpG.clear();
    for (const a of this.alive()) {
      const seen = a.side === PLAYER || this.vis[a.tile] === 1;
      a.sprite.setVisible(seen);
      const max = DATA.units[a.kind].hp;
      if (!seen || a.hp >= max) continue;
      const x = a.sprite.x - 6, y = a.sprite.y - 11;
      this.hpG.fillStyle(0x000000, 0.7).fillRect(x, y, 12, 2);
      this.hpG.fillStyle(a.side === PLAYER ? 0x9bc25b : 0xd9534f).fillRect(x, y, Math.ceil((12 * a.hp) / max), 2);
    }
  }

  // --- player orders -------------------------------------------------------

  flagSprite(i: number) {
    const [x, y] = this.center(i);
    return this.add.image(x + 3, y - 4, 'flag').setDepth(4);
  }

  toggleFlag(i: number) {
    if (this.me.flags.has(i)) return this.removeFlag(this.me, i);
    if (this.me.flags.size >= MAX_FLAGS || reach(this.g, this.me.queen.tile)[i]) return;
    this.me.flags.add(i);
    this.flagImg.set(i, this.flagSprite(i));
    this.renderHud();
  }

  removeFlag(c: Colony, i: number) {
    c.flags.delete(i);
    if (c.side !== PLAYER) return;
    this.flagImg.get(i)?.destroy();
    this.flagImg.delete(i);
    this.renderHud();
  }

  setAttack(i: number | null) {
    this.me.attack = i;
    this.attackImg?.destroy();
    this.attackImg = i === null ? null : this.flagSprite(i).setTint(0xff5a4a);
  }

  roomTiles = (i: number) => [i, i + 1, i + COLS, i + COLS + 1];

  /** A 2x2 room fits at `i`: no rock, no other room, not the queen; `dug`: all four already dug. */
  roomFits(c: Colony, i: number, dug: boolean) {
    const taken = new Set(c.rooms.flatMap((r) => this.roomTiles(r.tile)));
    return i % COLS < COLS - 1 && i + COLS + 1 < COLS * ROWS &&
      this.roomTiles(i).every((t) => (dug ? this.g.t[t] === DUG : this.g.t[t] !== ROCK) && !taken.has(t) && t !== c.queen.tile);
  }

  addRoom(c: Colony, kind: RoomKind, i: number) {
    c.stock.food -= DATA.rooms[kind].food;
    c.stock.mineral -= DATA.rooms[kind].mineral;
    c.rooms.push({ kind, tile: i, progress: 0, done: false });
    this.drawRooms();
    this.renderHud();
  }

  async placeRoom(i: number) {
    if (!this.roomFits(this.me, i, true)) return;
    const kind = await this.hud.pickRoom(this.me.stock);
    if (kind && canAfford(this.me.stock, kind) && this.roomFits(this.me, i, true)) this.addRoom(this.me, kind, i);
  }

  /** Auto mode: pick a room the colony needs and a spot near the queen to dig it out. */
  autoThink(dt: number) {
    const c = this.me;
    if (!this.hud.auto()) { if (c.plan) { c.plan = null; this.drawRooms(); } return; }
    if ((this.autoTimer += dt) < DATA.auto.thinkEvery) return;
    this.autoTimer = 0;
    const wantBarracks = !c.rooms.some((r) => r.kind === 'barracks') && c.stock.mineral >= DATA.rooms.barracks.mineral;
    if (c.plan?.kind === 'nursery' && wantBarracks) c.plan.kind = 'barracks'; // soldiers first: same spot, other room
    if (c.plan) {
      const { kind, tile } = c.plan;
      if (!this.roomFits(c, tile, false)) c.plan = null;
      else if (this.roomFits(c, tile, true) && canAfford(c.stock, kind)) { c.plan = null; this.addRoom(c, kind, tile); }
      this.drawRooms();
      return;
    }
    if (c.rooms.some((r) => !r.done)) return; // the player's own room comes first
    const kinds = c.rooms.map((r) => r.kind), cap = popCap(this.built(c));
    // decided on what limits the colony; the queen then saves food for it (see lay)
    const kind: RoomKind | null =
      wantBarracks ? 'barracks'
      : this.brood(PLAYER).length >= cap - 1 && kinds.filter((k) => k === 'nursery').length < DATA.auto.maxNurseries ? 'nursery'
      : null;
    if (!kind) return;
    const home = reach(this.g, c.queen.tile);
    const touches = (t: number) => home[t] || neighbors(this.g, t).some((n) => home[n]);
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < this.g.t.length; i++) {
      if (this.dist(i, c.queen.tile) > DATA.auto.roomRadius || !this.roomFits(c, i, false)) continue;
      const tiles = this.roomTiles(i);
      if (!tiles.some(touches)) continue;
      const score = this.dist(i, c.queen.tile) + 3 * tiles.filter((t) => this.g.t[t] !== DUG).length;
      if (score < bestScore) { best = i; bestScore = score; }
    }
    if (best >= 0) { c.plan = { kind, tile: best }; this.drawRooms(); }
  }

  // --- simulation ----------------------------------------------------------

  update(_: number, deltaMs: number) {
    const dt = (deltaMs / 1000) * this.hud.speed();
    if (!dt || this.over) return;
    this.elapsed += dt;
    this.updateVision();
    for (const c of this.colonies) this.lay(c, dt);
    this.rivalThink(dt);
    this.autoThink(dt);
    for (const a of this.ants) {
      if (a.dead) continue;
      if (a.moving) { this.walk(a, dt); continue; } // finish the step it holds two tiles for
      if (this.fight(a, dt) || a.kind === 'queen') continue;
      if (a.task && !this.valid(a, a.task)) a.task = null;
      if (!a.task) {
        if ((a.wait -= dt) > 0) continue;
        a.task = a.kind === 'worker' ? this.workerTask(a) : a.kind === 'soldier' ? this.soldierTask(a) : this.beetleTask(a);
        if (!a.task) { a.path = []; a.wait = RETRY; continue; }
      }
      if (a.path.length) { this.walk(a, dt); continue; }
      this.act(a, dt);
    }
    this.drawUnits();
  }

  /** Each of the player's ants sees units and resources nearby, and terrain shape a bit farther. */
  updateVision() {
    const { g } = this;
    let changed = false;
    this.vis.fill(0);
    const mark = (a: Ant, d: [number, number][], level: number) => {
      const ax = a.tile % COLS, ay = Math.floor(a.tile / COLS);
      for (const [dx, dy] of d) {
        const x = ax + dx, y = ay + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const i = y * COLS + x;
        if (level === FULL) this.vis[i] = 1;
        if (g.seen[i] < level) { g.seen[i] = level; changed = true; }
      }
    };
    for (const a of this.ants) {
      if (a.dead || a.side !== PLAYER) continue;
      mark(a, TERRAIN_DISC, TERRAIN);
      mark(a, FULL_DISC, FULL);
    }
    if (changed) this.draw();
  }

  attackHint(): string | null {
    if (!this.brood(PLAYER).some((a) => a.kind === 'soldier')) return '병정이 없습니다. 병영을 지으면 병정이 태어납니다.';
    if (this.me.attack === null && !this.nearestEnemy(PLAYER, this.me.queen.tile, Infinity))
      return '보이는 적이 없습니다. 공격 목표를 꽂으면 병정이 그쪽으로 갑니다.';
    return null;
  }

  lay(c: Colony, dt: number) {
    if ((c.layTimer += dt) < (c.side === PLAYER ? DATA.layEvery : DATA.rival.layEvery)) return;
    c.layTimer = 0;
    const brood = this.brood(c.side), soldiers = brood.filter((a) => a.kind === 'soldier').length;
    if (c.plan && !canAfford(c.stock, c.plan.kind)) return; // auto mode is saving up for a room
    const kind = nextUnit(c.stock, brood.length - soldiers, soldiers, this.built(c), this.modeOf(c));
    if (!kind) return;
    const taken = this.dests();
    const free = (i: number) => this.g.t[i] === DUG && this.occ[i] === FREE && !taken.has(i);
    const spot = pathTo(this.g, c.queen.tile, free)?.target;
    if (spot === undefined) return; // no room around the queen: skip this egg
    c.stock.food -= DATA.units[kind].food;
    this.spawn(c.side, kind, spot);
    if (c.side === PLAYER) this.renderHud();
  }

  /** The rival digs toward the player's queen, then builds up soldiers and attacks in waves. */
  rivalThink(dt: number) {
    const c = this.colonies[RIVAL];
    c.stock.food += DATA.rival.income * dt;
    if ((this.think += dt) < DATA.rival.thinkEvery) return;
    this.think = 0;
    const target = this.me.queen.tile;
    const soldiers = this.brood(RIVAL).filter((a) => a.kind === 'soldier').length;
    const linked = !!pathTo(this.g, c.queen.tile, (i) => i === target);
    c.mode = soldiers >= DATA.rival.attackAt ? 'attack' : linked ? 'defend' : 'expand';
    c.attack = c.mode === 'attack' ? target : null;
    if (c.flags.size || linked || this.elapsed < DATA.rival.grace) return;
    c.flags.add(target); // dig straight for the queen: nextDig routes around rock and through other tunnels
  }

  /** Bite an adjacent enemy. Returns true while there is one to fight. */
  fight(a: Ant, dt: number): boolean {
    a.cool -= dt;
    const foe = neighbors(this.g, a.tile)
      .map((n) => this.ants[this.occ[n]])
      .find((b) => b && !b.dead && b.side !== a.side);
    if (!foe) return false;
    if (a.cool > 0) return true;
    a.cool = ATTACK_EVERY;
    this.face(a, foe.tile);
    if ((foe.hp -= DATA.units[a.kind].atk) <= 0) this.kill(foe, a);
    return true;
  }

  kill(b: Ant, by: Ant) {
    b.dead = true;
    b.sprite.destroy();
    for (const t of [b.tile, b.path[0]]) if (t !== undefined && this.occ[t] === b.id) this.occ[t] = FREE;
    if (b.kind === 'queen') return this.finish(b.side !== PLAYER);
    if (by.side !== WILD) this.colonies[by.side].stock.food += DATA.killFood;
    if (b.side !== WILD) this.colonies[b.side].danger = [...this.colonies[b.side].danger, b.tile].slice(-20);
    this.renderHud();
  }

  finish(win: boolean) {
    this.over = true;
    this.drawUnits();
    this.hud.end(win);
  }

  valid(a: Ant, t: Task): boolean {
    const c = this.colonies[a.side];
    if (t.kind === 'dig')
      return (c.flags.has(t.flag) || this.isRes(t.flag) || c.explore.includes(t.flag) || (!!c.plan && this.roomTiles(c.plan.tile).includes(t.flag))) &&
        this.g.t[t.target] !== DUG && this.modeOf(c) !== 'defend';
    if (t.kind === 'gather') return this.g.t[t.target] === FOOD || this.g.t[t.target] === MINERAL;
    if (t.kind === 'build') return c.rooms.some((r) => r.tile === t.target && !r.done);
    return true;
  }

  workerTask(a: Ant): Task | null {
    const c = this.colonies[a.side], o = this.opts(a);
    const foe = this.threat(c);
    if (foe && this.dist(a.tile, c.queen.tile) <= DATA.guard + 4) return this.moveToward(a, foe.tile);
    const room = c.rooms.find((r) => !r.done && r.tile >= 0);
    if (room) {
      const p = pathTo(this.g, a.tile, (i) => i === room.tile, o);
      if (p) { a.path = p.path; return { kind: 'build', target: room.tile }; }
    }
    if (this.modeOf(c) !== 'defend') {
      const load = (f: number) => this.ants.filter((b) => !b.dead && b.task?.kind === 'dig' && b.task.flag === f).length;
      const home = c.flags.size ? reach(this.g, c.queen.tile) : null;
      for (const f of [...c.flags].sort((p, q) => load(p) - load(q))) {
        const target = nextDig(this.g, f, home!);
        if (target === null) { this.removeFlag(c, f); continue; }
        const p = pathTo(this.g, a.tile, (i) => i === target, o);
        if (p) { a.path = p.path; return { kind: 'dig', target, flag: f }; }
      }
    }
    const res = (i: number) => this.known(a.side, i) && this.isRes(i);
    const p = pathTo(this.g, a.tile, res, o);
    if (p) { a.path = p.path; return { kind: 'gather', target: p.target }; }
    if (this.modeOf(c) === 'defend' || !this.autoOn(c)) return null;
    return this.planDig(a, c) ?? this.autoDig(a, c);
  }

  autoOn = (c: Colony) => c.side !== PLAYER || this.hud.auto();

  /** Auto mode: dig out the tiles of the planned room. */
  planDig(a: Ant, c: Colony): Task | null {
    if (!c.plan) return null;
    const home = reach(this.g, c.queen.tile);
    for (const t of this.roomTiles(c.plan.tile)) {
      if (this.g.t[t] === DUG) continue;
      const target = nextDig(this.g, t, home);
      const p = target === null ? null : pathTo(this.g, a.tile, (i) => i === target, this.opts(a));
      if (p) { a.path = p.path; return { kind: 'dig', target: target!, flag: t }; }
    }
    return null;
  }

  isRes = (i: number) => this.g.t[i] === FOOD || this.g.t[i] === MINERAL;
  known = (side: Side, i: number) => side !== PLAYER || this.g.seen[i] === FULL;

  /** Nothing ordered: dig toward the known resource closest to the queen, or explore. */
  autoDig(a: Ant, c: Colony): Task | null {
    const home = reach(this.g, c.queen.tile);
    let best = -1;
    for (let i = 0; i < this.g.t.length; i++)
      if (this.isRes(i) && this.known(a.side, i) && this.dist(i, c.queen.tile) <= DATA.autoDig &&
          !this.risky(c, i) && (best < 0 || this.dist(i, c.queen.tile) < this.dist(best, c.queen.tile))) best = i;
    if (best < 0 && !c.rooms.some((r) => r.kind === 'barracks')) best = this.nearestMineral(c);
    if (best < 0) best = this.exploreTarget(c, home);
    if (best < 0) return null;
    const target = nextDig(this.g, best, home);
    if (target !== null && this.risky(c, target)) { c.explore = c.explore.filter((e) => e !== best); return null; }
    const p = target === null ? null : pathTo(this.g, a.tile, (i) => i === target, this.opts(a));
    if (!p) return null;
    a.path = p.path;
    return { kind: 'dig', target: target!, flag: best };
  }

  /** Minerals glow through the fog, so their spots are known from the start. */
  nearestMineral(c: Colony): number {
    let best = -1;
    for (let i = 0; i < this.g.t.length; i++)
      if (this.g.t[i] === MINERAL && !this.risky(c, i) && (best < 0 || this.dist(i, c.queen.tile) < this.dist(best, c.queen.tile))) best = i;
    return best;
  }

  /** An exploring tunnel nobody is digging yet: a point `autoDig` tiles from the queen, kept until reached. */
  exploreTarget(c: Colony, home: Uint8Array): number {
    c.explore = c.explore.filter((e) => nextDig(this.g, e, home) !== null && !this.risky(c, e));
    const busy = (e: number) => this.ants.some((b) => !b.dead && b.task?.kind === 'dig' && b.task.flag === e);
    const free = c.explore.find((e) => !busy(e));
    if (free !== undefined) return free;
    if (c.explore.length >= DATA.exploreFronts) return -1;
    const qx = c.queen.tile % COLS, qy = Math.floor(c.queen.tile / COLS);
    for (let tries = 0; tries < 8; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(Math.round(qx + Math.cos(ang) * DATA.autoDig), 2, COLS - 3);
      const y = Phaser.Math.Clamp(Math.round(qy + Math.sin(ang) * DATA.autoDig), 2, ROWS - 3);
      const t = idx(this.g, x, y);
      if (!this.risky(c, t) && nextDig(this.g, t, home) !== null) { c.explore.push(t); return t; }
    }
    return -1;
  }

  risky = (c: Colony, i: number) => c.danger.some((d) => this.dist(d, i) < DANGER_RADIUS);

  /** An enemy close to this colony's queen, if any. */
  threat(c: Colony) {
    return this.nearestEnemy(c.side, c.queen.tile, DATA.guard, c.queen.tile); // a sealed-off nest is no threat
  }

  soldierTask(a: Ant): Task | null {
    const c = this.colonies[a.side], mode = this.modeOf(c);
    let goal = this.threat(c)?.tile ?? this.nearestEnemy(a.side, a.tile, DATA.sight, a.tile)?.tile;
    if (goal === undefined && mode === 'attack') {
      const target = c.attack ?? this.nearestEnemy(a.side, a.tile, Infinity, a.tile)?.tile;
      // no tunnel there yet: escort the diggers instead of crowding the tunnel end
      if (target !== undefined && pathTo(this.g, a.tile, (i) => i === target)) goal = target;
    }
    if (goal === undefined && mode !== 'defend') {
      const front = this.ants.filter((b) => !b.dead && b.side === a.side && b.task?.kind === 'dig');
      goal = front.length ? front[(Math.random() * front.length) | 0].tile : c.queen.tile;
    } else if (goal === undefined) {
      const q = c.queen.tile, qx = q % COLS, qy = Math.floor(q / COLS);
      goal = idx(this.g, qx + ((Math.random() * 7) | 0) - 3, qy + ((Math.random() * 7) | 0) - 3);
    }
    return this.moveToward(a, goal);
  }

  beetleTask(a: Ant): Task | null {
    const foe = this.nearestEnemy(WILD, a.home, DATA.nests.aggro, a.tile);
    if (foe) return this.moveToward(a, foe.tile);
    return this.dist(a.tile, a.home) > 1.5 ? this.moveToward(a, a.home) : null;
  }

  moveToward(a: Ant, goal: number | undefined): Task | null {
    if (goal === undefined) return null;
    a.path = walkToward(this.g, a.tile, goal, this.opts(a));
    return a.path.length ? { kind: 'move' } : null;
  }

  act(a: Ant, dt: number) {
    const t = a.task!;
    if (t.kind === 'move') { a.task = null; a.wait = a.kind === 'beetle' ? RETRY : 2; return; }
    this.face(a, t.target);
    if (t.kind === 'build') {
      const room = this.me.rooms.find((r) => r.tile === t.target)!;
      room.progress += dt;
      if (room.progress >= DATA.rooms[room.kind].buildTime) { room.done = true; this.renderHud(); }
      this.drawRooms();
      return;
    }
    const p = (this.progress.get(t.target) ?? 0) + dt;
    if (p < DIG_TIME[this.g.t[t.target]]) { this.progress.set(t.target, p); return; }
    this.dug(t.target, this.colonies[a.side]);
  }

  walk(a: Ant, dt: number) {
    const next = a.path[0];
    if (!a.moving && !this.claim(a, next)) {
      if ((a.blocked += dt) > GIVE_UP) { a.task = null; a.path = []; a.blocked = 0; a.wait = Math.random() * RETRY; }
      return;
    }
    const [tx, ty] = this.center(next);
    const s = a.sprite, step = WALK * TILE * dt;
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    this.face(a, next);
    if (d > step) { s.setPosition(s.x + (dx / d) * step, s.y + (dy / d) * step); return; }
    s.setPosition(tx, ty);
    if (this.occ[a.tile] === a.id) this.occ[a.tile] = FREE;
    a.tile = next;
    a.path.shift();
    a.moving = false;
  }

  /** Take the next tile before stepping onto it. */
  claim(a: Ant, next: number): boolean {
    const o = this.occ[next];
    if (o === FREE) {
      this.occ[next] = a.id;
      a.moving = true;
      a.blocked = 0;
      return true;
    }
    const b = this.ants[o];
    if (!b || b.dead || b.moving || b.side !== a.side || b.kind === 'queen') return false;
    const idle = this.idle(b);
    if (b.path[0] !== a.tile && !idle) return false;
    // head-on in a one-wide tunnel, or an idle nestmate in the way: trade places
    if (idle) { b.path = [a.tile]; b.task = { kind: 'move' }; b.wait = 0; }
    this.occ[next] = a.id;
    this.occ[a.tile] = b.id;
    a.moving = b.moving = true;
    a.blocked = b.blocked = 0;
    return true;
  }

  face(a: Ant, i: number) {
    const [tx, ty] = this.center(i);
    if (tx !== a.sprite.x || ty !== a.sprite.y) a.sprite.setRotation(Math.atan2(ty - a.sprite.y, tx - a.sprite.x) + Math.PI / 2);
  }

  dug(i: number, c: Colony) {
    const was = this.g.t[i];
    if (was === FOOD) c.stock.food += DATA.yield.food;
    if (was === MINERAL) c.stock.mineral += DATA.yield.mineral;
    this.g.t[i] = DUG;
    this.progress.delete(i);
    for (const col of this.colonies) if (col.flags.has(i)) this.removeFlag(col, i);
    this.draw();
    this.renderHud();
  }
}
