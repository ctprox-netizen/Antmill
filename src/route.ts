// The route map of a chapter: paths that branch and meet across a grid of steps, left to right, ending at the general.
// Pick one of the linked places in the next step. Pure.
import { CORE } from './core.ts';
import { PEOPLES, ORIGINS, NOBLE_COMPANY, REALM_ELITES, REALM_EVENTS, FIELD_LIST, fieldFor, FOES, GOAL, GOAL_LIST, realmsForChapter, MODE, MODE_LIST, ROUTE, SIG_OF, type BattleMode, type Realm, type EliteKind, type EventId, type Field, type GoalKind, type Origin, type RelicId, type UnitKind , type TraitId , CHAPTER_ONE_ALL } from './data.ts';
import { rng } from './hex.ts';
import { EQUIPMENT, EQUIPMENT_LIST, EQUIPMENT_ON_SALE, equipmentTierForRow, type EquipmentId } from './equipment.ts';

export type PlaceType = 'battle' | 'elite' | 'village' | 'camp' | 'event' | 'goal' | 'boss';
// stock: recruits a village can still spare, or 1 while a camp's or meeting's choice is still to make
/** One cell of a village's hiring board: who can be hired there; sold once taken. */
export interface HireSlot { origin: Origin; kind: UnitKind; sold?: boolean; traits?: TraitId[]; hidden?: TraitId } // traits: the would-be soldier's 기질 (hidden: a second, unseen till its first fight)
export interface Place { ambush?: true; sig?: import('./data.ts').SigKind; legend?: string | null; legendHired?: true; revealed?: true; scene?: string; storyNote?: string; storyLast?: import('./roadStory.ts').StoryLast; storyLoot?: number; storyDigs?: number; storyWin?: string; foreignHouse?: Origin; type: PlaceType; origin: Origin | null; field: Field | null; stock: number; lane: number; next: number[]; elite?: EliteKind; event?: EventId; goal?: GoalKind; mode?: BattleMode; wares?: RelicId[]; equipmentWares?: EquipmentId[]; cleared?: boolean; slots?: (HireSlot | null)[][]; heroes?: number[]; extraWare?: boolean; coastAssault?: true; clash?: true; convoy?: true; street?: true; throne?: true; stub?: true; locked?: true; title?: string; allyVillage?: true; skipped?: true }
// rows[r]: the places of step r, top to bottom; row -1: not started; trail: the column picked at each step so far
/** 4장's road keeps what one place leaves for the next: the carts that came through the forest (for the siege's rams), the
 *  siege's preparation chosen, and the palace spy hired (for the boss, once it is made). */
export interface Chapter4Marks { carts?: number; prep?: 0 | 1; spy?: boolean }
export interface Route { peoples?: Origin[]; chapter: number; rows: Place[][]; row: number; col: number; trail: number[]; realm?: Realm; tentative?: number; developerReturn?: { row: number; col: number; trail: number[] }; ch4?: Chapter4Marks } // tentative: a fight chosen but not yet begun (the column left from), still to be taken back // realm: missing in old saves = the dead

/** Difficulty follows map progress, not wins; fixed recruiting villages grant a rest step without adding enemy strength. */
export const routeStage = (route: Pick<Route, 'chapter' | 'row'>): number => {
  const restBefore = ROUTE.restRows.filter((restRow) => restRow < route.row).length;
  const fightingSteps = ROUTE.rows - ROUTE.restRows.length;
  const step = Math.max(1, route.row + 1 - restBefore); // the fight's place in this chapter, 1..fightingSteps
  // stretched onto the chapter's climb of ROUTE.pace steps: the first and last fights as hard as ever, more of them between
  return (route.chapter - 1) * ROUTE.pace + 1 + ((Math.min(step, fightingSteps) - 1) * (ROUTE.pace - 1)) / (fightingSteps - 1);
};
/** The island a host is drawn as: the stage itself in the first chapter; later, a fresh climb from FOES.laterFrom. */
export const hostStage = (route: Pick<Route, 'chapter' | 'row'>): number => {
  const n = routeStage(route);
  if (route.chapter <= 1) return n;
  const local = n - (route.chapter - 1) * ROUTE.pace;
  // The first landing is a scouting fight: ease its stage by one, then catch up smoothly over the next map step.
  const openingEase = Math.max(0, 2 - local) * (route.chapter === 2 ? 0.75 : 0.5); // 2·3장 첫 상륙: 조금 낮춰 숨 고를 틈 (앞 장 끝보다 약간 쉬움; 2장이 조금 더)
  return FOES.laterFrom + Math.max(0, local - 1) * FOES.laterStep - openingEase + Math.max(0, route.chapter - 2) * FOES.laterChapter; // 3장: 2장이 끝난 곳에서 시작
};
export const realmOf = (route: Pick<Route, 'realm'>): Realm => route.realm ?? 'dead';
/** The realm of a chapter: the dead first, then one drawn from the later ones (its own draw, so chapter one's map never changes). */
export const drawRealm = (seed: number, chapter: number): Realm => {
  const pool = realmsForChapter(chapter);
  return pool[Math.floor(rng(seed * 131 + chapter * 17)() * pool.length)];
};

