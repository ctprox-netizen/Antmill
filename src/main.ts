// Screens, input and the game loop.
import { BATTLE, CAMP, CAMPAIGN, ELITES, EVENTS, FIELDS, FIELD_LIST, foeTiers, lineup, HERO_LEVEL, FOES, WAVES, ORIGINS, PERKS, PERK_LEVELS, HERO_PERKS, PROMOTIONS, RELICS, RELIC_DROP, RELIC_LIST, ROUTE, UNITS, promoteXp, type Field, type Perk, type RelicId, type UnitKind } from './data.ts';
import { makeIsland } from './island.ts';
import {
  HERO_POOL, campaignWon, canHire, heroPower, heroesLeft, hire, joinHero, learn, newArmy, nextChapter, perkChoice, promote, promotions,
  rollStart, settle, canChoose, makeCamp, meet, type Army, type Hero, armyCap, choose, fits, hireCost, price, wares,
} from './army.ts';
import { PLACE_ART, RELIC_ART } from './relicArt.ts';
import { rng } from './hex.ts';
import { choices, finished, go, type Place } from './route.ts';
import { order, result, startBattle, step, type Battle } from './battle.ts';
import { Preview, View, kindColor, loadAssets, portrait } from './view.ts';
import { forget, load, noteRelic, save, seenRelics, type At } from './save.ts';
import { Sound } from './sound.ts';

const sfx = new Sound();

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
let at: At = 'map';
const keep = (where: At = at) => { at = where; try { save(localStorage, army, at); } catch { /* storage full or blocked: play on unsaved */ } };
const drop = () => { try { forget(localStorage); } catch { /* nothing to drop */ } };

const assets = await loadAssets((d, n) => ($('load-pct').textContent = `${Math.round((d / n) * 100)}%`));
const view = new View(canvas, assets, $('bars'));
const preview = new Preview($<HTMLCanvasElement>('preview'));
$('loading').hidden = true;
addEventListener('resize', () => view.resize());
view.resize();
if (import.meta.env.DEV) Object.assign(window, { game: { get battle() { return battle; }, get army() { return army; }, view, step, order } });

const SCREENS = ['title', 'howto', 'codex', 'begin', 'map', 'village', 'setup', 'tree', 'hud', 'end'] as const;
function show(id: (typeof SCREENS)[number]) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('relic-tip').hidden = true;
  if (id !== 'title' && id !== 'howto' && id !== 'codex' && !(id === 'tree' && treeFromTitle)) demo = false;
}

// ---------- title screen: a battle plays itself behind it while the camera drifts round ----------
let demo = false;
let demoEnd = 0;
let treeFromTitle = false;
function showTitle() {
  fighting = false;
  tutorial = false;
  coachStep = -1;
  $('coach').hidden = true;
  treeFromTitle = false;
  const seed = Date.now() % 100000, r = rng(seed);
  const crew = newArmy(1, ['pikeman', 'guardsman', 'arbalest', 'knight', 'axeman', 'ironclad', 'longbow', 'bladedancer', 'horseArcher'], seed);
  joinHero(crew, 2);
  for (const h of crew.heroes) { h.level = 6; for (let c = perkChoice(h); c; c = perkChoice(h)) learn(h, c[Math.floor(r() * 2)]); }
  crew.island = 4;
  const field = FIELD_LIST[Math.floor(r() * FIELD_LIST.length)];
  battle = startBattle(makeIsland(seed, field), crew, seed);
  view.show(battle);
  view.zoom(1.3);
  demo = true;
  demoEnd = 0;
  const saved = load(localStorage);
  const cont = $<HTMLButtonElement>('continue');
  cont.hidden = !saved;
  if (saved) cont.querySelector('small')!.textContent = `${saved.army.route.chapter}장 · ${saved.army.island}번째 섬 · 병사 ${saved.army.soldiers.length}명`;
  show('title');
}
$('version').textContent = `v${__VERSION__} · ${__BUILT__}`;
$('new-run').onclick = () => { if (!load(localStorage) || confirm('진행 중인 원정을 버리고 새로 시작할까요?')) showBegin(); };
$('continue').onclick = () => {
  const saved = load(localStorage);
  if (!saved) return showTitle();
  army = saved.army;
  runSeed = army.seed;
  const p = here();
  if (army.offer?.length) showSpoils();
  else if (saved.at === 'here' && p) p.type === 'village' ? showVillage(p) : p.type === 'camp' || p.type === 'event' ? showStop(p) : showSetup(true);
  else showMap();
};
$('howto-btn').onclick = () => show('howto');
$('howto-close').onclick = () => show('title');
$('title-tree').onclick = () => { treeFromTitle = true; show('tree'); renderTree(); };
$('title-codex').onclick = () => { show('codex'); renderCodex(); };
$('codex-close').onclick = () => show('title');

