// The player's army between battles: soldiers, heroes, promotions, hiring, who died.
import { realmsForChapter, rewardMul, PERK_FX, CAMP, CAMPAIGN, GOAL, HUTS, REP, HOUSES, NOBLE_COMPANY, type Formation, type EventId, type BattleMode, fieldFor, HIRE, ORIGINS, PEOPLES, isHouse, houseOf, capsAt, PROMOTIONS, RELICS, bossRelics, RELIC_DROP, RELIC_LIST, UNITS, MASTERY, finalKind, promoteCost, promoteXp, type GoalKind, type HeroKind, type Origin, type Realm, type Perk, type RelicFit, type RelicId, type RelicTier, type UnitKind, type RunPerk, PRISONER, FOE_TREES, foeLine, foeTierOf, TRAITS, WOUNDS, type TraitId, type WoundId } from './data.ts';
import { bornTraits, ensureTraits, rollScar, rollWound, slotKey, soldierMods } from './traits.ts';
const BOSS_KINDS_ALL = new Set<UnitKind>(Object.values(FOE_TREES).map((t) => t.boss));
import { rng } from './hex.ts';
import { HERO_FX, fx, heroLook, COMMON_HEROES, HERO_CHAPTER_UP, HERO_DEFS, HERO_OFFER, MERIT, heroCap, heroDef, heroHireCost } from './heroes.ts';
import { EQUIPMENT, EQUIPMENT_LIST, drawEquipment, equipmentTierForRow, rollEquipmentReward, type EquipmentId } from './equipment.ts';
import { finished, makeRoute, realmOf, routePeoples, type HireSlot, type Place, type Route } from './route.ts';

export interface SoldierHistory { battles: number; kills: number; survived: number; falls: number; bestIsland: number; wounds?: number; recoveries?: number }
export interface Soldier { id: number; kind: UnitKind; xp: number; star?: boolean; form?: Formation; squad?: number; hurt?: boolean; wound?: WoundId; traits?: TraitId[]; hidden?: TraitId; scars?: TraitId[]; equipment?: EquipmentId; history?: SoldierHistory; name?: string; nickname?: string; joinedAt?: number; namedAt?: number; nicknamedAt?: number; promotionHistory?: UnitKind[]; tier?: number } // history: 전투 이력; star: 숙련 ★; squad: 부대 1..SQUADS, 0 대기 (none: 1부대); hurt: 부상
export interface Hero { equipment?: EquipmentId; id: number; name: string; kind: HeroKind; level?: number; xp?: number; perks: Perk[]; form?: Formation; squad?: number; look?: number; hurt?: boolean; history?: SoldierHistory } // squad: 부대 1..SQUADS, 0 대기 (none: 1부대), as a soldier; look: HERO_LOOKS index (none: 0)
export interface FallenVeteran { id: number; kind: UnitKind; name: string; nickname?: string; history?: SoldierHistory; island: number }
export interface Army {
  ally?: Origin; // 우호 부족 — chosen at the end of 1장 and 2장: the next chapter's one fixed people (no other favour)
  runHistory?: import('./runHistory.ts').RunHistory;
  developerMode?: true;
  fallenVeterans?: FallenVeteran[];
  heroes: Hero[];
  soldiers: Soldier[];
  gold: number;
  island: number; // the island fought next, from 1
  route: Route;
  seed: number;
  nextId: number;
  rand: () => number;
  relics: RelicId[];
  equipmentInventory?: Partial<Record<EquipmentId, number>>;
  offer?: RelicId[]; // an elite's spoils, still to choose from (kept in the save, so a reload does not lose them)
  formation?: Partial<Record<UnitKind, Formation>>; // 진형 by kind: only in 0.70–0.71 saves (each soldier and hero now holds its own)
  rep?: Partial<Record<Origin, number>>; // 출신 평판
  nextFight?: { atk?: number; hp?: number; foes?: number }; // 길 위의 사건이 남긴 것: the next fight's own marks (룬 비석, 맑은 샘, 봉인된 무덤)
  plague?: true; // 역병 마을을 피해 감: the next camp heals half as well
  heroSquads?: boolean; // heroes are formed like soldiers (0.139): in older saves a hero's squad 0 meant 'apart, but fighting'
  perk?: RunPerk; // 특전 chosen at the start of this run
  prisoners?: Soldier[]; // 포로 징집: captured foes (tier: their 등급), squad 1 in the 포로 부대, 0 waiting
}

export const HERO_POOL: Pick<Hero, 'id' | 'name' | 'kind' | 'look'>[] = HERO_DEFS.map(({ id, name, kind }) => ({ id, name, kind, look: heroLook(id) }));

/** A hero's face: every hero is one fixed person, with its own name and colours. */
export type HeroFace = { name: string; look: number };
export function heroFace(id: number, _rand?: () => number): HeroFace {
  const d = heroDef(id)!;
  return { name: d.name, look: heroLook(d.id) };
}
export const offeredFace = (_army: Army, id: number) => heroFace(id);

/** A random band for the title screen's skirmish: a seasoned hero and a handful of promoted soldiers from all three peoples. */
export function randomBand(seed: number): Army {
  const r = rng(seed * 13 + 5);
  const pool = (Object.keys(UNITS) as UnitKind[]).filter((k) => (UNITS[k].tier ?? 0) >= 2 && UNITS[k].origin);
  const kinds = Array.from({ length: 5 + Math.floor(r() * 4) }, () => pool[Math.floor(r() * pool.length)]);
  const army = newArmy(COMMON_HEROES[Math.floor(r() * COMMON_HEROES.length)].id, kinds, seed);
  for (const h of army.heroes) h.history = { battles: 12, kills: 90, survived: 12, falls: 0, bestIsland: 9 }; // a seasoned hero: both merits
  for (const s of army.soldiers) if (finalKind(s.kind) && r() < 0.5) s.star = true;
  return army;
}

/** A run starts with soldiers of these kinds (e.g. from rollStart). */
export function newArmy(heroId: number, kinds: UnitKind[], seed: number, face?: HeroFace): Army {
  const army: Army = {
    heroes: [], soldiers: [],
    gold: CAMPAIGN.startGold, island: 1, route: makeRoute(seed, 1), seed, nextId: 100, rand: rng(seed), relics: [], equipmentInventory: {}, heroSquads: true,
  };
  joinHero(army, heroId, face ?? offeredFace(army, heroId));
  for (const k of kinds) addRecruit(army, k);
  return army;
}

/** The starting draw: one hero and CAMPAIGN.startSoldiers recruits (tier 1) of any origin. */
export function rollStart(rand: () => number, peoples: Origin[] = PEOPLES): { heroId: number; kinds: UnitKind[]; face: HeroFace } {
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const heroId = pick(COMMON_HEROES).id;
  const kinds = [...Array(CAMPAIGN.startSoldiers)].map(() => ORIGINS[pick(peoples)].recruit);
  return { heroId, kinds, face: heroFace(heroId, rand) };
}

/** Health and damage multiplier from a hero's level. */
/** 공훈 단계 0..2: 출전 전투 수나 처치 수가 기준에 닿으면 오른다 (기사단 인장이 있으면 40% 빨리). */
export function meritOf(h: Hero, seal = false, command = false): 0 | 1 | 2 {
  const m = (seal ? MERIT.sealMul : 1) * (command ? PERK_FX.commandMerit : 1), b = (h.history?.battles ?? 0) * m, k = (h.history?.kills ?? 0) * m;
  return b >= MERIT.battles[1] || k >= MERIT.kills[1] ? 2 : b >= MERIT.battles[0] || k >= MERIT.kills[0] ? 1 : 0;
}
export const armyMerit = (army: Army, h: Hero) => meritOf(h, owns(army, 'seal'), army.perk === 'command');

/** Health and damage multiplier: every hero starts at its kind's full strength, and grows with each chapter. */
export const heroPower = (_h: Hero, chapter = 1) => 1 + HERO_CHAPTER_UP * (Math.max(1, chapter) - 1);

export const hero = (army: Army, id: number) => army.heroes.find((h) => h.id === id)!;
export const heroesLeft = (army: Army) => HERO_POOL.filter((h) => !army.heroes.some((o) => o.id === h.id));

// ---------- hiring heroes in villages ----------
/** The heroes a village offers: drawn once from the common heroes and those of the village's realm, none already with the army. */
export function heroOffer(army: Army, village: Place): number[] {
  if (village.heroes) return village.heroes.filter((id) => !army.heroes.some((h) => h.id === id));
  // seeded by where the village stands, so 지도 제작자 can show who is staying there before the army arrives
  const at = placeAt(army, village);
  const r = rng(army.seed * 53 + army.route.chapter * 977 + at.row * 31 + at.col * 7 + 3);
  const roll = r(), odds = army.perk === 'renown' ? PERK_FX.renownOffer : HERO_OFFER;
  let n = 0;
  for (let acc = 0; n < odds.length; n++) { acc += odds[n]; if (roll < acc) break; }
  const realm = realmOf(army.route);
  const pool = HERO_DEFS.filter((d) => (d.region === null || d.region === realm) && !army.heroes.some((h) => h.id === d.id)).map((d) => d.id);
  const picked: number[] = [];
  while (picked.length < n && pool.length) picked.push(...pool.splice(Math.floor(r() * pool.length), 1));
  village.heroes = picked;
  return picked;
}
/** Where a place stands on the route (its row and column), or the army's own spot if it is not found. */
function placeAt(army: Army, place: Place) {
  for (let row = 0; row < army.route.rows.length; row++) { const col = army.route.rows[row].indexOf(place); if (col >= 0) return { row, col }; }
  return { row: army.route.row, col: army.route.col };
}
export const heroCapOf = (army: Army) => heroCap(army.route.chapter);
export const heroCostOf = (army: Army) => Math.round(heroHireCost(army.route.chapter) * (army.perk === 'renown' ? PERK_FX.renownHire : 1)); // 명성 높은 용병단: cheaper heroes
/** Hire a hero from a village: with the band full, `replace` names the hero who leaves (its merits go with it). */
export function hireHero(army: Army, village: Place, id: number, replace?: number): boolean {
  if (!heroOffer(army, village).includes(id) || army.gold < heroCostOf(army)) return false;
  const full = army.heroes.length >= heroCapOf(army);
  if (full && (replace === undefined || !army.heroes.some((h) => h.id === replace))) return false;
  army.gold -= heroCostOf(army);
  if (full) army.heroes = army.heroes.filter((h) => h.id !== replace);
  joinHero(army, id);
  village.heroes = village.heroes!.filter((x) => x !== id);
  return true;
}
export const promotions = (s: Soldier) => (PROMOTIONS[s.kind] ?? []).filter((to) => s.xp >= promoteCost(s.kind, to));
/** How far a soldier is from what comes next: a promotion, or the 숙련 ★ at the end of a tier-3 line. */
export const nextXp = (s: Soldier) => {
  if (finalKind(s.kind)) return s.star ? 0 : MASTERY.xp;
  const next = PROMOTIONS[s.kind] ?? [];
  return next.length ? Math.min(...next.map((to) => promoteCost(s.kind, to))) : 0;
};
/** How many soldiers the army may have: the 보급 마차 brings two more. */
export const capsOf = (army: Army) => capsAt(army.route.chapter, army.route.row);
/** When the muster grows, those waiting at camp step into the open places (a player can still send them back). */
export function fillMuster(army: Army, cap = capsOf(army).muster) {
  let going = army.soldiers.filter((s) => (s.squad ?? 1) > 0).length;
  for (const s of army.soldiers) if (going < cap && s.squad === 0) { delete s.squad; going++; }
}
export const armyCap = (army: Army) => capsOf(army).army + (owns(army, 'wagon') ? 2 : 0);
export const hasRoom = (army: Army) => army.soldiers.length < armyCap(army);

