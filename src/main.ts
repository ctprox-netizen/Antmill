import Phaser from 'phaser';
import fontUrl from 'galmuri/dist/Galmuri11.woff2?url';
import './style.css';
import { MapScene } from './scene.ts';
import { canAfford } from './colony.ts';
import type { Mode, RoomKind } from './data.ts';

new FontFace('Galmuri11', `url(${fontUrl})`).load().then((f) => document.fonts.add(f));

const $ = (id: string) => document.getElementById(id)!;
const speeds: [string, number][] = [['1x', 1], ['2x', 2], ['일시정지', 0]];
let speed = 1;

const menu = $('room-menu');
let resolveRoom: ((k: RoomKind | null) => void) | null = null;
menu.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
  b.addEventListener('click', () => {
    menu.hidden = true;
    resolveRoom?.((b.dataset.room || null) as RoomKind | null);
    resolveRoom = null;
  }),
);

const scene = new MapScene({
  mode: () => document.querySelector<HTMLElement>('.mode[aria-checked="true"]')!.dataset.mode as Mode,
  tool: () => document.querySelector<HTMLElement>('.tool[aria-pressed="true"]')?.dataset.tool,
  speed: () => speed,
  render: ({ stock, pop, cap, flags }) => {
    $('r-food').textContent = String(stock.food);
    $('r-mineral').textContent = String(stock.mineral);
    $('r-pop').textContent = `${pop}/${cap}`;
    $('dig-count').textContent = `${flags}/3`;
  },
  pickRoom: (stock) => {
    menu.querySelectorAll<HTMLButtonElement>('[data-room]').forEach((b) => {
      b.disabled = !!b.dataset.room && !canAfford(stock, b.dataset.room as RoomKind);
    });
    menu.hidden = false;
    return new Promise((r) => (resolveRoom = r));
  },
});

if (import.meta.env.DEV) Object.assign(window, { scene }); // for browser checks

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  pixelArt: true,
  backgroundColor: '#0b0806',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene,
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
const speedBtn = $('speed');
speedBtn.addEventListener('click', () => {
  const i = (speeds.findIndex(([l]) => l === speedBtn.textContent) + 1) % speeds.length;
  [speedBtn.textContent, speed] = [speeds[i][0], speeds[i][1]];
});
