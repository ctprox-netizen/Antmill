import Phaser from 'phaser';
import { generate, nextDig, pathTo, walkToward, reveal, idx, neighbors, DIG_TIME, DUG, FOOD, MINERAL, type Grid } from './map.ts';
import { makeSpriteTextures } from './sprites.ts';
import { nextUnit, popCap, canAfford, type Stock } from './colony.ts';
import { DATA, type Mode, type RoomKind, type UnitKind } from './data.ts';

const TILE = 16;
const COLS = 48, ROWS = 80;
const COLOR = [0x6b4a2f, 0x4d3624, 0x3b3530, 0x241a12, 0x5f7a35, 0x4f8a99];
const ROOM_COLOR: Record<RoomKind, number> = { nursery: 0xc9a27a, barracks: 0x8f3a22 };
const FOG = 0x0b0806;
const MAX_FLAGS = 3;
const WALK = 4; // tiles per second
const TAP_SLOP = 10;
const RETRY = 1; // seconds an idle ant waits before looking for work again

type Task =
  | { kind: 'dig'; target: number; flag: number }
  | { kind: 'gather' | 'build'; target: number }
  | { kind: 'move' };
type Ant = {
  id: number; kind: UnitKind; sprite: Phaser.GameObjects.Image;
  tile: number; path: number[]; task: Task | null; wait: number;
  moving: boolean; // holds both its tile and path[0] while stepping
  blocked: number;
};
const FREE = -1, QUEEN = -2;
const GIVE_UP = 1; // seconds stuck behind a busy ant before picking other work
type Room = { kind: RoomKind; tile: number; progress: number; done: boolean };

export type Hud = {
  mode: () => Mode;
  tool: () => string | undefined;
  speed: () => number;
  render: (s: { stock: Stock; pop: number; cap: number; flags: number }) => void;
  pickRoom: (stock: Stock) => Promise<RoomKind | null>;
};

export class MapScene extends Phaser.Scene {
  g!: Grid;
  tiles!: Phaser.GameObjects.Graphics;
  roomG!: Phaser.GameObjects.Graphics;
  queen = 0;
  ants: Ant[] = [];
  rooms: Room[] = [];
  flags = new Map<number, Phaser.GameObjects.Image>();
  attack: { tile: number; img: Phaser.GameObjects.Image } | null = null;
  progress = new Map<number, number>();
  occ = new Int32Array(COLS * ROWS).fill(FREE); // one ant per tile
  stock: Stock = { food: DATA.start.food, mineral: DATA.start.mineral };
  layTimer = 0;

  constructor(private hud: Hud) {
    super('map');
  }