const LEGACY_PEOPLES: Origin[] = ['coast','mountain','forest'];
/** A chapter's three recruiting cultures are drawn once; old saves keep their original three. */
export const routePeoples = (route: Pick<Route,'peoples'>): Origin[] => Array.isArray(route.peoples) && route.peoples.length === 3 && new Set(route.peoples).size === 3 && route.peoples.every(o => o in ORIGINS) ? route.peoples : LEGACY_PEOPLES;
/** `from`: the run's five peoples (Army.peoples; the five islanders unless a played foe people was taken along). */
export function drawPeoples(seed: number, chapter: number, fixed?: Origin, from: readonly Origin[] = PEOPLES): Origin[] {
  const rand = rng(seed * 2347 + chapter * 793 + 91), pool = from.filter(o => o !== fixed);
  const out: Origin[] = fixed && from.includes(fixed) ? [fixed] : [];
  while(out.length < 3) out.push(pool.splice(Math.floor(rand()*pool.length),1)[0]);
  return out;
}


/** 4장's road: five fights with a rest between each, two ways to rest every time.
 *  해안 관문 → [교두보 | 연합 마을] → 자재 호위 → [연합군 진영 | 공성 준비] → 성벽 공성 → [임시 거점 | 약탈한 병기고]
 *  → 시가전 → [마지막 야영 | 왕궁 밀정] → 왕궁 결전(최종 보스). Older saves (the coast alone, or the five-place road) are laid out anew,
 *  what was won kept. */
export const CH4_ROWS = 9;
export function extendChapter4(route: Route): Route {
  if (route.chapter !== 4 || !route.rows[0]?.[0]?.coastAssault) return route;
  if (route.rows.length === CH4_ROWS && route.rows[2]?.[0]?.convoy) { // laid out already; a save from before the palace was built has the stub there
    const last = route.rows[CH4_ROWS - 1][0];
    if (last?.stub) { delete last.stub; delete last.locked; last.throne = true; }
    return route;
  }
  const mid = (ROUTE.lanes - 1) / 2, both = [0, 1], one = [0];
  const lanes = (r: Place[]) => { r.forEach((p, i) => (p.lane = r.length === 1 ? mid : mid + (i ? 1 : -1))); return r; };
  const camp = (title: string, next = one): Place => ({ type: 'camp', origin: null, field: null, stock: 1, lane: mid, next, title });
  const event = (id: EventId, title: string): Place => ({ type: 'event', origin: null, field: null, stock: 1, lane: mid, next: one, event: id, title });
  const village = (title: string, row: number, shop: boolean): Place => {
    const rand = rng(row * 97 + 4001), pool = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= equipmentTierForRow(row)), wares: EquipmentId[] = [];
    while (shop && wares.length < Math.min(ROUTE.villageWares, pool.length)) { const id = pool[Math.floor(rand() * pool.length)]; if (!wares.includes(id)) wares.push(id); }
    return { type: 'village', origin: routePeoples(route)[0], field: null, stock: ROUTE.villageStock, lane: mid, next: one, title, allyVillage: true, equipmentWares: wares };
  };
  const fight = (flag: 'convoy' | 'clash' | 'street', field: Field): Place => ({ type: 'battle', origin: null, field, stock: 0, lane: mid, next: both, [flag]: true });
  const old = route.rows, coast = old[0][0], oldClash = old.find((r) => r[0]?.clash)?.[0];
  coast.next = both;
  const rows: Place[][] = [
    [coast],
    lanes([camp('해안 교두보'), village('연합 마을', 1, false)]),
    [fight('convoy', 'forest')],
    lanes([village('연합군 진영', 3, true), event('siegePrep', '공성 준비')]),
    [oldClash ? { ...oldClash, next: both, lane: mid } : fight('clash', 'plain')],
    lanes([camp('성문 안 임시 거점'), event('ruins', '약탈한 병기고')]),
    [fight('street', 'plain')],
    lanes([camp('마지막 야영'), event('royalSpy', '왕궁 밀정')]),
    [{ type: 'boss', origin: null, field: 'plain', stock: 0, lane: mid, next: [], throne: true }],
  ];
  // where the player stood on the old road: the coast and the place after it as they were; the old ridge battle is the siege now
  // (the convoy before it, never offered on that road, counts as come through)
  const at = route.row, onClash = at >= 2 && old.length > 2;
  if (onClash) { rows[2][0].cleared = true; rows[2][0].skipped = true; route.ch4 = { ...route.ch4, carts: route.ch4?.carts ?? 2 }; }
  route.rows = rows;
  if (at >= 1) { route.row = onClash ? 4 : 1; route.col = 0; route.trail = onClash ? [0, 0, 0, 0, 0] : [0, 0]; }
  if (route.developerReturn) delete route.developerReturn;
  return route;
}

