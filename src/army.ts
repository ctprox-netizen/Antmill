// The player's army between battles: soldiers, heroes, free-form squads, promotions, hiring, who died.
import { CAMPAIGN, ORIGINS, PROMOTIONS, type Origin, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import { makeRoute, type Place, type Route } from './route.ts';

export interface Soldier { id: number; name: string; kind: UnitKind; xp: number }
export interface Hero { id: number; name: string; kind: 'heroRally' | 'heroWall'; skill: 'rally' | 'wall'; injured: number }
export interface Squad { soldiers: number[]; hero: number | null }
export interface Army {
  origin: Origin;
  heroes: Hero[];
  soldiers: Soldier[];
  squads: Squad[]; // always CAMPAIGN.squads long; empty ones stay home
  gold: number;
  island: number; // the island fought next, from 1
  route: Route;
  seed: number;
  nextId: number;
  rand: () => number;
}

export const HERO_POOL: Omit<Hero, 'injured'>[] = [
  { id: 1, name: '바르크', kind: 'heroRally', skill: 'rally' },
  { id: 2, name: '엘린', kind: 'heroWall', skill: 'wall' },
];

const NAMES = ['도윤', '하람', '서진', '무결', '태오', '이안', '건우', '로운', '시우', '한결', '다온', '우진',
  '해솔', '지호', '바다', '윤슬', '가람', '새벽', '마루', '여울', '온유', '라온', '이든', '산', '보람', '나래',
  '단비', '아라', '버들', '솔', '다솜', '한별'];

export function newArmy(origin: Origin, heroId: number, seed: number): Army {
  const army: Army = {
    origin, heroes: [], soldiers: [], squads: [...Array(CAMPAIGN.squads)].map(() => ({ soldiers: [], hero: null })),
    gold: 0, island: 1, route: makeRoute(seed, 1), seed, nextId: 100, rand: rng(seed),
  };
  joinHero(army, heroId);
  for (let i = 0; i < CAMPAIGN.startSoldiers; i++) addRecruit(army, origin);
  return army;
}

export const soldier = (army: Army, id: number) => army.soldiers.find((s) => s.id === id)!;
export const hero = (army: Army, id: number) => army.heroes.find((h) => h.id === id)!;
export const heroesLeft = (army: Army) => HERO_POOL.filter((h) => !army.heroes.some((o) => o.id === h.id));
export const promotions = (s: Soldier) => (s.xp >= CAMPAIGN.promoteXp ? PROMOTIONS[s.kind] ?? [] : []);
const roomIn = (army: Army) => army.squads.findIndex((q) => q.soldiers.length < CAMPAIGN.squadCap);

export function joinHero(army: Army, id: number) {
  const h = HERO_POOL.find((x) => x.id === id);
  if (!h || army.heroes.some((x) => x.id === id)) throw new Error(`hero ${id}`);
  army.heroes.push({ ...h, injured: 0 });
  const free = army.squads.find((q) => q.hero === null && q.soldiers.length) ?? army.squads.find((q) => q.hero === null);
  if (free) free.hero = id;
}

function addRecruit(army: Army, origin: Origin) {
  const used = new Set(army.soldiers.map((s) => s.name));
  const names = NAMES.filter((n) => !used.has(n));
  const s: Soldier = { id: army.nextId++, name: names[Math.floor(army.rand() * names.length)] ?? '무명', kind: ORIGINS[origin].recruit, xp: 0 };
  army.soldiers.push(s);
  army.squads[roomIn(army)].soldiers.push(s.id);
}

/** Hire one recruit from a village, if it has any left and the army has gold and room. */
export const canHire = (army: Army, village: Place) =>
  village.type === 'village' && village.stock > 0 && army.gold >= CAMPAIGN.hireCost && roomIn(army) >= 0;
export function hire(army: Army, village: Place): boolean {
  if (!canHire(army, village)) return false;
  army.gold -= CAMPAIGN.hireCost;
  village.stock--;
  addRecruit(army, village.origin!);
  return true;
}

/** After the last boss of a route, a new and harder chapter begins. */
export function nextChapter(army: Army) {
  army.route = makeRoute(army.seed, army.route.chapter + 1);
}

export function promote(s: Soldier, to: UnitKind) {
  if (!promotions(s).includes(to)) throw new Error(`${s.kind} cannot become ${to}`);
  s.kind = to;
  s.xp -= CAMPAIGN.promoteXp;
}

/** Move a soldier to another squad if it has room. */
export function moveSoldier(army: Army, id: number, to: number): boolean {
  const q = army.squads[to];
  if (!q || q.soldiers.length >= CAMPAIGN.squadCap || q.soldiers.includes(id)) return false;
  for (const o of army.squads) o.soldiers = o.soldiers.filter((x) => x !== id);
  q.soldiers.push(id);
  return true;
}

/** Put a hero at the head of a squad; a hero already there swaps places. */
export function moveHero(army: Army, id: number, to: number) {
  const from = army.squads.find((q) => q.hero === id);
  const q = army.squads[to];
  if (!q || q === from) return;
  if (from) from.hero = q.hero;
  q.hero = id;
}

export interface BattleResult {
  won: boolean;
  kills: Map<number, number>; // soldier id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
  housesStanding: number;
}

export interface Report { gold: number; dead: Soldier[]; survived: Soldier[]; injured: Hero[]; newHero: boolean }

/** Settle a battle: xp, gold, the coin flip for every soldier who went down, and the next island. */
export function settle(army: Army, res: BattleResult, boss: boolean): Report {
  for (const h of army.heroes) h.injured = Math.max(0, h.injured - 1);
  const kills = [...res.kills.values()].reduce((a, b) => a + b, 0);
  const gold = res.housesStanding * CAMPAIGN.goldPerHouse + kills * CAMPAIGN.goldPerKill;
  army.gold += gold;
  for (const [id, k] of res.kills) { const s = army.soldiers.find((x) => x.id === id); if (s) s.xp += k * CAMPAIGN.xpPerKill; }
  const dead: Soldier[] = [], survived: Soldier[] = [];
  for (const id of res.fallen) (army.rand() < CAMPAIGN.deathChance ? dead : survived).push(soldier(army, id));
  army.soldiers = army.soldiers.filter((s) => !dead.includes(s));
  for (const q of army.squads) q.soldiers = q.soldiers.filter((id) => !dead.some((d) => d.id === id));
  const injured = army.heroes.filter((h) => res.fallenHeroes.includes(h.id));
  for (const h of injured) h.injured = 1 + (army.rand() < 0.5 ? 1 : 0);
  const newHero = res.won && boss && heroesLeft(army).length > 0;
  if (res.won) army.island++;
  return { gold, dead, survived, injured, newHero };
}
