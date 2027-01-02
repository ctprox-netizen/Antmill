// The player's army between battles: soldiers, heroes, promotions, hiring, who died.
import { doctrineOpen, relicOpen } from './unlocks.ts';
import { hasSkill } from './skills.ts';
import { activeDoctrines, doctrineCount, doctrineTier, isDoctrine, mendDoctrines, opposite, DOC_ROLL, rollDoctrineMul, stepsAt, weaponOf, DOCTRINES, DOCTRINE_LIST, type DoctrineId, roleOf, mauls } from './doctrine.ts';
import { BOSS_MEN, playKind, RETIRED_KINDS, BOSS_DOCTRINE, SQUAD_MAKE, SQUADS, RELIC_POOL, RETIRED_RELICS, REALMS, isFoeOrigin, foePeopleOf, type FoeOrigin, MEETING, MERCS, ROUTE, ASC, asc, nobleExtraAt, realmsForChapter, rewardMul, fightPay, PERK_FX, CAMP, CAMPAIGN, GOAL, HUTS, LOOT, HOUSES, NOBLE_COMPANY, type Formation, type EventId, HIRE, ORIGINS, PEOPLES, isHouse, houseOf, capsAt, PROMOTIONS, RELICS, bossRelics, RELIC_DROP, RELIC_LIST, UNITS, MASTERY, finalKind, nobleFinal, promoteCost, promoteXp, type GoalKind, type HeroKind, type Origin, type Realm, type Perk, type RelicFit, type RelicId, type RelicTier, type UnitKind, type RunPerk, PRISONER, FOE_TREES, foeLine, foeTierOf, TRAITS, WOUNDS, type TraitId, type WoundId } from './data.ts';
import { bornTraits, ensureTraits, rollScar, rollWound, slotKey, soldierMods, fixTraits } from './traits.ts';
const BOSS_KINDS_ALL = new Set<UnitKind>(Object.values(FOE_TREES).map((t) => t.boss));
import { rng } from './hex.ts';
import { HERO_FX, fx, heroLook, COMMON_HEROES, HERO_CHAPTER_UP, HERO_DEFS, HERO_OFFER, HERO_LOCAL, MERIT, heroCap, heroDef, heroHireCost } from './heroes.ts';
import { EQUIPMENT, EQUIPMENT_LIST, EQUIPMENT_ON_SALE, RETIRED_EQUIPMENT, GEAR_TIER, EQUIPMENT_RENAMED, equipmentTierForRow, gearFit, sellPrice, type EquipmentId, type EquipmentFit } from './equipment.ts';
import { finished, hardenRoute, makeRoute, realmOf, routePeoples, type HireSlot, type Place, type Route } from './route.ts';

export interface SoldierHistory { battles: number; kills: number; led?: number; /* 총대장: kills by the soldiers while this hero commanded */ survived: number; falls: number; bestIsland: number; wounds?: number; recoveries?: number; carried?: boolean; stops?: number; saves?: number; held?: number; clutch?: number } // 활약: charges stopped, comrades saved, battles it held the line, battles it came back from near death // carried: a legend's, begun from his record of every run before
export interface Soldier { id: number; kind: UnitKind; xp: number; cut?: number; /* 신병 훈련: its first promotion this much cheaper, till the next fight */  star?: boolean; form?: Formation; squad?: number; hurt?: boolean; wound?: WoundId; traits?: TraitId[]; scars?: TraitId[]; equipment?: EquipmentId; history?: SoldierHistory; name?: string; nickname?: string; joinedAt?: number; namedAt?: number; nicknamedAt?: number; promotionHistory?: UnitKind[]; tier?: number; legend?: string; priorHistory?: SoldierHistory; legendWins?: number } // legend: 전설의 용사, the key he is kept under on this device // history: 전투 이력; star: 숙련 ★; squad: 부대 1..SQUADS, 0 대기 (none: 1부대); hurt: 부상
export interface Hero { equipment?: EquipmentId; id: number; name: string; kind: HeroKind; level?: number; xp?: number; perks: Perk[]; form?: Formation; squad?: number; look?: number; hurt?: boolean; history?: SoldierHistory } // squad: 부대 1..SQUADS, 0 대기 (none: 1부대), as a soldier; look: HERO_LOOKS index (none: 0)
export interface FallenVeteran { id: number; kind: UnitKind; name: string; nickname?: string; history?: SoldierHistory; island: number }
export interface Army {
  retriesUsed?: number; // 재도전: fights taken back so far this run (absent in a run begun before it was counted)
  endAt3?: boolean; // 3장의 끝: true, the voyage ended there (the plain ending); false, on into 4장 (the true ending waits there)
  ch1Realm?: Realm; // 1장's foe once that map is left (the sea chart still marks it); older runs: the dead
  seenEvents?: EventId[]; // road meetings the maps of earlier chapters held: a later map does not deal them again
  level?: number; // 난이도 단계: 0 쉬움, 1 기본 (none: 1); 승천 단계는 그 위로
  storyFlags?: { id: string; row: number; chapter: number; done?: true }[]; // 이벤트의 뒷이야기: what a road meeting set going, paid out some steps later
  ally?: Origin; // 우호 부족 — chosen at the end of 1장 and 2장: the next chapter's one fixed people (no other favour)
  runHistory?: import('./runHistory.ts').RunHistory;
  developerMode?: true;
  fallenVeterans?: FallenVeteran[];
  legendsMet?: string[]; // 전설의 용사 already offered at an inn this run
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
  recentGear?: (EquipmentId | null)[]; // latest ordinary offers first, including skipped and gearless rounds
  loot?: Loot[]; // 일반 전투 전리품: a plain fight's three cards, one to take or none (kept in the save like the elite's)
  formation?: Partial<Record<UnitKind, Formation>>; // 진형 by kind: only in 0.70–0.71 saves (each soldier and hero now holds its own)
  peoples?: Origin[]; // 이번 원정의 다섯 세력 (적 세력 플레이어블 포함); none: the five islanders
  heroSquads?: boolean; // heroes are formed like soldiers (0.139): in older saves a hero's squad 0 meant 'apart, but fighting'
  commander?: number; // 총대장: the hero chosen (his id); see commanderOf
  perk?: RunPerk; // 특전 chosen at the start of this run
  devDocTier?: Partial<Record<DoctrineId, number>>; // 개발자 패널: a doctrine's step fixed by hand
  completedDoctrines?: DoctrineId[]; // first activations this expedition
  doctrines?: DoctrineId[]; // 교리: the ways of war held, one taken from each boss's spoils at most
  docOffer?: DoctrineId[]; // the boss's doctrines beside its relics: one new to the run (added) or one known (awakened), until one is taken
  bossGift?: { grant?: boolean; men?: { kind: UnitKind; n: number } }; // the boss's other spoils: 특별 승급 (one soldier a tier up), or men of its host who join
  docSet?: DoctrineId[]; // the doctrines this run knows: none at the start, one from each chapter's goal, more from its bosses. The opposite of each never comes up
  docSwap?: { awake: number; add: number }; // a run saved under the doctrines of old: new ones found for it once, as many as it had
  docRerolls?: number; // 교리 리롤: doctrine offers redrawn this run (DOC_IGNITE.rerolls at most)
  docFlipUsed?: boolean; // 반대 교리 교체: the once-a-run swap to a held doctrine's opposite is spent
  docIgniteDry?: number; // 점화 천장: past runs in a row with no ignition, seeded from the device record at the run's start
  docIgnitedRun?: boolean; // 점화: an ignition fired this run (the dry count resets when the run is archived)
  docIgniteCounted?: boolean; // the dry count was already settled for this run
  docIgnited?: DoctrineId; // the doctrine just ignited, for the toast; cleared once told
  docRolls?: Partial<Record<DoctrineId, number>>; // 수치 굴림: each taken doctrine's rolled strength (0.85 약함 · 1 보통 · 1.2 강함); absent: 1 (옛 저장)
  docRolled?: { id: DoctrineId; mul: number }; // the roll just made, for the toast; cleared once told
  docSkipLast?: { kind: 'gold' | 'xp'; n: number }; // 교리 없이 가기: the same plain reward taken in a row, for its diminishing steps
  contract?: UnitKind[]; // 계약 용병단: the company hired for the next plain fight
  guideNamed?: boolean; guideWounded?: boolean; // 입문: the run's first name and first wound have come (each once, sure to)
  pool?: number; // 해금: how many chapter bosses have opened the relics and doctrines it can be offered (unlocks.ts); none: all of them
  guide?: GuideStep[]; // 입문 해금 (0단계): the systems opened so far this run; absent, every system is open
  prisoners?: Soldier[]; // 옛 저장의 포로 부대 (0.312.0 이전): fixEquipment moves them into soldiers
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
  const pool = (Object.keys(UNITS) as UnitKind[]).filter((k) => (UNITS[k].tier ?? 0) >= 2 && UNITS[k].origin && !RETIRED_KINDS.has(k) && !isFoeOrigin(UNITS[k].origin) && !(isHouse(UNITS[k].origin) && UNITS[k].tier === 4));
  const kinds = Array.from({ length: 5 + Math.floor(r() * 4) }, () => pool[Math.floor(r() * pool.length)]);
  const army = newArmy(COMMON_HEROES[Math.floor(r() * COMMON_HEROES.length)].id, kinds, seed, undefined, undefined, 'dead'); // 모의전투는 언제나 망자와
  for (const h of army.heroes) h.history = { battles: 12, kills: 90, survived: 12, falls: 0, bestIsland: 9 }; // a seasoned hero: both merits
  for (const s of army.soldiers) if (finalKind(s.kind) && r() < 0.5) s.star = true;
  return army;
}

/** A run starts with soldiers of these kinds (e.g. from rollStart). */
/** The run's five peoples: whom the chapters draw their three from, and the reputations that count. */
export const peoplesOf = (army: Pick<Army, 'peoples'>): Origin[] => army.peoples?.length ? army.peoples : PEOPLES;
export function newArmy(heroId: number | null, kinds: UnitKind[], seed: number, face?: HeroFace, peoples?: Origin[], realm?: Realm): Army {
  const army: Army = {
    heroes: [], soldiers: [],
    retriesUsed: 0, gold: CAMPAIGN.startGold, island: 1, route: makeRoute(seed, 1, realm, undefined, undefined, [], peoples ?? PEOPLES), ...(peoples ? { peoples } : {}), seed, nextId: 100, rand: rng(seed), relics: [], equipmentInventory: {}, heroSquads: true,
  };
  if (heroId !== null) joinHero(army, heroId, face ?? offeredFace(army, heroId)); // null: the run begins without one (startHeroes)
  for (const k of kinds) addRecruit(army, k);
  for (const x of army.soldiers) x.traits = []; // 첫 병사들은 기질 없이 평범하게 시작
  return army;
}

/** 재도전: how many fights this run may still take back; no end to them below 승천 6단계. */
export const retriesLeft = (army: Pick<Army, 'level' | 'developerMode' | 'retriesUsed'>) =>
  army.developerMode || !asc(army.level, ASC.retryFrom) ? Infinity : Math.max(0, ASC.retries - (army.retriesUsed ?? 0));
/** Take one fight back (lost, begun again, or left): counted at every level, refused once a limited run has none left. */
export function spendRetry(army: Army): boolean {
  if (retriesLeft(army) <= 0) return false;
  army.retriesUsed = (army.retriesUsed ?? 0) + 1;
  return true;
}

