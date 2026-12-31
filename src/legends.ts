// 전설의 용사: a named soldier who lived through a whole campaign, kept on this device past the run.
import { fixTraits } from './traits.ts';
// In later runs one now and then stays at a village's inn and can be hired again: the same name, 기질 and scars,
// back at the first rung of his people's line, his strength to be won again (0.316: 다시 등장하되 강함은 처음부터). Killed in a won fight he is gone for good (a lost fight is fought again,
// so it takes no one). Pure: the store is passed in.
import { ORIGINS, PROMOTIONS, UNITS, isHouse, type Origin, type TraitId, type UnitKind } from './data.ts';
import type { Army, Soldier, SoldierHistory } from './army.ts';
import type { Place } from './route.ts';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export const LEGEND = {
  max: 6, // kept at once: a seventh pushes out the oldest
  chance: 0.3, // a village's inn has one, if any are left to meet this run
  extra: 20, // gold on top of what his people's recruit costs here: a known name and known 기질, nothing stronger
};
export interface Legend {
  key: string;
  name: string;
  nickname?: string;
  origin: Origin;
  /** the kind he ended the campaign as */
  was: UnitKind;
  traits?: TraitId[];
  scars?: TraitId[];
  /** the 난이도 단계 of each campaign he finished, first to last */
  wins: number[];
  /** battles fought, over every run */
  battles: number;
  kills: number;
  /** his whole 전투 이력 over every run (older saves: battles and kills alone) */
  history?: SoldierHistory;
}
const KEY = 'isles.legends';

export function readLegends(store: Store): Legend[] {
  try { const x = JSON.parse(store.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x.filter((l) => l && l.key && l.name && l.origin in ORIGINS && l.was in UNITS).map((l: Legend) => { fixTraits(l); return l; }) : []; } catch { return []; }
}
function write(store: Store, list: Legend[]) { try { store.setItem(KEY, JSON.stringify(list.slice(-LEGEND.max))); } catch { /* full or private: this one is not kept */ } }

/** Who of a finished campaign may be kept: named, a people's soldier (not a prisoner), alive. A 귀족 never is, but for one kept before the rule. */
export const canBeLegend = (s: Soldier) => !!s.name && !!UNITS[s.kind].origin && (!isHouse(UNITS[s.kind].origin) || !!s.legend);

/** Keep a soldier who finished a campaign (or, if he already was one, add this campaign to his record). */
export function keepLegend(store: Store, s: Soldier, level: number): Legend | null {
  if (!canBeLegend(s)) return null;
  const list = readLegends(store), key = s.legend ?? `${Date.now().toString(36)}-${s.id}`;
  const old = list.find((l) => l.key === key);
  const h = s.history;
  const known = [...(s.traits ?? []), ...(s.hidden && !(s.traits ?? []).includes(s.hidden) ? [s.hidden] : [])]; // a hidden 기질 shows by now
  const l: Legend = {
    key, name: s.name!, ...(s.nickname ? { nickname: s.nickname } : {}), origin: UNITS[s.kind].origin!, was: s.kind,
    ...(known.length ? { traits: known } : {}), ...(s.scars?.length ? { scars: [...s.scars] } : {}),
    wins: [...(old?.wins ?? []), level], battles: 0, kills: 0,
  };
  // his record: a soldier begun from it (carried) holds every run's already; one hired before records were carried adds his run to it
  const was = h?.carried ? undefined : old && legendHistory(old);
  const all: SoldierHistory = { battles: 0, kills: 0, survived: 0, falls: 0, bestIsland: 0, ...was };
  if (h) {
    const add = (k: 'battles' | 'kills' | 'survived' | 'falls' | 'wounds' | 'recoveries' | 'stops' | 'saves' | 'held' | 'clutch') => { all[k] = (was?.[k] ?? 0) + (h[k] ?? 0); };
    add('battles'); add('kills'); add('survived'); add('falls'); add('wounds'); add('recoveries');
    for (const k of ['stops', 'saves', 'held', 'clutch'] as const) if (h[k] || was?.[k]) add(k);
    all.bestIsland = Math.max(was?.bestIsland ?? 0, h.bestIsland ?? 0);
  }
  delete all.carried;
  l.history = all; l.battles = all.battles; l.kills = all.kills;
  write(store, [...list.filter((x) => x.key !== key), l]);
  return l;
}
/** A legend's whole 전투 이력 (an older save kept only battles and kills). */
export const legendHistory = (l: Legend): SoldierHistory => l.history ? { ...l.history } : { battles: l.battles, kills: l.kills, survived: 0, falls: 0, bestIsland: 0 };
/** Fallen in a won fight: gone from the device. */
export function loseLegend(store: Store, key: string) { write(store, readLegends(store).filter((l) => l.key !== key)); }

/** The first rung of his line: a people's recruit, a house's retainer. Whatever he ended as, he climbs again. */
export const legendStart = (l: Pick<Legend, 'origin'>): UnitKind => ORIGINS[l.origin].recruit;
/** Campaigns he finished: his record only, no strength. */
export const legendWins = (l: Legend) => l.wins.length;
/** What hiring him costs here. */
export const legendCost = (army: Army, base: number) => base + LEGEND.extra;

/** The legend staying at this village's inn, settled the first time it is asked (kept with the place, so a reload shows the same).
 *  None in 개발자 모드 or the tutorial-free practice; one already met this run never comes twice. */
export function legendAt(army: Army, village: Place, store: Store, roll: number): Legend | null {
  if (village.legend === undefined) {
    const met = new Set(army.legendsMet ?? []);
    const free = readLegends(store).filter((l) => !met.has(l.key));
    village.legend = !army.developerMode && free.length && roll < LEGEND.chance ? free[Math.floor((roll / LEGEND.chance) * free.length) % free.length].key : null;
    if (village.legend) (army.legendsMet ??= []).push(village.legend); // offered once a run, hired or not
  }
  if (!village.legend || village.legendHired) return null;
  return readLegends(store).find((l) => l.key === village.legend) ?? null;
}

/** The soldier a hired legend becomes: his name, nickname, 기질, scars and record, at his line's first rung, with no bonus. */
export function legendSoldier(army: Army, l: Legend): Soldier {
  return {
    id: army.nextId++, kind: legendStart(l), xp: 0, joinedAt: army.island, legend: l.key, name: l.name, ...(l.nickname ? { nickname: l.nickname } : {}),
    ...(l.traits?.length ? { traits: [...l.traits] } : {}), ...(l.scars?.length ? { scars: [...l.scars] } : {}),
    priorHistory: legendHistory(l),
    history: { ...legendHistory(l), carried: true }, // his 전투 이력 goes on from every run before
  };
}
export const isHouseLegend = (l: Legend) => isHouse(l.origin);