// ---------- the codex: every hero with its skill choices, every kind of the dead by tier ----------
let codexTab: 'heroes' | 'dead' | 'relics' = 'heroes';
const DEAD: UnitKind[] = ['skeleton', 'charger', 'shieldSkel', 'archerSkel', 'armoredSkel', 'spearSkel', 'shaman', 'general'];
function renderCodex() {
  $('codex-tabs').replaceChildren(...([['heroes', '장수'], ['dead', '망자'], ['relics', '유물']] as const).map(([t, name]) =>
    el('button', { className: t === codexTab ? 'on' : '', onclick: () => { codexTab = t; renderCodex(); } }, name)));
  const stat = (st: (typeof UNITS)[UnitKind], p = 1) =>
    `체력 ${Math.round(st.hp * p)} · 공격 ${Math.round(st.dmg * p * 10) / 10} · ${st.ranged ? `사거리 ${st.range}` : '근접'}${st.armor ? ` · 받는 피해 ${Math.round(st.armor * 100)}%` : ''}`;
  $('codex-body').className = codexTab === 'relics' ? 'codex relic-book' : 'codex';
  if (codexTab === 'relics') {
    // every relic: those ever taken on this device show what they are, the rest only their shape
    const seen = seenRelics(localStorage);
    const found = RELIC_LIST.filter((r) => seen[r]).length;
    $('codex-hint').textContent = `발견한 유물 ${found}/${RELIC_LIST.length} · 한 번이라도 챙긴 유물은 그림과 효과가 남는다`;
    $('codex-body').replaceChildren(...([1, 2, 3] as const).flatMap((t) => {
      const list = RELIC_LIST.filter((r) => RELICS[r].tier === t);
      return [el('h3', {}, `${'◆'.repeat(t)} ${['', '흔한', '귀한', '전설의'][t]} 전리품 `, el('small', {}, `${list.filter((r) => seen[r]).length}/${list.length}`)),
        ...list.map((r) => {
          const n = seen[r] ?? 0, d = RELICS[r];
          const art = el('div', { className: 'art' }); art.innerHTML = RELIC_ART[r];
          return el('div', { className: `book t${t}${n ? '' : ' unseen'}` }, art, el('div', {},
            el('b', {}, n ? d.name : '???'), el('p', {}, n ? d.note : '아직 손에 넣지 못했다'),
            ...(n && d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []),
            ...(n > 1 ? [el('span', { className: 'n' }, `${n}번 챙김`)] : [])));
        })];
    }));
  } else if (codexTab === 'heroes') {
    $('codex-hint').textContent = `${PERK_LEVELS.join('·')}레벨에 오르면 두 기술 중 하나를 고른다. 레벨마다 체력·공격 +${Math.round(HERO_LEVEL.perLevel * 100)}%, 최대 ${HERO_LEVEL.max}레벨`;
    $('codex-body').replaceChildren(...HERO_POOL.map((h) => {
      const st = UNITS[h.kind];
      const opt = (p: Perk) => el('div', { className: 'opt' }, el('b', {}, `${PERKS[p].name}`, el('em', {}, PERKS[p].auto ? '자동' : '패시브')), el('small', {}, PERKS[p].note));
      return el('div', { className: 'entry' },
        el('div', { className: 'who' }, el('img', { src: portrait(h.kind), alt: '' }), el('div', {}, el('b', {}, h.name), el('span', { className: 'cls' }, st.name), el('small', {}, stat(st)), el('p', {}, st.note))),
        el('div', { className: 'lv' }, ...HERO_PERKS[h.kind].map((pair, i) => el('div', { className: 'row' }, el('span', { className: 'at' }, `Lv ${PERK_LEVELS[i]}`), opt(pair[0]), el('span', { className: 'or' }, '또는'), opt(pair[1])))));
    }));
  } else {
    $('codex-hint').textContent = `망자는 섬이 깊어질수록 높은 티어로 일어난다: 1~3번째 섬 1티어, 4번째부터 2티어가 섞이고, 7번째부터 3티어. 티어마다 체력·공격 ×${FOES.tierPower}`;
    const power = (k: UnitKind, t: number) => (k === 'general' ? (t === 1 ? FOES.generalFirst : 1 + FOES.generalPerTier * (t - 1)) : FOES.tierPower ** (t - 1));
    $('codex-body').replaceChildren(...DEAD.map((k) => {
      const st = UNITS[k];
      const from = k === 'general' ? '장의 마지막 칸' : `${WAVES.from[k] ?? 1}번째 섬부터`;
      return el('div', { className: `entry dead${k === 'general' ? ' boss' : ''}` },
        el('div', { className: 'who' }, el('div', {}, el('b', {}, st.name), el('span', { className: 'cls' }, from), el('p', {}, st.note))),
        el('div', { className: 'tiers' }, ...[1, 2, 3].map((t) => el('div', { className: 'tier' },
          el('img', { src: portrait(k, t, k === 'general' ? 2.2 : 3), alt: '' }), el('b', {}, `${t}티어`),
          el('small', {}, `체력 ${Math.round(st.hp * power(k, t))} · 공격 ${Math.round(st.dmg * power(k, t) * 10) / 10}`)))));
    }));
  }
  $('codex-body').scrollTop = 0;
}
const here = (): Place | null => (army.route.row < 0 ? null : army.route.rows[army.route.row][army.route.col]);

// ---------- a unit's card: turning model on the left, stats beside it (begin and roster screens) ----------
type Pick = { hero: Hero } | { kind: UnitKind; count?: number };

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
    ? `장수 · Lv ${h.level} · ${st.name}`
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
    ...(h ? heroSkills(h) : []),
    ...extra,
  );
}