/** 첫 장수: the three who ask to lead once the first fight is won, drawn by the run. */
export function startHeroes(seed: number): number[] {
  const r = rng(seed * 29 + 11), pool = COMMON_HEROES.map((d) => d.id), out: number[] = [];
  while (out.length < 3 && pool.length) out.push(...pool.splice(Math.floor(r() * pool.length), 1));
  return out;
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
/** 공훈's kills: the hero's own, and a share of those of the army it commanded (총대장). */
export const meritKills = (h: Hero) => (h.history?.kills ?? 0) + Math.floor((h.history?.led ?? 0) * MERIT.ledShare);
export function meritOf(h: Hero, seal = false, command = false): 0 | 1 | 2 {
  const m = (seal ? MERIT.sealMul : 1) * (command ? PERK_FX.commandMerit : 1), b = (h.history?.battles ?? 0) * m, k = meritKills(h) * m;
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
  // a hero stays at one inn of a row: the villages beside this one (already looked at, or before it in the row) keep theirs
  const row = army.route.rows[at.row] ?? [];
  const elsewhere = new Set(row.flatMap((pl, c) => (pl === village || pl.type !== 'village' ? [] : pl.heroes ?? (c < at.col ? heroOffer(army, pl) : []))));
  const free = HERO_DEFS.filter((d) => !army.heroes.some((h) => h.id === d.id) && !elsewhere.has(d.id));
  const common = free.filter((d) => d.region === null).map((d) => d.id), local = free.filter((d) => d.region === realm).map((d) => d.id);
  const picked: number[] = [];
  // each one staying: the realm's own at HERO_LOCAL odds, else a common hero (whichever side has none left, the other)
  while (picked.length < n && (common.length || local.length)) {
    const pool = local.length && (!common.length || r() < HERO_LOCAL) ? local : common;
    picked.push(...pool.splice(Math.floor(r() * pool.length), 1));
  }
  village.heroes = picked;
  return picked;
}
/** Where a place stands on the route (its row and column), or the army's own spot if it is not found. */
export function placeAt(army: Army, place: Place) {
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
/** What a promotion takes of this soldier: its kind's price, less 신병 훈련's cut while it lasts. */
export const costOf = (s: Pick<Soldier, 'kind' | 'cut'>, to: UnitKind) => Math.round(promoteCost(s.kind, to) * (1 - (s.cut ?? 0)));
export const promotions = (s: Soldier) => (PROMOTIONS[s.kind] ?? []).filter((to) => s.xp >= costOf(s, to));
/** How far a soldier is from what comes next: a promotion, or the 숙련 ★ at the end of a tier-3 line. */
export const nextXp = (s: Soldier) => {
  if (finalKind(s.kind) || nobleFinal(s.kind)) return s.star ? 0 : MASTERY.xp;
  const next = PROMOTIONS[s.kind] ?? [];
  return next.length ? Math.min(...next.map((to) => costOf(s, to))) : 0;
};
export interface TrainingSummary { count: number; each: number; ready: number; stars: number }
export const xpText = (n: number) => String(Math.floor(n * 100 + 1e-8) / 100);
export const trainingText = (t: TrainingSummary) =>
  [`${t.count}명 · 각 경험치 +${xpText(t.each)}`, t.ready && `승급 가능 ${t.ready}명`, t.stars && `숙련 ★ ${t.stars}명`].filter(Boolean).join(' · ');

/** Use the same calculation for the preview and award. Only the display truncates fractions. */
export function planTraining(army: Army, mode: 'reserve' | 'camp' | 'skip', fought?: ReadonlyMap<number, number>, pool = 0) {
  const reserve = mode === 'reserve';
  const trainees = army.soldiers.filter(s => (!reserve || (squadOf(s) === 0 && !fought?.has(s.id))) && nextXp(s) > 0);
  const count = trainees.length;
  const each = !count ? 0 : reserve ? Math.min(CAMPAIGN.reserveLimit, CAMPAIGN.reserveTraining / count) : (mode === 'skip' ? pool : CAMP.groupTraining) / count;
  const summary: TrainingSummary = { count, each, ready: 0, stars: 0 };
  const awards = trainees.map(s => {
    const sum = s.xp + each;
    // Repeated thirds and sevenths must reach an integer threshold on the correct win.
    const xp = Math.abs(sum - Math.round(sum)) < 1e-9 ? Math.round(sum) : sum;
    const star = (finalKind(s.kind) || nobleFinal(s.kind)) && xp >= MASTERY.xp;
    if (star) summary.stars++;
    else if (s.xp < nextXp(s) && xp >= nextXp(s)) summary.ready++;
    return { s, xp, star };
  });
  return { summary, awards };
}

export function applyTraining(plan: ReturnType<typeof planTraining>, mastered: UnitKind[] = []) {
  for (const { s, xp, star } of plan.awards) {
    s.xp = xp;
    if (star) { s.star = true; s.xp -= MASTERY.xp; mastered.push(s.kind); }
  }
  return plan.summary;
}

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

/** 부대: soldiers are formed into this many squads before a fight (data.ts), all open throughout the run. */
export { SQUADS };
export const squadOf = (s: Soldier) => s.squad ?? 1;
/** Move a soldier on to the next squad (1→2→…→대기→1). */
export function nextSquad(s: Soldier, open = SQUADS) { s.squad = (squadOf(s) + 1) % (open + 1); }
/** A squad no longer open (an old save): its soldiers and heroes go to the last open one. */
export function fitSquads(army: Army) {
  const open = SQUADS;
  for (const x of [...army.soldiers, ...army.heroes]) if ((x.squad ?? 1) > open) x.squad = open;
}
/** 출전: soldiers not waiting at camp. */
export const mustered = (army: Army) => army.soldiers.filter((s) => squadOf(s) > 0);
/** A hero stands apart (0) or in a squad: 따로→1→2→3→따로. */
export function nextHeroSquad(h: Hero, open = SQUADS) { h.squad = (heroSquadOf(h) + 1) % (open + 1); }
/** A hero's 부대, as a soldier's: 0 waits at camp. */
export const heroSquadOf = (h: Hero) => h.squad ?? 1;
/** 총대장: the hero chosen, if he is going; else the first one going (none when every hero rests). */
export const commanderOf = (army: Army): Hero | undefined => { const going = army.heroes.filter((h) => heroSquadOf(h) > 0); return going.find((h) => h.id === army.commander) ?? going[0]; };

export function addRecruit(army: Army, kind: UnitKind, born?: { traits?: TraitId[] }) {
  const s: Soldier = { id: army.nextId++, kind, xp: 0, joinedAt: army.island, ...(mustered(army).length >= capsOf(army).muster ? { squad: 0 } : {}) }; // a full muster: it waits at camp
  if (born?.traits) s.traits = [...born.traits]; // the 기질 the hiring board showed
  else ensureTraits(army.seed, s);
  army.soldiers.push(s);
  return s;
}
/** 전설의 용사 hired at an inn: his own soldier (name, 기질, scars), at his line's first rung. */
export function hireLegend(army: Army, village: Place, l: import('./legends.ts').Legend, cost: number, make: (army: Army, l: import('./legends.ts').Legend) => Soldier): boolean {
  if (village.legendHired || !hasRoom(army) || army.gold < cost) return false;
  army.gold -= cost;
  const s = make(army, l);
  if (mustered(army).length >= capsOf(army).muster) s.squad = 0;
  army.soldiers.push(s);
  village.legendHired = true;
  return true;
}
/** Every soldier with its 기질 (old saves; those who joined by a road event or a rescue get theirs here). */
export function giveTraits(army: Army) { for (const s of army.soldiers) ensureTraits(army.seed, s); }

/** Hire one recruit from a village, if it has any left and the army has gold and room. */
export const hireCost = (army: Army) =>
  Math.round((CAMPAIGN.hireCost + Math.max(0, army.route.row) * CAMPAIGN.hirePerRow + Math.max(0, army.route.chapter - 1) * CAMPAIGN.hirePerChapter) * (asc(army.level, 3) ? ASC.hireMul : 1)) - (owns(army, 'levy') ? RELIC_DROP.levyOff : 0);
export const canHire = (army: Army, village: Place) =>
  village.type === 'village' && village.stock > 0 && army.gold >= hireCost(army) && hasRoom(army);
export function hire(army: Army, village: Place): boolean {
  if (!canHire(army, village)) return false;
  army.gold -= hireCost(army);
  village.stock--;
  addRecruit(army, ORIGINS[village.origin!].recruit);
  return true;
}

// ---------- a village's hiring board ----------
/** The board of a village, made when first looked at and kept with the place:
 *  a row for each people, its own people offering the most, now and then a 2티어 further along the route. */
/** The saved board can be opened unchanged even after the available cultures change. */
export function hirePeoples(army: Army, village: Place): Origin[] {
  const selected = [...routePeoples(army.route)];
  if (village.origin && peoplesOf(army).includes(village.origin) && !selected.includes(village.origin)) selected[2] = village.origin;
  return selected;
}
/** 입문 해금 (0단계): a first run, or one asked to again, opens the game's systems one by one along the route; every other run has them all. */
export type GuideStep = 'hire' | 'delegate' | 'relic' | 'gear' | 'formation' | 'doctrine' | 'house' | 'perk';
export const GUIDE_STEPS: GuideStep[] = ['hire', 'delegate', 'relic', 'gear', 'formation', 'doctrine', 'house', 'perk'];
/** 입문 해금: 위임 opens at this place of 1장 (its third), once two fights have been fought by hand. */
export const GUIDE_DELEGATE_ROW = 2;
export const guideOpen = (army: Pick<Army, 'guide'>, step: GuideStep) => !army.guide || army.guide.includes(step);
/** The steps now due (in order, not yet opened): where the army stands, and whether it has just walked into a village. */
export function guideDue(army: Army, inVillage = false): GuideStep[] {
  if (!army.guide) return [];
  const ch = army.route.chapter, row = army.route.row;
  const due: Record<GuideStep, boolean> = {
    hire: inVillage || ch > 1,
    delegate: ch > 1 || row >= GUIDE_DELEGATE_ROW, // two fights done by hand first
    relic: army.relics.length > 0 || !!army.offer?.length || ch > 1, // the first elite's spoils (or any relic found first)
    gear: inVillage && (ch > 1 || row >= GUIDE_DELEGATE_ROW), // told in a village (not the first step's), never on the road
    formation: ch > 1 || row >= GOAL.row,
    doctrine: !!army.docOffer?.length || !!army.loot?.some((l) => 'doctrine' in l) || ch > 1, // the first goal's spoils
    house: ch >= 2,
    perk: ch >= 3,
  };
  return GUIDE_STEPS.filter((x) => due[x] && !army.guide!.includes(x));
}
export function hireBoard(army: Army, village: Place): (HireSlot | null)[][] {
  if (village.slots) return traitBoard(army, village.slots, village);
  // the men are settled by the run and the place, not by when it is looked at: the map tells them before the army arrives
  const spot = placeAt(army, village);
  const dice = { rand: rng(army.seed * 61 + army.route.chapter * 1213 + spot.row * 37 + spot.col * 11 + 17) };
  const peoples = hirePeoples(army, village);
  const share = HIRE.tierShare[Math.min(2, Math.max(1, army.route.chapter))];
  // the village's own stock, not the purse's: a few soldiers shared out unevenly, a people may offer none
  const total = HIRE.stockMin + Math.floor(dice.rand() * (HIRE.stockMax - HIRE.stockMin + 1));
  const weight = peoples.map(() => dice.rand() ** 2 + 0.02);
  const count = peoples.map(() => 0);
  for (let k = 0; k < total; k++) {
    const room = peoples.map((_, i) => (count[i] < HIRE.cols ? weight[i] : 0));
    let x = dice.rand() * room.reduce((a, b) => a + b, 0), i = 0;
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
    const kinds = Array.from({ length: count[pi] }, () => climb(dice, ORIGINS[o].recruit, pick(dice, share)))
      .sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1));
    if (pi === home) keepSpecialist(kinds, o, dice);
    return Array.from({ length: HIRE.cols }, (_, c) => (c < kinds.length ? { origin: o, kind: kinds[c] } : null));
  });
  // 2장: a dedicated row for the local ruling house; each realm supplies its own noble household.
  const realm = realmOf(army.route);
  if (guideOpen(army, 'house')) {
    // now and then the retainers in the row are another house of this 장 (외지) instead of the local one: the same count and the same odds of a 3티어
    let house = houseOf(realm);
    if (army.route.chapter === 4) {
      // The coalition villages host different houses. A saved empty row still
      // belongs to its recorded house (the western house for old local rows).
      const used = new Set(army.route.rows.flat()
        .filter(p => p !== village && p.type === 'village' && p.slots?.[peoples.length])
        .map(p => p.foreignHouse ?? houseOf(realm)));
      const remaining = HOUSES.filter(o => !used.has(o));
      const pool = remaining.length ? remaining : HOUSES;
      house = pool[Math.floor(dice.rand() * pool.length)];
    } else if (realmsForChapter(army.route.chapter).includes(realm) && dice.rand() < HIRE.foreignNobleChance) { // 같은 장의 다른 귀한 손님 (1장: 망자·도적단·해적단 가문끼리)
      const foreign = realmsForChapter(army.route.chapter).map(houseOf).filter(o => o !== house);
      if (foreign.length) house = foreign[Math.floor(dice.rand() * foreign.length)];
    }
    const n = HIRE.nobleMin + pick(dice, HIRE.nobleCount);
    const kinds = Array.from({ length: n }, () => climb(dice, ORIGINS[house].recruit, dice.rand() < HIRE.nobleUp ? 1 : 0)).sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1));
    village.slots.push(Array.from({ length: HIRE.cols }, (_, c) => (c < n ? { origin: house, kind: kinds[c] } : null)));
    if (house !== houseOf(realm)) village.foreignHouse = house; // even an empty row still says whose it is
  }
  village.stock = village.slots.flat().filter(Boolean).length; // what is left to hire, as the map tells it
  return traitBoard(army, village.slots, village);
}
/** Each would-be soldier on a board its 기질 (fixed by the run and the cell: looking again shows the same men). */
function traitBoard(army: Army, slots: (HireSlot | null)[][], village: Place) {
  const at = placeAt(army, village); // the village's own place, not where the army stands: two villages never share their men
  slots.forEach((row, ri) => row.forEach((slot, ci) => {
    if (!slot || slot.traits) return;
    slot.traits = bornTraits(slotKey(army.seed, at.row + army.route.chapter * 40 + at.col * 1000, ri, ci, slot.kind)).traits;
  }));
  return slots;
}
type Dice = Pick<Army, 'rand'>;
/** 전문 병종: a people's 2티어 (or higher) kinds whose line runs on to 4티어 — its own trade, as the tree rules have it (UNIT_BALANCE_RULES). */
export const isSpecialist = (k: UnitKind) => (UNITS[k].tier ?? 1) >= 2 && reachOf([k]).some((x) => (UNITS[x].tier ?? 1) >= 4);
/** A village always has one of its own people's specialists among its cells: a recruit gives up his place, the count stays. */
function keepSpecialist(kinds: UnitKind[], o: Origin, dice: Dice) {
  if (!kinds.length || kinds.some(isSpecialist)) return;
  const trades = (PROMOTIONS[ORIGINS[o].recruit] ?? []).filter(isSpecialist);
  if (!trades.length) return;
  kinds[0] = trades[Math.floor(dice.rand() * trades.length)];
  kinds.sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1));
}
/** An index drawn by these shares. */
const pick = (dice: Dice, shares: number[]) => { let x = dice.rand() * shares.reduce((a, b) => a + b, 0), i = 0; while (i < shares.length - 1 && (x -= shares[i]) > 0) i++; return i; };
/** A kind this many promotions up from a root, each step a random branch (stopping where the line ends). */
function climb(dice: Dice, k: UnitKind, steps: number): UnitKind {
  for (let i = 0; i < steps; i++) { const up = PROMOTIONS[k]; if (!up?.length) break; k = up[Math.floor(dice.rand() * up.length)]; }
  return k;
}
/** What one cell costs: a recruit as ever, a 2티어 more, a 3티어 more again; a house's retainer dearer still. */
export const slotCost = (army: Army, slot: HireSlot) => {
  const t = UNITS[slot.kind].tier ?? 1, base = isHouse(slot.origin) ? 2 : 1; // a house's root is its 2티어
  return hireCost(army) + (t > 1 ? HIRE.veteranExtra : 0) + (t > base && t >= 3 ? HIRE.eliteExtra : 0) + (isHouse(slot.origin) ? nobleExtraAt(army.route.chapter) : 0);
};
/** Why a cell cannot be hired now, or '' if it can. */
export function slotBlock(army: Army, slot: HireSlot): string {
  if (slot.sold) return '매진';
  if (!hasRoom(army)) return '부대 정원이 가득 찼다';
  if (army.gold < slotCost(army, slot)) return '금화가 모자란다';
  return '';
}
/** Hire the soldier of one cell: it is sold, and the army pays. */
export function hireSlot(army: Army, village: Place, row: number, col: number): boolean {
  const slot = hireBoard(army, village)[row]?.[col];
  if (!slot || slotBlock(army, slot)) return false;
  army.gold -= slotCost(army, slot);
  slot.sold = true;
  village.stock = Math.max(0, village.stock - 1);
  addRecruit(army, slot.kind, slot);
  return true;
}

