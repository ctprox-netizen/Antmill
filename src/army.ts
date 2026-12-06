// The player's army between battles: heroes, hired soldiers, promotions, who died.
import { CAMPAIGN, PROMOTIONS, type UnitKind } from './data.ts';
import { rng } from './hex.ts';

export interface Soldier { id: number; name: string; kind: UnitKind; xp: number }
export interface Hero { id: number; name: string; kind: 'heroRally' | 'heroWall'; skill: 'rally' | 'wall'; injured: number }
export interface Army {
  heroes: Hero[];
  soldiers: Soldier[];
  squads: number[][]; // soldier ids under each hero, same order as heroes
  gold: number;
  nextId: number;
}

const NAMES = ['도윤', '하람', '서진', '무결', '태오', '이안', '건우', '로운', '시우', '한결', '다온', '우진',
  '해솔', '지호', '바다', '윤슬', '가람', '새벽', '마루', '여울', '온유', '라온', '이든', '산'];

export function newArmy(seed: number): Army {
  const rand = rng(seed);
  const names = [...NAMES].sort(() => rand() - 0.5);
  const army: Army = {
    heroes: [
      { id: 1, name: '바르크', kind: 'heroRally', skill: 'rally', injured: 0 },
      { id: 2, name: '엘린', kind: 'heroWall', skill: 'wall', injured: 0 },
    ],
    soldiers: [],
    squads: [[], []],
    gold: 0,
    nextId: 100,
  };
  for (let i = 0; i < 2 * CAMPAIGN.squadCap; i++) {
    const s: Soldier = { id: army.nextId++, name: names[i], kind: 'conscript', xp: i % 3 === 2 ? 0 : CAMPAIGN.promoteXp };
    army.soldiers.push(s);
    army.squads[i % 2].push(s.id);
  }
  return army;
}

export const soldier = (army: Army, id: number) => army.soldiers.find((s) => s.id === id)!;
export const promotions = (s: Soldier) => (s.xp >= CAMPAIGN.promoteXp ? PROMOTIONS[s.kind] ?? [] : []);

export function promote(s: Soldier, to: UnitKind) {
  if (!promotions(s).includes(to)) throw new Error(`${s.kind} cannot become ${to}`);
  s.kind = to;
  s.xp -= CAMPAIGN.promoteXp;
}

/** Move a soldier to another hero's squad if it has room. */
export function transfer(army: Army, id: number, to: number): boolean {
  if (army.squads[to].length >= CAMPAIGN.squadCap || army.squads[to].includes(id)) return false;
  army.squads = army.squads.map((ids) => ids.filter((x) => x !== id));
  army.squads[to].push(id);
  return true;
}

export interface BattleResult {
  won: boolean;
  kills: Map<number, number>; // soldier id -> kills
  fallen: number[]; // soldier ids that went down
  fallenHeroes: number[];
  housesStanding: number;
}

export interface Report { gold: number; dead: Soldier[]; survived: Soldier[]; injured: Hero[] }

/** Settle a battle: xp, gold, and the coin flip for every soldier who went down. */
export function settle(army: Army, res: BattleResult, rand: () => number): Report {
  for (const h of army.heroes) h.injured = Math.max(0, h.injured - 1);
  const gold = res.housesStanding * CAMPAIGN.goldPerHouse + [...res.kills.values()].reduce((a, b) => a + b, 0) * CAMPAIGN.goldPerKill;
  army.gold += gold;
  for (const [id, k] of res.kills) { const s = army.soldiers.find((x) => x.id === id); if (s) s.xp += k * CAMPAIGN.xpPerKill; }
  const dead: Soldier[] = [], survived: Soldier[] = [];
  for (const id of res.fallen) (rand() < CAMPAIGN.deathChance ? dead : survived).push(soldier(army, id));
  army.soldiers = army.soldiers.filter((s) => !dead.includes(s));
  army.squads = army.squads.map((ids) => ids.filter((id) => !dead.some((d) => d.id === id)));
  const injured = army.heroes.filter((h) => res.fallenHeroes.includes(h.id));
  for (const h of injured) h.injured = 1 + (rand() < 0.5 ? 1 : 0);
  return { gold, dead, survived, injured };
}