/** What a hero has learned, the choice it owes now (with buttons) or the next one coming. */
const perkTag = (p: Perk) => `${PERKS[p].name} (${PERKS[p].auto ? '자동' : '패시브'})`;
function heroSkills(h: Hero, chosen: () => void = () => { keep(); renderSetup(); }): Node[] {
  return [...h.perks.map((p) => el('p', { className: 'perk' }, el('b', {}, perkTag(p)), ` ${PERKS[p].note}`)), ...perkPick(h, chosen)];
}
function perkPick(h: Hero, chosen: () => void): Node[] {
  const out: Node[] = [];
  const tag = perkTag;
  const c = perkChoice(h);
  if (c) {
    out.push(el('p', { className: 'sub' }, `Lv ${PERK_LEVELS[h.perks.length]} 기술: 하나를 고르세요`));
    out.push(el('div', { className: 'perk-pick' }, ...c.map((p) =>
      el('button', { onclick: () => { learn(h, p); chosen(); } }, el('b', {}, tag(p)), el('small', {}, PERKS[p].note)))));
  } else if (h.perks.length < PERK_LEVELS.length) {
    out.push(el('p', { className: 'sub' }, `Lv ${PERK_LEVELS[h.perks.length]}에 기술: ${HERO_PERKS[h.kind][h.perks.length].map((p) => PERKS[p].name).join(' / ')}`));
  }
  return out;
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
  const h: Hero = { ...HERO_POOL.find((x) => x.id === draw.heroId)!, level: 1, xp: 0, perks: [] };
  const cards: { pick: Pick; title: string; sub: string; elite: boolean }[] = [
    { pick: { hero: h }, title: h.name, sub: `장수 · ${UNITS[h.kind].name}`, elite: true },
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
const ICON = { battle: '⚔', elite: '⚔', village: '⌂', camp: '△', event: '?', boss: '☠' } as const;

function showMap() {
  fighting = false;
  keep('map');
  show('map');
  const r = army.route;
  $('map-title').textContent = `${r.chapter}장 · ${army.island}번째 섬을 향해`;
  $('map-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}명 · 유물 ${army.relics.length}개`;
  relicRow($('map-relics'));
  const W = 92, H = 70, cols = r.rows.length; // lanes far enough apart for two lines of label under a place
  // steps left to right, lanes top to bottom; the general sits apart at the end
  const pos = (row: number, i: number) => ({ x: 46 + row * W + (row === cols - 1 ? 24 : 0), y: 40 + r.rows[row][i].lane * H + (row % 2 ? 8 : -8) });
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${46 * 2 + (cols - 1) * W + 64} ${80 + (ROUTE.lanes - 1) * H + 24}`); // room for the general's name
  const open = new Set(choices(r));
  const walked = (ri: number, i: number, j: number) => ri < r.row && r.trail[ri] === i && r.trail[ri + 1] === j;
  r.rows.forEach((row, ri) => row.forEach((p, i) => p.next.forEach((j) => {
    const a = pos(ri, i), b = pos(ri + 1, j);
    const line = document.createElementNS(ns, 'line');
    Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }).forEach(([k, v]) => line.setAttribute(k, String(v)));
    if (walked(ri, i, j)) line.classList.add('walked');
    else if (ri === r.row && i === r.col) line.classList.add('ahead');
    svg.append(line);
  })));
  r.rows.forEach((row, ri) => row.forEach((p, i) => {
    const { x, y } = pos(ri, i);
    const g = document.createElementNS(ns, 'g');
    g.classList.add('place', p.type);
    const reachable = ri === r.row + 1 && open.has(i);
    if (reachable) g.classList.add('open');
    if (ri === r.row && i === r.col) g.classList.add('here');
    if (ri < r.row || (ri === r.row && i !== r.col)) g.classList.add('past');
    if (ri < r.row && r.trail[ri] === i) g.classList.add('been');
    const name = p.type === 'village' ? `${ORIGINS[p.origin!].name} 마을` : p.type === 'boss' ? `망자 장군 · ${FIELDS[p.field!].name}`
      : p.type === 'elite' ? `정예 · ${ELITES[p.elite!].name}` : p.type === 'camp' ? '야영지'
      : p.event === 'merchant' ? '행상인' : p.event === 'ruins' ? '버려진 진지' : p.type === 'event' ? '갈림길' : FIELDS[p.field!].name;
    const rad = p.type === 'boss' ? 30 : p.type === 'elite' ? 21 : 18;
    const shop = p.event === 'merchant' || p.event === 'ruins'; // the meetings that deal in relics are marked in gold, with a picture
    if (shop) g.classList.add('shop');
    g.innerHTML = `<title>${name}</title><circle cx="${x}" cy="${y}" r="${rad}"/>` + (shop
      ? PLACE_ART[p.event as 'merchant' | 'ruins'].replace('<svg ', `<svg x="${x - 12}" y="${y - 12}" width="24" height="24" `)
      : `<text x="${x}" y="${y}">${ICON[p.type]}</text>`);
    // the next places are named, with what rises there (the island number is certain only for them)
    if (reachable || p.type === 'boss') g.innerHTML += `<text class="label" x="${x}" y="${y + rad + 10}">${name}</text>`;
    const below = p.type === 'elite' ? `${FIELDS[p.field!].name} · 대장 ${UNITS[ELITES[p.elite!].captain].name} · ${tierText(army.island, true)}`
      : p.field ? foeLine(p.field, army.island) : null;
    if (below && reachable) g.innerHTML += `<text class="foes" x="${x}" y="${y + rad + 21}">${below}</text>`;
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

const tierText = (n: number, elite = false) => {
  const [lo, hi] = foeTiers(n).map((t) => Math.min(3, t + (elite ? 1 : 0)));
  return `${lo === hi ? lo : `${lo}~${hi}`}티어`;
};
const foeLine = (f: Field, n: number, elite = false) => `${lineup(f, n).join('·') || '망자'} · ${tierText(n, elite)}`;

function enter(col: number) {
  const p = go(army.route, col);
  keep('here');
  if (p.type === 'village') showVillage(p);
  else if (p.type === 'camp' || p.type === 'event') showStop(p);
  else showSetup(true);
}

$('squads-btn').onclick = () => showSetup(false);

// ---------- a village: hire its people ----------
function showVillage(v: Place) {
  show('village');
  const o = ORIGINS[v.origin!];
  $('village-title').textContent = `${o.name} 마을`;
  $('village-text').textContent = `${o.blurb}. ${UNITS[o.recruit].name}을 금 ${hireCost(army)}에 고용할 수 있습니다. (남은 지원자 ${v.stock}명)`;
  $('village-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}명`;
  const btn = el('button', { onclick: () => { hire(army, v); keep(); showVillage(v); }, disabled: !canHire(army, v) },
    `${UNITS[o.recruit].name} 고용`, el('small', {}, `금 ${hireCost(army)}`));
  $('village-hire').replaceChildren(btn);
}
/** A camp or a meeting on the road: two choices, one to take. The village panel shows it. */
function showStop(p: Place, said = '') {
  show('village');
  const ev = p.type === 'event' ? EVENTS[p.event!] : null;
  $('village-title').textContent = ev ? ev.name : '야영지';
  $('village-text').textContent = said || (ev ? ev.text : '망자의 기척이 없는 곳. 하룻밤 진을 친다.');
  $('village-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}명`;
  if (p.event === 'merchant' || p.event === 'ruins') return relicStop(p, said);
  const options = ev ? ev.options : [`훈련: 병사 모두 경험치 +${CAMP.drillXp}`, `약탈품 정리: 금 +${CAMP.forageGold}`];
  $('village-hire').className = 'choices';
  $('village-hire').replaceChildren(...(p.stock > 0 ? options.map((text, i) => {
    const [head, tail] = text.split(': ');
    const ok = p.type === 'camp' || canChoose(army, p, i as 0 | 1);
    return el('button', { disabled: !ok, onclick: () => { const r = p.type === 'camp' ? makeCamp(army, p, i as 0 | 1) : meet(army, p, i as 0 | 1); keep(); showStop(p, `${head}. ${r}`); } },
      head, el('small', {}, tail ?? ''));
  }) : []));
}
$('leave').onclick = () => {
  if (spoils) { choose(army, null); spoils = false; $('leave').textContent = '떠나기'; }
  if (finished(army.route)) nextChapter(army);
  showMap();
};

// ---------- relics ----------
/** A relic as a card: its picture, tier, name, what it does and what it costs. */
function relicCard(r: RelicId, extra: { price?: number; fit?: boolean; onclick?: () => void; disabled?: boolean } = {}) {
  const d = RELICS[r];
  const art = el('div', { className: 'art' }); art.innerHTML = RELIC_ART[r];
  return el(extra.onclick ? 'button' : 'div', { className: `relic t${d.tier}`, onclick: extra.onclick ?? null, disabled: !!extra.disabled },
    art, el('span', { className: 'pip' }, '◆'.repeat(d.tier)), el('b', {}, d.name), el('p', {}, d.note),
    ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []),
    ...(extra.fit ? [el('span', { className: 'fit' }, '지금 부대와 맞음')] : []),
    ...(extra.price !== undefined ? [el('span', { className: 'price' }, `금 ${extra.price}`)] : []));
}
/** The army's relics as a row of small pictures; a tap tells what one does. */
function relicRow(box: HTMLElement) {
  box.replaceChildren(...army.relics.map((r) => {
    const b = el('button', { className: `mini t${RELICS[r].tier}`, title: RELICS[r].name, ariaLabel: RELICS[r].name, onclick: (e: Event) => { e.stopPropagation(); relicTip(r, b); } });
    b.innerHTML = RELIC_ART[r];
    b.dataset.r = r;
    return b;
  }));
  box.hidden = !army.relics.length;
}
function relicTip(r: RelicId, from: HTMLElement) {
  const tip = $('relic-tip'), d = RELICS[r];
  if (!tip.hidden && tip.dataset.r === r) { tip.hidden = true; return; }
  tip.dataset.r = r;
  tip.replaceChildren(el('b', {}, `${'◆'.repeat(d.tier)} ${d.name}`), el('p', {}, d.note), ...(d.cost ? [el('p', { className: 'cost' }, `대신 ${d.cost}`)] : []));
  const at = from.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - 270, at.left))}px`;
  tip.style.bottom = `${innerHeight - at.top + 6}px`;
  tip.hidden = false;
}
addEventListener('pointerdown', () => { $('relic-tip').hidden = true; });

/** A relic at work: its picture in the row lights up; the ones that act on the whole army say so (not too often). */
const RELIC_SAYS: Partial<Record<RelicId, string>> = { drum: '5초간 이동 +30%', bloodFlag: '남은 아군 공격력 +10%', contract: '용병이 함께 싸운다' };
const relicSaid = new Map<RelicId, number>();
function relicAtWork(r: RelicId) {
  const b = $('hud-relics').querySelector<HTMLElement>(`[data-r="${r}"]`);
  if (!b) return;
  b.classList.remove('glow'); void b.offsetWidth; b.classList.add('glow');
  if (r === 'bloodFlag') b.dataset.n = `×${Math.min(5, battle.fury)}`;
  const now = performance.now();
  if (!RELIC_SAYS[r] || now - (relicSaid.get(r) ?? -1e9) < 3000) return;
  relicSaid.set(r, now);
  const pop = el('div', { className: 'relic-say' }); pop.innerHTML = RELIC_ART[r];
  pop.append(`${RELICS[r].name} · ${r === 'bloodFlag' ? `남은 아군 공격력 +${10 * Math.min(5, battle.fury)}%` : RELIC_SAYS[r]}`);
  const at = b.getBoundingClientRect();
  pop.style.left = `${at.left}px`; pop.style.bottom = `${innerHeight - at.top + 8}px`;
  document.body.append(pop);
  window.setTimeout(() => pop.remove(), 2200);
}

/** An elite's spoils: one of three, or none. */
let spoils = false;
function showSpoils() {
  show('village');
  spoils = true;
  $('village-title').textContent = '정예 격파 · 전리품';
  $('village-text').textContent = '무리의 대장이 지니던 물건들. 하나만 챙길 수 있다.';
  $('village-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}명 · 유물 ${army.relics.length}개`;
  $('village-hire').className = 'relics';
  $('village-hire').replaceChildren(...(army.offer ?? []).map((r) => relicCard(r, { fit: fits(army, r) && RELICS[r].fit !== 'hero', onclick: () => {
    choose(army, r); noteRelic(localStorage, r); spoils = false; $('leave').textContent = '떠나기'; keep('map'); toast(`${RELICS[r].name}을(를) 챙겼다`); showMap();
  } })));
  $('leave').textContent = '고르지 않고 떠나기';
}
/** A merchant (buy one of two) or the ruins (take the one, or sell it). */
function relicStop(p: Place, said: string) {
  const ware = wares(army, p);
  keep();
  $('village-gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}명 · 유물 ${army.relics.length}개`;
  $('village-hire').className = 'relics';
  if (p.stock <= 0) { $('village-text').textContent = said || EVENTS[p.event!].text; $('village-hire').replaceChildren(); return; }
  const pick = (i: 0 | 1) => { const had = army.relics.length; const r = meet(army, p, i); if (army.relics.length > had) noteRelic(localStorage, army.relics[had]); keep(); showStop(p, r); };
  if (p.event === 'merchant')
    $('village-hire').replaceChildren(...ware.map((r, i) => relicCard(r, { price: price(r), fit: fits(army, r) && RELICS[r].fit !== 'hero', disabled: !canChoose(army, p, i as 0 | 1), onclick: () => pick(i as 0 | 1) })));
  else
    $('village-hire').replaceChildren(...(ware[0] ? [relicCard(ware[0], { fit: fits(army, ware[0]) && RELICS[ware[0]].fit !== 'hero', onclick: () => pick(0) })] : []),
      el('button', { className: 'relic sell', onclick: () => pick(1) }, el('b', {}, '내다 판다'), el('p', {}, `금 +${RELIC_DROP.ruinsGold}`)));
}

// ---------- the army roster, promotions; before a battle or from the map ----------
let beforeBattle = false;
function showSetup(battleNext: boolean) {
  fighting = false;
  picked = null;
  beforeBattle = battleNext;
  if (battleNext) {
    battle = startBattle(makeIsland(islandSeed(), here()?.field ?? 'coast'), army, islandSeed(), here()?.type === 'boss', here()?.elite ?? here()?.type === 'elite');
    view.show(battle);
  }
  show('setup');
  renderSetup();
}
$('back').onclick = () => showMap();

// ---------- the promotion tree, one origin at a time ----------
let treeOrigin: keyof typeof ORIGINS = 'coast';
$('tree-btn').onclick = () => {
  treeFromTitle = false;
  const k = picked && 'kind' in picked ? picked.kind : army.soldiers[0]?.kind;
  if (k && UNITS[k].origin) treeOrigin = UNITS[k].origin!;
  show('tree');
  renderTree();
};
const backToRoster = () => { show('setup'); renderSetup(); }; // not showSetup: that would set up the battle again
$('tree-close').onclick = () => (treeFromTitle ? show('title') : backToRoster());
function renderTree() {
  $('tree-tabs').replaceChildren(...(Object.keys(ORIGINS) as (keyof typeof ORIGINS)[]).map((o) =>
    el('button', { className: o === treeOrigin ? 'on' : '', onclick: () => { treeOrigin = o; renderTree(); } }, ORIGINS[o].name)));
  const node = (k: UnitKind): HTMLElement => {
    const st = UNITS[k], mine = treeFromTitle ? [] : army.soldiers.filter((s) => s.kind === k);
    const ready = mine.some((s) => promotions(s).length);
    const card = el('button', { className: `tnode t${st.tier}${mine.length || treeFromTitle ? ' own' : ''}${ready ? ' ready' : ''}`, disabled: !mine.length && !treeFromTitle,
      onclick: () => { if (!treeFromTitle) { picked = { kind: k, count: mine.length }; backToRoster(); } } },
      el('img', { src: portrait(k), alt: '' }), el('b', {}, st.name.replace(/^\S+ /, '')), el('small', {}, `${st.tier}티어 · ${st.ranged ? '원거리' : '근접'}`),
      ...(mine.length ? [el('i', {}, `×${mine.length}`)] : []));
    card.title = st.note;
    const kids = PROMOTIONS[k] ?? [];
    return el('div', { className: 'br' }, card, ...(kids.length ? [el('div', { className: 'kids' }, ...kids.map(node))] : []));
  };
  $('tree-body').replaceChildren(node(ORIGINS[treeOrigin].recruit));
}

let picked: Pick | null = null;
function renderSetup() {
  const boss = here()?.type === 'boss', elite = here()?.type === 'elite';
  const warn = boss ? ' <span class="boss">· 망자 장군이 온다</span>' : elite ? ' <span class="boss">· 정예 망자 · 붙잡힌 병사가 있다</span>' : '';
  $('setup-title').innerHTML = beforeBattle
    ? `${army.island}번째 섬 · ${FIELDS[here()!.field!].name}${warn}<small class="note">${elite && here()!.elite ? `${ELITES[here()!.elite!].name}: ${ELITES[here()!.elite!].note} · 대장 ${UNITS[ELITES[here()!.elite!].captain].name} · ${tierText(army.island, true)}` : `${FIELDS[here()!.field!].note} · 주력 ${foeLine(here()!.field!, army.island)}`}</small>`
    : '부대';
  $('gold').textContent = `금 ${army.gold} · 병사 ${army.soldiers.length}/${armyCap(army)}`;
  $('start').hidden = !beforeBattle;
  $('back').hidden = beforeBattle;

  const rows: HTMLElement[] = [];
  const swatch = (k: UnitKind, text: string) => {
    const dot = el('i', { className: 'dot' });
    const c = kindColor(k);
    if (c) dot.style.background = c; else dot.classList.add('none');
    return el('span', {}, dot, text);
  };
  const line = (p: Pick, label: string | Node, sub: string, on: boolean) => {
    const b = el('button', { className: 'line', onclick: () => { picked = p; renderSetup(); } }, el('span', {}, label), el('small', {}, sub));
    b.setAttribute('aria-pressed', String(on));
    rows.push(b);
  };
  rows.push(el('h3', {}, '장수', el('small', {}, ` ${army.heroes.length}명`)));
  for (const h of army.heroes)
    line({ hero: h }, `★ ${h.name}`, `Lv ${h.level}${perkChoice(h) ? ' · 기술 선택!' : ''}`, !!picked && 'hero' in picked && picked.hero.id === h.id);
  rows.push(el('h3', {}, '병사', el('small', {}, ` ${army.soldiers.length}/${armyCap(army)}`)));
  const kinds = new Map<UnitKind, number>();
  for (const x of army.soldiers) kinds.set(x.kind, (kinds.get(x.kind) ?? 0) + 1);
  for (const [k, n] of [...kinds].sort((a, b) => (UNITS[a[0]].tier ?? 0) - (UNITS[b[0]].tier ?? 0))) {
    const ready = army.soldiers.filter((x) => x.kind === k && promotions(x).length).length;
    line({ kind: k, count: n }, swatch(k, `${UNITS[k].tier}티어 ${UNITS[k].name}`), `×${n}${ready ? ` · 승급 ${ready}` : ''}`, !!picked && 'kind' in picked && picked.kind === k);
  }
  if (!army.soldiers.length) rows.push(el('p', { className: 'empty' }, '병사가 없습니다. 마을에서 고용하세요'));
  $('squads').replaceChildren(...rows);

  // keep the selection pointing at something that still exists
  if (picked && 'kind' in picked) {
    const n = kinds.get(picked.kind) ?? 0;
    picked = n ? { ...picked, count: n } : null;
  }
  if (!picked && army.heroes.length) picked = { hero: army.heroes[0] };
  const extra: Node[] = [];
  if (picked && 'kind' in picked) {
    const kind = picked.kind;
    const mine = army.soldiers.filter((x) => x.kind === kind);
    const ready = mine.filter((x) => promotions(x).length);
    if (PROMOTIONS[kind]) extra.push(el('p', { className: 'sub' }, `경험 ${Math.max(...mine.map((x) => x.xp))}/${promoteXp(kind)} (가장 높은 병사) · 승급: ${PROMOTIONS[kind]!.map((k) => UNITS[k].name).join(' / ')}`));
    else extra.push(el('p', { className: 'sub' }, '최고 티어'));
    if (ready.length) extra.push(el('div', { className: 'acts' }, ...promotions(ready[0]).map((to) =>
      el('button', { onclick: () => { promote(ready[0], to); keep(); picked = { kind: to }; renderSetup(); } }, `1명 ${UNITS[to].name}(으)로 승급`))));
  }
  stage('setup-stage', picked, extra);
}

$('start').onclick = () => {
  chargeTold = false;
  battle = startBattle(makeIsland(islandSeed(), here()?.field ?? 'coast'), army, islandSeed(), here()?.type === 'boss', here()?.elite ?? here()?.type === 'elite');
  view.show(battle);
  show('hud');
  relicRow($('hud-relics'));
  fighting = true;
  paused = false;
  $('pause').textContent = 'Ⅱ';
  select([]);
  renderCards();
};

// ---------- battle HUD: hero skills, select all, how many are selected ----------
function renderCards() {
  const heroes = battle.units.filter((u) => u.hero);
  $('cards').replaceChildren(
    el('button', { className: 'chip all', onclick: () => select(battle.units.filter((u) => u.side === 'ally' && !u.fallen).map((u) => u.id)) }, '전체 선택'),
    ...heroes.map((u) => {
      const name = army.heroes.find((h) => h.id === u.armyId)!.name;
      const card = el('div', { className: 'card' }, el('button', { className: 'pick', onclick: () => select([u.id]) }, el('span', { className: 'name' }, name)));
      card.dataset.id = String(u.id);
      return card;
    }),
    el('span', { className: 'chip count', id: 'sel-count' }),
  );
}

function updateHud() {
  const b = battle;
  const foes = b.units.filter((u) => u.side === 'enemy');
  const total = b.waves.reduce((n, w) => n + w.length, 0);
  // still to fall: those up, and those yet to rise (a shaman's or the general's call adds to it)
  const left_ = foes.filter((u) => !u.fallen).length + b.waves.slice(b.wave).reduce((n, w) => n + w.length, 0);
  $('wave').textContent = `남은 망자 ${left_}/${Math.max(total, foes.length)}`;
  const gen = foes.find((u) => (u.gen || u.captain) && !u.fallen && u.rising <= 0);
  $('boss-bar').hidden = !gen;
  if (gen) {
    $('boss-bar').querySelector('b')!.textContent = gen.gen ? '망자 장군' : `대장 · ${UNITS[gen.kind].name}`;
    $('boss-bar').classList.toggle('raged', !!gen.gen?.raged);
    $('boss-bar').classList.toggle('captain', !gen.gen);
    $('boss-bar').querySelector('span')!.style.width = `${(gen.hp / gen.maxHp) * 100}%`;
  }
  const left = b.waves.length - b.wave;
  $('isle').textContent = `${tutorial ? '튜토리얼' : `${b.n}번째 섬 · ${FIELDS[b.island.field].name}`} · 웨이브 ${b.wave}/${b.waves.length}` + (left ? ` · 다음 ${Math.max(0, Math.ceil(b.nextWave - b.t))}초` : '');
  for (const card of $('cards').querySelectorAll<HTMLElement>('.card')) {
    const u = b.units.find((x) => x.id === Number(card.dataset.id))!;
    card.classList.toggle('down', u.fallen);
    card.querySelector('.pick')!.setAttribute('aria-pressed', String(view.selected.has(u.id)));
  }
  for (const id of view.selected) if (b.units.find((u) => u.id === id)?.fallen) view.selected.delete(id);
  const alive = b.units.filter((u) => u.side === 'ally' && !u.fallen).length;
  $('sel-count').textContent = view.selected.size ? `${view.selected.size}명 선택` : `아군 ${alive}명`;
}

function select(ids: number[]) {
  view.selected.clear();
  for (const id of ids) view.selected.add(id);
}

const muteLabel = () => { $('mute').textContent = '♪'; $('mute').setAttribute('aria-label', sfx.muted ? '소리 켜기' : '소리 끄기'); $('mute').classList.toggle('off', sfx.muted); };
muteLabel();
$('mute').onclick = () => { sfx.toggle(); muteLabel(); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶' : 'Ⅱ'; };
$('rot-l').onclick = () => view.rotate(-1);
$('rot-r').onclick = () => view.rotate(1);

// ---------- the tutorial (from the title): a small army on a quiet island, a few steps on how to command ----------
// It has its own army and battle and never touches the saved run.
let tutorial = false;
const coarse = matchMedia('(pointer: coarse)').matches;
const COACH = [
  coarse ? '손가락으로 끌어 아군을 상자로 묶으세요. 한 명만 고를 땐 그 병사를 탭' : '마우스로 끌어 아군을 상자로 묶으세요. 한 명만 고를 땐 그 병사를 클릭',
  `땅을 ${coarse ? '탭' : '클릭'}하면 고른 병사들이 그리로 가 진을 칩니다. 근접은 앞줄, 사수는 뒷줄. 높은 언덕이 유리해요`,
  coarse ? '두 손가락으로 끌면 화면이 움직이고, 벌리면 확대돼요' : '오른쪽 버튼으로 끌면 화면이 움직이고, 휠로 확대해요 (W·A·S·D도 돼요)',
  '건너편 무덤에 안개가 끼면 곧 망자가 일어납니다. 병사와 장수는 알아서 싸우고, 장수 기술도 저절로 나가요. 두 웨이브를 막아 보세요',
];
function startTutorial() {
  demo = false;
  army = newArmy(2, ['conscript', 'conscript', 'highlander', 'woodsman'], 4242);
  battle = startBattle(makeIsland(4242, 'coast'), army, 4242);
  battle.waves = [['skeleton', 'skeleton'], ['skeleton', 'charger', 'skeleton']];
  battle.tiers = battle.waves.map((w) => w.map(() => 1));
  view.show(battle);
  show('hud');
  $('hud-relics').hidden = true;
  tutorial = true;
  fighting = true;
  paused = false;
  chargeTold = false;
  $('pause').textContent = 'Ⅱ';
  select([]);
  renderCards();
  coach(0);
}
/** The tutorial battle is over: a word, and back to the title. */
function tutorialEnd(won: boolean) {
  fighting = false;
  coachStep = COACH.length;
  $('coach').hidden = false;
  $('coach-text').textContent = won
    ? '승리! 실제 원정에서는 갈래길 지도에서 길을 고르고, 마을에서 병사를 고용하고, 병사를 승급시키며 망자 장군까지 나아갑니다'
    : '군대가 쓰러졌습니다. 근접 병사를 앞에, 사수를 뒤에 두고 높은 곳에서 맞아 보세요';
  $('coach-step').textContent = '';
  $('coach-skip').hidden = true;
  $('coach-next').hidden = false;
  $('coach-next').textContent = '메인으로';
}
$('title-tutorial').onclick = startTutorial;
let coachStep = -1; // -1: no guide showing
const coachSaw = { ordered: false, looked: false };
function coach(step: number) {
  coachStep = step;
  if (step === 0) { coachSaw.ordered = false; coachSaw.looked = false; }
  $('coach').hidden = false;
  $('coach-text').textContent = COACH[step];
  $('coach-step').textContent = `${step + 1}/${COACH.length}`;
  $('coach-next').hidden = step < COACH.length - 1;
  $('coach-next').textContent = '싸우기';
  $('coach-skip').hidden = step === COACH.length - 1;
}
function coachDone() {
  const over = coachStep >= COACH.length;
  coachStep = -1;
  $('coach').hidden = true;
  if (over) { tutorial = false; showTitle(); }
}
/** Every frame of the first island: move the guide on once its step is done; the dead do not rise meanwhile. */
function coachTick() {
  if (coachStep < 0 || coachStep >= COACH.length) return;
  if (coachStep < COACH.length - 1) battle.nextWave = Math.max(battle.nextWave, battle.t + BATTLE.firstWave);
  if (coachStep === 0 && view.selected.size) coach(1);
  else if (coachStep === 1 && coachSaw.ordered) coach(2);
  else if (coachStep === 2 && coachSaw.looked) coach(3);
}
$('coach-skip').onclick = coachDone;
$('coach-next').onclick = coachDone;

function toast(text: string) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('toast').hidden = true), 2500);
}