/** How many of this people serve in the army: who the coalition (4장) and the next road's peoples lean to. */
export const menOf = (army: Army, o: Origin) => army.soldiers.filter((s) => UNITS[s.kind].origin === o).length;

/** A camp: drill (every soldier learns some) or forage (gold). Once per camp. Returns what happened, for the screen. */
/** The camp's rest: each wounded soldier or hero recovers at the camp's chance (times mult); the names of those who did. */
export function campHeal(army: Army, mult = 1): string[] {
  const out: string[] = [], heal = (hasOp(army, 'medics') ? PERK_FX.medicsHeal : CAMP.healChance) * mult * campMul(army);
  for (const unit of [...army.soldiers, ...army.heroes]) {
    if (!unit.hurt || army.rand() >= heal * (1 + (modsOf(army, unit).recover ?? 0))) continue;
    recoverUnit(unit, army); out.push('perks' in unit ? unit.name : soldierLabel(unit));
  }
  return out;
}
export const campMul = (army: Pick<Army, 'level'>) => (asc(army.level, 7) ? ASC.campMul : 1); // 거친 보급
export const campHealPct = (army: Army, mult = 1) => Math.round(Math.min(1, (hasOp(army, 'medics') ? PERK_FX.medicsHeal : CAMP.healChance) * mult * campMul(army)) * 100);
/** 집중 훈련: the soldier nearest his next promotion (who has one), brought up to it at once; none, and nobody is drilled. */
export function drillPick(army: Army): Soldier | null {
  let best: Soldier | null = null, bestR = -1;
  for (const s of army.soldiers) {
    if (!PROMOTIONS[s.kind]?.length) continue;
    const need = promoteXp(s.kind); if (!need || s.xp >= need) continue;
    const r = s.xp / need + (UNITS[s.kind].tier ?? 1) * 0.01; // the nearer first, the higher step on a tie
    if (r > bestR) { best = s; bestR = r; }
  }
  return best;
}
/** 간호: the wounded one tended to the end, a hero before a soldier and the higher step first. */
export function nursePick(army: Army): Soldier | Hero | null {
  const hurt = [...army.heroes.filter((h) => h.hurt), ...army.soldiers.filter((s) => s.hurt).sort((x, y) => (UNITS[y.kind].tier ?? 1) - (UNITS[x.kind].tier ?? 1) || y.xp - x.xp)];
  return hurt[0] ?? null;
}
/** A camp: 집중 훈련 (one soldier made ready to promote), 보급 (gold) or 간호 (one wounded healed for sure). Once per camp; whatever
 *  is chosen, each wounded one still has the camp's chance to mend (전원 소량 회복). Returns what happened, for the screen. */
export function makeCamp(army: Army, place: Place, choice: 0 | 1 | 2, healed?: { recovered: string[]; still: string[] }): string {
  if (place.type !== 'camp' || place.stock <= 0) throw new Error('no camp');
  place.stock = 0;
  const more = (owns(army, 'marchMap') ? 1.5 : 1) * campMul(army);
  const gold = Math.round(CAMP.forageGold * more * rewardMul(army.route.chapter));
  const recovered: string[] = [];
  let lead = '';
  if (choice === 0) {
    const s = drillPick(army);
    if (s) { s.xp = Math.max(s.xp, promoteXp(s.kind)); lead = `${soldierLabel(s)} 집중 훈련 · 승급 준비 완료`; } else lead = '훈련할 병사가 없음';
  } else if (choice === 2) {
    const u = nursePick(army);
    if (u) { recoverUnit(u, army); const n = 'perks' in u ? u.name : soldierLabel(u); recovered.push(n); lead = `${n} 간호 · 완치`; } else lead = '간호할 부상자가 없음';
  } else { army.gold += gold; lead = `금 +${gold}`; }
  // Rest at camp: each wounded soldier or hero has an independent chance to recover.
  const heal = (hasOp(army, 'medics') ? PERK_FX.medicsHeal : CAMP.healChance) * campMul(army); // 야전 의무대
  const rested: string[] = [];
  for (const unit of [...army.soldiers, ...army.heroes]) {
    if (!unit.hurt || army.rand() >= heal * (1 + (modsOf(army, unit).recover ?? 0))) continue;
    recoverUnit(unit, army);
    rested.push('perks' in unit ? unit.name : soldierLabel(unit));
  }
  recovered.push(...rested);
  if (healed) { healed.recovered.push(...recovered); healed.still.push(...[...army.soldiers, ...army.heroes].filter((u) => u.hurt).map((u) => ('perks' in u ? u.name : soldierLabel(u)))); }
  return lead + (rested.length ? ` · 회복(${Math.round(heal * 100)}%): ${rested.join(', ')}` : ' · 휴식으로 회복된 부상자 없음');
}

/** What a meeting on the road asks for its men (its first choice): its own price, and each later chapter's hiring surcharge on top. */
export const EVENT_HIRE: Partial<Record<EventId, number>> = { refugees: 30, burnt: 30, whalers: 40, whiteDeserters: 50, greyKnights: 45, oakRangers: 45, beaconKeepers: 45, lionKnights: 50, wolfNomads: 50 };
export const eventHirePrice = (army: Army, event: EventId) =>
  (EVENT_HIRE[event] ?? 0) + Math.max(0, army.route.chapter - 1) * CAMPAIGN.hirePerChapter;
/** Why the choice is unavailable; the UI and commit guard share the same rules. */
export const eventChoiceBlock = (army: Army, place: Place, choice: 0 | 1 | 2): string | null => {
  if (place.type !== 'event' || place.stock <= 0) return '이미 종료된 사건';
  const event = place.event;
  if (event === 'nobleCompany') {
    if (choice === 2) return null;
    const [n, gold] = choice === 0 ? [NOBLE_COMPANY.bulk, NOBLE_COMPANY.bulkCost] : [NOBLE_COMPANY.partial, NOBLE_COMPANY.partialCost];
    if (army.route.chapter < 2 || army.route.chapter > 3 || realmOf(army.route) === 'dead') return '현재 지역에서 영입 불가';
    const reasons: string[] = [];
    if (army.gold < gold) reasons.push('금화 부족');
    if (army.soldiers.length + n > armyCap(army)) reasons.push('정원 부족');
    return reasons.join(' · ') || null;
  }
  if (choice === 2) return '선택지 없음';
  if (choice === 0 && event && EVENT_HIRE[event] !== undefined) {
    const reasons: string[] = [];
    if (army.gold < eventHirePrice(army, event)) reasons.push('금화 부족');
    if (!hasRoom(army)) reasons.push('정원 부족');
    return reasons.join(' · ') || null;
  }
  if (choice === 0 && event === 'lionLevy' && !hasRoom(army)) return '정원 부족';
  if (choice === 0 && (event === 'trader' || event === 'royalSpy') && army.gold < 60) return '금화 부족';
  if (event === 'merchant') {
    const item = wares(army, place)[choice];
    if (!item) return '상품 없음';
    if (army.gold < priceFor(army, item)) return '금화 부족';
  }
  return null;
};
export const canChoose = (army: Army, place: Place, choice: 0 | 1 | 2): boolean => eventChoiceBlock(army, place, choice) === null;

/** A meeting's gold as it pays: the chapter's share (rewardMul), more the further along the road (MEETING.goldPerRow), 순례자의 조가비 on top. */
export const meetGold = (army: Army, n: number) => Math.round(n * rewardMul(army.route.chapter) * (1 + MEETING.goldPerRow * Math.max(0, army.route.row)) * (owns(army, 'shell') ? 1.3 : 1));
/** A meeting's written '금 +n' as it pays (meetGold). */
export const meetGoldText = (army: Army, t: string) => t.replace(/금 \+(\d+)/g, (_, n) => `금 +${meetGold(army, Number(n))}`);
/** A meeting's written 'XP +n' as it pays (MEETING.xp): the texts keep their old numbers, the screen shows the real ones. */
export const meetXpText = (t: string) => t.replace(/경험치 \+(\d+)/g, (_, n) => `경험치 +${Math.round(Number(n) * MEETING.xp)}`);
/** A meeting done: up to MEETING.heal of the hurt rest and are well again (heroes first, then the most seasoned); how many. */
export function restAtMeeting(army: Army, before?: Set<number>): number { // before: who was hurt as the meeting began (a wound taken in it stays: its risk is real)
  const was = (u: { id: number; hurt?: unknown }) => u.hurt && (!before || before.has(u.id));
  const hurt = [...army.heroes.filter(was), ...army.soldiers.filter(was).sort((a, b) => b.xp - a.xp)].slice(0, MEETING.heal);
  for (const s of hurt) recoverUnit(s, army);
  return hurt.length;
}
/** A meeting on the road: one of its two choices, once. Returns what happened, for the screen. */
export function meet(army: Army, place: Place, choice: 0 | 1 | 2): string {
  const before = new Set([...army.soldiers, ...army.heroes].filter((u) => u.hurt).map((u) => u.id));
  const said = meetOnce(army, place, choice), n = restAtMeeting(army, before);
  return n ? `${said} · 휴식: 부상자 ${n}명 회복` : said;
}
function meetOnce(army: Army, place: Place, choice: 0 | 1 | 2): string {
  if (!canChoose(army, place, choice)) throw new Error('cannot choose that');
  place.stock = 0;
  if (place.event === 'nobleCompany') {
    if (choice === 2) return '정예병들을 돌려보냈다';
    const [n, gold] = choice === 0 ? [NOBLE_COMPANY.bulk, NOBLE_COMPANY.bulkCost] : [NOBLE_COMPANY.partial, NOBLE_COMPANY.partialCost];
    const house = houseOf(realmOf(army.route)), kind = ORIGINS[house].recruit;
    army.gold -= gold;
    for (let i = 0; i < n; i++) addRecruit(army, kind);
    return `${UNITS[kind].name} ${n}명 영입 · 금 -${gold}`;
  }
  if (choice === 2) throw new Error('cannot choose that');
  const g = (n: number) => { const v = meetGold(army, n); army.gold += v; return `금 +${v}`; }; // 순례자의 조가비: a little more from every meeting
  const x = (n: number) => Math.round(n * MEETING.xp * (owns(army, 'shell') ? 1.3 : 1));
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
    case 'greyKnights': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += x(12); return `병사 모두 경험치 +${x(12)}`; }
      army.gold -= eventHirePrice(army, 'greyKnights');
      addRecruit(army, 'greyRetainer');
      return '회색 탑 종사 영입';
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
    default: return g(20); // 새 이벤트는 이야기로만 진행된다: 옛 방식으로 불렸을 때의 안전한 기본값
  }
}

