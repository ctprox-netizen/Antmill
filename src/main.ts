// Screens, input and the game loop.
import { BATTLE, CAMPAIGN, HERO_LEVEL, ORIGINS, SKILLS, UNITS, type UnitKind } from './data.ts';
import { makeIsland } from './island.ts';
import {
  HERO_POOL, canHire, headcount, hero, heroPower, heroesLeft, hire, joinHero, moveHero, moveSoldier, newArmy, nextChapter, promote, promotions,
  rollStart, settle, soldier, type Army, type Hero,
} from './army.ts';
import { rng } from './hex.ts';
import { choices, finished, go, type Place } from './route.ts';
import { order, result, startBattle, step, useSkill, type Battle } from './battle.ts';
import { Preview, View, loadAssets } from './view.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

let runSeed = Date.now() % 100000;
let army: Army;
let battle: Battle;
let paused = false;
let fighting = false;
let toastTimer = 0;
const islandSeed = () => runSeed * 97 + army.island;

const assets = await loadAssets((d, n) => ($('load-pct').textContent = `${Math.round((d / n) * 100)}%`));
const view = new View(canvas, assets);
const preview = new Preview($<HTMLCanvasElement>('preview'), assets);
$('loading').hidden = true;
addEventListener('resize', () => view.resize());
view.resize();
if (import.meta.env.DEV) Object.assign(window, { game: { get battle() { return battle; }, get army() { return army; }, view, step, order } });

function show(id: 'begin' | 'map' | 'village' | 'setup' | 'hud' | 'end') {
  for (const s of ['begin', 'map', 'village', 'setup', 'hud', 'end']) $(s).hidden = s !== id;
}
const here = (): Place | null => (army.route.row < 0 ? null : army.route.rows[army.route.row][army.route.col]);

// ---------- a unit's card: turning model on the left, stats beside it (begin and roster screens) ----------
type Pick = { hero: Hero } | { kind: UnitKind; count?: number; squad?: number };

function stage(into: string, p: Pick | null, extra: Node[] = []) {
  $(into).querySelector('.model')!.append(preview.canvas);
  const box = $(into).querySelector('.stats')!;
  if (!p) return box.replaceChildren(el('p', { className: 'hint' }, '목록에서 병사를 고르세요'));
  const h = 'hero' in p ? p.hero : null;
  const kind = h ? h.kind : (p as { kind: UnitKind }).kind;
  preview.show(kind);
  const st = UNITS[kind], pow = h ? heroPower(h) : 1;
  const row = (k: string, v: string) => el('div', { className: 'stat' }, el('span', {}, k), el('b', {}, v));
  const title = h ? `${h.name}` : st.name;
  const sub = h
    ? `장수 · Lv ${h.level} · ${st.name}${h.injured ? ' · 부상' : ''}`
    : `${ORIGINS[st.origin!].name} ${st.tier}티어${'count' in p && p.count ? ` · ${p.count}명` : ''}`;
  box.replaceChildren(
    el('h2', {}, title), el('p', { className: 'sub' }, sub),
    ...(h ? [el('div', { className: 'xp' }, el('i', { style: `width:${(h.xp / HERO_LEVEL.xpToNext(h.level)) * 100}%` })),
      el('p', { className: 'sub' }, `경험 ${h.xp}/${HERO_LEVEL.xpToNext(h.level)}`)] : []),
    row('체력', String(Math.round(st.hp * pow))),
    row('공격력', String(Math.round(st.dmg * pow * 10) / 10)),
    row('공격 간격', `${st.cooldown}초`),
    row('사거리', st.ranged ? `${st.range} (원거리)` : '근접'),
    row('이동 속도', String(st.speed)),
    ...(st.armor ? [row('받는 피해', `${Math.round(st.armor * 100)}%`)] : []),
    el('p', { className: 'note' }, st.note),
    ...extra,
  );
}

// ---------- start of a run: draw a hero and two soldiers ----------
let draw: { heroId: number; kinds: UnitKind[] };
let rerolls = 0;
let drawRand = rng(1);
function showBegin() {
  fighting = false;
  runSeed = Date.now() % 100000;
  drawRand = rng(runSeed);
  rerolls = CAMPAIGN.rerolls;
  roll();
  show('begin');
}