export function joinHero(army: Army, id: number, face: HeroFace = offeredFace(army, id)) {
  const h = HERO_POOL.find((x) => x.id === id);
  if (!h || army.heroes.some((x) => x.id === id)) throw new Error(`hero ${id}`);
  army.heroes.push({ ...h, ...face, perks: [] });
}

/** 부대: soldiers are formed into this many squads before a fight; heroes stand apart. */
export const SQUADS = 3;
export const squadOf = (s: Soldier) => s.squad ?? 1;
/** Move a soldier on to the next squad (1→2→3→1). */
export function nextSquad(s: Soldier) { s.squad = (squadOf(s) + 1) % (SQUADS + 1); } // 1→2→3→대기→1
/** 출전: soldiers not waiting at camp. */
export const mustered = (army: Army) => army.soldiers.filter((s) => squadOf(s) > 0);
/** A hero stands apart (0) or in a squad: 따로→1→2→3→따로. */
export function nextHeroSquad(h: Hero) { h.squad = (heroSquadOf(h) + 1) % (SQUADS + 1); }
/** A hero's 부대, as a soldier's: 0 waits at camp. */
export const heroSquadOf = (h: Hero) => h.squad ?? 1;

function addRecruit(army: Army, kind: UnitKind, born?: { traits?: TraitId[]; hidden?: TraitId }) {
  const s: Soldier = { id: army.nextId++, kind, xp: 0, joinedAt: army.island, ...(mustered(army).length >= capsOf(army).muster ? { squad: 0 } : {}) }; // a full muster: it waits at camp
  if (born?.traits) { s.traits = [...born.traits]; if (born.hidden) s.hidden = born.hidden; } // the 기질 the hiring board showed
  else ensureTraits(army.seed, s);
  army.soldiers.push(s);
}
/** Every soldier with its 기질 (old saves; those who joined by a road event or a rescue get theirs here). */
export function giveTraits(army: Army) { for (const s of army.soldiers) ensureTraits(army.seed, s); }

/** Hire one recruit from a village, if it has any left and the army has gold and room. */
export const hireCost = (army: Army, origin?: Origin | null) =>
  CAMPAIGN.hireCost + Math.max(0, army.route.row) * CAMPAIGN.hirePerRow + Math.max(0, army.route.chapter - 1) * CAMPAIGN.hirePerChapter - (owns(army, 'levy') ? RELIC_DROP.levyOff : 0) - (origin && (rankOf(army, origin) >= 1) ? REP.hireOff : 0);
export const canHire = (army: Army, village: Place) =>
  village.type === 'village' && village.stock > 0 && army.gold >= hireCost(army, village.origin) && hasRoom(army);
export function hire(army: Army, village: Place): boolean {
  if (!canHire(army, village)) return false;
  army.gold -= hireCost(army, village.origin);
  village.stock--;
  addRecruit(army, ORIGINS[village.origin!].recruit);
  gainRep(army, village.origin!, 1);
  return true;
}

// ---------- a village's hiring board ----------
/** The board of a village, made when first looked at and kept with the place:
 *  a row for each people, its own people offering the most, now and then a 2티어 further along the route. */
/** The saved board can be opened unchanged even after the available cultures change. */
export function hirePeoples(army: Army, village: Place): Origin[] {
  const selected = [...routePeoples(army.route)];
  if (village.origin && PEOPLES.includes(village.origin) && !selected.includes(village.origin)) selected[2] = village.origin;
  return selected;
}
export function hireBoard(army: Army, village: Place): (HireSlot | null)[][] {
  if (village.slots) return traitBoard(army, village.slots);
  const peoples = hirePeoples(army, village);
  const share = HIRE.tierShare[Math.min(2, Math.max(1, army.route.chapter))];
  // the village's own stock, not the purse's: a few soldiers shared out unevenly, a people may offer none
  const total = HIRE.stockMin + Math.floor(army.rand() * (HIRE.stockMax - HIRE.stockMin + 1));
  const weight = peoples.map(() => army.rand() ** 2 + 0.02);
  const count = peoples.map(() => 0);
  for (let k = 0; k < total; k++) {
    const room = peoples.map((_, i) => (count[i] < HIRE.cols ? weight[i] : 0));
    let x = army.rand() * room.reduce((a, b) => a + b, 0), i = 0;
    while (i < room.length - 1 && (x -= room[i]) > 0) i++;
    count[i]++;
  }
  if (army.perk === 'homeland') for (let i = 0; i < count.length; i++) count[i] = Math.min(HIRE.cols, count[i] + PERK_FX.homeland); // 고향의 지원
  // the village's own people always offer the most: strictly more than either other people
  const home = Math.max(0, peoples.indexOf(village.origin ?? 'coast'));
  for (let guard = 0; guard < 40; guard++) {
    const rival = count.findIndex((n, i) => i !== home && n >= count[home] && n > 0);
    if (rival < 0) break;
    count[rival]--;
    if (count[home] < HIRE.cols) count[home]++;
  }
  village.slots = peoples.map((o, pi) => {
    // filled from the left, lowest tier first, the rest of the row left empty
    const kinds = Array.from({ length: count[pi] }, () => climb(army, ORIGINS[o].recruit, pick(army, share)))
      .sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1));
    return Array.from({ length: HIRE.cols }, (_, c) => (c < kinds.length ? { origin: o, kind: kinds[c] } : null));
  });
  // 2장: a dedicated row for the local ruling house; each realm supplies its own noble household.
  const realm = realmOf(army.route);
  if (realm !== 'dead') {
    const house = houseOf(realm);
    const n = HIRE.nobleMin + pick(army, HIRE.nobleCount);
    const kinds = Array.from({ length: n }, () => climb(army, ORIGINS[house].recruit, army.rand() < HIRE.nobleUp ? 1 : 0)).sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1));
    village.slots.push(Array.from({ length: HIRE.cols }, (_, c) => (c < n ? { origin: house, kind: kinds[c] } : null)));
    if (army.route.chapter >= 2 && army.rand() < HIRE.foreignNobleChance) {
      const foreign = HOUSES.filter(o => o !== house);
      const origin = foreign[Math.floor(army.rand() * foreign.length)];
      village.slots.push(Array.from({ length: HIRE.cols }, (_, c) => c === 0 ? { origin, kind: ORIGINS[origin].recruit } : null));
    }
  }
  village.stock = village.slots.flat().filter(Boolean).length; // what is left to hire, as the map tells it
  return traitBoard(army, village.slots);
}
/** Each would-be soldier on a board its 기질 (fixed by the run and the cell: looking again shows the same men). */
function traitBoard(army: Army, slots: (HireSlot | null)[][]) {
  slots.forEach((row, ri) => row.forEach((slot, ci) => {
    if (!slot || slot.traits) return;
    const b = bornTraits(slotKey(army.seed, army.route.row + army.route.chapter * 40, ri, ci, slot.kind));
    slot.traits = b.traits; if (b.hidden) slot.hidden = b.hidden;
  }));
  return slots;
}
/** An index drawn by these shares. */
const pick = (army: Army, shares: number[]) => { let x = army.rand() * shares.reduce((a, b) => a + b, 0), i = 0; while (i < shares.length - 1 && (x -= shares[i]) > 0) i++; return i; };
/** A kind this many promotions up from a root, each step a random branch (stopping where the line ends). */
function climb(army: Army, k: UnitKind, steps: number): UnitKind {
  for (let i = 0; i < steps; i++) { const up = PROMOTIONS[k]; if (!up?.length) break; k = up[Math.floor(army.rand() * up.length)]; }
  return k;
}
/** What one cell costs: a recruit as ever, a 2티어 more, a 3티어 more again; a house's retainer dearer still. */
export const slotCost = (army: Army, slot: HireSlot) => {
  const t = UNITS[slot.kind].tier ?? 1, base = isHouse(slot.origin) ? 2 : 1; // a house's root is its 2티어
  return hireCost(army, slot.origin) + (t > 1 ? HIRE.veteranExtra : 0) + (t > base && t >= 3 ? HIRE.eliteExtra : 0) + (isHouse(slot.origin) ? HIRE.nobleExtra : 0);
};
/** Cells right of the open ones need 호의 with that people. */
export const slotOpen = (army: Army, slot: HireSlot, col: number) => col < HIRE.open || rankOf(army, slot.origin) >= 1;
/** Why a cell cannot be hired now, or '' if it can. */
export function slotBlock(army: Army, slot: HireSlot, col: number): string {
  if (slot.sold) return '매진';
  if (!slotOpen(army, slot, col)) return `${ORIGINS[slot.origin].name.split(' ')[0]} 호의 필요`;
  if (!hasRoom(army)) return '부대 정원이 가득 찼다';
  if (army.gold < slotCost(army, slot)) return '금화가 모자란다';
  return '';
}
/** Hire the soldier of one cell: it is sold, the army pays, that people's regard grows. */
export function hireSlot(army: Army, village: Place, row: number, col: number): boolean {
  const slot = hireBoard(army, village)[row]?.[col];
  if (!slot || slotBlock(army, slot, col)) return false;
  army.gold -= slotCost(army, slot);
  slot.sold = true;
  village.stock = Math.max(0, village.stock - 1);
  addRecruit(army, slot.kind, slot);
  gainRep(army, slot.origin, 1);
  return true;
}