/** One soldier who is still whole is hurt (a hurt one who falls is lost: so nobody already hurt is picked). */
export function injure(army: Army): string {
  const whole = army.soldiers.filter((s) => !s.hurt);
  if (!whole.length) return '다친 이 없음';
  const s = whole[Math.floor(army.rand() * whole.length)];
  return woundSoldier(army, s);
}
export function woundSoldier(army: Army, s: Soldier): string {
  s.hurt = true; s.wound = rollWound(army.seed, s.id, army.island, 1);
  return `${UNITS[s.kind].name} 1명 ${WOUNDS[s.wound].name}`;
}
/** Keep the individual recovery record consistent for every healing source. */
export function recoverUnit(unit: Soldier | Hero, army?: Army): TraitId | null {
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
export function heal(army: Army): number {
  const hurt = [...army.soldiers, ...army.heroes].filter((s) => s.hurt);
  for (const s of hurt) recoverUnit(s, army);
  return hurt.length;
}

// ---------- relics ----------
export const owns = (army: Army, r: RelicId) => army.relics.includes(r);
export const price = (r: RelicId) => RELIC_DROP.price[RELICS[r].tier];
/** What the merchant asks of this army: 전쟁 상인 연줄 pays less. */
export const priceFor = (army: Army, r: RelicId) => Math.round(price(r) * (hasOp(army, 'dealer') ? PERK_FX.dealerPrice : 1));

/** Draw a tier by its odds. */
function tierOf(army: Army, odds: number[]): RelicTier {
  const x = army.rand();
  return x < odds[0] ? 1 : x < odds[0] + odds[1] ? 2 : 3;
}

/** A relic of that tier the army has not got (and is not in `not`); a nearby tier if that one has run out; null if none are left. */
function draw(army: Army, tier: RelicTier, not: RelicId[] = []): RelicId | null {
  for (const t of [tier, tier - 1, tier + 1, tier - 2, tier + 2]) {
    const pool = RELIC_POOL.filter((r) => relicOpen(r, army.pool) && RELICS[r].tier === t && !owns(army, r) && !not.includes(r));
    if (pool.length) return pool[Math.floor(army.rand() * pool.length)];
  }
  return null;
}

/** Does this relic suit the army's soldiers? (a fit of null suits nobody in particular) */
export function fits(army: Army, r: RelicId): boolean {
  const n = (f: (k: UnitKind) => boolean) => army.soldiers.filter((s) => f(s.kind)).length;
  const fit: RelicFit = RELICS[r].fit;
  switch (fit) {
    case 'melee': return n((k) => !UNITS[k].ranged || UNITS[k].ammo !== undefined) >= 3; // 투척 병종은 근접 병종
    case 'ranged': return n((k) => !!UNITS[k].ranged && UNITS[k].ammo === undefined) >= 2; // 활·석궁만: 투척은 원거리 유물을 받지 않음
    case 'shield': return n((k) => hasSkill(k, 'shield')) >= 2;
    case 'spear': return n((k) => hasSkill(k, 'antiCharge')) >= 2;
    case 'xbow': return n((k) => hasSkill(k, 'xbow')) >= 2;
    case 'charge': return n((k) => hasSkill(k, 'charge')) >= 1;
    case 'forest': return n((k) => UNITS[k].origin === 'forest') >= 2;
    case 'mounted': return n((k) => hasSkill(k, 'mounted')) >= 1;
    case 'thrown': return n((k) => hasSkill(k, 'throw')) >= 1;
    case 'horseArcher': return n((k) => UNITS[k].quiver !== undefined) >= 1;
    case 'hero': return true;
    case 'maul': return n(mauls) >= 2;
    case 'pure': { const c = new Map<string, number>(); for (const s of army.soldiers) { const r = roleOf(s.kind); if (r) c.set(r, (c.get(r) ?? 0) + 1); } return Math.max(0, ...c.values()) >= SQUAD_MAKE.pureMin; }
    case 'mixed': return new Set(army.soldiers.map((s) => roleOf(s.kind)).filter(Boolean)).size >= SQUAD_MAKE.mixedRoles;
    default: return false;
  }
}

/** n relics to choose among, by the given tier odds, all different; with `fit`, one of them suits the army if any can. */
/** 일반 전투 전리품 (0.320.0): a card of a plain fight's spoils. */
export type Loot = { training: number } | { hero: number } | { doctrine: DoctrineId } | { relic: RelicId } | { gear: EquipmentId } | { recruit: UnitKind } | { gold: number };
export function gearUsers(a: Army, id: EquipmentId) {
  const eligible = a.soldiers.filter(s => gearSlot(s) && canWear(s.kind, id));
  return { ready: eligible.length, vacant: eligible.filter(s => !s.equipment).length };
}

export function gearPromotion(a: Army, id: EquipmentId) {
  return reachOf(a.soldiers.flatMap(s => PROMOTIONS[s.kind] ?? []))
    .filter(k => (UNITS[k].tier ?? 1) >= GEAR_TIER && canWear(k, id))
    .sort((x, y) => (UNITS[x].tier ?? 1) - (UNITS[y].tier ?? 1))[0];
}

/** Usable now, or after promotion along a branch this army can actually reach. */
export function gearCandidates(a: Army, maxTier: number) {
  const future = reachOf(a.soldiers.flatMap(s => PROMOTIONS[s.kind] ?? []));
  return EQUIPMENT_ON_SALE.filter(id => EQUIPMENT[id].tier <= maxTier).flatMap(id => {
    const { ready, vacant } = gearUsers(a, id);
    const fit = vacant ? 1 : ready ? .5 : future.some(k => canWear(k, id)) ? .1 : 0;
    return fit ? [{ id, weight: fit * (ownsGear(a, id) ? .2 : 1) }] : [];
  });
}

export function rewardGear(a: Army, source: 'ordinary' | 'elite' | 'event') {
  const pool = gearCandidates(a, equipmentTierForRow(a.route.row)).map(({ id, weight }) => {
    const tier = EQUIPMENT[id].tier;
    const age = source === 'ordinary' ? a.recentGear?.indexOf(id) : undefined;
    const recent = age === 0 ? 0 : age === 1 ? .25 : age === 2 ? .5 : 1;
    const rarity = source === 'elite' ? (tier >= 3 ? 2 : 1) : tier === 4 ? .4 : 1;
    return { id, weight: weight * recent * rarity };
  }).filter(x => x.weight > 0);
  if (!pool.length) return null;
  let roll = a.rand() * pool.reduce((sum, x) => sum + x.weight, 0);
  return (pool.find(x => (roll -= x.weight) < 0) ?? pool[pool.length - 1]).id;
}

/** Roll once per ordinary victory. Reopening the screen reads the saved cards. */
export function lootOffer(army: Army, goal?: GoalKind): Loot[] {
  if (!army.heroes.length) return startHeroes(army.seed).map((hero) => ({ hero }));
  if (goal && army.route.chapter < 4) { const docs = goalDoctrines(army); if (docs.length > 1) return docs.map((doctrine) => ({ doctrine })); }
  const out: Loot[] = [], roll = army.rand();
  const relic = () => {
    if (!guideOpen(army, 'relic') || out.some(l => 'relic' in l)) return;
    const id = draw(army, tierOf(army, RELIC_DROP.battleTiers));
    if (id) out.push({ relic: id });
  };
  const gold = () => {
    if (!out.some(l => 'gold' in l)) out.push({ gold: Math.round(LOOT.gold * rewardMul(army.route.chapter) * fightPay(army.route.chapter)) });
  };
  const training = () => {
    if (army.soldiers.length && !out.some(l => 'training' in l)) out.push({ training: LOOT.training });
  };
  // 25% relic/gear, 25% relic/gold, 30% gear/gold, 10% gear/training, 10% gold/training.
  if (roll < LOOT.relic) relic();
  const wantsGear = roll < .25 || (roll >= LOOT.relic && roll < .90);
  const gear = wantsGear && guideOpen(army, 'gear') ? rewardGear(army, 'ordinary') : null;
  army.recentGear = [gear, ...(army.recentGear ?? []).slice(0, 2)];
  if (gear) out.push({ gear });
  if (roll >= .80 && guideOpen(army, 'gear')) training();
  if (out.length < 2) gold();
  const peoples = routePeoples(army.route);
  if (hasRoom(army) && peoples.length) out.push({ recruit: ORIGINS[peoples[Math.floor(army.rand() * peoples.length)]].recruit });
  // Never duplicate a category, unlock a tutorial reward early, or force a repeat.
  if (out.length < 3) gold();
  if (out.length < 3 && guideOpen(army, 'gear')) training();
  if (out.length < 3) relic();
  return out;
}
/** Take one card of a plain fight's spoils (or none, with null). */
export function takeLoot(army: Army, i: number | null) {
  const l = i === null ? undefined : army.loot?.[i];
  army.loot = undefined;
  if (!l) return;
  if ('hero' in l) joinHero(army, l.hero, heroFace(l.hero));
  else if ('doctrine' in l) learnDoctrine(army, l.doctrine);
  else if ('relic' in l) take(army, l.relic);
  else if ('gear' in l) { const stock = army.equipmentInventory ??= {}; stock[l.gear] = (stock[l.gear] ?? 0) + 1; }
  else if ('recruit' in l) { if (hasRoom(army)) addRecruit(army, l.recruit); }
  else if ('training' in l) { for (const soldier of army.soldiers) soldier.xp += l.training; }
  else army.gold += l.gold;
}
export function offer(army: Army, n: number, odds: number[], fit = false): RelicId[] {
  const out: RelicId[] = [];
  for (let i = 0; i < n; i++) { const r = draw(army, tierOf(army, odds), out); if (r) out.push(r); }
  if (fit && out.length && !out.some((r) => fits(army, r) && RELICS[r].fit !== 'hero')) {
    // swap the commonest card for one that suits the soldiers, of the same tier if there is one
    const i = out.reduce((lo, r, j) => (RELICS[r].tier < RELICS[out[lo]].tier ? j : lo), 0);
    const ok = (r: RelicId) => relicOpen(r, army.pool) && !owns(army, r) && !out.includes(r) && fits(army, r) && RELICS[r].fit !== 'hero';
    const same = RELIC_POOL.filter((r) => ok(r) && RELICS[r].tier === RELICS[out[i]].tier);
    const any = RELIC_POOL.filter((r) => ok(r) && RELICS[r].tier <= RELICS[out[i]].tier);
    const pool = same.length ? same : any.length ? any : RELIC_POOL.filter((r) => ok(r) && !RELICS[r].boss); // 유물 정리 left some kinds no common relic: one of a higher tier then
    if (pool.length) out[i] = pool[Math.floor(army.rand() * pool.length)];
  }
  return out;
}

/** What a merchant or the ruins hold: decided when first looked at, then kept with the place. */
export function wares(army: Army, place: Place): RelicId[] {
  if (!place.wares) place.wares = place.event === 'merchant' ? offer(army, RELIC_DROP.merchantWares + (hasOp(army, 'dealer') ? PERK_FX.dealerWares : 0), RELIC_DROP.merchantTiers) : offer(army, 1, RELIC_DROP.ruinsTiers);
  return place.wares;
}

/** Count extra battles toward every hero's merit; names those who reached a new step. */
export function meritUps(army: Army, battles: number) {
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
/** 운영: a run's 특전 of old, or the relic it became (0.309.0). */
export const hasOp = (army: Army, r: 'medics' | 'smith' | 'dealer' | 'mapmaker' | 'prisoners') => army.perk === r || owns(army, r);
export function take(army: Army, r: RelicId) {
  if (owns(army, r)) return;
  army.relics.push(r);
  if (r === 'smith') { const common = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= 2); const id = common[Math.floor(army.rand() * common.length)]; if (id) { const stock = army.equipmentInventory ??= {}; stock[id] = (stock[id] ?? 0) + 1; } } // 대장장이 동행: a piece to begin with
  if (r === 'wagon') for (const row of army.route.rows) for (const p of row) if (p.type === 'village' && p.stock > 0) p.stock++;
}

/** Choose one of the elite's spoils (or none, with null). */
export function choose(army: Army, r: RelicId | null) {
  if (r && army.offer?.includes(r)) take(army, r);
  clearSpoils(army);
}
const clearSpoils = (army: Army) => { army.offer = undefined; army.docOffer = undefined; army.bossGift = undefined; };
/** Who a boss's 특별 승급 may raise: anyone whose line goes on. */
export const grantable = (army: Army) => army.soldiers.filter((s) => (PROMOTIONS[s.kind] ?? []).length);
/** 특별 승급, in place of the boss's other spoils: one soldier a tier up, his own experience kept. */
export function takeGrant(army: Army, s: Soldier, to: UnitKind): boolean {
  if (!army.bossGift?.grant || !army.soldiers.includes(s) || !(PROMOTIONS[s.kind] ?? []).includes(to)) return false;
  s.xp += costOf(s, to);
  promote(s, to, army);
  clearSpoils(army);
  return true;
}
/** 항복한 병사, in place of the boss's other spoils: they join even past the army's limit (the next chapter's is wider). */
export function takeMen(army: Army): boolean {
  const men = army.bossGift?.men;
  if (!men) return false;
  for (let i = 0; i < men.n; i++) addRecruit(army, men.kind);
  clearSpoils(army);
  return true;
}
/** 교리 from a boss's spoils in place of its relic: held from the next fight on, beside any taken before. */
export function takeDoctrine(army: Army, d: DoctrineId) {
  if (army.docOffer?.includes(d) && !learnDoctrine(army, d) && docKnown(army, d) && !army.doctrines?.includes(d)) (army.doctrines ??= []).push(d);
  clearSpoils(army);
}
/** 교리 없이 가기: passing a doctrine offer over for a plain, sure reward instead — no opposite locked,
 *  no reroll spent. Only the boss's seat pays half as much again (승급권은 그대로 1명);
 *  the same plain reward in a row diminishes to its floor, and 승급권 does not reset that record.
 *  훈련 is a fixed pool shared by everyone still able to grow (만렙 제외), like 예비대·야영지 훈련. */
export type DocSkipKind = 'gold' | 'xp' | 'grant';
export const DOC_SKIP = { gold: [80, 65, 50], xp: [150, 120, 90], big: 1.5 } as const;
export function docSkipAmount(army: Army, kind: DocSkipKind, big: boolean): number {
  if (kind === 'grant') return 1;
  const steps = DOC_SKIP[kind], n = army.docSkipLast?.kind === kind ? army.docSkipLast.n : 0;
  const base = steps[Math.min(n, steps.length - 1)];
  return big ? Math.round(base * DOC_SKIP.big) : base;
}
/** Take the plain reward in place of the doctrine offer on the table (a goal's cards or a boss's).
 *  Returns what was paid (금·경험치·승급 1), or 0 if it could not be taken. */
export function takeDocSkip(army: Army, kind: DocSkipKind, big: boolean, s?: Soldier, to?: UnitKind): number {
  if (!army.loot?.some((l) => 'doctrine' in l) && !army.docOffer?.length) return 0;
  if (kind === 'grant' && (!s || !to || !army.soldiers.includes(s) || !(PROMOTIONS[s.kind] ?? []).includes(to))) return 0;
  const paid = docSkipAmount(army, kind, big);
  if (kind === 'gold') army.gold += paid;
  else if (kind === 'xp') applyTraining(planTraining(army, 'skip', undefined, paid));
  else { s!.xp += costOf(s!, to!); promote(s!, to!, army); }
  if (kind !== 'grant') army.docSkipLast = { kind, n: (army.docSkipLast?.kind === kind ? army.docSkipLast.n : 0) + 1 };
  if (army.loot?.some((l) => 'doctrine' in l)) army.loot = undefined;
  clearSpoils(army);
  return paid;
}
/** 점화: a new doctrine that shares this many mustered soldiers with one already held may catch fire and arrive
 *  awakened. A low chance on a synergy the player chose, never on a plain pick; three dry runs raise it (천장). */
export const DOC_IGNITE = { rate: 0.08, pityRate: 0.25, pityRuns: 3, overlap: 3, rerolls: 2 };
/** 켜지는 후보 보장: how often an offer is sure to hold one that turns on for this muster. */
export const DOC_GUARANTEE = 0.7;
export const igniteRate = (army: Army) => (army.docIgniteDry ?? 0) >= DOC_IGNITE.pityRuns ? DOC_IGNITE.pityRate : DOC_IGNITE.rate;
/** How many mustered soldiers the new doctrine shares with the doctrines already held. */
export function docOverlap(army: Army, d: DoctrineId): number {
  const held = armyDoctrines(army);
  return mustered(army).filter((s) => DOCTRINES[d].counts(s.kind) && held.some((h) => DOCTRINES[h].counts(s.kind))).length;
}
// Keep hovering and reloading independent of the campaign random stream.
export function doctrineOfferMul(army: Army, d: DoctrineId): number {
  if (!docIsNew(army, d)) return army.docRolls?.[d] ?? 1;
  const { chapter, row, col } = army.route;
  return rollDoctrineMul(rng(army.seed * 131 + chapter * 7919 + row * 977 + col * 53 + DOCTRINE_LIST.indexOf(d) * 104729 + (army.docRerolls ?? 0) * 32452843));
}
/** 교리 추가: known from the next fight, its third step still waiting on an awakening (unless it ignites).
 *  False if known already, or its opposite is. */
function learnDoctrine(army: Army, d: DoctrineId): boolean {
  if (!docIsNew(army, d)) return false;
  const overlap = docOverlap(army, d);
  const mul = doctrineOfferMul(army, d);
  (army.docSet ??= []).push(d);
  (army.docRolls ??= {})[d] = mul; army.docRolled = { id: d, mul };
  if (overlap >= DOC_IGNITE.overlap && army.rand() < igniteRate(army)) {
    (army.doctrines ??= []).push(d); // 각성한 채로 도착
    army.docIgnited = d; army.docIgnitedRun = true;
  }
  return true;
}
/** Has the army beaten the last general of the last chapter? */
export const campaignWon = (army: Army) => !army.developerMode && finished(army.route) && (army.route.chapter >= CAMPAIGN.released || (army.route.chapter === 3 && !!army.endAt3)) && army.route.rows[army.route.row]?.[army.route.col]?.type === 'boss';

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
  army.route = hardenRoute(makeRoute(army.seed, chapter, realm, chapter > 1 ? closestPeople(army, chapter) : undefined, routePeoples(army.route), noteSeenEvents(army), peoplesOf(army)), army.level);
  clearSpoils(army); army.loot = undefined;
  fillMuster(army);
}
/** The people with most men in the army; level, a deterministic draw among those already on the road. */
export function closestPeople(army: Army, chapter: number): Origin {
  const top = Math.max(...peoplesOf(army).map(o => menOf(army,o)));
  const tied = peoplesOf(army).filter(o => menOf(army,o) === top);
  const prior = tied.filter(o => routePeoples(army.route).includes(o));
  const pool = prior.length ? prior : tied;
  return pool[Math.floor(rng(army.seed*1777+chapter*37)()*pool.length)];
}
/** The road meetings of the map being left join those already seen this run (the merchant excepted: a shop may come again). */
function noteSeenEvents(army: Army): EventId[] {
  if (army.route.chapter === 1) army.ch1Realm = realmOf(army.route); // leaving 1장's map: remember whose islands they were
  const seen = new Set(army.seenEvents ?? []);
  for (const p of army.route.rows.flat()) if (p.event && p.event !== 'merchant') seen.add(p.event);
  return (army.seenEvents = [...seen]);
}
/** After the last boss of a route, a new and harder chapter begins. */
export function nextChapter(army: Army, chosen?: Origin) {
  const chapter = army.route.chapter + 1;
  army.route = hardenRoute(makeRoute(army.seed, chapter, undefined, chosen ?? closestPeople(army, chapter), routePeoples(army.route), noteSeenEvents(army), peoplesOf(army)), army.level);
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
/** 장비 칸: a soldier of GEAR_TIER and up, or one 숙련 (★). Heroes wear none. */
export const gearSlot = (x: Soldier | Hero) => !('perks' in x) && ((UNITS[x.kind].tier ?? 1) >= GEAR_TIER || !!x.star);
export function equipEquipment(army: Army, soldierId: number, id: EquipmentId): boolean { const soldier=[...army.soldiers,...army.heroes].find(s=>s.id===soldierId); if(!soldier||equipmentCount(army,id)<1||!canWear(soldier.kind,id)||!gearSlot(soldier))return false; const stock=army.equipmentInventory??={}; stock[id]=(stock[id]??0)-1; if(stock[id]<=0)delete stock[id]; if(soldier.equipment)stock[soldier.equipment]=(stock[soldier.equipment]??0)+1; soldier.equipment=id; return true; }
/** 장비 우클릭: who takes a piece by itself — the highest tier among those who can wear it and wear nothing; of equals one going
 *  into the fight, then one unhurt, then the more seasoned. */
export function gearTaker(army: Army, id: EquipmentId): Soldier | undefined {
  const rank = (s: Soldier) => [UNITS[s.kind].tier ?? 1, squadOf(s) > 0 ? 1 : 0, s.hurt ? 0 : 1, s.xp];
  return army.soldiers.filter((s) => !s.equipment && gearSlot(s) && canWear(s.kind, id))
    .sort((a, b) => { const x = rank(a), y = rank(b), i = x.findIndex((v, k) => v !== y[k]); return i < 0 ? 0 : y[i] - x[i]; })[0];
}
/** Whether a soldier or hero of this kind can wear a piece: a piece made for one kind of soldier fits only that kind. */
export function canWear(kind: UnitKind, id: EquipmentId): boolean { return fitsKind(kind, gearFit(id)); }
/** Whether a kind is of a gear class (방패병, 창병, ...): what 전용 장비 it may wear. */
export function fitsKind(kind: UnitKind, fit: EquipmentFit | undefined): boolean {
  const st = UNITS[kind];
  switch (fit) {
    case 'melee': return !st.ranged;
    case 'ranged': return !!st.ranged && st.ammo === undefined;
    case 'shield': return hasSkill(kind, 'shield'); // 전용 장비 go by the ability the kind has, not by its name
    case 'spear': return hasSkill(kind, 'antiCharge');
    case 'xbow': return hasSkill(kind, 'xbow');
    case 'mountedCharge': return !!(UNITS[kind].mounted && UNITS[kind].charge);
    case 'mounted': return hasSkill(kind, 'mounted');
    case 'thrown': return hasSkill(kind, 'throw');
    case 'horseArcher': return st.quiver !== undefined;
    case 'hero': return HERO_POOL.some((h) => h.kind === kind); // 부대장 장비
    default: return true;
  }
}
/** Someone in the army could wear it. */
/** In the stores or worn by someone already. */
export const ownsGear = (army: Army, id: EquipmentId) => !!army.equipmentInventory?.[id] || army.soldiers.some((s) => s.equipment === id);
export const anyWears = (army: Army, id: EquipmentId) => army.soldiers.some((s) => canWear(s.kind, id));
/** Sell one spare piece from the stores at a village, for half its price. */
export function sellEquipment(army: Army, id: EquipmentId): boolean {
  if (army.route.rows[army.route.row]?.[army.route.col]?.type !== 'village' || equipmentCount(army, id) < 1) return false;
  const stock = army.equipmentInventory ??= {}; stock[id] = (stock[id] ?? 0) - 1; if (stock[id]! <= 0) delete stock[id];
  army.gold += sellPrice(id);
  return true;
}
/** A save from before the opposite pairs (docs/DOCTRINE_RULES.md): what it knew is gone, so new ones are found for it once, and it gets
 *  as many awakenings and added doctrines as it had. */
function mendArmyDoctrines(army: Army) {
  const held = [...army.docSet ?? [], ...army.doctrines ?? []] as string[];
  if (held.some((d) => !isDoctrine(d)) && !army.developerMode) {
    army.docSwap = { awake: army.doctrines?.length ?? 0, add: Math.max(0, new Set(held).size - 3) };
    army.docSet = []; army.doctrines = []; army.completedDoctrines = [];
  }
  for (const k of ['doctrines', 'docSet', 'completedDoctrines'] as const) if (army[k]) army[k] = mendDoctrines(army[k]);
  if (army.docRolls) { for (const k of Object.keys(army.docRolls)) if (!isDoctrine(k) || ![0.7, DOC_ROLL.weak, 1, DOC_ROLL.strong, 1.4].includes(army.docRolls[k as DoctrineId]!)) delete army.docRolls[k as DoctrineId]; }
  if (army.docOffer) { army.docOffer = army.docOffer.filter(isDoctrine); if (!army.docOffer.length) army.docOffer = undefined; }
  if (army.loot) army.loot = army.loot.map((l): Loot => 'doctrine' in l && !isDoctrine(l.doctrine) ? { gold: LOOT.gold } : l);
}
/** A save from before the equipment rework: pieces that were cut become their replacement, and a piece worn by
 *  someone who can no longer wear it goes back to the stores. */
export function fixEquipment(army: Army) {
  mendArmyDoctrines(army);
  for (const row of army.route.rows) for (const place of row) {
    if (place.equipmentWares) place.equipmentWares = place.equipmentWares.filter(id => EQUIPMENT_ON_SALE.includes(id));
  }
  if (army.loot) army.loot = army.loot.map(l => 'gear' in l && !EQUIPMENT_ON_SALE.includes(l.gear) ? { gold: LOOT.gold } : l);
  const now = (id: string) => (EQUIPMENT_RENAMED[id] ?? (id in EQUIPMENT ? id : undefined)) as EquipmentId | undefined;
  for (const id of ['generalHelm', 'jarlMace', 'cloak', 'crownHelm'] as const) { // worn by one hero before, the whole army's relic now (0.325.0, 0.326.0)
    let had = !!army.equipmentInventory?.[id];
    if (had) delete army.equipmentInventory![id];
    for (const h of [...army.heroes, ...army.soldiers]) if (h.equipment === id) { delete h.equipment; had = true; }
    if (had && !army.relics.includes(id)) army.relics.push(id);
  }
  const stock: Partial<Record<EquipmentId, number>> = {};
  for (const [id, n] of Object.entries(army.equipmentInventory ?? {})) { const to = now(id); if (to && n) stock[to] = (stock[to] ?? 0) + n; }
  for (const s of [...army.soldiers, ...army.heroes]) {
    if (!s.equipment) continue;
    const to = now(s.equipment);
    if (to && canWear(s.kind, to) && gearSlot(s) && !RETIRED_EQUIPMENT.includes(to)) s.equipment = to;
    else { if (to) stock[to] = (stock[to] ?? 0) + 1; delete s.equipment; }
  }
  // 장비 정리: a piece no longer found is paid back at its full price; so is a relic no longer found (40 each)
  for (const id of RETIRED_EQUIPMENT) { const n = stock[id] ?? 0; if (n) { army.gold += EQUIPMENT[id].price * n; delete stock[id]; } }
  for (const s of army.soldiers) fixTraits(s); // 기질 축소
  // 포로 부대 정리 (0.312.0): the old 포로 부대 joins the army as soldiers, waiting at camp; a foe kind as its played-side version
  if (army.prisoners) {
    for (const p of army.prisoners) {
      const kind = asSoldierKind(p.kind);
      if (!kind) continue;
      const { tier: _t, ...rest } = p as Soldier & { tier?: number };
      army.soldiers.push({ ...rest, kind, squad: 0 });
    }
    delete army.prisoners;
  }
  const gone = army.relics.filter((r) => RETIRED_RELICS.includes(r));
  if (gone.length) { army.relics = army.relics.filter((r) => !RETIRED_RELICS.includes(r)); army.gold += 40 * gone.length; }
  army.equipmentInventory = stock;
  return army;
}
export function dismissSoldier(army: Army, id: number): boolean { const i=army.soldiers.findIndex(s=>s.id===id); if(i<0)return false; unequipEquipment(army,id); army.soldiers.splice(i,1); return true; }
export function unequipEquipment(army: Army, soldierId: number): boolean { const soldier=[...army.soldiers,...army.heroes].find(s=>s.id===soldierId); if(!soldier?.equipment)return false; const stock=army.equipmentInventory??={}; stock[soldier.equipment]=(stock[soldier.equipment]??0)+1; delete soldier.equipment; return true; }
/** Promote up to n random first-tier soldiers one step (노장의 경험). */
function promoteRecruits(army: Army, n: number) {
  const raw = army.soldiers.filter((s) => (UNITS[s.kind].tier ?? 1) === 1 && (PROMOTIONS[s.kind] ?? []).length);
  for (let k = 0; k < n && raw.length; k++) {
    const s = raw.splice(Math.floor(army.rand() * raw.length), 1)[0], ways = PROMOTIONS[s.kind]!;
    const to = ways[Math.floor(army.rand() * ways.length)];
    s.xp = promoteCost(s.kind, to);
    promote(s, to, army);
    s.xp = 0;
  }
}
/** What a 특전 gives the army at the very start of a run. */
export function startPerk(army: Army, perk: RunPerk) {
  army.perk = perk;
  if (perk === 'veterans') { // 노장의 경험: two of the first-tier recruits already a step up
    promoteRecruits(army, PERK_FX.veterans);
  }
  if (perk === 'smith') { // 대장장이 동행: a piece of common gear to begin with
    const common = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= 2); // 장비 정리: the cheapest still found
    const id = common[Math.floor(army.rand() * common.length)];
    if (id) { const stock = army.equipmentInventory ??= {}; stock[id] = (stock[id] ?? 0) + 1; }
  }
}