function roll() {
  draw = rollStart(drawRand);
  const h: Hero = { ...HERO_POOL.find((x) => x.id === draw.heroId)!, injured: 0, level: 1, xp: 0 };
  const cards: { pick: Pick; title: string; sub: string; elite: boolean }[] = [
    { pick: { hero: h }, title: h.name, sub: `장수 · ${SKILLS[h.skill].name}`, elite: true },
    ...draw.kinds.map((k) => ({ pick: { kind: k }, title: UNITS[k].name, sub: `${UNITS[k].tier}티어`, elite: UNITS[k].tier === 2 })),
  ];
  const pickCard = (i: number) => {
    stage('begin-stage', cards[i].pick);
    [...$('draw').children].forEach((c, j) => c.setAttribute('aria-pressed', String(i === j)));
  };
  $('draw').replaceChildren(...cards.map((c, i) => {
    const b = el('button', { className: `card-draw${c.elite ? ' elite' : ''}`, onclick: () => pickCard(i) }, el('b', {}, c.title), el('small', {}, c.sub));
    b.style.animationDelay = `${i * 0.18}s`;
    return b;
  }));
  pickCard(0);
  $('reroll').textContent = `다시 뽑기 (${rerolls})`;
  $<HTMLButtonElement>('reroll').disabled = rerolls <= 0;
}
$('reroll').onclick = () => { if (rerolls-- > 0) roll(); };
$('go').onclick = () => { army = newArmy(draw.heroId, draw.kinds, runSeed); showMap(); };

// ---------- the route map ----------
const ICON = { battle: '⚔', village: '⌂', boss: '☠' } as const;
const LABEL = { battle: '섬', village: '마을', boss: '망자 장군' } as const;