// ---------- 출신 평판 ----------
export const repOf = (army: Army, o: Origin) => army.rep?.[o] ?? 0;
/** 0 낯섦, 1 호의 */
export const rankOf = (army: Army, o: Origin) => REP.ranks.filter((r) => repOf(army, o) >= r).length - 1;
/** Add to a people's regard; true if it reached a new rank. */
export function gainRep(army: Army, o: Origin, n: number): boolean {
  const before = rankOf(army, o);
  (army.rep ??= {})[o] = repOf(army, o) + n;
  return rankOf(army, o) > before;
}

/** A camp: drill (every soldier learns some) or forage (gold). Once per camp. Returns what happened, for the screen. */
export function makeCamp(army: Army, place: Place, choice: 0 | 1, healed?: { recovered: string[]; still: string[] }): string {
  if (place.type !== 'camp' || place.stock <= 0) throw new Error('no camp');
  place.stock = 0;
  const more = owns(army, 'marchMap') ? 1.5 : 1;
  const xp = Math.round(CAMP.drillXp * more), gold = Math.round(CAMP.forageGold * more * rewardMul(army.route.chapter));
  // Rest at camp: each wounded soldier or hero has an independent 30% chance to recover.
  const recovered: string[] = [], heal = (army.perk === 'medics' ? PERK_FX.medicsHeal : CAMP.healChance) * (army.plague ? 0.5 : 1); // 야전 의무대; 역병을 외면한 대가
  delete army.plague;
  for (const unit of [...army.soldiers, ...army.heroes]) {
    if (!unit.hurt || army.rand() >= heal * (1 + (modsOf(army, unit).recover ?? 0))) continue; // 빠른 회복
    recoverUnit(unit, army);
    recovered.push('perks' in unit ? unit.name : soldierLabel(unit));
  }
  if (healed) { healed.recovered.push(...recovered); healed.still.push(...[...army.soldiers, ...army.heroes].filter((u) => u.hurt).map((u) => ('perks' in u ? u.name : soldierLabel(u)))); }
  const recovery = recovered.length ? ` · 회복(${Math.round(heal * 100)}%): ${recovered.join(', ')}` : ' · 회복된 부상자 없음';
  if (choice === 0) { for (const s of army.soldiers) s.xp += xp; return `병사 모두 경험치 +${xp}${recovery}`; }
  army.gold += gold;
  return `금 +${gold}${recovery}`;
}

/** What a meeting on the road asks for its men (its first choice): its own price, and each later chapter's hiring surcharge on top. */
export const EVENT_HIRE: Partial<Record<EventId, number>> = { refugees: 30, burnt: 30, whalers: 40, whiteDeserters: 50, lionKnights: 50, wolfNomads: 50 };
export const eventHirePrice = (army: Army, event: EventId) =>
  (EVENT_HIRE[event] ?? 0) + Math.max(0, army.route.chapter - 1) * CAMPAIGN.hirePerChapter;
/** Can this choice of a meeting on the road be taken now? (Taking in a refugee needs gold and room.) */
export const canChoose = (army: Army, place: Place, choice: 0 | 1 | 2): boolean => {
  if (place.type !== 'event' || place.stock <= 0) return false;
  if (place.event === 'nobleCompany') {
    if (choice === 2) return true;
    const [n, gold] = choice === 0 ? [NOBLE_COMPANY.bulk, NOBLE_COMPANY.bulkCost] : [NOBLE_COMPANY.partial, NOBLE_COMPANY.partialCost];
    return army.route.chapter >= 2 && army.route.chapter <= 3 && realmOf(army.route) !== 'dead' && army.gold >= gold && army.soldiers.length + n <= armyCap(army);
  }
  if (choice === 2) return false;
  return place.type === 'event' && place.stock > 0 && !(place.event === 'refugees' && choice === 0 && (army.gold < eventHirePrice(army, 'refugees') || !hasRoom(army)))
  && !(choice === 0 && ((place.event === 'burnt' && (army.gold < eventHirePrice(army, 'burnt') || !hasRoom(army))) || (place.event === 'whalers' && (army.gold < eventHirePrice(army, 'whalers') || !hasRoom(army))) || (place.event === 'trader' && army.gold < 60)))
  && !(place.event === 'whiteDeserters' && choice === 0 && (army.gold < eventHirePrice(army, 'whiteDeserters') || !hasRoom(army)))
  && !(place.event === 'lionKnights' && choice === 0 && (army.gold < eventHirePrice(army, 'lionKnights') || !hasRoom(army)))
  && !(place.event === 'lionLevy' && choice === 0 && !hasRoom(army))
  && !(place.event === 'wolfNomads' && choice === 0 && (army.gold < eventHirePrice(army, 'wolfNomads') || !hasRoom(army)))
  && !(place.event === 'royalSpy' && choice === 0 && army.gold < 60)
  && !(choice === 0 && army.gold < (ROAD_COST[place.event!] ?? 0))
  && !(choice === 0 && ['mercs', 'deserter', 'watchman'].includes(place.event!) && !hasRoom(army))
  && !(choice === 1 && place.event === 'sandstorm' && army.gold < 20)
  && !(choice === 0 && place.event === 'fieldHospital' && !hurtCount(army))
  && !(choice === 1 && place.event === 'fieldHospital' && !hurtCount(army))
  && !(choice === 0 && place.event === 'duel' && !army.heroes.some((h) => !h.hurt))
  && !(choice === 0 && place.event === 'slavers' && !hasRoom(army))
  && !(place.event === 'merchant' && (!wares(army, place)[choice] || army.gold < priceFor(army, wares(army, place)[choice])));
};

/** What the first choice of a road meeting costs in gold (canChoose checks it, meet takes it). */
export const ROAD_COST: Partial<Record<EventId, number>> = { mercs: 80, fieldHospital: 40, gamble: 50, smith: 40, storyteller: 10, plague: 30, instructor: 60 };
const hurtCount = (army: Army) => [...army.soldiers, ...army.heroes].filter((u) => u.hurt).length;
/** A road meeting that turns into a fight: the place becomes a battle where it stands (main.ts takes the army to the setup). */
export const ROAD_FIGHT: Partial<Record<EventId, { choice: 0 | 1; mode?: BattleMode }>> = {
  ambush: { choice: 0, mode: 'breach' }, // 역매복: the foe's camp, taken unawares
  wolfCaravan: { choice: 0, mode: 'escort' }, // 대상단 호위: the carts brought through
  taxman: { choice: 1 }, // 징세관 호위대
  lantern: { choice: 0, mode: 'ring' }, // 등불의 함정: surrounded in the fog (when the lantern lies)
};
export function roadFight(army: Army, place: Place, mode?: BattleMode) {
  place.fromEvent = place.event;
  place.type = 'battle';
  place.field = fieldFor(realmOf(army.route), army.rand());
  if (mode) place.mode = mode; else delete place.mode;
  place.cleared = false;
}
/** What a won road fight pays on top of the battle's own spoils. */
export function roadFightBonus(army: Army, place: Place, rep: Report): string {
  const g = (n: number) => { const v = Math.round(n * rewardMul(army.route.chapter)); army.gold += v; rep.gold += v; return `금 +${v}`; };
  switch (place.fromEvent) {
    case 'ambush': { army.gold += rep.gold; const v = rep.gold; rep.gold *= 2; return `기습 성공: 금 +${v}`; }
    case 'wolfCaravan': return `대상단의 사례: ${g(120)}`;
    case 'taxman': return `징세관의 금고: ${g(90)}`;
    default: return '';
  }
}