// ---------- end of an island ----------
function finish(won: boolean) {
  fighting = false;
  if (coachStep >= 0) { coachStep = -1; $('coach').hidden = true; }
  const res = result(battle);
  const rep = settle(army, res, battle.boss, battle.elite);
  $('end-title').textContent = won ? `${battle.n}번째 섬의 망자를 쓸어냈다` : '군대가 쓰러졌다';
  $('end-body').replaceChildren(
    el('p', {}, `금 +${rep.gold} (${won ? '승리, ' : ''}처치 ${[...res.kills.values()].reduce((a, b) => a + b, 0)}) · 가진 금 ${army.gold}`),
    el('p', {}, `병사 경험치 +${[...res.xp.values()].reduce((a, b) => a + b, 0)}` + (rep.survivors ? ` · 끝까지 버틴 병사 ${rep.survivors}명 각각 +${CAMPAIGN.survivorXp}` : '')),
    ...rep.levelUps.map((h) => el('p', { className: 'up' }, `${h.name} 레벨 ${h.level}!`)),
  );
  if (rep.found) noteRelic(localStorage, rep.found);
  if (rep.found) $('end-body').append(el('div', { className: 'found' }, el('p', { className: 'up' }, '전리품을 주웠다'), relicCard(rep.found)));
  if (army.offer?.length) $('end-body').append(el('p', { className: 'up' }, '무리의 대장이 지니던 물건이 남았다. 다음으로 넘어가 하나를 고르세요'));
  if (rep.rescued) $('end-body').append(el('p', { className: 'up' }, `붙잡혀 있던 ${UNITS[rep.rescued].name}을(를) 구해냈다. 부대에 합류한다`));
  else if (won && battle.elite) $('end-body').append(el('p', {}, '붙잡혀 있던 병사를 구했지만, 부대에 자리가 없어 고향으로 돌려보냈다'));
  // a hero that reached a skill level chooses a skill here (or later, in the roster)
  for (const h of army.heroes) if (perkChoice(h)) {
    const box = el('div', { className: 'perk-box' });
    // saved with the rest after the battle; with a hero still to recruit, the save waits for that pick (it stands before the boss)
    const fill = () => box.replaceChildren(el('p', { className: 'up' }, `★ ${h.name}`), ...perkPick(h, () => { if (!rep.newHero) keep('map'); fill(); }));
    fill();
    $('end-body').append(box);
  }
  const next = $<HTMLButtonElement>('next');
  const done = won && campaignWon(army);
  if (!won || done) drop();
  else if (!rep.newHero) keep('map'); // with a hero to pick, the save stays before the boss until the pick
  if (done) {
    $('end-title').textContent = `${army.route.chapter}장 클리어!`;
    $('end-body').prepend(el('p', { className: 'up' }, `마지막 망자 장군이 쓰러졌다. 군도에 다시 아침이 온다. (섬 ${army.island - 1}곳, 장수 ${army.heroes.length}명, 병사 ${army.soldiers.length}명)`));
  }
  $('again').textContent = done ? '새로 시작' : '처음부터';
  next.hidden = !won || done;
  next.textContent = army.offer?.length ? '전리품 고르기' : '지도로';
  const recruit = $('recruit');
  recruit.hidden = !rep.newHero || done;
  next.disabled = rep.newHero && !done;
  if (rep.newHero && !done) {
    recruit.replaceChildren(el('p', {}, '망자 장군을 물리쳤다. 함께할 장수를 고르세요'), ...heroesLeft(army).map((h) =>
      el('button', { onclick: () => { joinHero(army, h.id); keep('map'); recruit.hidden = true; next.disabled = false; } },
        h.name, el('small', {}, UNITS[h.kind].name))));
  }
  show('end');
}