  create() {
    makeSpriteTextures(this);
    this.g = generate(COLS, ROWS);
    this.tiles = this.add.graphics();
    this.roomG = this.add.graphics().setDepth(1);
    this.draw();

    this.queen = idx(this.g, COLS >> 1, ROWS >> 1);
    this.occ[this.queen] = QUEEN;
    this.add.image(...this.center(this.queen), 'queen').setDepth(2);
    for (const d of [-2, -1, 1, 2].slice(0, DATA.start.workers)) this.spawn('worker', this.queen + d);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, COLS * TILE, ROWS * TILE).setZoom(2).centerOn(...this.center(this.queen));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() > TAP_SLOP) return;
      const x = Math.floor(p.worldX / TILE), y = Math.floor(p.worldY / TILE);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
      const i = idx(this.g, x, y), t = this.hud.tool();
      if (t === 'dig') this.toggleFlag(i);
      else if (t === 'target') this.toggleAttack(i);
      else if (t === 'room') this.placeRoom(i);
    });
    this.renderHud();
  }

  center(i: number): [number, number] {
    return [(i % COLS) * TILE + TILE / 2, Math.floor(i / COLS) * TILE + TILE / 2];
  }

  spawn(kind: UnitKind, tile: number) {
    const id = this.ants.length;
    this.occ[tile] = id;
    const sprite = this.add.image(...this.center(tile), kind).setDepth(3);
    this.ants.push({ id, kind, sprite, tile, path: [], task: null, wait: 0, moving: false, blocked: 0 });
  }

  // Tiles some ant is already headed to; nobody else picks them as a standing spot.
  dests() {
    return new Set(this.ants.filter((a) => a.path.length).map((a) => a.path[a.path.length - 1]));
  }

  /** Path options for ant `a`: stand only on free, unclaimed tiles; never walk through the queen. */
  opts(a: Ant) {
    const taken = this.dests();
    return {
      canEnd: (i: number) => (this.occ[i] === FREE || this.occ[i] === a.id) && !taken.has(i),
      block: (i: number) => i === this.queen,
    };
  }

  built = () => this.rooms.filter((r) => r.done).map((r) => r.kind);

  renderHud() {
    const cap = popCap(this.built());
    this.hud.render({ stock: this.stock, pop: this.ants.length, cap, flags: this.flags.size });
  }

  draw() {
    const { g } = this;
    this.tiles.clear();
    for (let i = 0; i < g.t.length; i++) {
      const x = (i % COLS) * TILE, y = Math.floor(i / COLS) * TILE;
      this.tiles.fillStyle(g.seen[i] ? COLOR[g.t[i]] : FOG).fillRect(x, y, TILE, TILE);
      if (!g.seen[i] && g.t[i] === MINERAL) this.tiles.fillStyle(COLOR[MINERAL], 0.25).fillRect(x + 6, y + 6, 4, 4);
    }
  }

  drawRooms() {
    this.roomG.clear();
    for (const r of this.rooms) {
      const [x, y] = this.center(r.tile).map((v) => v - TILE / 2);
      const k = Math.min(1, r.progress / DATA.rooms[r.kind].buildTime);
      this.roomG.fillStyle(ROOM_COLOR[r.kind], r.done ? 0.45 : 0.15 + 0.2 * k).fillRect(x, y, TILE * 2, TILE * 2);
      this.roomG.lineStyle(1, ROOM_COLOR[r.kind], r.done ? 1 : 0.6).strokeRect(x + 0.5, y + 0.5, TILE * 2 - 1, TILE * 2 - 1);
    }
  }

  // --- player orders -------------------------------------------------------

  toggleFlag(i: number) {
    if (this.flags.has(i)) return this.removeFlag(i);
    if (this.flags.size >= MAX_FLAGS || this.g.t[i] === DUG) return;
    const [x, y] = this.center(i);
    this.flags.set(i, this.add.image(x + 3, y - 4, 'flag').setDepth(4));
    this.renderHud();
  }

  removeFlag(i: number) {
    this.flags.get(i)?.destroy();
    this.flags.delete(i);
    this.renderHud();
  }

  toggleAttack(i: number) {
    const same = this.attack?.tile === i;
    this.attack?.img.destroy();
    this.attack = null;
    if (same) return;
    const [x, y] = this.center(i);
    this.attack = { tile: i, img: this.add.image(x + 3, y - 4, 'flag').setTint(0xff5a4a).setDepth(4) };
  }

  roomTiles = (i: number) => [i, i + 1, i + COLS, i + COLS + 1];

  async placeRoom(i: number) {
    const taken = new Set(this.rooms.flatMap((r) => this.roomTiles(r.tile)));
    const ok = i % COLS < COLS - 1 && this.roomTiles(i).every((t) => this.g.t[t] === DUG && !taken.has(t) && t !== this.queen);
    if (!ok) return;
    const kind = await this.hud.pickRoom(this.stock);
    if (!kind || !canAfford(this.stock, kind)) return;
    this.stock.food -= DATA.rooms[kind].food;
    this.stock.mineral -= DATA.rooms[kind].mineral;
    this.rooms.push({ kind, tile: i, progress: 0, done: false });
    this.drawRooms();
    this.renderHud();
  }

  // --- simulation ----------------------------------------------------------

  update(_: number, deltaMs: number) {
    const dt = (deltaMs / 1000) * this.hud.speed();
    if (!dt) return;
    this.lay(dt);
    for (const a of this.ants) {
      if (a.moving) { this.walk(a, dt); continue; } // finish the step it holds two tiles for
      if (a.task && !this.valid(a.task)) a.task = null;
      if (!a.task) {
        if ((a.wait -= dt) > 0) continue;
        a.task = a.kind === 'worker' ? this.workerTask(a) : this.soldierTask(a);
        if (!a.task) { a.path = []; a.wait = RETRY; continue; }
      }
      if (a.path.length) { this.walk(a, dt); continue; }
      this.act(a, dt);
    }
  }

  lay(dt: number) {
    if ((this.layTimer += dt) < DATA.layEvery) return;
    this.layTimer = 0;
    const soldiers = this.ants.filter((a) => a.kind === 'soldier').length;
    const kind = nextUnit(this.stock, this.ants.length - soldiers, soldiers, this.built(), this.hud.mode());
    if (!kind) return;
    const taken = this.dests();
    const free = (i: number) => this.g.t[i] === DUG && this.occ[i] === FREE && !taken.has(i);
    const spot = pathTo(this.g, this.queen, free)?.target;
    if (spot === undefined) return; // no room around the queen: skip this egg
    this.stock.food -= DATA.units[kind].food;
    this.spawn(kind, spot);
    this.renderHud();
  }

  valid(t: Task): boolean {
    if (t.kind === 'dig') return this.flags.has(t.flag) && this.g.t[t.target] !== DUG && this.hud.mode() !== 'defend';
    if (t.kind === 'gather') return this.g.t[t.target] === FOOD || this.g.t[t.target] === MINERAL;
    if (t.kind === 'build') return this.rooms.some((r) => r.tile === t.target && !r.done);
    return true;
  }

  workerTask(a: Ant): Task | null {
    const room = this.rooms.find((r) => !r.done);
    if (room) {
      const p = pathTo(this.g, a.tile, (i) => i === room.tile, this.opts(a));
      if (p) { a.path = p.path; return { kind: 'build', target: room.tile }; }
    }
    if (this.hud.mode() !== 'defend') {
      const load = (f: number) => this.ants.filter((b) => b.task?.kind === 'dig' && b.task.flag === f).length;
      for (const f of [...this.flags.keys()].sort((p, q) => load(p) - load(q))) {
        const target = nextDig(this.g, f);
        if (target === null) { this.removeFlag(f); continue; }
        const p = pathTo(this.g, a.tile, (i) => i === target, this.opts(a));
        if (p) { a.path = p.path; return { kind: 'dig', target, flag: f }; }
      }
    }
    const res = (i: number) => this.g.seen[i] === 1 && (this.g.t[i] === FOOD || this.g.t[i] === MINERAL);
    const p = pathTo(this.g, a.tile, res, this.opts(a));
    if (p) { a.path = p.path; return { kind: 'gather', target: p.target }; }
    return null;
  }

  soldierTask(a: Ant): Task | null {
    const mode = this.hud.mode();
    let goal: number | undefined;
    if (mode === 'attack') goal = this.attack?.tile; // step 4: nearest enemy when there is no target
    else if (mode === 'expand') {
      const front = this.ants.filter((b) => b.task?.kind === 'dig');
      goal = front.length ? front[(Math.random() * front.length) | 0].tile : this.queen;
    } else {
      const qx = this.queen % COLS, qy = Math.floor(this.queen / COLS);
      goal = idx(this.g, qx + ((Math.random() * 7) | 0) - 3, qy + ((Math.random() * 7) | 0) - 3);
    }
    if (goal === undefined) return null;
    a.path = walkToward(this.g, a.tile, goal, this.opts(a));
    return a.path.length ? { kind: 'move' } : null;
  }

  act(a: Ant, dt: number) {
    const t = a.task!;
    if (t.kind === 'move') { a.task = null; a.wait = 2; return; }
    this.face(a, t.target);
    if (t.kind === 'build') {
      const room = this.rooms.find((r) => r.tile === t.target)!;
      room.progress += dt;
      if (room.progress >= DATA.rooms[room.kind].buildTime) { room.done = true; this.renderHud(); }
      this.drawRooms();
      return;
    }
    const p = (this.progress.get(t.target) ?? 0) + dt;
    if (p < DIG_TIME[this.g.t[t.target]]) { this.progress.set(t.target, p); return; }
    this.dug(t.target);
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
    if (!b || b.moving) return false;
    const idle = !b.task && !b.path.length;
    if (b.path[0] !== a.tile && !idle) return false;
    // head-on in a one-wide tunnel, or an idle ant in the way: trade places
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

  dug(i: number) {
    const was = this.g.t[i];
    if (was === FOOD) this.stock.food += DATA.yield.food;
    if (was === MINERAL) this.stock.mineral += DATA.yield.mineral;
    this.g.t[i] = DUG;
    this.progress.delete(i);
    reveal(this.g, i % COLS, Math.floor(i / COLS), 2);
    if (this.flags.has(i)) this.removeFlag(i);
    this.draw();
    this.renderHud();
  }
}
