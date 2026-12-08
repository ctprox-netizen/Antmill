// The player's army between battles: soldiers, heroes, promotions, hiring, who died.
import { CAMP, CAMPAIGN, HERO_LEVEL, HERO_PERKS, ORIGINS, PERK_LEVELS, PROMOTIONS, UNITS, promoteXp, type HeroKind, type Origin, type Perk, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import { finished, makeRoute, type Place, type Route } from './route.ts';

export interface Soldier { id: number; kind: UnitKind; xp: number } // soldiers are nameless; the roster groups them by kind
export interface Hero { id: number; name: string; kind: HeroKind; level: number; xp: number; perks: Perk[] }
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

export const HERO_POOL: Omit<Hero, 'level' | 'xp' | 'perks'>[] = [
  { id: 1, name: '바르크', kind: 'heroGreat' },
  { id: 2, name: '엘린', kind: 'heroSword' },
  { id: 3, name: '카이', kind: 'heroBow' },
  { id: 4, name: '미라', kind: 'heroSpear' },
  { id: 5, name: '로탄', kind: 'heroXbow' },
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
/** The two skills a hero may learn now (it reached one of PERK_LEVELS and has not chosen yet), or null. */
export const perkChoice = (h: Hero): [Perk, Perk] | null => {
  const slot = h.perks.length;
  return slot < PERK_LEVELS.length && h.level >= PERK_LEVELS[slot] ? HERO_PERKS[h.kind][slot] : null;
};
export function learn(h: Hero, p: Perk) {
  if (!perkChoice(h)?.includes(p)) throw new Error(`${h.name} cannot learn ${p}`);
  h.perks.push(p);
}

/** Add experience to a hero; true if it went up a level. */
export function gainXp(h: Hero, xp: number) {
  h.xp += xp;
  let up = false;
  while (h.level < HERO_LEVEL.max && h.xp >= HERO_LEVEL.xpToNext(h.level)) { h.xp -= HERO_LEVEL.xpToNext(h.level); h.level++; up = true; }
  return up;
}

export const heroPower = (h: Hero) => 1 + (h.level - 1) * HERO_LEVEL.perLevel;

export const hero = (army: Army, id: number) => army.heroes.find((h) => h.id === id)!;
export const heroesLeft = (army: Army) => HERO_POOL.filter((h) => !army.heroes.some((o) => o.id === h.id));
export const promotions = (s: Soldier) => (s.xp >= promoteXp(s.kind) ? PROMOTIONS[s.kind] ?? [] : []);
export const hasRoom = (army: Army) => army.soldiers.length < CAMPAIGN.armySize;

export function joinHero(army: Army, id: number) {
  const h = HERO_POOL.find((x) => x.id === id);
  if (!h || army.heroes.some((x) => x.id === id)) throw new Error(`hero ${id}`);
  army.heroes.push({ ...h, level: 1, xp: 0, perks: [] });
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

/** A camp: drill (every soldier learns some) or forage (gold). Once per camp. Returns what happened, for the screen. */
export function makeCamp(army: Army, place: Place, choice: 0 | 1): string {
  if (place.type !== 'camp' || place.stock <= 0) throw new Error('no camp');
  place.stock = 0;
  if (choice === 0) { for (const s of army.soldiers) s.xp += CAMP.drillXp; return `병사 모두 경험치 +${CAMP.drillXp}`; }
  army.gold += CAMP.forageGold;
  return `금 +${CAMP.forageGold}`;
}

/** Can this choice of a meeting on the road be taken now? (Taking in a refugee needs gold and room.) */
export const canChoose = (army: Army, place: Place, choice: 0 | 1) =>
  place.type === 'event' && place.stock > 0 && !(place.event === 'refugees' && choice === 0 && (army.gold < 30 || !hasRoom(army)));

/** A meeting on the road: one of its two choices, once. Returns what happened, for the screen. */
export function meet(army: Army, place: Place, choice: 0 | 1): string {
  if (!canChoose(army, place, choice)) throw new Error('cannot choose that');
  place.stock = 0;
  switch (place.event!) {
    case 'armory': {
      if (choice === 1) { army.gold += 45; return '금 +45'; }
      // the most seasoned soldier who can still be promoted, readied for it
      const s = army.soldiers.filter((x) => PROMOTIONS[x.kind]).sort((a, b) => b.xp - a.xp)[0];
      if (!s) { army.gold += 45; return '맞는 병사가 없어 고철로 팔았다. 금 +45'; }
      s.xp = Math.max(s.xp, promoteXp(s.kind));
      return `${UNITS[s.kind].name} 하나가 바로 승급할 수 있다`;
    }
    case 'refugees': {
      if (choice === 1) { for (const s of army.soldiers) s.xp += 10; return '병사 모두 경험치 +10'; }
      army.gold -= 30;
      const kind = ORIGINS[(Object.keys(ORIGINS) as Origin[])[Math.floor(army.rand() * 3)]].recruit;
      addRecruit(army, kind);
      return `${UNITS[kind].name} 하나가 합류했다`;
    }
    case 'chapel': {
      if (choice === 1) { army.gold += 70; return '금 +70'; }
      const ups = army.heroes.filter((h) => gainXp(h, 60));
      return `장수 경험치 +60${ups.length ? ` · ${ups.map((h) => `${h.name} 레벨 ${h.level}`).join(', ')}` : ''}`;
    }
  }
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
  xp: Map<number, number>; // soldier id -> experience earned fighting (not counting the survivor's bonus)
  heroKills: Map<number, number>; // hero id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
}

export interface Report { gold: number; newHero: boolean; levelUps: Hero[]; survivors: number; rescued: UnitKind | null }

/** Who an elite island may hold prisoner: a soldier one promotion up from any of the three peoples' recruits. */
export const PRISONERS: UnitKind[] = Object.values(ORIGINS).flatMap((o) => PROMOTIONS[o.recruit] ?? []);

/** Settle a battle: xp, gold, a hero for a fallen general, a freed prisoner for an elite island, and the next island. */
export function settle(army: Army, res: BattleResult, boss: boolean, elite = false): Report {
  const kills = [...res.kills.values()].reduce((a, b) => a + b, 0);
  const gold = (res.won ? CAMPAIGN.goldWin : 0) + kills * CAMPAIGN.goldPerKill;
  army.gold += gold;
  const survivors = res.won ? [...res.xp.keys()].filter((id) => !res.fallen.includes(id)) : [];
  for (const [id, xp] of res.xp) {
    const s = army.soldiers.find((x) => x.id === id);
    if (s) s.xp += xp + (survivors.includes(id) ? CAMPAIGN.survivorXp : 0);
  }
  const levelUps: Hero[] = [];
  for (const h of army.heroes) {
    const fought = res.heroKills.has(h.id) || res.fallenHeroes.includes(h.id);
    if (!fought) continue;
    if (gainXp(h, (res.heroKills.get(h.id) ?? 0) * HERO_LEVEL.xpPerKill + (res.won ? HERO_LEVEL.winXp : 0))) levelUps.push(h);
  }
  const newHero = res.won && boss && heroesLeft(army).length > 0;
  // the prisoner joins if there is room (with none, it is set free and goes home)
  const rescued = res.won && elite && hasRoom(army) ? PRISONERS[Math.floor(army.rand() * PRISONERS.length)] : null;
  if (rescued) addRecruit(army, rescued);
  if (res.won) army.island++;
  return { gold, newHero, levelUps, survivors: survivors.length, rescued };
}