$('next').onclick = () => { if (army.offer?.length) return showSpoils(); if (finished(army.route)) nextChapter(army); showMap(); };
$('again').onclick = () => showTitle();

// ---------- input (RTS) ----------
// one finger / left mouse: drag a box to select allies, tap an ally to select it, tap the ground to send the selection
// two fingers / right mouse: pan; pinch or wheel: zoom
const pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
let twoFinger = false, panning = false, boxing = false;
const box = $('select-box');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  if (pointers.size > 1) { twoFinger = true; boxing = false; box.hidden = true; }
  panning = e.pointerType === 'mouse' && e.button !== 0;
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const before = Math.hypot(a.x - b.x, a.y - b.y);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    view.zoom(Math.hypot(a.x - b.x, a.y - b.y) / before);
    view.pan(dx / 2, dy / 2);
    coachSaw.looked = true;
    return;
  }
  if (panning) { view.pan(e.clientX - p.x, e.clientY - p.y); coachSaw.looked = true; }
  else if (!twoFinger && fighting && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 10) {
    boxing = true;
    Object.assign(box.style, { left: `${Math.min(p.sx, e.clientX)}px`, top: `${Math.min(p.sy, e.clientY)}px`,
      width: `${Math.abs(e.clientX - p.sx)}px`, height: `${Math.abs(e.clientY - p.sy)}px` });
    box.hidden = false;
  }
  p.x = e.clientX; p.y = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  const wasTwo = twoFinger, wasPan = panning, wasBox = boxing;
  if (!pointers.size) { twoFinger = false; panning = false; boxing = false; box.hidden = true; }
  if (!p || wasTwo || wasPan) return;
  if (wasBox) return boxSelect(p.sx, p.sy, e.clientX, e.clientY);
  tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); if (!pointers.size) { twoFinger = panning = boxing = false; box.hidden = true; } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); coachSaw.looked = true; }, { passive: false });