/** 승천 9 마지막 관문: the sure camp before each general becomes an elite fight. */
export function hardenRoute(route: Route, level: number | undefined): Route {
  if ((level ?? 1) < 9) return route;
  const realm = realmOf(route), elites = REALM_ELITES[realm], rand = rng(route.chapter * 977 + route.rows.length);
  for (const p of route.rows[ROUTE.campRow] ?? []) if (p.type === 'camp') {
    p.type = 'elite'; p.stock = 0; p.title = undefined; p.elite = elites[Math.floor(rand() * elites.length)]; p.field = fieldFor(realm, rand());
  }
  return route;
}
export function makeRoute(seed: number, chapter: number, selectedRealm?: Realm, fixed?: Origin, carried?: Origin[], seen: readonly EventId[] = [], from: readonly Origin[] = PEOPLES): Route {
  const peoples = chapter === 4 && carried?.length === 3
    ? fixed && from.includes(fixed) ? [fixed, ...carried.filter(o => o !== fixed)].slice(0, 3) : [...carried]
    : drawPeoples(seed, chapter, fixed, from);
  if (chapter === 4) return extendChapter4({ chapter, peoples, rows: [[{ type: 'battle', origin: null, field: 'coast', stock: 0, lane: (ROUTE.lanes - 1)/2, next: [], coastAssault: true }]], row: -1, col: 0, trail: [], realm: 'west' });
  const rand = rng(seed * 7919 + chapter), realm = selectedRealm && (chapter === 1 ? CHAPTER_ONE_ALL : realmsForChapter(chapter)).includes(selectedRealm) ? selectedRealm : drawRealm(seed, chapter);
  const EVENT_LIST = REALM_EVENTS[realm], ELITE_LIST = REALM_ELITES[realm];
  // road meetings are drawn without putting back: none twice on one map, none that an earlier chapter's map already held,
  // and only when every one is spent does the bag fill again (first with those this map has not had yet)
  const usedHere = new Set<EventId>();
  let bag: EventId[] = [];
  const drawEvent = (): EventId => {
    if (!bag.length) bag = EVENT_LIST.filter((e) => !seen.includes(e) && !usedHere.has(e));
    if (!bag.length) bag = EVENT_LIST.filter((e) => !usedHere.has(e));
    if (!bag.length) bag = [...EVENT_LIST];
    const e = bag.splice(Math.floor(rand() * bag.length), 1)[0];
    usedHere.add(e);
    return e;
  };
  const steps = ROUTE.rows - 1; // the last row is the general alone
  // Several walkers cross the grid; each step goes up, across or down a lane without crossing an earlier path.
  let at: Set<number>[] = [], links: Set<string>[] = []; // links: `${from}>${to}` between step c and c+1
  const crosses = (c: number, a: number, b: number) =>
    [...links[c]].some((e) => { const [x, y] = e.split('>').map(Number); return (x < a && y > b) || (x > a && y < b); });
  // the goal step must come out as three places (lanes paired: top, middle, bottom); draw again until it does
  const third = (l: number) => Math.floor(l / 2) * 2 + 0.5;
  for (let tries = 0; tries === 0 || (tries < 100 && new Set([...at[GOAL.row]].map(third)).size < 3); tries++) {
  at = [...Array(steps)].map(() => new Set<number>());
  links = [...Array(steps - 1)].map(() => new Set<string>());
  for (let w = 0; w < ROUTE.walkers; w++) {
    // the first two start apart, so the map never begins as a single lane
    let lane = w === 0 ? Math.floor(rand() * 2) : w === 1 ? ROUTE.lanes - 1 - Math.floor(rand() * 2) : Math.floor(rand() * ROUTE.lanes);
    at[0].add(lane);
    for (let c = 0; c < steps - 1; c++) {
      let to = lane;
      for (let k = 0; k < 8; k++) {
        const t = Math.max(0, Math.min(ROUTE.lanes - 1, lane + Math.floor(rand() * 3) - 1));
        if (!crosses(c, lane, t)) { to = t; break; }
      }
      links[c].add(`${lane}>${to}`);
      at[c + 1].add(to);
      lane = to;
    }
  }
  }
  if (new Set([...at[GOAL.row]].map(third)).size < 3) throw new Error('could not build all three goal paths');
  // the goal step: the lanes pair up into three places, and their ways in and out with them
  const G = GOAL.row;
  at[G] = new Set([...at[G]].map(third));
  links[G - 1] = new Set([...links[G - 1]].map((e) => { const [a, b] = e.split('>').map(Number); return `${a}>${third(b)}`; }));
  links[G] = new Set([...links[G]].map((e) => { const [a, b] = e.split('>').map(Number); return `${third(a)}>${b}`; }));
  const rows: Place[][] = at.map((s) => [...s].sort((a, b) => a - b).map((lane): Place =>
    ({ type: 'battle', origin: null, field: null, stock: 0, lane, next: [] })));
  rows.push([{ type: 'boss', origin: null, field: null, stock: 0, lane: (ROUTE.lanes - 1) / 2, next: [] }]);
  for (let c = 0; c < steps - 1; c++) for (const e of links[c]) {
    const [a, b] = e.split('>').map(Number);
    const p = rows[c].find((x) => x.lane === a)!;
    p.next.push(rows[c + 1].findIndex((x) => x.lane === b));
  }
  rows[steps - 1].forEach((p) => p.next.push(0));
  rows.forEach((row) => row.forEach((p) => (p.next = [...new Set(p.next)].sort((a, b) => a - b))));

  // What each place is: a rest village at fixed steps; elsewhere fights, elites and villages, never two villages
  // or two elites in a row on any path.
  // one place of the middle is sure to be a shop: a village or a peddler, whichever does not follow its like
  const stockVillage = (p: Place, r: number) => { p.stock = ROUTE.villageStock; const pool = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= equipmentTierForRow(r)); p.equipmentWares = []; while (p.equipmentWares.length < Math.min(ROUTE.villageWares, pool.length)) { const id = pool[Math.floor(rand() * pool.length)]; if (!p.equipmentWares.includes(id)) p.equipmentWares.push(id); } };
  let shopAt = -1, shopType: PlaceType = 'village';
  for (let r = 0; r < steps; r++) {
  if (r === ROUTE.shopRow) {
    const kinds = rows[r].map((_, i) => {
      const before = rows[r - 1].filter((q) => q.next.includes(i)).map((q) => q.type);
      return (['village', 'event'] as PlaceType[]).filter((t) => !before.includes(t));
    });
    const can = kinds.map((k, i) => (k.length ? i : -1)).filter((i) => i >= 0);
    if (can.length) {
      shopAt = can[Math.floor(rand() * can.length)];
      const k = kinds[shopAt];
      shopType = k.length > 1 ? (rand() < 0.6 ? 'village' : 'event') : k[0];
    }
  }
  rows[r].forEach((p, i) => {
    const parents = r ? rows[r - 1].filter((q) => q.next.includes(i)) : [];
    const before = parents.map((q) => q.type);
    // an elite anywhere from its step on; below, any place whose every way on is an elite gets one turned back into a fight
    const canElite = r >= ROUTE.eliteFrom;
    let type: PlaceType = 'battle';
    if (r === ROUTE.campRow) type = 'camp';
    else if (ROUTE.restRows.includes(r)) type = 'village';
    else if (r === ROUTE.shopRow && i === shopAt) type = shopType; // a peddler's wares are set below
    else if (r === G) type = 'goal';
    else if (ROUTE.fightRows.includes(r)) type = canElite && rand() < ROUTE.eliteShare && !before.includes('elite') ? 'elite' : 'battle'; // never right after an elite
    else if (r > 0) {
      // Draw from one weighted pool. The old chained rolls made camps/events much rarer
      // than their settings suggested; these weights keep the shorter chapter varied.
      const roll = rand(), eliteWeight = canElite ? ROUTE.eliteShare : 0;
      const villageEnd = eliteWeight + ROUTE.villageShare;
      const campEnd = villageEnd + ROUTE.campShare;
      const eventEnd = campEnd + ROUTE.eventShare;
      type = roll < eliteWeight ? 'elite' : roll < villageEnd ? 'village'
        : roll < campEnd ? 'camp' : roll < eventEnd ? 'event' : 'battle';
      if (type !== 'battle' && before.includes(type)) type = 'battle';
      if (type === 'village' && ROUTE.restRows.some((v) => v !== ROUTE.campRow && Math.abs(v - r) === 1)) type = 'battle';
      if (type === 'camp' && Math.abs(ROUTE.campRow - r) === 1) type = 'battle'; // no camp right before the sure one
    }
    if (CORE && type === 'event') type = before.includes('village') ? 'battle' : 'village'; // 시험판 2: no road events; a village (or a fight) stands there
    p.type = type;
    if (type === 'village') { p.origin = peoples[Math.floor(rand() * peoples.length)]; stockVillage(p, r); }
    else if (type === 'camp') p.stock = 1;
    else if (type === 'event') { p.stock = 1; p.event = r === ROUTE.shopRow && i === shopAt ? 'merchant' : drawEvent(); }
    // the very first battle is always the familiar coast; after that any field
    else p.field = r === 0 && (chapter === 1 || realm === 'north') ? 'coast' : fieldFor(realm, rand());
    if (type === 'elite') p.elite = ELITE_LIST[Math.floor(rand() * ELITE_LIST.length)];
  });
  }
  // 갈림길 (슬더스식): where a place branches, its ways on are not two of one kind (two elites, villages, camps or meetings);
  // a second elite becomes a fight, a second stop becomes another kind of stop where one fits (the fights a road holds stay as they were)
  const stopKinds: PlaceType[] = ['event', 'village', 'camp'];
  for (let r = 0; r < steps - 1; r++) for (const p of rows[r]) {
    if (p.next.length < 2 || r + 1 === ROUTE.campRow || r + 1 === G) continue;
    const seenKinds = new Set<PlaceType>();
    for (const j of p.next) {
      const q = rows[r + 1][j], t = q.type;
      if (t === 'battle' || t === 'goal' || (r + 1 === ROUTE.shopRow && j === shopAt)) { seenKinds.add(t); continue; }
      if (!seenKinds.has(t)) { seenKinds.add(t); continue; }
      if (t === 'elite') { q.type = 'battle'; delete q.elite; seenKinds.add('battle'); continue; }
      const near = new Set<PlaceType>([...rows[r].filter((x) => x.next.includes(j)).map((x) => x.type), ...q.next.map((k) => rows[r + 2]?.[k]?.type).filter((x): x is PlaceType => !!x)]);
      const other = stopKinds.find((k) => k !== t && !seenKinds.has(k) && !near.has(k) && !(k === 'camp' && Math.abs(ROUTE.campRow - (r + 1)) === 1));
      if (!other) continue;
      q.type = other; q.field = null; delete q.event; q.origin = null; q.stock = 1;
      if (other === 'village') { q.origin = peoples[Math.floor(rand() * peoples.length)]; stockVillage(q, r + 1); }
      else if (other === 'event') q.event = drawEvent();
      seenKinds.add(other);
    }
  }
  // 정예 사냥 (슬더스식): a map holds a road that meets two elites, for the army that wants their relics; the others can still pass them by
  const roadsOf = () => {
    const out: number[][][] = [];
    const walk = (r: number, i: number, path: number[][]) => { const n = [...path, [r, i]]; if (r >= steps - 1) { out.push(n); return; } for (const j of rows[r][i].next) walk(r + 1, j, n); };
    rows[0].forEach((_, i) => walk(0, i, []));
    return out;
  };
  for (let guard = 0; guard < 4; guard++) {
    const roads = roadsOf(), elitesOn = (road: number[][]) => road.filter(([r, i]) => rows[r][i].type === 'elite').length;
    const most = Math.max(...roads.map(elitesOn));
    if (most >= ROUTE.eliteHunt) break;
    const isE = (r: number, i: number) => rows[r]?.[i]?.type === 'elite';
    const can = roads.filter((road) => elitesOn(road) === most).flatMap((road) => road.filter(([r, i]) => {
      const q = rows[r][i];
      if (q.type !== 'battle' || r < ROUTE.eliteFrom || r === G || r >= ROUTE.campRow) return false;
      const parents = rows[r - 1].filter((x) => x.next.includes(i));
      if (parents.some((x) => x.type === 'elite') || q.next.some((k) => isE(r + 1, k))) return false; // never two elites in a row
      return parents.every((x) => x.next.length < 2 || x.next.some((k) => k !== i && !isE(r, k))); // a fork still has a way round it
    }));
    if (!can.length) break;
    const [r, i] = can[Math.floor(rand() * can.length)], q = rows[r][i];
    q.type = 'elite'; q.elite = ELITE_LIST[Math.floor(rand() * ELITE_LIST.length)];
  }
  // one of each goal, in a shuffled order
  const goals = [...GOAL_LIST].sort(() => rand() - 0.5);
  rows[G].forEach((p, i) => (p.goal = goals[i % goals.length]));
  // Where a place branches, at least one way on avoids an elite; a single road may lead straight into one.
  for (let r = 0; r < steps - 1; r++) for (const p of rows[r]) {
    const next = p.next.map((j) => rows[r + 1][j]);
    if (next.length > 1 && next.every((q) => q.type === 'elite')) { next[0].type = 'battle'; delete next[0].elite; }
  }
  rows[steps][0].field = fieldFor(realm, rand());
  // 전투 유형: some ordinary fights are set out another way (its own draw, so the map above stays as it was)
  const modeRand = rng(seed * 6007 + chapter * 31);
  rows.forEach((row, r) => row.forEach((p) => { const roll = modeRand(), pick = MODE_LIST[Math.floor(modeRand() * MODE_LIST.length)]; if (p.type === 'battle' && r >= MODE.from && roll < MODE.share) p.mode = pick; }));
  // Every road to the general passes at least ROUTE.villagesPerRoad villages: where one passes fewer, a plain fight on it (not beside
  // another village on that road) becomes one; the road with fewest villages is mended first, until none is short.
  const swappable = (q: Place) => q.type === 'battle' || q.type === 'camp' || (q.type === 'event' && q.event !== 'merchant' && q.event !== 'nobleCompany');
  for (let guard = 0; guard < 40; guard++) {
    const roads: number[][][] = []; // each road: [row, col] per step
    const walk = (r: number, i: number, path: number[][]) => {
      const next = [...path, [r, i]];
      if (r >= steps - 1 || !rows[r][i].next.length) { roads.push(next); return; }
      for (const j of rows[r][i].next) walk(r + 1, j, next);
    };
    rows[0].forEach((_, i) => walk(0, i, []));
    const villagesOn = (road: number[][]) => road.filter(([r, i]) => rows[r][i].type === 'village').length;
    const short = roads.filter((road) => villagesOn(road) < ROUTE.villagesPerRoad).sort((a, b) => villagesOn(a) - villagesOn(b))[0];
    if (!short) break;
    const isV = (r: number, i: number | undefined) => i !== undefined && rows[r]?.[i]?.type === 'village';
    // never beside a village on any road; a fight, camp or meeting first, an elite only when nothing else will do
    const firm = (q: Place) => swappable(q) || q.type === 'elite' || (q.type === 'event' && q.event === 'merchant'); // the peddler too: a village is a shop as well
    const pick = (strict: boolean) => short.filter(([r, i], k) => r > 0 && r !== G && r !== ROUTE.campRow && !ROUTE.fightRows.includes(r) && (strict ? swappable(rows[r][i]) : firm(rows[r][i]))
      && !isV(r - 1, short[k - 1]?.[1]) && !isV(r + 1, short[k + 1]?.[1])
      && !rows[r - 1].some((q) => q.next.includes(i) && q.type === 'village') && !rows[r][i].next.some((j) => rows[r + 1]?.[j]?.type === 'village'));
    // a fork's ways on stay two kinds where they can: a place whose sibling is already a village comes last
    const twin = ([r, i]: number[]) => rows[r - 1].some((q) => q.next.includes(i) && q.next.some((j) => j !== i && rows[r][j].type === 'village'));
    const strictCan = pick(true), lone = strictCan.filter((x) => !twin(x)), can = lone.length ? lone : strictCan.length ? strictCan : pick(false);
    if (!can.length) break;
    const plain = can.filter(([r, i]) => rows[r][i].type === 'battle' && !rows[r][i].mode), from = plain.length ? plain : can; // a plain fight first
    const [r, i] = from[Math.floor(rand() * from.length)], q = rows[r][i];
    q.type = 'village'; q.origin = peoples[Math.floor(rand() * peoples.length)]; q.field = null; delete q.elite; delete q.mode; delete q.event; stockVillage(q, r);
  }
  // Guarantee every selected culture appears somewhere on the chapter map.
  const villages = rows.flat().filter(p => p.type === 'village');
  const counts = new Map(peoples.map(o => [o, villages.filter(p => p.origin === o).length]));
  for (const o of peoples) if (!counts.get(o)) {
    const extra = villages.find(p => (counts.get(p.origin!) ?? 0) > 1);
    if (extra) { counts.set(extra.origin!, counts.get(extra.origin!)! - 1); extra.origin = o; counts.set(o, 1); continue; }
    // too few villages for every people (the step before the general is a camp now): a plain fight becomes one, away from the others
    const villageNear = (r: number, i: number) => rows[r - 1]?.some((q, j) => q.next.includes(i) && q.type === 'village') || rows[r][i].next.some((j) => rows[r + 1]?.[j]?.type === 'village');
    // a plain fight first, away from other villages; on the short road, any fight or meeting (never the goal, the peddler or the camp)
    const all = rows.flatMap((row, r) => row.map((q, i) => ({ q, r, i }))).filter(({ q, r }) => r > 0 && r < ROUTE.campRow && r !== G && !ROUTE.fightRows.includes(r) && (q.type === 'battle' || q.type === 'camp' || q.type === 'elite' || (q.type === 'event' && q.event !== 'merchant')));
    const twinOf = (r: number, i: number) => rows[r - 1].some((q) => q.next.includes(i) && q.next.some((j) => j !== i && rows[r][j].type === 'village'));
    const apart0 = all.filter(({ r, i }) => !villageNear(r, i)), apartLone = apart0.filter(({ r, i }) => !twinOf(r, i)), apart = apartLone.length ? apartLone : apart0, plainApart = apart.filter(({ q }) => q.type === 'battle' && !q.mode && !q.sig);
    const soft = apart.filter(({ q }) => q.type !== 'elite'); // an elite only when nothing else will do
    const can = plainApart.length ? plainApart : soft.length ? soft : apart;
    const pick = can[Math.floor(rand() * can.length)];
    if (pick) { const q = pick.q; q.type = 'village'; q.origin = o; q.field = null; delete q.mode; delete q.event; delete q.elite; q.stock = 0; stockVillage(q, pick.r); counts.set(o, 1); }
  }
  // the fork rule once more after the guarantees: of two sibling villages, one becomes a meeting where every road through it keeps a village
  // and its people still has another
  {
    const roads = roadsOf();
    for (let r = 1; r < steps; r++) for (const p of rows[r - 1]) {
      const vs = p.next.filter((j) => rows[r][j].type === 'village');
      for (const j of vs.slice(1)) {
        const q = rows[r][j], through = roads.filter((road) => road[r]?.[1] === j);
        const keeps = through.every((road) => road.filter(([a, b]) => rows[a][b].type === 'village').length > ROUTE.villagesPerRoad);
        const people = rows.flat().filter((x) => x !== q && x.type === 'village' && x.origin === q.origin).length > 0;
        const near = [...rows[r - 1].filter((x) => x.next.includes(j)), ...q.next.map((k) => rows[r + 1]?.[k]).filter(Boolean)].some((x) => x!.type === 'event');
        if (!keeps || !people || near) continue;
        q.type = 'event'; q.origin = null; q.stock = 1; delete q.equipmentWares; q.event = drawEvent();
      }
    }
  }
  // 세력 고유 전투: one or two plain fights in a single row become the realm's own (a road crosses each row once: never two on it)
  const sigKind = SIG_OF[realm];
  if (sigKind) {
    const sr = rng(seed * 7919 + chapter * 13 + 5);
    const can = rows.map((row, r) => ({ r, cols: row.map((_, i) => i).filter((i) => row[i].type === 'battle' && !row[i].goal) }))
      .filter(({ r, cols }) => r >= MODE.from && r !== G && r < ROUTE.campRow && cols.length);
    if (!can.length) { // the short road drew no plain fight to spare: a meeting becomes the realm's own fight instead
      const meets = rows.flatMap((row, r) => row.map((q, i) => ({ q, r, i }))).filter(({ q, r }) => r >= MODE.from && r !== G && r < ROUTE.campRow && (q.type === 'event' && q.event !== 'merchant' || q.type === 'camp'));
      const els = rows.flatMap((row, r) => row.map((q, i) => ({ q, r, i }))).filter(({ q, r }) => r >= MODE.from && r !== G && r < ROUTE.campRow && q.type === 'elite');
      const pool = meets.length ? meets : els, m = pool[Math.floor(sr() * pool.length)];
      if (m) { m.q.type = 'battle'; delete m.q.event; delete m.q.elite; m.q.stock = 0; m.q.field = fieldFor(realm, sr()); can.push({ r: m.r, cols: [m.i] }); }
    }
    if (can.length) {
      const { r, cols } = can[Math.floor(sr() * can.length)];
      const n = cols.length >= 2 && sr() < 0.5 ? 2 : 1;
      for (const i of [...cols].sort(() => sr() - 0.5).slice(0, n)) { rows[r][i].sig = sigKind; delete rows[r][i].mode; }
    }
  }
  // A single campaign-wide draw, independent of realm, chapter and the ordinary map RNG.
  if (chapter === 2 || chapter === 3) {
    const rare = rng(seed * 13007 + 8731);
    if (rare() < NOBLE_COMPANY.chance && chapter === (rare() < 0.5 ? 2 : 3)) {
      const candidates = rows.slice(3, 6).flat().filter(p => p.type === 'event' && p.event !== 'merchant');
      if (candidates.length) candidates[Math.floor(rare() * candidates.length)].event = 'nobleCompany';
    }
  }
  // 매복 (슬더스의 물음표 전투): a few plain fights off the fixed steps hide under the meeting's veil; the map shows "?" and the army
  // learns it is a fight only when it walks in (its own draw: the map above stays as it was)
  const amb = rng(seed * 4241 + chapter * 17);
  rows.forEach((row, r) => row.forEach((p) => {
    if (amb() < ROUTE.ambushShare && p.type === 'battle' && !p.sig && r > 0 && r !== G && r < ROUTE.campRow && !ROUTE.fightRows.includes(r)) p.ambush = true;
  }));
  // 시험판 2: whatever meeting the passes above left becomes a plain fight (road events are off)
  if (CORE) { const fr = rng(seed * 6007 + chapter * 29); for (const row of rows) for (const q of row) if (q.type === 'event') { q.type = 'battle'; delete q.event; q.origin = null; q.stock = 0; q.field = fieldFor(realm, fr()); } }
  return { chapter, peoples, rows, row: -1, col: 0, trail: [], realm };
}

