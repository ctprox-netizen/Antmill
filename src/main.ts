// Screens, input and the game loop.
import { BATTLE, CAMPAIGN, SKILLS, UNITS } from './data.ts';
import { makeIsland } from './island.ts';
import { newArmy, promote, promotions, settle, soldier, transfer, type Army } from './army.ts';
import { order, result, startBattle, step, unitsOn, useSkill, type Battle } from './battle.ts';
import { rng } from './hex.ts';
import { View, loadAssets } from './view.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');

let seed = (Date.now() % 100000) + 1;
let army: Army = newArmy(seed);
let battle: Battle;
let view: View;
let paused = false;
let fighting = false;
let toastTimer = 0;

const assets = await loadAssets((d, n) => ($('load-pct').textContent = `${Math.round((d / n) * 100)}%`));
view = new View(canvas, assets);
$('loading').hidden = true;
addEventListener('resize', () => view.resize());
view.resize();
showSetup();
if (import.meta.env.DEV) Object.assign(window, { game: { get battle() { return battle; }, view, step, order } });

// ---------- setup ----------
function showSetup() {
  fighting = false;
  battle = startBattle(makeIsland(seed), army, seed);
  view.show(battle);
  $('hud').hidden = true;
  $('end').hidden = true;
  $('setup').hidden = false;
  renderSetup();
}

function renderSetup() {
  $('gold').textContent = `금 ${army.gold}`;
  const box = $('squads');
  box.replaceChildren();
  army.heroes.forEach((h, i) => {
    const sec = document.createElement('section');
    sec.className = 'squad';
    const skill = SKILLS[h.skill];
    sec.innerHTML = `<h2>${h.name} <small>${UNITS[h.kind].name} · ${skill.name} · ${army.squads[i].length}/${CAMPAIGN.squadCap}명${h.injured ? ' · 부상으로 쉼' : ''}</small></h2>`;
    for (const id of army.squads[i]) {
      const s = soldier(army, id);
      const row = document.createElement('div');
      row.className = 'soldier';
      row.innerHTML = `<div class="who">${s.name}<small>${UNITS[s.kind].name} · 경험 ${s.xp}</small></div>`;
      for (const to of promotions(s)) {
        const b = document.createElement('button');
        b.textContent = UNITS[to].name;
        b.onclick = () => { promote(s, to); renderSetup(); };
        row.append(b);
      }
      const mv = document.createElement('button');
      mv.textContent = '⇄';
      mv.setAttribute('aria-label', `${s.name}을 다른 분대로`);
      mv.disabled = army.squads[1 - i].length >= CAMPAIGN.squadCap;
      mv.onclick = () => { transfer(army, id, 1 - i); renderSetup(); };
      row.append(mv);
      sec.append(row);
    }
    box.append(sec);
  });
  $<HTMLButtonElement>('start').disabled = army.heroes.every((h) => h.injured);
}

$('start').onclick = () => {
  battle = startBattle(makeIsland(seed), army, seed);
  view.show(battle);
  $('setup').hidden = true;
  $('hud').hidden = false;
  fighting = true;
  paused = false;
  select(-1);
  renderCards();
};