const allies = () => battle.units.filter((u) => u.side === 'ally' && !u.fallen);

function boxSelect(x0: number, y0: number, x1: number, y1: number) {
  if (!fighting) return;
  const [l, r, t, b] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)];
  select(allies().filter((u) => { const s = view.screenOf(u); return s.x >= l && s.x <= r && s.y >= t && s.y <= b; }).map((u) => u.id));
}

function tap(x: number, y: number) {
  if (!fighting) return;
  // an ally under the finger? select just that one
  let best: number | null = null, bd = 28;
  for (const u of allies()) { const s = view.screenOf(u); const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = u.id; } }
  if (best !== null) return select([best]);
  const hit = view.pick(x, y);
  if (!hit || !view.selected.size) return select([]);
  order(battle, [...view.selected], hit);
  coachSaw.ordered = true;
  view.showMarker(hit.x, hit.z);
}

// keyboard: WASD pans (held), Q/E rotate, Space pauses, Ctrl+A selects everyone, Esc clears
const held = new Set<string>();
addEventListener('keydown', (e) => {
  if (!fighting) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); select(allies().map((u) => u.id)); }
  else if ('wasd'.includes(k) && k.length === 1) held.add(k);
  else if (e.key === ' ') $('pause').click();
  else if (k === 'q') view.rotate(-1);
  else if (k === 'e') view.rotate(1);
  else if (e.key === 'Escape') select([]);
});
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
addEventListener('blur', () => held.clear());
function keyPan(real: number) {
  const v = 700 * real; // screen pixels per second
  const dx = (held.has('a') ? v : 0) - (held.has('d') ? v : 0), dy = (held.has('w') ? v : 0) - (held.has('s') ? v : 0);
  if (dx || dy) { view.pan(dx, dy); coachSaw.looked = true; }
}