/** A meeting on the road: one of its two choices, once. Returns what happened, for the screen. */
export function meet(army: Army, place: Place, choice: 0 | 1 | 2): string {
  if (!canChoose(army, place, choice)) throw new Error('cannot choose that');
  place.stock = 0;
  if (place.event === 'nobleCompany') {
    if (choice === 2) return '정예병들을 돌려보냈다';
    const [n, gold] = choice === 0 ? [NOBLE_COMPANY.bulk, NOBLE_COMPANY.bulkCost] : [NOBLE_COMPANY.partial, NOBLE_COMPANY.partialCost];
    const house = houseOf(realmOf(army.route)), kind = ORIGINS[house].recruit;
    army.gold -= gold;
    for (let i = 0; i < n; i++) addRecruit(army, kind);
    gainRep(army, house, n);
    return `${UNITS[kind].name} ${n}명 영입 · 금 -${gold}`;
  }
  if (choice === 2) throw new Error('cannot choose that');
  const fight = ROAD_FIGHT[place.event!];
  if (fight && fight.choice === choice && (place.event !== 'lantern' || army.rand() < 0.5)) { // 등불: half the time a trap
    roadFight(army, place, fight.mode);
    return place.event === 'lantern' ? '등불이 꺼지자 안개 속에서 적이 에워싼다' : '전투 준비';
  }
  const g = (n: number) => { const v = Math.round(n * rewardMul(army.route.chapter) * (owns(army, 'shell') ? 1.3 : 1)); army.gold += v; return `금 +${v}`; }; // 순례자의 조가비: a little more from every meeting
  const x = (n: number) => Math.round(n * (owns(army, 'shell') ? 1.3 : 1));
  switch (place.event!) {
    case 'whiteSmith':
    case 'armory': {
      if (choice === 1) return g(45);
      // the most seasoned soldier who can still be promoted, readied for it
      const s = army.soldiers.filter((x) => PROMOTIONS[x.kind]).sort((a, b) => b.xp - a.xp)[0];
      if (!s) return `승급할 병사 없음 · 고철 판매 ${g(45)}`;
      s.xp = Math.max(s.xp, promoteXp(s.kind));
      return `${UNITS[s.kind].name} 1명 즉시 승급 가능`;
    }
    case 'whiteDeserters': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      army.gold -= eventHirePrice(army, 'whiteDeserters');
      addRecruit(army, 'alpineRetainer');
      return '은고개 미늘창 종사 영입';
    }
    case 'lionKnights': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      army.gold -= eventHirePrice(army, 'lionKnights');
      addRecruit(army, 'ashenRetainer');
      return '잿빛 장원 종사 영입';
    }
    case 'wolfNomads': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      army.gold -= eventHirePrice(army, 'wolfNomads');
      addRecruit(army, 'hawkRider');
      return '흰매 종사 영입';
    }
    case 'wolfCaravan': {
      if (choice === 0) return `${g(60)} · ${injure(army)}`;
      const r = wares(army, place)[0];
      take(army, r);
      return `${RELICS[r].name} 획득`;
    }
    case 'wolfHorses': {
      if (choice === 1) return g(40);
      for (const s of army.soldiers) s.xp += x(25);
      return `병사 모두 경험치 +${x(25)}${army.rand() < 0.5 ? ` · 발길질: ${injure(army)}` : ' · 무사히 길들임'}`;
    }
    case 'lionLevy': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      const hurt = injure(army), got: string[] = []; // the escort is cut down first: one of ours is hurt in the fight, then the freed men join
      for (let i = 0; i < 2 && hasRoom(army); i++) { const from = routePeoples(army.route)[Math.floor(army.rand() * routePeoples(army.route).length)], kind = ORIGINS[from].recruit; addRecruit(army, kind); got.push(UNITS[kind].name); }
      return `${got.join(', ')} 영입 · ${hurt}`;
    }
    case 'lionManor': {
      if (choice === 1) return `부상자 ${heal(army)}명 회복`;
      const r = wares(army, place)[0];
      take(army, r);
      return `${RELICS[r].name} 획득 · ${injure(army)}`;
    }
    case 'refugees': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(10); return `병사 모두 경험치 +${x(10)}`; }
      army.gold -= eventHirePrice(army, 'refugees');
      const from = routePeoples(army.route)[Math.floor(army.rand() * routePeoples(army.route).length)], kind = ORIGINS[from].recruit;
      addRecruit(army, kind);
      gainRep(army, from, 2); // word of it gets home
      return `${UNITS[kind].name} 영입`;
    }
    case 'chapel': {
      if (choice === 1) return g(70);
      return `장수 출전 기록 +2 (공훈)${meritUps(army, 2)}`;
    }
    case 'merchant': {
      const r = wares(army, place)[choice];
      army.gold -= priceFor(army, r);
      take(army, r);
      return `${RELICS[r].name} 구매`;
    }
    case 'siegePrep': { // 4장: what the siege gets from it (chapter4Clash reads route.ch4.prep)
      army.route.ch4 = { ...army.route.ch4, prep: choice };
      return choice === 0 ? '충차 보강 완료 · 공성전 충차 승무원 +1' : '망루 정찰 완료 · 공성전 큰 쇠뇌 사격이 느려짐';
    }
    case 'royalSpy': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      army.gold -= 60; army.route.ch4 = { ...army.route.ch4, spy: true };
      return '밀정 고용 · 왕궁 정보 확보';
    }
    case 'ruins': {
      if (choice === 1) return g(RELIC_DROP.ruinsGold);
      const r = wares(army, place)[0];
      take(army, r);
      return `${RELICS[r].name} 획득`;
    }
    // 공통
    case 'mercs': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(5); return `병사 모두 경험치 +${x(5)}`; }
      army.gold -= ROAD_COST.mercs!;
      const pool = (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].tier === 3 && routePeoples(army.route).includes(UNITS[k].origin as Origin));
      const kind = pool[Math.floor(army.rand() * pool.length)];
      addRecruit(army, kind);
      return `${UNITS[kind].name} 고용 · 금 -${ROAD_COST.mercs}`;
    }
    case 'fieldHospital': {
      if (choice === 0) { army.gold -= ROAD_COST.fieldHospital!; return `부상자 ${heal(army)}명 회복 · 금 -${ROAD_COST.fieldHospital}`; }
      const one = [...army.soldiers, ...army.heroes].find((u) => u.hurt)!;
      recoverUnit(one, army);
      return `${'perks' in one ? one.name : UNITS[one.kind].name} 회복`;
    }
    case 'duel': { // choice 0 is fought in main.ts (duel.ts) and settled by duelOutcome
      for (const s of army.soldiers) s.xp += x(5); return `병사 모두 경험치 +${x(5)}`;
    }
    case 'gamble': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(5); return `병사 모두 경험치 +${x(5)}`; }
      if (army.rand() < 0.5) { army.gold += ROAD_COST.gamble!; return `주사위가 웃었다 · 금 +${ROAD_COST.gamble}`; }
      army.gold -= ROAD_COST.gamble!; return `판돈을 잃었다 · 금 -${ROAD_COST.gamble}`;
    }
    case 'oldMap': {
      if (choice === 1) return g(30);
      let n = 0;
      for (const row of army.route.rows.slice(army.route.row + 1)) for (const p of row) if (p.type === 'event' && !p.known) { p.known = true; n++; }
      return n ? `앞길의 랜덤 이벤트 ${n}곳의 정체를 알아냄` : '앞길에 남은 사건이 없다';
    }
    case 'spring': {
      if (choice === 1) return g(25);
      army.nextFight = { ...army.nextFight, hp: 1.1 };
      return '다음 전투 병사 체력 +10%';
    }
    case 'hunt': {
      if (choice === 1) return g(35);
      for (const s of army.soldiers) s.xp += x(15);
      return `병사 모두 경험치 +${x(15)}${army.rand() < 0.5 ? ` · 멧돼지에 받힘: ${injure(army)}` : ' · 무사히 돌아옴'}`;
    }
    case 'deserter': {
      if (choice === 1) return `장수 출전 기록 +1 (공훈)${meritUps(army, 1)}`;
      const kind = ORIGINS[routePeoples(army.route)[Math.floor(army.rand() * routePeoples(army.route).length)]].recruit;
      addRecruit(army, kind);
      if (army.rand() < 0.3) { const v = Math.min(army.gold, 20); army.gold -= v; return `${UNITS[kind].name} 합류 · 밤사이 금 -${v} 사라짐`; }
      return `${UNITS[kind].name} 합류`;
    }
    case 'ironMine':
    case 'smith': {
      if (choice === 1) return g(place.event === 'smith' ? 30 : 70);
      if (place.event === 'smith') army.gold -= ROAD_COST.smith!;
      const id = drawEquipment(army.rand, equipmentTierForRow(army.route.row));
      army.equipmentInventory = { ...army.equipmentInventory, [id]: equipmentCount(army, id) + 1 };
      return `${EQUIPMENT[id].name} 획득${place.event === 'smith' ? ` · 금 -${ROAD_COST.smith}` : ''}`;
    }
    case 'tomb':
    case 'boltNest':
    case 'oldField': {
      if (choice === 1) {
        if (place.event === 'tomb') { army.nextFight = { ...army.nextFight, foes: Math.max(army.nextFight?.foes ?? 1, 1.2) }; return `${g(100)} · 무덤에서 깨어난 망자가 다음 전투에 가세`; }
        const ranged = place.event === 'boltNest';
        for (const s of army.soldiers) if (!ranged || UNITS[s.kind].ranged) s.xp += x(ranged ? 20 : 15);
        return `${ranged ? '원거리 병사' : '병사 모두'} 경험치 +${x(ranged ? 20 : 15)}`;
      }
      const r = wares(army, place)[0];
      take(army, r);
      return `${RELICS[r].name} 획득${place.event === 'oldField' && army.rand() < 0.5 ? ` · ${injure(army)}` : ''}`;
    }
    case 'brokenCart': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(5); return `병사 모두 경험치 +${x(5)}`; }
      return `${g(40)} · ${injure(army)}`;
    }
    case 'storyteller': { // choice 0: main.ts adds the boss's skills to the line
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(10); return `병사 모두 경험치 +${x(10)}`; }
      army.gold -= ROAD_COST.storyteller!;
      return `금 -${ROAD_COST.storyteller}`;
    }
    case 'plague': {
      if (choice === 1) { army.plague = true; return '마을을 피해 갔다 · 다음 야영지 회복 확률 절반'; }
      army.gold -= ROAD_COST.plague!;
      for (const o of routePeoples(army.route)) gainRep(army, o, 2);
      return `금 -${ROAD_COST.plague} · 모든 부족 우호도 +2`;
    }
    case 'instructor': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(10); return `병사 모두 경험치 +${x(10)}`; }
      const s = army.soldiers.filter((x) => PROMOTIONS[x.kind]).sort((a, b) => b.xp - a.xp)[0];
      if (!s) return '가르칠 병사가 없다';
      army.gold -= ROAD_COST.instructor!;
      s.xp = Math.max(s.xp, promoteXp(s.kind));
      return `${UNITS[s.kind].name} 1명 즉시 승급 가능 · 금 -${ROAD_COST.instructor}`;
    }
    case 'ambush': return g(15); // choice 0 is the fight (ROAD_FIGHT)
    case 'lantern': { // choice 0: the lantern leads to treasure, or (main.ts) into the fog's trap
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(5); return `병사 모두 경험치 +${x(5)}`; }
      const r = wares(army, place)[0];
      take(army, r);
      return `등불 끝에 숨겨진 보물 · ${RELICS[r].name} · ${g(40)}`;
    }
    case 'watchman': {
      if (choice === 1) return g(40);
      const kind = ORIGINS[routePeoples(army.route)[Math.floor(army.rand() * routePeoples(army.route).length)]].recruit;
      addRecruit(army, kind);
      const s = army.soldiers[army.soldiers.length - 1], up = PROMOTIONS[s.kind];
      if (up) { const to = up[Math.floor(army.rand() * up.length)]; s.xp += promoteCost(s.kind, to); promote(s, to); }
      return `${UNITS[s.kind].name} 합류`;
    }
    case 'runestone': {
      if (choice === 1) return g(50);
      army.nextFight = { ...army.nextFight, atk: 1.1, foes: Math.max(army.nextFight?.foes ?? 1, 1.15) };
      return '맹세했다 · 다음 전투 아군 공격 +10%, 적 15% 증원';
    }
    case 'oasis': return choice === 0 ? `부상자 ${heal(army)}명 회복` : g(60);
    case 'sandstorm': {
      if (choice === 1) { army.gold -= 20; return '우회했다 · 금 -20'; }
      for (const s of army.soldiers) s.xp += x(20);
      return `병사 모두 경험치 +${x(20)}${army.rand() < 0.5 ? ` · ${injure(army)}` : ' · 무사히 버팀'}`;
    }
    case 'slavers': {
      if (choice === 1) { gainRep(army, 'nomad', -3); return `${g(80)} · 사막 우호도 -3`; }
      const got: string[] = [];
      for (let i = 0; i < 2 && hasRoom(army); i++) { addRecruit(army, ORIGINS.nomad.recruit); got.push(UNITS[ORIGINS.nomad.recruit].name); }
      gainRep(army, 'nomad', 3);
      return `${got.join(', ')} 합류 · 사막 우호도 +3`;
    }
    case 'taxman': { army.gold -= Math.min(army.gold, 40); return '세금을 냈다 · 금 -40'; } // choice 1 is the fight
    // 북방
    case 'wreck': return choice === 0 ? `${g(80)} · ${injure(army)}` : g(35);
    case 'burnt': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(15); return `병사 모두 경험치 +${x(15)}`; }
      army.gold -= eventHirePrice(army, 'burnt');
      const got: string[] = [];
      for (let i = 0; i < 2 && hasRoom(army); i++) { const kind = ORIGINS[routePeoples(army.route)[Math.floor(army.rand() * routePeoples(army.route).length)]].recruit; addRecruit(army, kind); got.push(UNITS[kind].name); }
      return `${got.join(', ')} 영입`;
    }
    case 'captive': {
      if (choice === 0) return g(70);
      return `장수 출전 기록 +2 (공훈)${meritUps(army, 2)}`;
    }
    case 'whitePass':
    case 'ice': {
      if (choice === 1) return g(20);
      for (const s of army.soldiers) s.xp += x(25);
      return `병사 모두 경험치 +${x(25)}${army.rand() < 0.5 ? ` · ${place.event === 'ice' ? '얼음이 깨짐' : '낙석'}: ${injure(army)}` : ' · 무사히 건넘'}`;
    }
    case 'whalers': {
      if (choice === 1) return g(55);
      army.gold -= eventHirePrice(army, 'whalers');
      const from = routePeoples(army.route).includes('coast') ? 'coast' : routePeoples(army.route)[0];
      const kind = ORIGINS[from].recruit;
      addRecruit(army, kind);
      const s = army.soldiers[army.soldiers.length - 1];
      s.xp = Math.max(s.xp, promoteXp(s.kind));
      gainRep(army, from, 1);
      return `${UNITS[kind].name} 영입 · 바로 승급 가능`;
    }
    case 'abbey': {
      if (choice === 1) { const r = wares(army, place)[0]; take(army, r); return `${RELICS[r].name} 획득`; }
      const n = heal(army);
      return `부상자 ${n}명 회복 · 장수 출전 기록 +1 (공훈)${meritUps(army, 1)}`;
    }
    case 'storm': return choice === 0 ? `부상자 ${heal(army)}명 회복` : `${g(40)} · ${injure(army)}`;
    case 'trader': {
      if (choice === 1) return g(40);
      army.gold -= 60;
      const r = wares(army, place)[0];
      take(army, r);
      return `${RELICS[r].name} 구매`;
    }
  }
}

