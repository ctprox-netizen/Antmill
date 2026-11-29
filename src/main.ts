import Phaser from 'phaser';
import fontUrl from 'galmuri/dist/Galmuri11.woff2?url';
import './style.css';

new FontFace('Galmuri11', `url(${fontUrl})`).load().then((f) => document.fonts.add(f));

const TILE = 8;
const COLS = 48;
const ROWS = 80;
const SOIL = 0, HARD = 1, ROCK = 2, DUG = 3;
const COLOR = [0x6b4a2f, 0x4d3624, 0x3b3530, 0x241a12];
const FOG = 0x0b0806;
const SIGHT = 6;

// shortcut: placeholder random terrain to judge the HUD layout, replaced by the real generator in step 2
function makeMap(): number[][] {
  const map = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, (): number => {
      const r = Math.random();
      return r < 0.12 ? ROCK : r < 0.35 ? HARD : SOIL;
    }),
  );
  const cx = COLS / 2, cy = ROWS / 2;
  for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) map[y][x] = DUG;
  return map;
}

class MapScene extends Phaser.Scene {
  create() {
    const map = makeMap();
    const cx = COLS / 2, cy = ROWS / 2;
    const g = this.add.graphics();
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const seen = Math.hypot(x - cx, y - cy) <= SIGHT;
        g.fillStyle(seen ? COLOR[map[y][x]] : FOG).fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    g.fillStyle(0xe8a33d).fillRect(cx * TILE, cy * TILE, TILE, TILE); // queen

    const cam = this.cameras.main;
    cam.setBounds(0, 0, COLS * TILE, ROWS * TILE).setZoom(4).centerOn(cx * TILE, cy * TILE);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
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

// HUD: selection state only for now; game logic hooks in later steps.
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
const speeds = ['1x', '2x', '일시정지'];
const speedBtn = document.getElementById('speed')!;
speedBtn.addEventListener('click', () => {
  speedBtn.textContent = speeds[(speeds.indexOf(speedBtn.textContent!) + 1) % speeds.length];
});