/** Promoted out of a gear class (a 방패병 who is a 방패병 no more): the piece goes back to the stores. True if it did. */
function dropUnfit(army: Army | undefined, s: Soldier): boolean {
  if (!army || !s.equipment || canWear(s.kind, s.equipment)) return false;
  return unequipEquipment(army, s.id);
}
export function promote(s: Soldier, to: UnitKind, army?: Army): boolean {
  if (!promotions(s).includes(to)) throw new Error(`${s.kind} cannot become ${to}`);
  s.xp -= costOf(s, to);
  delete s.cut;
  (s.promotionHistory ??= [s.kind]).push(to);
  s.kind = to;
  delete s.star; // a 숙련 ★ of before its line had a tier 4: that kind's own strength now
  return dropUnfit(army, s);
}


export interface BattleResult {
  won: boolean;
  sigGold?: number; // 세력 고유 전투: the stones, carts or battery the fight won (paid on a win)
  kills: Map<number, number>; // soldier id -> kills
  xp: Map<number, number>; // soldier id -> experience earned fighting (not counting the survivor's bonus)
  heroKills: Map<number, number>; // hero id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
  mercs?: { n: number; came: boolean; lost: number; routed: boolean; alive: UnitKind[] }; // 계약 용병단: how the hired company did
  shrine?: number; // 거점 사수: how much of the chapel still stands, 0..1
  huts?: [number, number]; // 오두막: standing, of how many
  felled?: { kind: UnitKind; tier: number }[]; // 포로 징집: the foes of the scouted host the army put down
  docs?: { id: DoctrineId; tier: number; n: number; capped?: boolean }[]; // 교리: those at work in this fight
  deeds?: Map<number, Deeds>; // 활약: soldier id -> what it did beyond its kills (only those who did something)
}
/** 활약 (성장 규칙 2): the deeds a fight can prove of one soldier. */
export interface Deeds { stops: number; saves: number; held: boolean; clutch: boolean }
/** The bars: melee damage taken (a share of its health) to have held the line, the health it fell below to have come back, a comrade near death;
 *  and what each deed weighs against kills for a name, an epithet and the result screen. */