/** One soldier who is still whole is hurt (a hurt one who falls is lost: so nobody already hurt is picked). */
function injure(army: Army): string {
  const whole = army.soldiers.filter((s) => !s.hurt);
  if (!whole.length) return '다친 이 없음';
  const s = whole[Math.floor(army.rand() * whole.length)];
  s.hurt = true; s.wound = rollWound(army.seed, s.id, army.island, 1);
  return `${UNITS[s.kind].name} 1명 ${WOUNDS[s.wound].name}`;
}
/** Keep the individual recovery record consistent for every healing source. */
function recoverUnit(unit: Soldier | Hero, army?: Army): TraitId | null {
  if (!unit.hurt) return null;
  // a soldier's wound may leave its scar as it heals
  const scar = army && !('perks' in unit) && army.soldiers.includes(unit) ? rollScar(army.seed, unit, army.island) : null;
  if (scar && !('perks' in unit)) (unit.scars ??= []).push(scar);
  delete unit.hurt;
  if (!('perks' in unit)) delete unit.wound;
  const h = unit.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
  h.recoveries = (h.recoveries ?? 0) + 1;
  return scar;
}
/** A soldier's 기질, scars and wound taken together (a hero has none). */
const modsOf = (army: Army, u: Soldier | Hero) => ('perks' in u || !army.soldiers.includes(u) ? {} : soldierMods(army.seed, u)); // 포로 and heroes carry no 기질
/** Every eligible unit receives a fresh, independent roll per won battle, without affecting loot or injury RNG. */
export const recoveryRoll = (army: Army, id: number) => rng(army.seed * 131 + id * 7919 + army.island * 104729 + 32452843)();

/** Everyone hurt is well again; how many. */
function heal(army: Army): number {
  const hurt = [...army.soldiers, ...army.heroes].filter((s) => s.hurt);
  for (const s of hurt) recoverUnit(s, army);
  return hurt.length;
}

// ---------- relics ----------
export const owns = (army: Army, r: RelicId) => army.relics.includes(r);
export const price = (r: RelicId) => RELIC_DROP.price[RELICS[r].tier];
/** What the merchant asks of this army: 전쟁 상인 연줄 pays less. */
export const priceFor = (army: Army, r: RelicId) => Math.round(price(r) * (army.perk === 'dealer' ? PERK_FX.dealerPrice : 1));

/** Draw a tier by its odds. */
function tierOf(army: Army, odds: number[]): RelicTier {
  const x = army.rand();
  return x < odds[0] ? 1 : x < odds[0] + odds[1] ? 2 : 3;
}

/** A relic of that tier the army has not got (and is not in `not`); a nearby tier if that one has run out; null if none are left. */
function draw(army: Army, tier: RelicTier, not: RelicId[] = []): RelicId | null {
  for (const t of [tier, tier - 1, tier + 1, tier - 2, tier + 2]) {
    const pool = RELIC_LIST.filter((r) => RELICS[r].tier === t && !owns(army, r) && !not.includes(r));
    if (pool.length) return pool[Math.floor(army.rand() * pool.length)];
  }
  return null;
}

const XBOW = new Set<UnitKind>(['crossbow', 'arbalest', 'repeater', 'marshCrossbow']);
/** Does this relic suit the army's soldiers? (a fit of null suits nobody in particular) */
export function fits(army: Army, r: RelicId): boolean {
  const n = (f: (k: UnitKind) => boolean) => army.soldiers.filter((s) => f(s.kind)).length;
  const fit: RelicFit = RELICS[r].fit;
  switch (fit) {
    case 'melee': return n((k) => !UNITS[k].ranged) >= 3;
    case 'ranged': return n((k) => !!UNITS[k].ranged) >= 2;
    case 'shield': return n((k) => UNITS[k].shield !== undefined) >= 2;
    case 'spear': return n((k) => !!UNITS[k].antiCharge) >= 2;
    case 'xbow': return n((k) => XBOW.has(k)) >= 2;
    case 'forest': return n((k) => UNITS[k].origin === 'forest') >= 2;
    case 'mounted': return n((k) => !!UNITS[k].mounted) >= 1;
    case 'thrown': return n((k) => UNITS[k].ammo !== undefined) >= 1;
    case 'hero': return true;
    default: return false;
  }
}

/** n relics to choose among, by the given tier odds, all different; with `fit`, one of them suits the army if any can. */
export function offer(army: Army, n: number, odds: number[], fit = false): RelicId[] {
  const out: RelicId[] = [];
  for (let i = 0; i < n; i++) { const r = draw(army, tierOf(army, odds), out); if (r) out.push(r); }
  if (fit && out.length && !out.some((r) => fits(army, r) && RELICS[r].fit !== 'hero')) {
    // swap the commonest card for one that suits the soldiers, of the same tier if there is one
    const i = out.reduce((lo, r, j) => (RELICS[r].tier < RELICS[out[lo]].tier ? j : lo), 0);
    const ok = (r: RelicId) => !owns(army, r) && !out.includes(r) && fits(army, r) && RELICS[r].fit !== 'hero';
    const same = RELIC_LIST.filter((r) => ok(r) && RELICS[r].tier === RELICS[out[i]].tier);
    const any = RELIC_LIST.filter((r) => ok(r) && RELICS[r].tier <= RELICS[out[i]].tier);
    const pool = same.length ? same : any;
    if (pool.length) out[i] = pool[Math.floor(army.rand() * pool.length)];
  }
  return out;
}

/** What a merchant or the ruins hold: decided when first looked at, then kept with the place. */
export function wares(army: Army, place: Place): RelicId[] {
  if (!place.wares) place.wares = place.event === 'merchant' ? offer(army, RELIC_DROP.merchantWares + (army.perk === 'dealer' ? PERK_FX.dealerWares : 0), RELIC_DROP.merchantTiers) : offer(army, 1, RELIC_DROP.ruinsTiers);
  return place.wares;
}

/** Count extra battles toward every hero's merit; names those who reached a new step. */
function meritUps(army: Army, battles: number) {
  const ups: string[] = [];
  for (const h of army.heroes) {
    const before = armyMerit(army, h);
    const hi = h.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    hi.battles += battles;
    if (armyMerit(army, h) > before) ups.push(`${h.name} 공훈 ${armyMerit(army, h)}단계`);
  }
  return ups.length ? ` · ${ups.join(', ')}` : '';
}

/** Take a relic: most just sit in the pack, a few act at once. */
export function take(army: Army, r: RelicId) {
  if (owns(army, r)) return;
  army.relics.push(r);
  if (r === 'wagon') for (const row of army.route.rows) for (const p of row) if (p.type === 'village' && p.stock > 0) p.stock++;
}

/** Choose one of the elite's spoils (or none, with null). */
export function choose(army: Army, r: RelicId | null) {
  if (r && army.offer?.includes(r)) take(army, r);
  army.offer = undefined;
}
/** Has the army beaten the last general of the last chapter? */
export const campaignWon = (army: Army) => !army.developerMode && finished(army.route) && army.route.chapter >= CAMPAIGN.released && army.route.rows[army.route.row]?.[army.route.col]?.type === 'boss';

/** Gold is inexhaustible only for separately flagged developer expeditions. A finite
 * getter avoids Infinity becoming null in JSON saves; all existing economy operations work. */