function showMap() {
  fighting = false;
  show('map');
  const r = army.route;
  $('map-title').textContent = `${r.chapter}장 · ${army.island}번째 섬을 향해`;
  $('map-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}명`;
  const W = 100, H = 72, cols = r.rows.length;
  const pos = (row: number, i: number) => ({ x: 40 + row * W, y: 30 + ((i + 0.5) / r.rows[row].length) * H * 3 });
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${40 * 2 + (cols - 1) * W} ${H * 3 + 60}`);
  const open = new Set(choices(r));
  r.rows.forEach((row, ri) => row.forEach((p, i) => p.next.forEach((j) => {
    const a = pos(ri, i), b = pos(ri + 1, j);
    const line = document.createElementNS(ns, 'line');
    Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }).forEach(([k, v]) => line.setAttribute(k, String(v)));
    if (ri < r.row && ri + 1 <= r.row) line.classList.add('walked');
    svg.append(line);
  })));
  r.rows.forEach((row, ri) => row.forEach((p, i) => {
    const { x, y } = pos(ri, i);
    const g = document.createElementNS(ns, 'g');
    g.classList.add('place');
    const reachable = ri === r.row + 1 && open.has(i);
    if (reachable) g.classList.add('open');
    if (ri === r.row && i === r.col) g.classList.add('here');
    if (ri <= r.row) g.classList.add('past');
    const name = p.type === 'village' ? `${ORIGINS[p.origin!].name} 마을` : LABEL[p.type];
    g.innerHTML = `<circle cx="${x}" cy="${y}" r="22"/><text x="${x}" y="${y}">${ICON[p.type]}</text><text class="label" x="${x}" y="${y + 36}">${name}</text>`;
    if (reachable) {
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', name);
      const pick = () => enter(i);
      g.addEventListener('click', pick);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(); });
    }
    svg.append(g);
  }));
  $('route').replaceChildren(svg);
}

function enter(col: number) {
  const p = go(army.route, col);
  if (p.type === 'village') showVillage(p);
  else showSetup(true);
}

$('squads-btn').onclick = () => showSetup(false);

// ---------- a village: hire its people ----------
function showVillage(v: Place) {
  show('village');
  const o = ORIGINS[v.origin!];
  $('village-title').textContent = `${o.name} 마을`;
  $('village-text').textContent = `${o.blurb}. ${UNITS[o.recruit].name}을 금 ${CAMPAIGN.hireCost}에 고용할 수 있습니다. (남은 지원자 ${v.stock}명)`;
  $('village-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${CAMPAIGN.squads * CAMPAIGN.squadCap}명`;
  const btn = el('button', { onclick: () => { hire(army, v); showVillage(v); }, disabled: !canHire(army, v) },
    `${UNITS[o.recruit].name} 고용`, el('small', {}, `금 ${CAMPAIGN.hireCost}`));
  $('village-hire').replaceChildren(btn);
}
$('leave').onclick = () => { if (finished(army.route)) nextChapter(army); showMap(); };

// ---------- squads, promotions; before a battle or from the map ----------
let beforeBattle = false;
function showSetup(battleNext: boolean) {
  fighting = false;
  picked = null;
  beforeBattle = battleNext;
  if (battleNext) {
    battle = startBattle(makeIsland(islandSeed()), army, islandSeed(), here()?.type === 'boss');
    view.show(battle);
  }
  show('setup');
  renderSetup();
}
$('back').onclick = () => showMap();

let picked: Pick | null = null;
function renderSetup() {
  const boss = here()?.type === 'boss';
  $('setup-title').innerHTML = beforeBattle
    ? `${army.island}번째 섬${boss ? ' <span class="boss">· 망자 장군이 온다</span>' : ''}`
    : '부대';
  $('gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${CAMPAIGN.squads * CAMPAIGN.squadCap}`;
  $('start').hidden = !beforeBattle;
  $('back').hidden = beforeBattle;

  const rows: HTMLElement[] = [];
  army.squads.forEach((q, i) => {
    const pickHero = el('select', { onchange: (e: Event) => { moveHero(army, Number((e.target as HTMLSelectElement).value), i); renderSetup(); } });
    pickHero.setAttribute('aria-label', `${i + 1}분대 장수`);
    pickHero.append(el('option', { value: '', selected: q.hero === null, disabled: true }, '장수 없음'));
    for (const h of army.heroes) pickHero.append(el('option', { value: String(h.id), selected: q.hero === h.id }, `${h.name} Lv${h.level}${h.injured ? ' · 부상' : ''}`));
    rows.push(el('h3', {}, `${i + 1}분대`, el('small', {}, ` ${q.soldiers.length}/${CAMPAIGN.squadCap}`), army.heroes.length ? pickHero : ''));
    const line = (p: Pick, label: string, sub: string, on: boolean) => {
      const b = el('button', { className: 'line', onclick: () => { picked = p; renderSetup(); } }, el('span', {}, label), el('small', {}, sub));
      b.setAttribute('aria-pressed', String(on));
      rows.push(b);
    };
    if (q.hero !== null) {
      const h = hero(army, q.hero);
      line({ hero: h }, `★ ${h.name}`, `Lv ${h.level}${h.injured ? ' · 부상' : ''}`, !!picked && 'hero' in picked && picked.hero.id === h.id);
    }
    const kinds = new Map<UnitKind, number>();
    for (const id of q.soldiers) { const k = soldier(army, id).kind; kinds.set(k, (kinds.get(k) ?? 0) + 1); }
    for (const [k, n] of kinds) {
      const ready = q.soldiers.filter((id) => promotions(soldier(army, id)).length && soldier(army, id).kind === k).length;
      line({ kind: k, count: n, squad: i }, `${UNITS[k].tier}티어 ${UNITS[k].name}`, `×${n}${ready ? ` · 승급 ${ready}` : ''}`,
        !!picked && 'kind' in picked && picked.kind === k && picked.squad === i);
    }
    if (!q.soldiers.length && q.hero === null) rows.push(el('p', { className: 'empty' }, '비어 있음'));
  });
  $('squads').replaceChildren(...rows);

  // keep the selection pointing at something that still exists
  if (picked && 'kind' in picked) {
    const q = army.squads[picked.squad!];
    const n = q.soldiers.filter((id) => soldier(army, id).kind === (picked as { kind: UnitKind }).kind).length;
    picked = n ? { ...picked, count: n } : null;
  }
  if (!picked) {
    const q = army.squads.find((x) => x.hero !== null || x.soldiers.length);
    if (q?.hero != null) picked = { hero: hero(army, q.hero) };
  }
  const extra: Node[] = [];
  if (picked && 'kind' in picked) {
    const sq = picked.squad!, kind = picked.kind;
    const mine = army.squads[sq].soldiers.map((id) => soldier(army, id)).filter((x) => x.kind === kind);
    const ready = mine.filter((x) => promotions(x).length);
    const best = Math.max(...mine.map((x) => x.xp));
    extra.push(el('p', { className: 'sub' }, `경험 ${best}/${CAMPAIGN.promoteXp} (가장 높은 병사)`));
    if (ready.length) extra.push(el('div', { className: 'acts' }, ...promotions(ready[0]).map((to) =>
      el('button', { onclick: () => { promote(ready[0], to); picked = { kind: to, squad: sq }; renderSetup(); } }, `${UNITS[to].name}(으)로 승급`))));
    extra.push(el('div', { className: 'acts' }, ...army.squads.map((other, j) => j === sq ? null : el('button', {
      onclick: () => { moveSoldier(army, mine[0].id, j); renderSetup(); }, disabled: other.soldiers.length >= CAMPAIGN.squadCap,
    }, `1명 → ${j + 1}분대`)).filter((x): x is HTMLButtonElement => !!x)));
  }
  stage('setup-stage', picked, extra);
  $<HTMLButtonElement>('start').disabled = !army.squads.some((q) => q.soldiers.length || (q.hero !== null && !hero(army, q.hero).injured));
}

$('start').onclick = () => {
  battle = startBattle(makeIsland(islandSeed()), army, islandSeed(), here()?.type === 'boss');
  view.show(battle);
  show('hud');
  fighting = true;
  paused = false;
  $('pause').textContent = 'Ⅱ';
  select(-1);
  renderCards();
};

// ---------- battle HUD ----------
const squadName = (i: number) => {
  const sq = battle.squads[i];
  return sq.hero ? hero(army, sq.heroId).name : `${i + 1}분대`;
};

function renderCards() {
  $('cards').replaceChildren(...battle.squads.map((sq, i) => {
    const card = el('div', { className: 'card' },
      el('button', { className: 'pick', onclick: () => select(view.selected === i ? -1 : i) }, el('span', { className: 'name' }, squadName(i)), ' ', el('span', { className: 'count' })));
    if (sq.skill) card.append(el('button', { className: 'skill', onclick: () => useSkill(battle, i) }, SKILLS[sq.skill].name, el('i')));
    return card;
  }));
}

function updateHud() {
  const b = battle;
  const n = b.waves.length;
  const w = Math.min(b.wave + 1, n);
  $('wave').textContent =
    b.phase === 'fog' ? `안개! 상륙까지 ${Math.ceil(b.timer)}초`
    : b.phase === 'wait' ? `상륙 ${w}/${n} · ${Math.ceil(b.timer)}초 뒤`
    : `상륙 ${w}/${n}`;
  $('houses').textContent = `${b.n}번째 섬 · 집 ${[...b.houses.values()].filter((h) => h > 0).length}/${b.houses.size}`;
  [...$('cards').children].forEach((card, i) => {
    const sq = b.squads[i];
    const alive = sq.members.filter((u) => !u.fallen).length;
    card.classList.toggle('down', !alive);
    card.querySelector('.count')!.textContent = alive ? `${alive}명` : '전멸';
    card.querySelector('.pick')!.setAttribute('aria-pressed', String(view.selected === i));
    const btn = card.querySelector<HTMLButtonElement>('.skill');
    if (btn && sq.skill) {
      const left = Math.max(0, sq.ready - b.t);
      btn.disabled = !sq.hero || sq.hero.fallen || left > 0;
      btn.querySelector('i')!.style.width = `${(left / SKILLS[sq.skill].cooldown) * 100}%`;
    }
  });
}

function select(i: number) {
  if (i >= 0 && !battle.squads[i]?.members.some((u) => !u.fallen)) i = -1;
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

// ---------- end of an island ----------
function finish(won: boolean) {
  fighting = false;
  const res = result(battle);
  const rep = settle(army, res, battle.boss);
  const names = (xs: { name: string }[]) => xs.map((x) => x.name).join(', ') || '없음';
  $('end-title').textContent = won ? `${battle.n}번째 섬을 지켜냈다` : '군대가 쓰러졌다';
  $('end-body').replaceChildren(
    el('p', {}, `금 +${rep.gold} (집 ${res.housesStanding}채, 처치 ${[...res.kills.values()].reduce((a, b) => a + b, 0)}) · 가진 금 ${army.gold}`),
    el('p', {}, `전사: ${headcount(rep.dead) || '없음'}`),
    el('p', {}, `쓰러졌지만 살아남음: ${headcount(rep.survived) || '없음'}`),
    el('p', {}, `부상당한 장수: ${names(rep.injured)}`),
    ...rep.levelUps.map((h) => el('p', { className: 'up' }, `${h.name} 레벨 ${h.level}!`)),
  );
  const next = $<HTMLButtonElement>('next');
  next.hidden = !won;
  const recruit = $('recruit');
  recruit.hidden = !rep.newHero;
  next.disabled = rep.newHero;
  if (rep.newHero) {
    recruit.replaceChildren(el('p', {}, '망자 장군을 물리쳤다. 함께할 장수를 고르세요'), ...heroesLeft(army).map((h) =>
      el('button', { onclick: () => { joinHero(army, h.id); recruit.hidden = true; next.disabled = false; } },
        h.name, el('small', {}, `${UNITS[h.kind].name} · ${SKILLS[h.skill].name}`))));
  }
  show('end');
}

$('next').onclick = () => { if (finished(army.route)) nextChapter(army); showMap(); };
$('again').onclick = () => showBegin();

// ---------- input: tap to select/order, drag to pan, pinch or wheel to zoom ----------
const pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
let pinch = false;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  if (pointers.size > 1) pinch = true;
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const before = Math.hypot(a.x - b.x, a.y - b.y);
    p.x = e.clientX; p.y = e.clientY;
    view.zoom(Math.hypot(a.x - b.x, a.y - b.y) / before);
    return;
  }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) view.pan(e.clientX - p.x, e.clientY - p.y);
  p.x = e.clientX; p.y = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  const wasPinch = pinch;
  if (!pointers.size) pinch = false;
  if (!p || wasPinch || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) return;
  tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); if (!pointers.size) pinch = false; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });

