import Phaser from 'phaser';
import fontUrl from 'galmuri/dist/Galmuri11.woff2?url';
import './style.css';
import { generate, nextDig, pathTo, reveal, idx, DIG_TIME, DUG, MINERAL, type Grid } from './map.ts';
import { makeSpriteTextures } from './sprites.ts';

new FontFace('Galmuri11', `url(${fontUrl})`).load().then((f) => document.fonts.add(f));

const TILE = 16;
const COLS = 48, ROWS = 80;
const COLOR = [0x6b4a2f, 0x4d3624, 0x3b3530, 0x241a12, 0x5f7a35, 0x4f8a99];
const FOG = 0x0b0806;
const MAX_FLAGS = 3;
const WALK = 4; // tiles per second
const TAP_SLOP = 10;

let speed = 1;
const tool = () => document.querySelector<HTMLElement>('.tool[aria-pressed="true"]')?.dataset.tool;

type Ant = { sprite: Phaser.GameObjects.Image; tile: number; path: number[]; target: number | null; flag: number | null };

class MapScene extends Phaser.Scene {
  g!: Grid;
  tiles!: Phaser.GameObjects.Graphics;
  ants: Ant[] = [];
  flags = new Map<number, Phaser.GameObjects.Image>();
  progress = new Map<number, number>();

  create() {
    makeSpriteTextures(this);
    this.g = generate(COLS, ROWS);
    this.tiles = this.add.graphics();
    this.draw();

    const c = idx(this.g, COLS >> 1, ROWS >> 1);
    this.add.image(...this.center(c), 'queen').setDepth(2);
    for (const d of [-2, -1, 1, 2]) this.spawn('worker', c + d);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, COLS * TILE, ROWS * TILE).setZoom(2).centerOn(...this.center(c));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() > TAP_SLOP || tool() !== 'dig') return;
      const x = Math.floor(p.worldX / TILE), y = Math.floor(p.worldY / TILE);
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) this.toggleFlag(idx(this.g, x, y));
    });
  }

  center(i: number): [number, number] {
    return [(i % COLS) * TILE + TILE / 2, Math.floor(i / COLS) * TILE + TILE / 2];
  }

  spawn(kind: string, tile: number) {
    this.ants.push({ sprite: this.add.image(...this.center(tile), kind).setDepth(3), tile, path: [], target: null, flag: null });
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

  toggleFlag(i: number) {
    const f = this.flags.get(i);
    if (f) return this.removeFlag(i);
    if (this.flags.size >= MAX_FLAGS || this.g.t[i] === DUG) return;
    const [x, y] = this.center(i);
    this.flags.set(i, this.add.image(x + 3, y - 4, 'flag').setDepth(4));
    this.updateFlagCount();
  }

  removeFlag(i: number) {
    this.flags.get(i)?.destroy();
    this.flags.delete(i);
    for (const a of this.ants) if (a.flag === i) a.flag = a.target = null;
    this.updateFlagCount();
  }

  updateFlagCount() {
    document.getElementById('dig-count')!.textContent = `${this.flags.size}/${MAX_FLAGS}`;
  }

  // Least-staffed flag first, so workers split across flags.
  assign(a: Ant) {
    const load = (f: number) => this.ants.filter((b) => b.flag === f).length;
    for (const f of [...this.flags.keys()].sort((p, q) => load(p) - load(q))) {
      const target = nextDig(this.g, f);
      if (target === null) { this.removeFlag(f); continue; }
      const path = pathTo(this.g, a.tile, target);
      if (!path) continue;
      Object.assign(a, { flag: f, target, path });
      return;
    }
  }

  update(_: number, deltaMs: number) {
    const dt = (deltaMs / 1000) * speed;
    if (!dt) return;
    for (const a of this.ants) {
      if (a.target === null || this.g.t[a.target] === DUG) { a.target = null; this.assign(a); continue; }
      if (a.path.length) { this.walk(a, dt); continue; }
      this.face(a, a.target);
      const p = (this.progress.get(a.target) ?? 0) + dt;
      if (p < DIG_TIME[this.g.t[a.target]]) { this.progress.set(a.target, p); continue; }
      this.dug(a.target);
    }
  }

  walk(a: Ant, dt: number) {
    const next = a.path[0];
    const [tx, ty] = this.center(next);
    const s = a.sprite, step = WALK * TILE * dt;
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    this.face(a, next);
    if (d <= step) { s.setPosition(tx, ty); a.tile = next; a.path.shift(); }
    else s.setPosition(s.x + (dx / d) * step, s.y + (dy / d) * step);
  }

  face(a: Ant, i: number) {
    const [tx, ty] = this.center(i);
    if (tx !== a.sprite.x || ty !== a.sprite.y) a.sprite.setRotation(Math.atan2(ty - a.sprite.y, tx - a.sprite.x) + Math.PI / 2);
  }

  dug(i: number) {
    this.g.t[i] = DUG;
    this.progress.delete(i);
    reveal(this.g, i % COLS, Math.floor(i / COLS), 2);
    if (this.flags.has(i)) this.removeFlag(i);
    this.draw();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  pixelArt: true,
  backgroundColor: '#0b0806',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: MapScene,
});

document.querySelectorAll<HTMLButtonElement>('.tool').forEach((b) =>
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('.tool').forEach((t) => t.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', String(on));
  }),
);
document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('.mode').forEach((m) => m.setAttribute('aria-checked', String(m === b)));
  }),
);
const speeds: [string, number][] = [['1x', 1], ['2x', 2], ['일시정지', 0]];
const speedBtn = document.getElementById('speed')!;
speedBtn.addEventListener('click', () => {
  const i = (speeds.findIndex(([l]) => l === speedBtn.textContent) + 1) % speeds.length;
  [speedBtn.textContent, speed] = [speeds[i][0], speeds[i][1]];
});