/** Which places in the next row can be chosen now. */
export const isCombatPlace = (place: Pick<Place, 'type'>): boolean => ['battle', 'elite', 'goal', 'boss'].includes(place.type);

export const choices = (route: Route): number[] => {
  if (route.row < 0) return route.rows[0].map((_, i) => i);
  if (route.row >= route.rows.length - 1) return [];
  const current = route.rows[route.row][route.col];
  // Never let the player advance past an encounter they have not won.
  if (isCombatPlace(current) && !current.cleared) return [];
  return current.next;
};

export function go(route: Route, col: number): Place {
  if (!choices(route).includes(col)) throw new Error(`cannot go to ${col}`);
  const from = route.col;
  route.row++;
  route.col = col;
  route.trail.push(col);
  const p = route.rows[route.row][col];
  if (isCombatPlace(p)) route.tentative = from; else delete route.tentative;
  return p;
}
/** Back out of a fight chosen on the chart but not yet begun: the fork before it is open again. */
/** A developer expedition can visit any node, including replaying an already cleared battle.
 * Cancelling its setup restores the original position, not a fake preceding row. */
export function developerJump(route: Route, row: number, col: number): Place {
  const p = route.rows[row]?.[col];
  if (!p) throw new Error('invalid developer destination');
  const old = { row: route.row, col: route.col, trail: [...route.trail] };
  delete route.tentative;
  delete route.developerReturn;
  route.row = row;
  route.col = col;
  route.trail = Array.from({ length: row + 1 }, (_, i) => i === row ? col : (old.trail[i] ?? -1));
  if (isCombatPlace(p)) route.developerReturn = old;
  return p;
}
export function unchoose(route: Route): boolean {
  if (route.developerReturn) {
    const prior = route.developerReturn;
    route.row = prior.row; route.col = prior.col; route.trail = prior.trail;
    delete route.developerReturn;
    return true;
  }
  if (route.tentative === undefined) return false;
  route.row--;
  route.trail.pop();
  route.col = route.tentative;
  delete route.tentative;
  return true;
}
/** The fight has begun: the choice of road stands. */
export const commit = (route: Route) => { delete route.tentative; delete route.developerReturn; };

export const finished = (route: Route) => route.row === route.rows.length - 1 && (route.chapter !== 4 || !!route.rows[route.row]?.[route.col]?.cleared);