export function restoreDeveloperGold(army: Army): Army {
  if (army.developerMode) Object.defineProperty(army, 'gold', { enumerable: true, configurable: true,
    get: () => Number.MAX_SAFE_INTEGER, set: (_value: number) => {} });
  return army;
}
export function enableDeveloperArmy(army: Army): Army {
  army.developerMode = true;
  return restoreDeveloperGold(army);
}
export const goldText = (army: Army) => army.developerMode ? '∞' : String(army.gold);
/** Jump to the existing realm's actual encounter data at the requested chapter difficulty. */
export function developerChapter(army: Army, chapter: number, realm: Realm) {
  if (!army.developerMode || ![1, 2, 3, 4].includes(chapter) || !realmsForChapter(chapter).includes(realm)) throw new Error('invalid developer chapter');
  army.route = makeRoute(army.seed, chapter, realm, chapter > 1 ? closestPeople(army, chapter) : undefined, routePeoples(army.route));
  army.offer = undefined;
  fillMuster(army);
}
/** Equal reputation: deterministic draw among the previously available tied cultures. */
export function closestPeople(army: Army, chapter: number): Origin {
  const top = Math.max(...PEOPLES.map(o => repOf(army,o)));
  const tied = PEOPLES.filter(o => repOf(army,o) === top);
  const prior = tied.filter(o => routePeoples(army.route).includes(o));
  const pool = prior.length ? prior : tied;
  return pool[Math.floor(rng(army.seed*1777+chapter*37)()*pool.length)];
}
/** After the last boss of a route, a new and harder chapter begins. */
export function nextChapter(army: Army, chosen?: Origin) {
  const chapter = army.route.chapter + 1;
  army.route = makeRoute(army.seed, chapter, undefined, chosen ?? closestPeople(army, chapter), routePeoples(army.route));
  army.gold += CAMPAIGN.chapterGold; // a purse for the new road
  for (const s of [...army.soldiers, ...army.heroes]) {
    if (s.hurt) recoverUnit(s, army);
  } // the long voyage heals the hurt
  if (army.perk === 'veterans') promoteRecruits(army, PERK_FX.veteransChapter); // 노장의 경험: a seasoned hand each new chapter
  fillMuster(army); // a new chapter, a bigger muster
}


export const equipmentCount = (army: Army, id: EquipmentId) => army.equipmentInventory?.[id] ?? 0;
export function buyEquipment(army: Army, id: EquipmentId): boolean {
 const place = army.route.rows[army.route.row]?.[army.route.col];
 const maxTier = equipmentTierForRow(army.route.row);
 if (place?.type !== 'village' || !place.equipmentWares?.includes(id) || EQUIPMENT[id].tier > maxTier) return false;
 const cost = EQUIPMENT[id].price; if (army.gold < cost) return false;
 army.gold -= cost; const stock = army.equipmentInventory ??= {}; stock[id] = (stock[id] ?? 0) + 1;
 place.equipmentWares = place.equipmentWares.filter((ware) => ware !== id);
 return true;
}
export function equipEquipment(army: Army, soldierId: number, id: EquipmentId): boolean { const soldier=[...army.soldiers,...army.heroes].find(s=>s.id===soldierId); if(!soldier||equipmentCount(army,id)<1)return false; const stock=army.equipmentInventory??={}; stock[id]=(stock[id]??0)-1; if(stock[id]<=0)delete stock[id]; if(soldier.equipment)stock[soldier.equipment]=(stock[soldier.equipment]??0)+1; soldier.equipment=id; return true; }
export function dismissSoldier(army: Army, id: number): boolean { const i=army.soldiers.findIndex(s=>s.id===id); if(i<0)return false; unequipEquipment(army,id); army.soldiers.splice(i,1); return true; }
export function unequipEquipment(army: Army, soldierId: number): boolean { const soldier=[...army.soldiers,...army.heroes].find(s=>s.id===soldierId); if(!soldier?.equipment)return false; const stock=army.equipmentInventory??={}; stock[soldier.equipment]=(stock[soldier.equipment]??0)+1; delete soldier.equipment; return true; }
/** Promote up to n random first-tier soldiers one step (노장의 경험). */
function promoteRecruits(army: Army, n: number) {
  const raw = army.soldiers.filter((s) => (UNITS[s.kind].tier ?? 1) === 1 && (PROMOTIONS[s.kind] ?? []).length);
  for (let k = 0; k < n && raw.length; k++) {
    const s = raw.splice(Math.floor(army.rand() * raw.length), 1)[0], ways = PROMOTIONS[s.kind]!;
    const to = ways[Math.floor(army.rand() * ways.length)];
    s.xp = promoteCost(s.kind, to);
    promote(s, to);
    s.xp = 0;
  }
}
/** What a 특전 gives the army at the very start of a run. */
export function startPerk(army: Army, perk: RunPerk) {
  army.perk = perk;
  if (perk === 'prisoners') army.prisoners = [];
  if (perk === 'veterans') { // 노장의 경험: two of the first-tier recruits already a step up
    promoteRecruits(army, PERK_FX.veterans);
  }
  if (perk === 'smith') { // 대장장이 동행: a piece of common gear to begin with
    const common = EQUIPMENT_LIST.filter((id) => EQUIPMENT[id].tier === 1);
    const id = common[Math.floor(army.rand() * common.length)];
    if (id) { const stock = army.equipmentInventory ??= {}; stock[id] = (stock[id] ?? 0) + 1; }
  }
}

export function promote(s: Soldier, to: UnitKind) {
  if (!promotions(s).includes(to)) throw new Error(`${s.kind} cannot become ${to}`);
  s.xp -= promoteCost(s.kind, to);
  (s.promotionHistory ??= [s.kind]).push(to);
  s.kind = to;
}

/** 포로 징집: where a prisoner may climb, along its own people's tree (husk → root → a line, up the line), or a special's 등급. */
export function prisonerSteps(p: Pick<Soldier, 'kind' | 'tier'>): { kind: UnitKind; tier: number; cost: number }[] {
  const tier = p.tier ?? 1, line = foeLine(p.kind);
  const tree = Object.values(FOE_TREES).find((t) => t.zero === p.kind || t.root === p.kind || t.lines.some((l) => l.includes(p.kind)) || t.specials.includes(p.kind));
  if (!tree || BOSS_KINDS_ALL.has(p.kind)) return [];
  if (p.kind === tree.zero) return [{ kind: tree.root, tier: 1, cost: PRISONER.xp[0] }];
  if (p.kind === tree.root) return tree.lines.map((l) => ({ kind: l[0], tier: 1, cost: PRISONER.xp[1] }));
  if (line) { const i = line.indexOf(p.kind); return i < line.length - 1 ? [{ kind: line[i + 1], tier: foeTierOf(i + 3), cost: PRISONER.xp[i + 2] }] : []; }
  return tier < 3 ? [{ kind: p.kind, tier: tier + 1, cost: PRISONER.xp[tier + 1] }] : [];
}
export const prisonerPromotions = (p: Soldier) => prisonerSteps(p).filter((s) => p.xp >= s.cost);
export function promotePrisoner(p: Soldier, to: { kind: UnitKind; tier: number }) {
  const step = prisonerPromotions(p).find((s) => s.kind === to.kind && s.tier === to.tier);
  if (!step) throw new Error(`${p.kind} cannot become ${to.kind}`);
  p.xp -= step.cost; (p.promotionHistory ??= [p.kind]).push(to.kind); p.kind = to.kind; p.tier = to.tier;
}

export interface BattleResult {
  won: boolean;
  kills: Map<number, number>; // soldier id -> kills
  xp: Map<number, number>; // soldier id -> experience earned fighting (not counting the survivor's bonus)
  heroKills: Map<number, number>; // hero id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
  shrine?: number; // 거점 사수: how much of the chapel still stands, 0..1
  huts?: [number, number]; // 오두막: standing, of how many
  felled?: { kind: UnitKind; tier: number }[]; // 포로 징집: the foes of the scouted host the army put down
}

export interface Report { gold: number; newHero: boolean; levelUps: Hero[]; bossRelic?: RelicId | null; survivors: number; rescued: UnitKind | null; found: RelicId | null; foundEquipment: EquipmentId | null; mastered: UnitKind[]; noble?: UnitKind | 'full'; grown?: boolean; bonus: string | null; injured: string[]; recovered: { fought: string[]; reserve: string[] }; recoveryAttempts: { fought: number; reserve: number }; dead: UnitKind[]; deadNames: string[]; named: Soldier[]; nicknamed: Soldier[]; huts?: [number, number]; captured?: UnitKind[]; faces?: { dead: Face[]; injured: Face[]; recovered: Face[] }; scarred?: string[]; revealed?: string[] } // scarred: healed wounds that left a scar; revealed: 숨은 기질 found
/** 결과창의 얼굴: who fell, was hurt or healed, as a picture with a name */
export interface Face { kind: UnitKind; name: string; hero?: boolean; look?: number }

/** Record only completed victories: a failed attempt is rolled back to the pre-battle army. */
export function recordBattleHistory(army: Army, res: BattleResult) {
  if (!res.won) return;
  for (const hero of army.heroes) {
    if (!res.heroKills.has(hero.id) && !res.fallenHeroes.includes(hero.id)) continue;
    const h = hero.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    h.battles++;
    h.kills += res.heroKills.get(hero.id) ?? 0;
    if (res.fallenHeroes.includes(hero.id)) h.falls++; else h.survived++;
    h.bestIsland = Math.max(h.bestIsland, army.island);
  }
  for (const s of [...army.soldiers, ...(army.prisoners ?? [])]) { // 포로 too: called into the fight, it has its own record
    if (!res.xp.has(s.id)) continue; // soldiers waiting at camp did not take part
    const h = s.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    h.battles++;
    h.kills += res.kills.get(s.id) ?? 0;
    if (res.fallen.includes(s.id)) h.falls++;
    else h.survived++;
    h.bestIsland = Math.max(h.bestIsland, army.island);
  }
}

/** A single earned title, ordered from the rarest battlefield distinction down. */
export function honorTitle(h?: SoldierHistory): string {
  if (!h) return '신병';
  if (h.kills >= 100) return '망자 학살자';
  if (h.kills >= 50) return '망자 사냥꾼';
  if (h.survived >= 20) return '불굴의 노병';
  if (h.survived >= 10) return '백전노장';
  if (h.battles >= 10) return '고참병';
  if (h.battles >= 5) return '숙련병';
  return '신병';
}

