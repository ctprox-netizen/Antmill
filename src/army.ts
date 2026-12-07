// The player's army between battles: soldiers, heroes, promotions, hiring, who died.
import { CAMPAIGN, HERO_LEVEL, ORIGINS, PROMOTIONS, UNITS, promoteXp, type Origin, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import { finished, makeRoute, type Place, type Route } from './route.ts';

export interface Soldier { id: number; kind: UnitKind; xp: number; injured?: number } // injured: battles left to sit out // soldiers are nameless; the roster groups them by kind
export interface Hero { id: number; name: string; kind: 'heroRally' | 'heroWall'; skill: 'rally' | 'wall'; injured: number; level: number; xp: number }
export interface Army {
  heroes: Hero[];
  soldiers: Soldier[];
  gold: number;
  island: number; // the island fought next, from 1
  route: Route;
  seed: number;
  nextId: number;
  rand: () => number;
}

export const HERO_POOL: Omit<Hero, 'injured' | 'level' | 'xp'>[] = [
  { id: 1, name: '바르크', kind: 'heroRally', skill: 'rally' },
  { id: 2, name: '엘린', kind: 'heroWall', skill: 'wall' },
  { id: 3, name: '카이', kind: 'heroRally', skill: 'rally' },
  { id: 4, name: '미라', kind: 'heroWall', skill: 'wall' },
];

/** A run starts with soldiers of these kinds (e.g. from rollStart). */
export function newArmy(heroId: number, kinds: UnitKind[], seed: number): Army {
  const army: Army = {
    heroes: [], soldiers: [],
    gold: CAMPAIGN.startGold, island: 1, route: makeRoute(seed, 1), seed, nextId: 100, rand: rng(seed),
  };
  joinHero(army, heroId);
  for (const k of kinds) addRecruit(army, k);
  return army;
}

/** The starting draw: one hero and CAMPAIGN.startSoldiers recruits (tier 1) of any origin. */
export function rollStart(rand: () => number): { heroId: number; kinds: UnitKind[] } {
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const heroId = pick(HERO_POOL).id;
  const kinds = [...Array(CAMPAIGN.startSoldiers)].map(() => ORIGINS[pick(Object.keys(ORIGINS) as Origin[])].recruit);
  return { heroId, kinds };
}

/** Health and damage multiplier from a hero's level. */
export const heroPower = (h: Hero) => 1 + (h.level - 1) * HERO_LEVEL.perLevel;

/** "산악 징집병 2명, 해안 창병 1명" */
export function headcount(soldiers: Soldier[]): string {
  const n = new Map<UnitKind, number>();
  for (const s of soldiers) n.set(s.kind, (n.get(s.kind) ?? 0) + 1);
  return [...n].map(([k, c]) => `${UNITS[k].name} ${c}명`).join(', ');
}

export const soldier = (army: Army, id: number) => army.soldiers.find((s) => s.id === id)!;
export const hero = (army: Army, id: number) => army.heroes.find((h) => h.id === id)!;
export const heroesLeft = (army: Army) => HERO_POOL.filter((h) => !army.heroes.some((o) => o.id === h.id));
export const promotions = (s: Soldier) => (s.xp >= promoteXp(s.kind) ? PROMOTIONS[s.kind] ?? [] : []);
export const hasRoom = (army: Army) => army.soldiers.length < CAMPAIGN.armySize;

export function joinHero(army: Army, id: number) {
  const h = HERO_POOL.find((x) => x.id === id);
  if (!h || army.heroes.some((x) => x.id === id)) throw new Error(`hero ${id}`);
  army.heroes.push({ ...h, injured: 0, level: 1, xp: 0 });
}

function addRecruit(army: Army, kind: UnitKind) {
  const s: Soldier = { id: army.nextId++, kind, xp: 0 };
  army.soldiers.push(s);
}

/** Hire one recruit from a village, if it has any left and the army has gold and room. */
export const canHire = (army: Army, village: Place) =>
  village.type === 'village' && village.stock > 0 && army.gold >= CAMPAIGN.hireCost && hasRoom(army);
export function hire(army: Army, village: Place): boolean {
  if (!canHire(army, village)) return false;
  army.gold -= CAMPAIGN.hireCost;
  village.stock--;
  addRecruit(army, ORIGINS[village.origin!].recruit);
  return true;
}

/** Has the army beaten the last general of the last chapter? */
export const campaignWon = (army: Army) => finished(army.route) && army.route.chapter >= CAMPAIGN.chapters;

/** After the last boss of a route, a new and harder chapter begins. */
export function nextChapter(army: Army) {
  army.route = makeRoute(army.seed, army.route.chapter + 1);
}

export function promote(s: Soldier, to: UnitKind) {
  if (!promotions(s).includes(to)) throw new Error(`${s.kind} cannot become ${to}`);
  s.xp -= promoteXp(s.kind);
  s.kind = to;
}

export interface BattleResult {
  won: boolean;
  kills: Map<number, number>; // soldier id -> kills
  heroKills: Map<number, number>; // hero id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
}

export interface Report { gold: number; wounded: Soldier[]; injured: Hero[]; newHero: boolean; levelUps: Hero[] }

/** Settle a battle: xp, gold, the coin flip for every soldier who went down, and the next island. */
export function settle(army: Army, res: BattleResult, boss: boolean): Report {
  for (const h of army.heroes) h.injured = Math.max(0, h.injured - 1);
  for (const s of army.soldiers) s.injured = Math.max(0, (s.injured ?? 0) - 1);
  const kills = [...res.kills.values()].reduce((a, b) => a + b, 0);
  const gold = (res.won ? CAMPAIGN.goldWin : 0) + kills * CAMPAIGN.goldPerKill;
  army.gold += gold;
  for (const [id, k] of res.kills) { const s = army.soldiers.find((x) => x.id === id); if (s) s.xp += k * CAMPAIGN.xpPerKill; }
  // nobody dies: whoever fell sits out the next battle
  const wounded = res.fallen.map((id) => soldier(army, id));
  for (const s of wounded) s.injured = CAMPAIGN.restBattles;
  const injured = army.heroes.filter((h) => res.fallenHeroes.includes(h.id));
  for (const h of injured) h.injured = CAMPAIGN.restBattles;
  const levelUps: Hero[] = [];
  for (const h of army.heroes) {
    const fought = res.heroKills.has(h.id) || res.fallenHeroes.includes(h.id);
    if (!fought) continue;
    h.xp += (res.heroKills.get(h.id) ?? 0) * HERO_LEVEL.xpPerKill + (res.won ? HERO_LEVEL.winXp : 0);
    let up = false;
    while (h.level < HERO_LEVEL.max && h.xp >= HERO_LEVEL.xpToNext(h.level)) { h.xp -= HERO_LEVEL.xpToNext(h.level); h.level++; up = true; }
    if (up) levelUps.push(h);
  }
  const newHero = res.won && boss && heroesLeft(army).length > 0;
  if (res.won) army.island++;
  return { gold, wounded, injured, newHero, levelUps };
}