// ---------- battle HUD ----------
function renderCards() {
  const box = $('cards');
  box.replaceChildren();
  battle.squads.forEach((sq, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<button class="pick" aria-pressed="false"><span class="name">${army.heroes.find((h) => h.id === sq.heroId)!.name}</span> <span class="count"></span></button>`;
    const skill = document.createElement('button');
    skill.className = 'skill';
    skill.innerHTML = `${SKILLS[sq.skill].name}<i></i>`;
    skill.onclick = () => useSkill(battle, i);
    card.querySelector<HTMLButtonElement>('.pick')!.onclick = () => select(view.selected === i ? -1 : i);
    card.append(skill);
    box.append(card);
  });
}

function updateHud() {
  const b = battle;
  const n = BATTLE.waves.length;
  const w = Math.min(b.wave + 1, n);
  $('wave').textContent =
    b.phase === 'fog' ? `안개! 상륙까지 ${Math.ceil(b.timer)}초`
    : b.phase === 'wait' ? `상륙 ${w}/${n} · ${Math.ceil(b.timer)}초 뒤`
    : `상륙 ${w}/${n}`;
  $('houses').textContent = `집 ${[...b.houses.values()].filter((h) => h > 0).length}/${b.houses.size}`;
  [...$('cards').children].forEach((card, i) => {
    const sq = b.squads[i];
    const alive = b.units.filter((u) => u.squad === i && u.side === 'ally' && !u.fallen).length;
    card.classList.toggle('down', sq.hero.fallen);
    card.querySelector('.count')!.textContent = sq.hero.fallen ? '쓰러짐' : `${alive}명`;
    card.querySelector('.pick')!.setAttribute('aria-pressed', String(view.selected === i));
    const left = Math.max(0, sq.ready - b.t);
    const btn = card.querySelector<HTMLButtonElement>('.skill')!;
    btn.disabled = sq.hero.fallen || left > 0;
    btn.querySelector('i')!.style.width = `${(left / SKILLS[sq.skill].cooldown) * 100}%`;
  });
}

function select(i: number) {
  if (i >= 0 && (!battle.squads[i] || battle.squads[i].hero.fallen)) i = -1;
  view.selected = i;
}

$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶' : 'Ⅱ'; };
$('rot-l').onclick = () => view.rotate(-1);
$('rot-r').onclick = () => view.rotate(1);

function toast(text: string) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('toast').hidden = true), 2500);
}

// ---------- end ----------
function finish(won: boolean) {
  fighting = false;
  const rep = settle(army, result(battle), rng(seed * 31));
  const names = (xs: { name: string }[]) => xs.map((x) => x.name).join(', ') || '없음';
  $('end-title').textContent = won ? '섬을 지켜냈다' : '섬을 잃었다';
  $('end-body').innerHTML = `
    <p>금 +${rep.gold} (집 ${result(battle).housesStanding}채, 처치 ${[...result(battle).kills.values()].reduce((a, b) => a + b, 0)})</p>
    <p>전사: ${names(rep.dead)}</p>
    <p>쓰러졌지만 살아남음: ${names(rep.survived)}</p>
    <p>부상당한 장수: ${names(rep.injured)}</p>`;
  $<HTMLButtonElement>('next').hidden = !won;
  $('hud').hidden = true;
  $('end').hidden = false;
}

$('next').onclick = () => { seed++; showSetup(); };
$('again').onclick = () => { seed = (Date.now() % 100000) + 1; army = newArmy(seed); showSetup(); };

// ---------- input: tap to select/order, drag to pan, pinch or wheel to zoom ----------
const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  pinch = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const before = Math.hypot(a.x - b.x, a.y - b.y);
    p.x = e.clientX; p.y = e.clientY;
    const after = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) view.zoom(after / before);
    pinch = 1;
    return;
  }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) view.pan(e.clientX - p.x, e.clientY - p.y);
  p.x = e.clientX; p.y = e.clientY;
});
const up = (e: PointerEvent) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (!p || pinch || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) return;
  tap(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });

function tap(x: number, y: number) {
  if (!fighting) return;
  const t = view.pick(x, y);
  if (!t) return select(-1);
  if (view.selected < 0) {
    const mine = unitsOn(battle, t).find((u) => u.side === 'ally');
    return select(mine ? mine.squad : -1);
  }
  order(battle, view.selected, t);
  view.showMarker(t);
  select(-1);
}

addEventListener('keydown', (e) => {
  if (!fighting) return;
  if (e.key === ' ') $('pause').click();
  else if (e.key === 'q') view.rotate(-1);
  else if (e.key === 'e') view.rotate(1);
  else if (e.key === '1' || e.key === '2') select(Number(e.key) - 1);
  else if (e.key === 'Escape') select(-1);
});

// ---------- loop ----------
let last = performance.now();
let hudTick = 0;
function frame(now: number) {
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  const scale = !fighting || paused ? 0 : view.selected >= 0 ? BATTLE.slowMo : 1;
  if (fighting) {
    step(battle, real * scale);
    for (const e of battle.events) {
      if (e.type === 'fog') toast('해안에 안개가 낀다. 곧 망자가 올라온다');
      if (e.type === 'fogLift') toast('안개가 걷혔다');
      if (e.type === 'end') window.setTimeout(() => finish(e.won), 1500);
    }
    if ((hudTick -= real) <= 0) { updateHud(); hudTick = 0.1; }
  }
  view.frame(real * (fighting ? scale : 1), real);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