export const DEEDS = { held: 0.6, clutch: 0.2, nearDeath: 0.35, saveReach: 3, // a foe close on the comrade, not one aiming from afar
   weight: { stops: 3, saves: 2, held: 3, clutch: 3 } } as const;
/** What a record of deeds weighs, in kills. */
export const deedMerit = (h?: Partial<Pick<SoldierHistory, 'stops' | 'saves' | 'held' | 'clutch'>>) =>
  !h ? 0 : (h.stops ?? 0) * DEEDS.weight.stops + (h.saves ?? 0) * DEEDS.weight.saves + (h.held ?? 0) * DEEDS.weight.held + (h.clutch ?? 0) * DEEDS.weight.clutch;
/** A whole record of deeds, told in a line (empty when there is none). */
export const deedRecord = (h?: Partial<Pick<SoldierHistory, 'stops' | 'saves' | 'held' | 'clutch'>>) =>
  !h ? '' : [h.stops ? `돌격 저지 ${h.stops}` : '', h.saves ? `아군 보호 ${h.saves}` : '', h.held ? `전열 유지 ${h.held}` : '', h.clutch ? `위기 생환 ${h.clutch}` : ''].filter(Boolean).join(' · ');
/** One fight's deeds, told in a line. */

export interface Report { training?: TrainingSummary; fallenLegends?: string[]; gold: number; newHero: boolean; levelUps: Hero[]; bossRelic?: RelicId | null; survivors: number; rescued: UnitKind | null; found: RelicId | null; foundEquipment: EquipmentId | null; mastered: UnitKind[]; noble?: UnitKind | 'full'; grown?: boolean; bonus: string | null; injured: string[]; recovered: { fought: string[]; reserve: string[] }; recoveryAttempts: { fought: number; reserve: number }; dead: UnitKind[]; deadNames: string[]; named: Soldier[]; nicknamed: Soldier[]; huts?: [number, number]; captured?: UnitKind[]; mercs?: { n: number; came: boolean; lost: number; routed: boolean; joined?: Soldier }; fallenSoldiers?: FallenVeteran[]; firstName?: Soldier; faces?: { dead: Face[]; injured: Face[]; recovered: Face[] }; scarred?: string[] } // scarred: healed wounds that left a scar; revealed: 숨은 기질 found
/** 결과창의 얼굴: who fell, was hurt or healed, as a picture with a name */
export interface Face { kind: UnitKind; name: string; hero?: boolean; look?: number; wound?: WoundId; trait?: TraitId }

/** Record only completed victories: a failed attempt is rolled back to the pre-battle army. */
export function recordBattleHistory(army: Army, res: BattleResult) {
  if (!res.won) return;
  const lead = commanderOf(army);
  for (const hero of army.heroes) {
    if (!res.heroKills.has(hero.id) && !res.fallenHeroes.includes(hero.id)) continue;
    const h = hero.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    h.battles++;
    h.kills += res.heroKills.get(hero.id) ?? 0;
    const led = hero === lead ? army.soldiers.reduce((n, s) => n + (res.kills.get(s.id) ?? 0), 0) : 0; // 총대장: the army's kills count toward his 공훈
    if (led) h.led = (h.led ?? 0) + led;
    if (res.fallenHeroes.includes(hero.id)) h.falls++; else h.survived++;
    h.bestIsland = Math.max(h.bestIsland, army.island);
  }
  for (const s of army.soldiers) {
    if (!res.xp.has(s.id)) continue; // soldiers waiting at camp did not take part
    const h = s.history ??= { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0 };
    h.battles++;
    h.kills += res.kills.get(s.id) ?? 0;
    const d = res.deeds?.get(s.id);
    if (d) { if (d.stops) h.stops = (h.stops ?? 0) + d.stops; if (d.saves) h.saves = (h.saves ?? 0) + d.saves; if (d.held) h.held = (h.held ?? 0) + 1; if (d.clutch) h.clutch = (h.clutch ?? 0) + 1; }
    if (res.fallen.includes(s.id)) h.falls++;
    else h.survived++;
    h.bestIsland = Math.max(h.bestIsland, army.island);
  }
}

/** A single earned title, ordered from the rarest battlefield distinction down. */
export function honorTitle(h?: SoldierHistory): string {
  if (!h) return '신병';
  if (h.kills >= 75) return '전장의 학살자';
  if (h.kills >= 38) return '전장의 사냥꾼';
  if ((h.stops ?? 0) >= 6) return '기병 사냥꾼';
  if ((h.saves ?? 0) >= 8) return '동료의 방패';
  if ((h.held ?? 0) >= 6) return '전열의 기둥';
  if (h.survived >= 15) return '불굴의 노병';
  if (h.survived >= 7) return '백전노장';
  if (h.battles >= 7) return '고참병';
  if (h.battles >= 4) return '숙련병';
  return '신병';
}

// Chapter one has 12 route rows, including two guaranteed villages. Across sampled routes,
// most paths contain 6–8 combats. Require seven victories with participation, even for zero-kill tanks.
export const VETERAN = { nameBattles: 5, exceptionalBattles: 4, exceptionalKills: 15,
  epithetBattles: 10, exceptionalEpithetBattles: 8, exceptionalEpithetKills: 30, awardChance: 0.25,
  guideNameBattles: 3 } as const; // 입문: the run's first name comes to the best of those who have fought this many times
const SOLDIER_NAMES: Record<Exclude<Origin, FoeOrigin>, readonly string[]> = {
  wetland: ['브램','로언','오윈','해럴','에드윈','토빈','코먼','펜릭','웨런','메릭','엘든','리브','헤론','카덴','오든','레빈'],
  nomad: ['나빌','라시드','아델','카말','자말','라피','하디','사파르','이산','누리','아딜','바히르','말릭','자말','아심','사힐'],
  coast: ['레온','마렌','오스릭','다리안','로웬','에드릭','세드릭','루칸','발렌','코린','테오','레나르','보렌','아델','요렌','가렌','마르셀','토렌','실반','코벨','로렌','베릭','하렌','아르노'],
  mountain: ['브란','울릭','하르드','토르벤','그롬','보른','스테인','도르간','크라스','바르딘','할덴','브레그','울프','오르만','드루크','카르넨','로크','베른','그라드','에르그','토르크','마그룬','바르스','호르딘'],
  forest: ['실렌','리안','아렌','네리스','엘란','페린','로이','이벨','린드','아르벨','타린','레일','니렌','세린','알윈','시온','에일','마엘','에렌','로빈','에스린','일렌','다엘','테린'],
  greytower: ['아르투르','에드거','레오넬','고드윈','하워드','롤랑','세드릭','오스버트','아이머','윈스턴','길버트','에드먼드','레지널드','앨러릭','휴버트','오든','퍼시벌','랜슬롯'],
  oakhill: ['오스윈','그웬','로빈','에드윈','베릭','앨드릭','하이든','케네스','라일','올번','셀윈','토빈','웬델','이든','릭워드','브랜','가레스','윌로'],
  beacon: ['마리너','코비','달턴','펠릭스','로완','시몬','브라이스','캘럼','오린','헤일','니얼','테오','바스','도리안','에몬','카일','레이너','핀레이'],
  noble: ['하콘','에이릭','스벤','라그나르','토르스텐','오라브','비다르','요룬','시구르','하랄','롤프','비요른','아르네','크누트','할바르','군나르','레스벤','스티그','헬기','핀','마그누스','레이다르','토르핀','케틸'],
  crescent: ['자히르','라심','카심','나딤','사미르','라피크','자이드','마지드','타리크','파리스','하딤','카림','나시르','하산','아지즈','살림','바시르','아민','라얀','사딕','무라드','이마드','할림','하킴'],
  alpine: ['루츠','엘리아스','하인츠','에른스트','루디','요한','울리히','베른트','콘라트','펠릭스','레오폴트','발터','오스카','루카스','루돌프','세베린','카스파르','마티아스','프란츠','니클라우스','안톤','브루노','로렌츠','에밀'],
  ashen: ['로베르','위그','고드프리','에드먼드','레지널드','앙리','티보','제프리','랄프','월터','브라이언','아이머','필립','가스통','루이','베르트랑','드로고','아모리','롤랑','에티엔'],
  hawk: ['테무르','바야르','수부','알탄','보르추','젤메','카산','톡토아','무칼리','에센','바투','쿠빌','아르슬란','토곤','차간','수렌','오치르','강바트','바타르','다얀','시레트','후렌','엘베그','니르군'],
  citadel: ['알브릭','로데릭','오트마르','게르하르트','에른스트','볼프람','디트릭','하르트만','콘라트','루드비히','오스발트','건터','프리드릭','하인릭','아르민','브루노','발터','리히트','카스파르','슈테판','에버하르트','레온하르트','루퍼트','막시밀'],
};
/** A played foe people's soldiers take the names of the house whose lands their realm holds. */
const namesOf = (o?: Origin) => SOLDIER_NAMES[!o ? 'coast' : isFoeOrigin(o) ? houseOf(foePeopleOf(o)) as Exclude<Origin, FoeOrigin> : o];
export const soldierLabel = (s: Pick<Soldier, 'kind' | 'name' | 'nickname'>): string =>
  s.name ? (s.nickname ? `${s.nickname} ${s.name}` : s.name) : UNITS[s.kind].name;
/** Distinguish unnamed comrades by their order among the same kind in the current army. */
export function rosterLabel(army: Army, s: Soldier): string {
  const label = soldierLabel(s);
  if (s.name) return label;
  const peers = army.soldiers.filter(x => !x.name && x.kind === s.kind);
  const i = peers.findIndex(x => x.id === s.id);
  return peers.length > 1 && i >= 0 ? `${label} (${i + 1}번)` : label;
}