function tap(x: number, y: number) {
  if (!fighting) return;
  const hit = view.pick(x, y);
  if (!hit) return select(-1);
  if (view.selected < 0) {
    // the ally nearest the tap, if it is close enough to mean "this one"
    let best = -1, bd = 1.2;
    for (const u of battle.units)
      if (!u.fallen && u.side === 'ally' && Math.hypot(u.x - hit.x, u.z - hit.z) < bd) { bd = Math.hypot(u.x - hit.x, u.z - hit.z); best = u.squad; }
    return select(best);
  }
  order(battle, view.selected, hit);
  view.showMarker(hit.x, hit.z);
  select(-1);
}

addEventListener('keydown', (e) => {
  if (!fighting) return;
  if (e.key === ' ') $('pause').click();
  else if (e.key === 'q') view.rotate(-1);
  else if (e.key === 'e') view.rotate(1);
  else if (['1', '2', '3'].includes(e.key)) select(Number(e.key) - 1);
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
      if (e.type === 'fog') toast(battle.waves[e.wave].includes('general') ? '짙은 안개다. 망자 장군이 온다' : '해안에 안개가 낀다. 곧 망자가 올라온다');
      if (e.type === 'fogLift') toast('안개가 걷혔다');
      if (e.type === 'end') window.setTimeout(() => finish(e.won), 1500);
    }
    if ((hudTick -= real) <= 0) { updateHud(); hudTick = 0.1; }
  }
  view.frame(real * (fighting ? scale : 1), real);
  if (!$('begin').hidden || !$('setup').hidden) preview.frame(real);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
showBegin();