// Chapter one has 12 route rows, including two guaranteed villages. Across sampled routes,
// most paths contain 6–8 combats. Require seven victories with participation, even for zero-kill tanks.
export const VETERAN = { nameBattles: 7, exceptionalBattles: 6, exceptionalKills: 20,
  epithetBattles: 14, exceptionalEpithetBattles: 12, exceptionalEpithetKills: 40, awardChance: 0.25 } as const;
const SOLDIER_NAMES: Record<Origin, readonly string[]> = {
  wetland: ['브램','로언','오윈','해럴','에드윈','토빈','코먼','펜릭','웨런','메릭','엘든','리브','헤론','카덴','오든','레빈'],
  nomad: ['나빌','라시드','아델','카말','자말','라피','하디','사파르','이산','누리','아딜','바히르','말릭','자말','아심','사힐'],
  coast: ['레온','마렌','오스릭','다리안','로웬','에드릭','세드릭','루칸','발렌','코린','테오','레나르','보렌','아델','요렌','가렌','마르셀','토렌','실반','코벨','로렌','베릭','하렌','아르노'],
  mountain: ['브란','울릭','하르드','토르벤','그롬','보른','스테인','도르간','크라스','바르딘','할덴','브레그','울프','오르만','드루크','카르넨','로크','베른','그라드','에르그','토르크','마그룬','바르스','호르딘'],
  forest: ['실렌','리안','아렌','네리스','엘란','페린','로이','이벨','린드','아르벨','타린','레일','니렌','세린','알윈','시온','에일','마엘','에렌','로빈','에스린','일렌','다엘','테린'],
  noble: ['하콘','에이릭','스벤','라그나르','토르스텐','오라브','비다르','요룬','시구르','하랄','롤프','비요른','아르네','크누트','할바르','군나르','레스벤','스티그','헬기','핀','마그누스','레이다르','토르핀','케틸'],
  crescent: ['자히르','라심','카심','나딤','사미르','라피크','자이드','마지드','타리크','파리스','하딤','카림','나시르','하산','아지즈','살림','바시르','아민','라얀','사딕','무라드','이마드','할림','하킴'],
  alpine: ['루츠','엘리아스','하인츠','에른스트','루디','요한','울리히','베른트','콘라트','펠릭스','레오폴트','발터','오스카','루카스','루돌프','세베린','카스파르','마티아스','프란츠','니클라우스','안톤','브루노','로렌츠','에밀'],
  ashen: ['로베르','위그','고드프리','에드먼드','레지널드','앙리','티보','제프리','랄프','월터','브라이언','아이머','필립','가스통','루이','베르트랑','드로고','아모리','롤랑','에티엔'],
  hawk: ['테무르','바야르','수부','알탄','보르추','젤메','카산','톡토아','무칼리','에센','바투','쿠빌','아르슬란','토곤','차간','수렌','오치르','강바트','바타르','다얀','시레트','후렌','엘베그','니르군'],
  citadel: ['알브릭','로데릭','오트마르','게르하르트','에른스트','볼프람','디트릭','하르트만','콘라트','루드비히','오스발트','건터','프리드릭','하인릭','아르민','브루노','발터','리히트','카스파르','슈테판','에버하르트','레온하르트','루퍼트','막시밀'],
};
export const soldierLabel = (s: Pick<Soldier, 'kind' | 'name' | 'nickname'>): string =>
  s.name ? (s.nickname ? `${s.nickname} ${s.name}` : s.name) : UNITS[s.kind].name;
export function earnsName(h?: SoldierHistory): boolean {
  return !!h && (h.battles >= VETERAN.nameBattles ||
    (h.battles >= VETERAN.exceptionalBattles && h.kills >= VETERAN.exceptionalKills));
}
function veteranEpithet(s: Soldier): string | undefined {
  const h = s.history;
  if (!h || (h.battles < VETERAN.epithetBattles &&
    !(h.battles >= VETERAN.exceptionalEpithetBattles && h.kills >= VETERAN.exceptionalEpithetKills))) return;
  if (h.falls >= 3) return '불굴의';
  if (h.kills >= VETERAN.exceptionalEpithetKills) return UNITS[s.kind].ranged ? '매의 눈' : '폭풍의';
  if (UNITS[s.kind].shield !== undefined || UNITS[s.kind].guard) return '철벽의';
  if (UNITS[s.kind].mounted) return '질풍의';
  return '강철의';
}
/** Cosmetic identity uses its own seeded stream, never consuming the campaign's loot/injury randomness. */
// A fresh roll per soldier and won island, separately for the name and epithet.
// The seed makes reopening the same saved battle unable to reroll its identity award.
const veteranAwardRoll = (army: Army, s: Soldier, epithet: boolean): boolean =>
  rng(army.seed * 131 + s.id * 7919 + army.island * 104729 + (epithet ? 15485863 : 0))() < VETERAN.awardChance;
export function awardVeteranNames(army: Army, res: BattleResult): { named: Soldier[]; nicknamed: Soldier[] } {
  const named: Soldier[] = [], nicknamed: Soldier[] = [];
  if (!res.won) return { named, nicknamed };
  const taken = new Set([...army.heroes.map(h => h.name), ...[...army.soldiers, ...(army.prisoners ?? [])].flatMap(s => s.name ? [s.name] : []),
    ...(army.fallenVeterans ?? []).map(s => s.name)]);
  for (const s of [...army.soldiers, ...(army.prisoners ?? [])]) { // 포로 earn names and epithets in the fights they are called into
    if (!res.xp.has(s.id)) continue;
    if (!s.name && earnsName(s.history) && veteranAwardRoll(army, s, false)) {
      const pool = SOLDIER_NAMES[UNITS[s.kind].origin ?? 'coast'];
      const random = rng(army.seed * 131 + s.id * 7919);
      const remaining = pool.filter(n => !taken.has(n));
      const choices = remaining.length ? remaining : pool;
      const root = choices[Math.floor(random() * choices.length)];
      let name = root;
      for (let suffix = 2; taken.has(name); suffix++) name = `${root} ${suffix}세`;
      s.name = name;
      s.namedAt = army.island;
      taken.add(name);
      named.push(s);
    }
    if (s.name && !s.nickname && !named.includes(s)) {
      const title = veteranEpithet(s);
      if (title && veteranAwardRoll(army, s, true)) { s.nickname = title; s.nicknamedAt = army.island; nicknamed.push(s); }
    }
  }
  return { named, nicknamed };
}

/** Who an elite island may hold prisoner: a soldier one promotion up from any of the three peoples' recruits. */
export const PRISONERS: UnitKind[] = PEOPLES.flatMap((o) => PROMOTIONS[ORIGINS[o].recruit] ?? []);
export const availablePrisoners = (army: Army) => PRISONERS.filter(k => routePeoples(army.route).includes(UNITS[k].origin!));