export function earnsName(h?: SoldierHistory): boolean {
  return !!h && (h.battles >= VETERAN.nameBattles ||
    (h.battles >= VETERAN.exceptionalBattles && h.kills + deedMerit(h) >= VETERAN.exceptionalKills)); // 활약도 처치만큼 친다
}
function veteranEpithet(s: Soldier): string | undefined {
  const h = s.history;
  if (!h || (h.battles < VETERAN.epithetBattles &&
    !(h.battles >= VETERAN.exceptionalEpithetBattles && h.kills + deedMerit(h) >= VETERAN.exceptionalEpithetKills))) return;
  if (h.falls >= 3) return '불굴의';
  if ((h.stops ?? 0) >= 3) return '창벽의'; // 활약: what it did best names it
  if ((h.saves ?? 0) >= 4) return '수호의';
  if ((h.clutch ?? 0) >= 3) return '죽지 않는';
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
/** A name from the soldier's own people, one no one in the army (or on its roll of the dead) bears. */
export function giveName(army: Army, s: Soldier) {
  const taken = new Set([...army.heroes.map(h => h.name), ...army.soldiers.flatMap(x => x.name ? [x.name] : []), ...(army.fallenVeterans ?? []).map(x => x.name)]);
  const pool = namesOf(UNITS[s.kind].origin), random = rng(army.seed * 131 + s.id * 7919);
  const left = pool.filter(n => !taken.has(n)), choices = left.length ? left : pool, root = choices[Math.floor(random() * choices.length)];
  let name = root;
  for (let suffix = 2; taken.has(name); suffix++) name = `${root} ${suffix}세`;
  s.name = name; s.namedAt = army.island;
}
/** 계약 용병단: who the company is — men of the road's three peoples, a step above a recruit, a few of them shooters. */
export function mercCompany(army: Army, n: number = MERCS.n): UnitKind[] {
  const base = routePeoples(army.route).flatMap((o) => PROMOTIONS[ORIGINS[o].recruit] ?? []).filter((k) => UNITS[k]);
  const up = owns(army, 'captainPurse') ? base.flatMap((k) => PROMOTIONS[k] ?? []).filter((k) => UNITS[k]) : []; // 용병대장의 금화 자루: a step higher
  const pool = up.length ? up : base;
  const shots = pool.filter((k) => UNITS[k].ranged), blades = pool.filter((k) => !UNITS[k].ranged);
  const pick = (list: UnitKind[]) => list[Math.floor(army.rand() * list.length)];
  const nShot = shots.length ? Math.round(n * MERCS.ranged / MERCS.n) : 0;
  return [...Array.from({ length: n - nShot }, () => pick(blades.length ? blades : pool)), ...Array.from({ length: nShot }, () => pick(shots))];
}
/** 계약 용병단 for the fight about to start: the company hired on the road, else the standing one of 용병 계약서
 *  (paid after a fight it came to) or 용병대장의 금화 자루 (unpaid). One company, one set of rules. */
export function battleMercs(army: Army): UnitKind[] {
  if (army.contract?.length) return army.contract;
  if (owns(army, 'captainPurse') || (owns(army, 'contract') && army.gold >= MERCS.fee)) return mercCompany(army, MERCS.standing);
  return [];
}
export function awardVeteranNames(army: Army, res: BattleResult): { named: Soldier[]; nicknamed: Soldier[]; first?: Soldier } {
  const named: Soldier[] = [], nicknamed: Soldier[] = [];
  if (!res.won) return { named, nicknamed };
  // 입문: a first run is sure to name someone early — the one with the most kills among those who have fought guideNameBattles times
  const guideFirst = army.guide && !army.guideNamed && !army.soldiers.some((s) => s.name) && !(army.fallenVeterans ?? []).length
    ? army.soldiers.filter((s) => res.xp.has(s.id) && !res.fallen.includes(s.id) && (s.history?.battles ?? 0) >= VETERAN.guideNameBattles)
      .sort((a, b) => (b.history!.kills - a.history!.kills) || (b.history!.battles - a.history!.battles))[0]
    : undefined;
  const taken = new Set([...army.heroes.map(h => h.name), ...army.soldiers.flatMap(s => s.name ? [s.name] : []),
    ...(army.fallenVeterans ?? []).map(s => s.name)]);
  for (const s of army.soldiers) {
    if (!res.xp.has(s.id)) continue;
    if (!s.name && (s === guideFirst || (earnsName(s.history) && veteranAwardRoll(army, s, false)))) {
      const pool = namesOf(UNITS[s.kind].origin);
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
  const first = army.guide && !army.guideNamed ? named[0] : undefined;
  if (first) army.guideNamed = true;
  return { named, nicknamed, first };
}

/** Who an elite island may hold prisoner: a soldier one promotion up from any of the three peoples' recruits. */
export const PRISONERS: UnitKind[] = PEOPLES.flatMap((o) => PROMOTIONS[ORIGINS[o].recruit] ?? []);
/** 포로: a captured foe serves as its played-side kind (p_ + the kind); a kind the army can already field serves as it is. */
export function asSoldierKind(k: UnitKind): UnitKind | undefined {
  const play = ('p_' + k) as UnitKind;
  if (UNITS[play]) return play;
  return UNITS[k]?.origin ? k : undefined; // a foe's own kind has no people: with no played-side version it is not taken
}
export const availablePrisoners = (army: Army) => PRISONERS.filter(k => routePeoples(army.route).includes(UNITS[k].origin!));

/** Settle a battle: xp, gold, a hero for a fallen general, a freed prisoner for an elite island, and the next island. */
/** The doctrines this run knows. 개발 원정: those switched on in the panel too. */
export const armyDoctrines = (army: Army): DoctrineId[] => mendDoctrines([...army.docSet ?? [], ...army.doctrines ?? [],
  ...(army.developerMode ? DOCTRINE_LIST.filter((d) => (army.devDocTier?.[d] ?? 0) > 0) : [])]);
const docKnown = (army: Army, d: DoctrineId) => armyDoctrines(army).includes(d);
/** Every kind these can grow into, themselves among them. */
export function reachOf(kinds: readonly UnitKind[]): UnitKind[] {
  const out = new Set<UnitKind>(), todo = [...kinds];
  while (todo.length) { const k = todo.pop()!; if (out.has(k)) continue; out.add(k); todo.push(...(PROMOTIONS[k] ?? [])); }
  return [...out];
}
/** 교리의 장래: of these soldiers, how many a doctrine counts now, how many more it would once promoted the right way, and the first
 *  kinds on that way it counts. */
export function docAhead(id: DoctrineId, kinds: readonly UnitKind[]): { now: number; later: number; by: UnitKind[] } {
  const counts = DOCTRINES[id].counts, tier = (k: UnitKind) => UNITS[k].tier ?? 1, by = new Set<UnitKind>();
  let now = 0, later = 0;
  for (const k of kinds) {
    if (counts(k)) { now++; continue; }
    const to = reachOf([k]).filter((x) => counts(x)), first = Math.min(...to.map(tier));
    if (to.length) later++;
    for (const x of to) if (tier(x) === first) by.add(x);
  }
  return { now, later, by: [...by] };
}
/** The kinds this run can put in the field: what it has, and what its peoples' recruits become. */
export const runReach = (army: Army) => reachOf([...routePeoples(army.route).map((o) => ORIGINS[o].recruit), ...army.soldiers.map((s) => s.kind)]);
/** An old save's doctrines, found anew: the three it set out with and those added, each the best for its men, and as many awakened. */
export function takeSwap(army: Army) {
  const had = army.docSwap;
  if (!had) return;
  army.docSet = [];
  for (let i = 0; i < 3 + had.add; i++) { const d = bestAddition(army); if (d) army.docSet.push(d); }
  const near = (d: DoctrineId) => doctrinePreview(army, d).n / stepsAt(d)[2];
  army.doctrines = [...army.docSet].sort((a, b) => near(b) - near(a)).slice(0, had.awake);
  army.docSwap = undefined;
}
/** 교리: those the soldiers going into the next fight turn on, all squads counted together, as the battle will count them. */
export function musterDoctrines(army: Army, kinds: UnitKind[] = mustered(army).map((s) => s.kind)) {
  return activeDoctrines(kinds, armyDoctrines(army), army.doctrines ?? []);
}
/** One doctrine over that muster: its count, its step now, and the step it would have added or awakened. Adding never awakens. */
export function doctrinePreview(army: Army, id: DoctrineId) {
  const known = docKnown(army, id), kinds = mustered(army).map((s) => s.kind);
  const step = (awake: readonly DoctrineId[]) => activeDoctrines(kinds, [id], awake)[0]?.tier ?? 0;
  return { n: doctrineCount(id, kinds), before: known ? step(army.doctrines ?? []) : 0, after: step(known ? [id] : []) };
}

/** What could still be added: neither known nor shut out by its opposite, and with a soldier this run can raise. */
function additions(army: Army): DoctrineId[] {
  const reach = runReach(army);
  // 무기 교리 조기 해금: a weapon doctrine opens early for a weapon the muster already carries, so the first
  // run meets its own weapons' doctrines; the rest still wait for their boss (unlocks.ts).
  const carried = new Set(mustered(army).map((s) => weaponOf(s.kind)));
  const open = (d: DoctrineId) => doctrineOpen(d, army.pool)
    || (DOCTRINES[d].group === 'weapon' && carried.has(DOCTRINES[d].target as ReturnType<typeof weaponOf>));
  return DOCTRINE_LIST.filter((d) => open(d) && docIsNew(army, d) && reach.some((k) => DOCTRINES[d].counts(k)));
}
/** Additions that turn on at once for the muster as it stands (1단계 이상). */
const activeAdditions = (army: Army) => {
  const kinds = mustered(army).map((s) => s.kind);
  return additions(army).filter((d) => doctrineTier(doctrineCount(d, kinds), d) >= 1);
};
const shuffled = <T,>(army: Army, l: readonly T[]) => { const out = [...l]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(army.rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
/** The one that suits these men best: how near its first step they are, times the mean tier of those it counts (two of 4티어 outweigh
 *  four of 1티어, a lone one does not), with a little chance so that like ones take turns. */
function bestAddition(army: Army): DoctrineId | undefined {
  const men = mustered(army).map((s) => s.kind);
  const score = (d: DoctrineId) => {
    const its = men.filter((k) => DOCTRINES[d].counts(k));
    return its.length ? Math.min(1, its.length / stepsAt(d)[0]) ** 2 * its.reduce((n, k) => n + (UNITS[k].tier ?? 1), 0) / its.length * (0.8 + 0.4 * army.rand()) : 0;
  };
  return shuffled(army, additions(army)).map((d) => [d, score(d)] as const).sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** 첫 교리: in 1장, while the run knows none, what is offered suits its men. From then on new ones come by chance alone (0.335.0). */
const firstDoctrine = (army: Army) => army.route.chapter === 1 && !armyDoctrines(army).length;
/** 목표 전투의 전리품: three doctrines to take one of, no two on one subject. The run's first: one that works for these men now, one they grow
 *  into, and one of another way. Later ones: any three it can still raise men for. */
export function goalDoctrines(army: Army): DoctrineId[] {
  const left = shuffled(army, additions(army)), kinds = army.soldiers.map((s) => s.kind), out: DoctrineId[] = [];
  const put = (d?: DoctrineId) => { if (d && out.length < 3 && !out.some((x) => DOCTRINES[x].target === DOCTRINES[d].target)) out.push(d); };
  const ahead = (d: DoctrineId) => { const a = docAhead(d, kinds); return a.later ? Math.min(1, (a.now + a.later) / stepsAt(d)[0]) : 0; };
  if (firstDoctrine(army)) {
    put(bestAddition(army));
    put(left.filter((d) => !out.some((x) => DOCTRINES[x].target === DOCTRINES[d].target) && ahead(d) > 0).sort((a, b) => ahead(b) - ahead(a))[0]);
  } else {
    // 켜지는 후보 보장 70%: most offers hold one that turns on for this muster, drawn by chance among those
    // that do; the rest of the time all three are chance alone (2027-01-02 사용자 결정).
    if (army.rand() < DOC_GUARANTEE) put(shuffled(army, activeAdditions(army))[0]);
  }
  for (const d of left) put(d);
  return out;
}

/** A mix of awakenings (chosen: the nearest to telling, and the boss's own subject) and additions (by chance, but for the run's first), no two of one pair. */
export function bossDoctrineOffer(army: Army, realm?: string): DoctrineId[] {
  const awake = army.doctrines ?? [], adds = shuffled(army, additions(army)), wakes = shuffled(army, armyDoctrines(army).filter((d) => !awake.includes(d)));
  const scores = new Map([...adds, ...wakes].map((id) => {
    const { n, before, after } = doctrinePreview(army, id);
    return [id, { gain: after > before, near: Math.min(1, n / stepsAt(id)[2]) }];
  }));
  const compare = (a: DoctrineId, b: DoctrineId) => {
    const x = scores.get(a)!, y = scores.get(b)!;
    return Number(y.gain) - Number(x.gain) || y.near - x.near;
  };
  const out: DoctrineId[] = [];
  const left = (l: DoctrineId[]) => l.filter((d) => !out.includes(d) && !out.includes(opposite(d)));
  const put = (d?: DoctrineId) => { if (d && out.length < 3 && left([d]).length) out.push(d); };
  const near = (l: DoctrineId[]) => left(l).sort(compare)[0];
  put(near(wakes.filter((id) => scores.get(id)!.gain))); // one held back only by its awakening
  const own = realm ? BOSS_DOCTRINE[realm] : undefined; // the boss's own subject (its relic of old)
  put(wakes.find((d) => DOCTRINES[d].target === own));
  put(firstDoctrine(army) ? near(adds) : left(adds)[0]); // adds are shuffled already
  put(near(wakes));
  for (const d of shuffled(army, [...adds, ...wakes])) put(d);
  // 켜지는 후보 보장 70%, as at a goal: if nothing offered turns on (or wakes into use), most of the time
  // swap the last addition for one that does, when there is one to swap in.
  const usable = (d: DoctrineId) => wakes.includes(d) ? scores.get(d)!.gain : doctrinePreview(army, d).after >= 1;
  if (out.length && !out.some(usable) && army.rand() < DOC_GUARANTEE) {
    const live = shuffled(army, activeAdditions(army)).find((d) => !out.includes(d) && !out.includes(opposite(d)));
    if (live) { const i = out.map((d, j) => wakes.includes(d) ? -1 : j).filter((j) => j >= 0).pop(); if (i === undefined) { if (out.length < 3) out.push(live); } else out[i] = live; }
  }
  const isWake = (d: DoctrineId) => wakes.includes(d);
  return out.sort((a, b) => Number(isWake(b)) - Number(isWake(a)) || (isWake(a) || firstDoctrine(army) ? compare(a, b) : 0)); // awakenings first
}
/** Is this a doctrine the run does not know yet and still may (taking it adds it), or one it knows (taking it awakens it)? */
export const docIsNew = (army: Army, d: DoctrineId) => { const known = armyDoctrines(army); return !known.includes(d) && !known.includes(opposite(d)); };
/** 교리 리롤: redraw the doctrine offer on the table (a goal's cards or a boss's), twice a run, free. */
export const docRerollsLeft = (army: Army) => Math.max(0, DOC_IGNITE.rerolls - (army.docRerolls ?? 0));
export function rerollDoctrineOffer(army: Army): boolean {
  if (!docRerollsLeft(army)) return false;
  if (army.loot?.some((l) => 'doctrine' in l)) {
    const docs = goalDoctrines(army);
    if (docs.length < 2) return false;
    army.loot = docs.map((doctrine) => ({ doctrine }));
  } else if (army.docOffer?.length) {
    army.docOffer = bossDoctrineOffer(army);
  } else return false;
  army.docRerolls = (army.docRerolls ?? 0) + 1;
  return true;
}
/** 반대 교리 교체: once a run, a held doctrine may be swapped for its opposite (awakening kept).
 *  An offer card the swap makes stale is redrawn in place, free. */
export const docFlipLeft = (army: Army) => army.docFlipUsed ? 0 : 1;
export function flipDoctrine(army: Army, id: DoctrineId): DoctrineId | null {
  if (!docFlipLeft(army) || !armyDoctrines(army).includes(id)) return null;
  const to = opposite(id), swap = (l?: DoctrineId[]) => l?.map((d) => d === id ? to : d);
  army.docSet = swap(army.docSet); army.doctrines = swap(army.doctrines); army.completedDoctrines = swap(army.completedDoctrines);
  if (army.docRolls?.[id] !== undefined) { army.docRolls[to] = army.docRolls[id]; delete army.docRolls[id]; } // 수치 굴림은 자리를 따라간다
  army.docFlipUsed = true;
  const stale = (d: DoctrineId) => !docIsNew(army, d) && !armyDoctrines(army).includes(d) || d === to && army.loot?.some((l) => 'doctrine' in l);
  if (army.loot?.some((l) => 'doctrine' in l && stale(l.doctrine))) {
    const fresh = shuffled(army, additions(army));
    army.loot = army.loot.map((l) => 'doctrine' in l && stale(l.doctrine)
      ? { doctrine: fresh.find((d) => !army.loot!.some((x) => 'doctrine' in x && x.doctrine === d)) ?? l.doctrine } : l);
  }
  if (army.docOffer?.includes(to)) army.docOffer = army.docOffer.filter((d) => d !== to);
  return to;
}
export function settle(army: Army, res: BattleResult, boss: boolean, elite = false, goal?: GoalKind, story = false): Report { // story: a fight a road meeting led to — only its promised prize, no spoils of its own
  const meritBefore = new Map(army.heroes.map((h) => [h.id, armyMerit(army, h)] as const));
  recordBattleHistory(army, res);
  const kills = [...res.kills.values(), ...res.heroKills.values()].reduce((a, b) => a + b, 0);
  const pay = fightPay(army.route.chapter);
  let gold = Math.round(((res.won ? CAMPAIGN.goldWin : 0) + kills * CAMPAIGN.goldPerKill) * pay);
  if (res.won && owns(army, 'varkanSack')) gold += elite || boss ? 80 : 40; // 바르칸의 약탈 자루
  if (owns(army, 'goldCrescent')) gold = Math.round(gold * 1.25); // 황금 초승달 장식: the fight's own pay, a quarter more
  for (const h of army.heroes) if (res.won && heroDef(h.id)?.key === 'bern' && (res.heroKills.has(h.id) || res.fallenHeroes.includes(h.id))) gold += HERO_FX.bern.gold; // 이중 급료
  // a goal island's own reward
  const holdXp = res.won && goal === 'hold' ? Math.round(GOAL.holdXp * (res.shrine ?? 1)) : 0;
  const goalGold = Math.round((!res.won ? 0 : goal === 'hunt' ? GOAL.huntGold : goal === 'hold' ? GOAL.holdGold : goal === 'seal' ? GOAL.chestGold * 3 : 0) * rewardMul(army.route.chapter));
  gold += goalGold;
  const hutGold = res.won && res.huts ? Math.round(res.huts[0] * HUTS.gold * rewardMul(army.route.chapter)) : 0;
  gold += hutGold;
  if (res.won && res.sigGold) gold += Math.round(res.sigGold * rewardMul(army.route.chapter));
  if (res.won && elite && owns(army, 'ledger')) gold += RELIC_DROP.ledgerGold + (hasRoom(army) ? 0 : RELIC_DROP.ledgerNoRoom);
  giveTraits(army);
  if (story) gold = 0;
  // 용병 계약서: the standing company is paid after a fight it came to, win or lose (not one hired on the road, nor 금화 자루's)
  if (res.mercs?.came && !army.contract?.length && !owns(army, 'captainPurse') && owns(army, 'contract')) gold -= MERCS.fee;
  army.gold = Math.max(0, army.gold + gold);
  const survivors = res.won ? [...res.xp.keys()].filter((id) => !res.fallen.includes(id)) : [];
  const drill = army.perk === 'drill' ? PERK_FX.drillXp : 1; // 노련한 교관단
  for (const [id, xp] of res.xp) {
    const s = army.soldiers.find((x) => x.id === id);
    if (s) s.xp += Math.round((xp + (survivors.includes(id) ? CAMPAIGN.survivorXp + holdXp : 0)) * (owns(army, 'journal') ? 1.2 : 1) * drill * Math.max(0, 1 + (modsOf(army, s).xp ?? 0)) * pay); // 눈썰미 · 둔함 · 신병 훈련
  }
  const mastered: UnitKind[] = [];
  const training = res.won ? applyTraining(planTraining(army, 'reserve', res.xp), mastered) : undefined;
  // First fall: a 50% chance to be wounded, otherwise no lasting effect; a wounded soldier who falls again dies.
  // A wound incurred in this battle cannot heal immediately; only earlier wounds are eligible.
  const injured: string[] = [], dead: UnitKind[] = [], deadNames: string[] = [], fallenLegends: string[] = [], fallenSoldiers: FallenVeteran[] = [];
  const faces: NonNullable<Report['faces']> = { dead: [], injured: [], recovered: [] };
  for (const s of army.soldiers) {
    if (!res.fallen.includes(s.id)) continue;
    if (s.hurt && !(hasOp(army, 'medics') && army.rand() < PERK_FX.medicsSurvive)) { // 야전 의무대: now and then the twice-fallen pulls through, still hurt
      if (s.equipment) { const stock = army.equipmentInventory ??= {}; stock[s.equipment] = (stock[s.equipment] ?? 0) + 1; }
      army.soldiers.splice(army.soldiers.indexOf(s), 1);
      dead.push(s.kind);
      deadNames.push(soldierLabel(s)); faces.dead.push({ kind: s.kind, name: soldierLabel(s) });
      if (s.legend) fallenLegends.push(s.legend);
      fallenSoldiers.push({ id: s.id, kind: s.kind, name: s.name ?? '', nickname: s.nickname, history: s.history && { ...s.history }, island: army.island });
      if (res.won && s.name) (army.fallenVeterans ??= []).push({ id: s.id, kind: s.kind, name: s.name, nickname: s.nickname, history: s.history && { ...s.history }, island: army.island });
    } else if ((res.won && army.guide && !army.guideWounded && army.soldiers.includes(s)) || army.rand() < (asc(army.level, 4) ? ASC.woundChance : CAMPAIGN.woundChance) * Math.max(0, 1 + (army.soldiers.includes(s) ? modsOf(army, s).wound ?? 0 : 0))) { // 기질: 피에 굶주림, 몸 사림, 강철 몸
      s.hurt = true; if (army.guide && res.won) army.guideWounded = true; // 입문: the first fall is sure to wound (and teach the rule of the wounded)
      const w = army.soldiers.includes(s) ? (s.wound = rollWound(army.seed, s.id, army.island)) : undefined; // which wound: its own dice
      if (res.won && s.history) s.history.wounds = (s.history.wounds ?? 0) + 1;
      injured.push(soldierLabel(s) + (w ? `(${WOUNDS[w].name})` : '')); faces.injured.push({ kind: s.kind, name: soldierLabel(s), ...(w ? { wound: w } : {}) });
    }
    // Otherwise the soldier returns to the roster unhurt.
  }
  for (const s of army.soldiers) delete s.cut; // 신병 훈련 of an old save
  for (const h of army.heroes) { // heroes can be wounded but are never permanently lost
    if (res.fallenHeroes.includes(h.id)) { if (!h.hurt && res.won && h.history) h.history.wounds = (h.history.wounds ?? 0) + 1; h.hurt = true; injured.push(h.name); faces.injured.push({ kind: h.kind, name: h.name, hero: true, look: h.look }); }
  }
  // Surviving wounded soldiers stay in the roster; permanent casualties have already been removed.
  const recovered: Report['recovered'] = { fought: [], reserve: [] };
  const recoveryAttempts: Report['recoveryAttempts'] = { fought: 0, reserve: 0 };
  const scarred: string[] = [];
  const { named, nicknamed, first: firstName } = awardVeteranNames(army, res);
  // 계약 용병단: the contract is spent; now and then, a company that kept its nerve leaves one man behind, by name
  let mercs: Report['mercs'];
  if (res.mercs) {
    delete army.contract;
    let joined: Soldier | undefined;
    if (res.won && res.mercs.came && !res.mercs.routed && res.mercs.alive.length && hasRoom(army) && army.rand() < MERCS.joinChance) {
      const k = res.mercs.alive[Math.floor(army.rand() * res.mercs.alive.length)];
      const before = army.soldiers.length; addRecruit(army, k);
      joined = army.soldiers.length > before ? army.soldiers[army.soldiers.length - 1] : undefined;
      if (joined) { giveName(army, joined); joined.history = { battles: 1, kills: 0, survived: 1, falls: 0, bestIsland: army.island }; }
    }
    mercs = { n: res.mercs.n, came: res.mercs.came, lost: res.mercs.lost, routed: res.mercs.routed, ...(joined ? { joined } : {}) };
  }
  if (res.won) {
    for (const unit of [...army.soldiers, ...army.heroes]) {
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
  if (res.won && owns(army, 'bell')) { // 성당 종: one of the wounded mended (not one hurt in this fight)
    const fresh = new Set([...res.fallen, ...res.fallenHeroes]);
    const pick = [...army.heroes.filter((h) => h.hurt && !fresh.has(h.id)), ...army.soldiers.filter((s) => s.hurt && !fresh.has(s.id)).sort((x, y) => (UNITS[y.kind].tier ?? 1) - (UNITS[x.kind].tier ?? 1) || y.xp - x.xp)][0];
    if (pick) {
      const hero = 'perks' in pick, scar = recoverUnit(pick, army);
      if (scar && !hero) scarred.push(`${soldierLabel(pick as Soldier)}: ${TRAITS[scar].name}`);
      recovered.fought.push(hero ? pick.name : soldierLabel(pick as Soldier));
      faces.recovered.push(hero ? { kind: pick.kind, name: pick.name, hero: true, look: pick.look } : { kind: pick.kind, name: soldierLabel(pick as Soldier) });
    }
  }
  // 숙련 ★: the end of a tier-3 line keeps learning
  for (const s of army.soldiers) if ((finalKind(s.kind) || nobleFinal(s.kind)) && !s.star && s.xp >= MASTERY.xp) { s.star = true; s.xp -= MASTERY.xp; mastered.push(s.kind); }
  // 공훈: the battle was already counted in each hero's history; name those who reached a new step
  const levelUps: Hero[] = army.heroes.filter((h) => meritBefore.has(h.id) && armyMerit(army, h) > meritBefore.get(h.id)!);
  const newHero = false; // heroes are hired in villages now; a boss pays a relic instead
  // A missing signature relic must not skip the chapter's doctrine choice.
  const bossPick = res.won && boss ? bossRelics(realmOf(army.route)).filter((r) => !owns(army, r)) : [];
  const bossMen = res.won && boss && army.route.chapter < 4 ? BOSS_MEN[realmOf(army.route)] : undefined;
  const fallback = res.won && boss && !bossPick.length && !bossMen ? draw(army, tierOf(army, RELIC_DROP.eliteTiersLate)) : null;
  const docs = res.won && boss && army.route.chapter < 4 ? bossDoctrineOffer(army, realmOf(army.route)) : [];
  if (res.won && boss && army.route.chapter < 4) army.bossGift = { ...(grantable(army).length ? { grant: true } : {}), ...(bossMen ? { men: { kind: playKind(bossMen.kind), n: bossMen.n } } : {}) };
  if (docs.length) {
    army.docOffer = docs;
    if (fallback) bossPick.push(fallback);
  }
  if (bossPick.length) army.offer = bossPick;
  const bossRelic = docs.length ? null : fallback;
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
  const noble = res.won && goal ? (room ? ORIGINS[houseOf(realm)].recruit : 'full') : undefined;
  if (noble && noble !== 'full') addRecruit(army, noble);
  if (grown) fillMuster(army, after.muster);
  // spoils: an elite's to choose from, now and then one from a plain island
  let found: RelicId | null = null;
  let foundEquipment: EquipmentId | null = null;
  if (res.won && elite && !boss) army.offer = offer(army, RELIC_DROP.eliteOffer + (hasOp(army, 'dealer') ? PERK_FX.dealerSpoils : 0), army.route.row >= RELIC_DROP.lateRow ? RELIC_DROP.eliteTiersLate : RELIC_DROP.eliteTiers, true);
  else if (res.won && !boss && !story) army.loot = lootOffer(army, goal); // 일반 전투 전리품: one of three, chosen after the report
  const equipmentReward = res.won && !story && elite && !boss && guideOpen(army, 'gear') && army.rand() < .55
    ? rewardGear(army, 'elite') : null;
  if (equipmentReward) { foundEquipment = equipmentReward; const stock = army.equipmentInventory ??= {}; stock[foundEquipment] = (stock[foundEquipment] ?? 0) + 1; }
  // 포로 징집: now and then one of the host felled is taken and joins as a soldier (its played-side kind), waiting at camp, while there is room
  const captured: UnitKind[] = [];
  if (hasOp(army, 'prisoners') && res.won && !story && res.felled?.length) {
    for (const f of res.felled) {
      if (captured.length >= PRISONER.perBattle || !hasRoom(army)) break;
      const kind = asSoldierKind(f.kind);
      if (!kind || army.rand() >= PRISONER.chance) continue;
      army.soldiers.push({ id: army.nextId++, kind, xp: 0, squad: 0, joinedAt: army.island } as Soldier);
      captured.push(kind);
    }
  }
  if (res.won) army.island++;
  const bonus = !res.won || !goal ? null : goal === 'seal' ? (goalGold ? `보물 상자 +${goalGold}금` : `${REALMS[realmOf(army.route)].goals?.seal?.name ?? '봉인'} 완료`) : goal === 'hunt' ? `${REALMS[realmOf(army.route)].goals?.hunt?.count ?? '주술사'} 현상금 +${goalGold}금` : `${REALMS[realmOf(army.route)].goals?.hold?.count ?? '성당'} 수호 +${goalGold}금 · 생존자 경험치 +${holdXp}`;
  return { training, fallenLegends, gold, newHero, levelUps, bossRelic, survivors: survivors.length, rescued, found, foundEquipment, mastered, noble, grown, bonus, injured, recovered, recoveryAttempts, dead, deadNames, named, nicknamed, huts: res.won ? res.huts : undefined, ...(captured.length ? { captured } : {}), faces, scarred, ...(fallenSoldiers.length ? { fallenSoldiers } : {}), ...(firstName ? { firstName } : {}), ...(mercs ? { mercs } : {}) };
}


/** 개발자 모드: every soldier always has the experience for its dearest next step, so any promotion can be tried. */
export function fillDeveloperXp(army: Army) {
  if (!army.developerMode) return;
  for (const s of army.soldiers) {
    const need = Math.max(0, ...(PROMOTIONS[s.kind] ?? []).map((to) => promoteCost(s.kind, to)));
    if (need > s.xp) s.xp = need;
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

