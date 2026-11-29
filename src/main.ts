import Phaser from 'phaser';
import fontUrl from 'galmuri/dist/Galmuri11.woff2?url';
import './style.css';
import { MapScene, type Save } from './scene.ts';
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

let toastTimer = 0;
function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 3000);
}

const SAVE_KEY = 'antmill-save-v2'; // v1 saves were a smaller map: not loaded
const SAVE_EVERY = 5000;
let saving = true;

function loadSave(): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    return s?.v === 2 ? s : null;
  } catch {
    return null;
  }
}

const autoBtn = $('auto');
function setAuto(on: boolean) {
  autoBtn.setAttribute('aria-pressed', String(on));
  autoBtn.textContent = on ? '자동 켜짐' : '자동 꺼짐';
}
autoBtn.addEventListener('click', () => {
  const on = autoBtn.getAttribute('aria-pressed') !== 'true';
  setAuto(on);
  toast(on ? '자동 모드: 군락이 알아서 굴을 파고 방을 짓습니다. 내 명령이 먼저입니다.' : '자동 모드 꺼짐: 일꾼은 내 명령과 가까운 자원 캐기만 합니다.');
});

function setMode(m: Mode) {
  document.querySelectorAll<HTMLElement>('.mode').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === m)));
}

const scene = new MapScene({
  mode: () => document.querySelector<HTMLElement>('.mode[aria-checked="true"]')!.dataset.mode as Mode,
  setMode,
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
  toast,
  auto: () => autoBtn.getAttribute('aria-pressed') === 'true',
  setAuto,
  end: (win) => {
    saving = false;
    try { localStorage.removeItem(SAVE_KEY); } catch { /* private mode: nothing saved anyway */ }
    $('end-title').textContent = win ? '승리' : '패배';
    $('end-text').textContent = win ? '경쟁 군락의 여왕이 쓰러졌습니다.' : '여왕이 쓰러졌습니다.';
    $('end').hidden = false;
    $('restart').focus();
  },
}, loadSave());

function save() {
  if (!saving || !scene.colonies.length) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(scene.save())); } catch { /* storage full or blocked: keep playing */ }
}
setInterval(save, SAVE_EVERY);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save());
window.addEventListener('pagehide', save);
$('restart').addEventListener('click', () => location.reload());
$('new-game').addEventListener('click', () => {
  if (!confirm('지금 판을 버리고 새로 시작할까요?')) return;
  saving = false;
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing saved */ }
  location.reload();
});
$('zoom-in').addEventListener('click', () => scene.zoomBy(1.25));
$('zoom-out').addEventListener('click', () => scene.zoomBy(0.8));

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
    setMode(b.dataset.mode as Mode);
    const hint = b.dataset.mode === 'attack' ? scene.attackHint() : null;
    if (hint) toast(hint);
  }),
);
const speedBtn = $('speed');
speedBtn.addEventListener('click', () => {
  const i = (speeds.findIndex(([l]) => l === speedBtn.textContent) + 1) % speeds.length;
  [speedBtn.textContent, speed] = [speeds[i][0], speeds[i][1]];
});