// ---------- loop ----------
let last = performance.now();
let hudTick = 0;
let chargeTold = false; // the general's first charge of a battle gets a word of advice
function frame(now: number) {
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  const scale = !fighting || paused ? 0 : boxing ? BATTLE.slowMo : 1; // time slows while you drag a selection
  if (demo) { // the title screen's battle: no toasts or results; a fresh one a little after it ends
    step(battle, real);
    view.orbit(real * 0.12);
    if (battle.phase === 'over' && (demoEnd += real) > 3) showTitle();
  }
  if (fighting) {
    step(battle, real * scale);
    for (const e of battle.events) {
      if (e.type === 'fog') toast(battle.boss && e.last ? '무덤에 짙은 안개. 망자 장군이 온다' : '무덤에 안개가 낀다. 곧 망자가 일어난다');
      sfx.event(e, battle);
      if (e.type === 'relic') relicAtWork(e.relic);
      if (e.type === 'end') window.setTimeout(() => (tutorial ? tutorialEnd(e.won) : finish(e.won)), 1500);
      if (e.type === 'boss') {
        if (e.move === 'charge' && !chargeTold) { chargeTold = true; toast('망자 장군이 사수에게 돌격한다! 창병으로 길을 막아라'); }
        if (e.move === 'stopped') toast('창이 장군의 돌격을 막아냈다');
        if (e.move === 'rage') toast('망자 장군이 방패를 내던졌다. 더 빨라졌지만 무방비다');
        if (e.move === 'horn') toast('뿔나팔 소리. 장군의 친위대가 일어난다');
      }
    }
    if ((hudTick -= real) <= 0) { updateHud(); hudTick = 0.1; }
    keyPan(real);
    coachTick();
  }
  view.frame(real * (fighting ? scale : 1), real);
  if (!$('begin').hidden || !$('setup').hidden) preview.frame(real);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
showTitle();