/** Settle a battle: xp, gold, a hero for a fallen general, a freed prisoner for an elite island, and the next island. */
export function settle(army: Army, res: BattleResult, boss: boolean, elite = false, goal?: GoalKind): Report {
  const meritBefore = new Map(army.heroes.map((h) => [h.id, armyMerit(army, h)] as const));
  recordBattleHistory(army, res);
  const kills = [...res.kills.values(), ...res.heroKills.values()].reduce((a, b) => a + b, 0);
  let gold = (res.won ? CAMPAIGN.goldWin + (owns(army, 'bell') ? RELIC_DROP.bellGold : 0) : 0) + kills * (army.perk === 'plunder' ? PERK_FX.plunderGold : CAMPAIGN.goldPerKill); // 전리품 사냥꾼
  if (owns(army, 'goldCrescent')) gold = Math.round(gold * 1.25); // 황금 초승달 장식: the fight's own pay, a quarter more
  for (const h of army.heroes) if (res.won && heroDef(h.id)?.key === 'bern' && (res.heroKills.has(h.id) || res.fallenHeroes.includes(h.id))) gold += fx(HERO_FX.bern.gold, armyMerit(army, h) >= 1); // 이중 급료
  if (owns(army, 'contract') && army.gold >= RELIC_DROP.contractGold) gold -= RELIC_DROP.contractGold; // the sellsword is paid after the fight, win or lose: with less in the purse before it, none came
  // a goal island's own reward
  const holdXp = res.won && goal === 'hold' ? Math.round(GOAL.holdXp * (res.shrine ?? 1)) : 0;
  const goalGold = Math.round((!res.won ? 0 : goal === 'hunt' ? GOAL.huntGold : goal === 'hold' ? GOAL.holdGold : 0) * rewardMul(army.route.chapter));
  gold += goalGold;
  const hutGold = res.won && res.huts ? Math.round(res.huts[0] * HUTS.gold * rewardMul(army.route.chapter)) : 0;
  gold += hutGold;
  if (res.won && elite && owns(army, 'ledger')) gold += RELIC_DROP.ledgerGold + (hasRoom(army) ? 0 : RELIC_DROP.ledgerNoRoom);
  giveTraits(army);
  // 손버릇 · 노름꾼 · 낭비벽 · 대식가: those who fought a won battle and stand at the end bring in (or spend) their own gold
  if (res.won) for (const s of army.soldiers) if (res.xp.has(s.id) && !res.fallen.includes(s.id)) gold += modsOf(army, s).gold ?? 0;
  army.gold = Math.max(0, army.gold + gold);
  const survivors = res.won ? [...res.xp.keys()].filter((id) => !res.fallen.includes(id)) : [];
  const drill = army.perk === 'drill' ? PERK_FX.drillXp : 1; // 노련한 교관단
  for (const [id, xp] of res.xp) {
    const s = army.soldiers.find((x) => x.id === id);
    if (s) s.xp += Math.round((xp + (survivors.includes(id) ? CAMPAIGN.survivorXp + holdXp : 0)) * (owns(army, 'journal') ? 1.2 : 1) * drill * Math.max(0, 1 + (modsOf(army, s).xp ?? 0))); // 눈썰미 · 둔함
  }
  // 대기: those left at camp still learn a little from an island won
  for (const p of army.prisoners ?? []) p.xp += PRISONER.battleXp; // 포로: the same few points after every fight, called in, left out or waiting alike
  if (res.won) for (const s of army.soldiers) if (!res.xp.has(s.id)) s.xp += Math.round(CAMPAIGN.benchXp * (owns(army, 'journal') ? 1.2 : 1) * drill * Math.max(0, 1 + (modsOf(army, s).xp ?? 0)));
  // First fall: a 50% chance to be wounded, otherwise no lasting effect; a wounded soldier who falls again dies.
  // A wound incurred in this battle cannot heal immediately; only earlier wounds are eligible.
  const injured: string[] = [], dead: UnitKind[] = [], deadNames: string[] = [];
  const faces: NonNullable<Report['faces']> = { dead: [], injured: [], recovered: [] };
  for (const s of [...army.soldiers, ...(army.prisoners ?? [])]) {
    if (!res.fallen.includes(s.id)) continue;
    if (s.hurt && !(army.perk === 'medics' && army.soldiers.includes(s) && army.rand() < PERK_FX.medicsSurvive)) { // 야전 의무대: now and then the twice-fallen pulls through, still hurt
      if (s.equipment) { const stock = army.equipmentInventory ??= {}; stock[s.equipment] = (stock[s.equipment] ?? 0) + 1; }
      const list = army.soldiers.includes(s) ? army.soldiers : army.prisoners!;
      list.splice(list.indexOf(s), 1);
      dead.push(s.kind);
      deadNames.push(soldierLabel(s)); faces.dead.push({ kind: s.kind, name: soldierLabel(s) });
      if (res.won && s.name) (army.fallenVeterans ??= []).push({ id: s.id, kind: s.kind, name: s.name, nickname: s.nickname, history: s.history && { ...s.history }, island: army.island });
    } else if (army.rand() < CAMPAIGN.woundChance * Math.max(0, 1 + (army.soldiers.includes(s) ? modsOf(army, s).wound ?? 0 : 0))) { // 질긴 목숨 · 불운
      s.hurt = true;
      const w = army.soldiers.includes(s) ? (s.wound = rollWound(army.seed, s.id, army.island)) : undefined; // which wound: its own dice
      if (res.won && s.history) s.history.wounds = (s.history.wounds ?? 0) + 1;
      injured.push(soldierLabel(s) + (w ? `(${WOUNDS[w].name})` : '')); faces.injured.push({ kind: s.kind, name: soldierLabel(s) });
    }
    // Otherwise the soldier returns to the roster unhurt.
  }
  for (const h of army.heroes) { // heroes can be wounded but are never permanently lost
    if (res.fallenHeroes.includes(h.id)) { if (!h.hurt && res.won && h.history) h.history.wounds = (h.history.wounds ?? 0) + 1; h.hurt = true; injured.push(h.name); faces.injured.push({ kind: h.kind, name: h.name, hero: true, look: h.look }); }
  }
  // Surviving wounded soldiers stay in the roster; permanent casualties have already been removed.
  const recovered: Report['recovered'] = { fought: [], reserve: [] };
  const recoveryAttempts: Report['recoveryAttempts'] = { fought: 0, reserve: 0 };
  const scarred: string[] = [], revealed: string[] = [];
  // 숨은 기질: a soldier's first fight shows what it is made of
  for (const s of army.soldiers) if (s.hidden && res.xp.has(s.id)) { (s.traits ??= []).push(s.hidden); revealed.push(`${soldierLabel(s)}: ${TRAITS[s.hidden].name}`); delete s.hidden; }
  const { named, nicknamed } = awardVeteranNames(army, res);
  if (res.won) {
    for (const unit of [...army.soldiers, ...(army.prisoners ?? []), ...army.heroes]) {
      if (!unit.hurt) continue;
      const hero = 'perks' in unit;
      const fell = hero ? res.fallenHeroes.includes(unit.id) : res.fallen.includes(unit.id);
      if (fell) continue; // new wounds and wounded heroes knocked down again never roll
      const fought = hero ? res.heroKills.has(unit.id) : res.xp.has(unit.id);
      const reserve = hero ? heroSquadOf(unit) === 0 : squadOf(unit) === 0;
      if (!fought && !reserve) continue;
      const group = fought ? 'fought' : 'reserve';
      recoveryAttempts[group]++;
      if (recoveryRoll(army, unit.id) < (fought ? CAMPAIGN.recoveryFought : CAMPAIGN.recoveryReserve) * (1 + (modsOf(army, unit).recover ?? 0))) {
        const scar = recoverUnit(unit, army);
        if (scar) scarred.push(`${soldierLabel(unit as Soldier)}: ${TRAITS[scar].name}`);
        recovered[group].push(hero ? unit.name : soldierLabel(unit));
        faces.recovered.push(hero ? { kind: unit.kind, name: unit.name, hero: true, look: unit.look } : { kind: unit.kind, name: soldierLabel(unit) });
      }
    }
  }
  // 숙련 ★: the end of a tier-3 line keeps learning
  const mastered: UnitKind[] = [];
  for (const s of army.soldiers) if (finalKind(s.kind) && !s.star && s.xp >= MASTERY.xp) { s.star = true; s.xp -= MASTERY.xp; mastered.push(s.kind); }
  // 공훈: the battle was already counted in each hero's history; name those who reached a new step
  const levelUps: Hero[] = army.heroes.filter((h) => meritBefore.has(h.id) && armyMerit(army, h) > meritBefore.get(h.id)!);
  const newHero = false; // heroes are hired in villages now; a boss pays a relic instead
  // 보스 전리품: the boss's own two spoils, one to choose (shown like an elite's spoils); none left, a relic as before
  const bossPick = res.won && boss ? bossRelics(realmOf(army.route)).filter((r) => !owns(army, r)) : [];
  if (bossPick.length) army.offer = bossPick;
  const bossRelic = res.won && boss && !bossPick.length ? draw(army, tierOf(army, RELIC_DROP.eliteTiersLate)) : null;
  if (bossRelic) take(army, bossRelic);
  // the prisoner joins if there is room (with none, it is set free and goes home)
  const recruitPool = availablePrisoners(army);
  const rescued = res.won && elite && hasRoom(army) ? recruitPool[Math.floor(army.rand() * recruitPool.length)] : null;
  if (rescued) addRecruit(army, rescued);
  // 2장: a goal won brings the local ruling house's retainer (with no room, it cannot join).
  // Past the chapter's goal the army grows again: count the extra room before granting the noble.
  const grown = res.won && !!goal && army.route.chapter >= 2, after = capsAt(army.route.chapter, GOAL.row + 1);
  const room = grown ? army.soldiers.length < armyCap(army) - capsOf(army).army + after.army : hasRoom(army);
  const realm = realmOf(army.route);
  const noble = res.won && goal && realm !== 'dead' ? (room ? ORIGINS[houseOf(realm)].recruit : 'full') : undefined;
  if (noble && noble !== 'full') addRecruit(army, noble);
  if (grown) fillMuster(army, after.muster);
  // spoils: an elite's to choose from, now and then one from a plain island
  let found: RelicId | null = null;
  let foundEquipment: EquipmentId | null = null;
  if (res.won && elite) army.offer = offer(army, RELIC_DROP.eliteOffer + (army.perk === 'dealer' ? PERK_FX.dealerSpoils : 0), army.route.row >= RELIC_DROP.lateRow ? RELIC_DROP.eliteTiersLate : RELIC_DROP.eliteTiers, true);
  else if (res.won && !boss && army.rand() < RELIC_DROP.battle + (goal === 'seal' ? GOAL.sealRelic : 0)) { found = draw(army, tierOf(army, RELIC_DROP.battleTiers)); if (found) take(army, found); }
  const equipmentReward = res.won ? rollEquipmentReward(army.rand, equipmentTierForRow(army.route.row), elite, boss) : null;
  if (equipmentReward) { foundEquipment = equipmentReward; const stock = army.equipmentInventory ??= {}; stock[foundEquipment] = (stock[foundEquipment] ?? 0) + 1; }
  // 포로 징집: each of the host felled has a small chance to join the 포로 부대, while there is room
  const captured: UnitKind[] = [];
  if (army.perk === 'prisoners' && res.won && res.felled?.length) {
    const cap = PRISONER.caps(army.route.chapter), list = army.prisoners ??= [];
    for (const f of res.felled) {
      if (list.length >= cap.army) break;
      if (army.rand() >= PRISONER.chance) continue;
      const going = list.filter((p) => (p.squad ?? 1) > 0).length;
      list.push({ id: army.nextId++, kind: f.kind, tier: f.tier, xp: 0, squad: going < cap.muster ? 1 : 0, joinedAt: army.island });
      captured.push(f.kind);
    }
  }
  if (res.won) army.island++;
  const bonus = !res.won || !goal ? null : goal === 'seal' ? '봉인 완료' : goal === 'hunt' ? `주술사 현상금 +${goalGold}금` : `성당 수호 +${goalGold}금 · 생존자 경험치 +${holdXp}`;
  return { gold, newHero, levelUps, bossRelic, survivors: survivors.length, rescued, found, foundEquipment, mastered, noble, grown, bonus, injured, recovered, recoveryAttempts, dead, deadNames, named, nicknamed, huts: res.won ? res.huts : undefined, ...(captured.length ? { captured } : {}), faces, scarred, revealed };
}


/** 개발자 모드: every soldier (and prisoner) always has the experience for its dearest next step, so any promotion can be tried. */
export function fillDeveloperXp(army: Army) {
  if (!army.developerMode) return;
  for (const s of army.soldiers) {
    const need = Math.max(0, ...(PROMOTIONS[s.kind] ?? []).map((to) => promoteCost(s.kind, to)));
    if (need > s.xp) s.xp = need;
  }
  for (const p of army.prisoners ?? []) {
    const need = Math.max(0, ...prisonerSteps(p).map((s) => s.cost));
    if (need > p.xp) p.xp = need;
  }
}
/** 개발자 모드 편성: one soldier of a kind straight into the army (no gold, no village), or the last of that kind taken out. */
export function developerAdd(army: Army, kind: UnitKind) {
  if (!army.developerMode) return;
  addRecruit(army, kind);
  fillDeveloperXp(army);
}
export function developerRemove(army: Army, kind: UnitKind): boolean {
  if (!army.developerMode) return false;
  const s = [...army.soldiers].reverse().find((x) => x.kind === kind);
  return !!s && dismissSoldier(army, s.id);
}

