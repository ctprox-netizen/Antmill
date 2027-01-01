// 기질 · 부상 · 흉터: a few soldiers born with a rare 기질, each wound a kind of its own, each healed wound maybe a scar.
// All drawn from their own seeded streams (the army's seed and the soldier's id or the hiring cell), so they never move the campaign's own dice: the same run plays the same with or without them.
import { rng } from './hex.ts';
import { TRAIT, TRAITS, TRAIT_ALIAS, WOUNDS, type TraitId, type TraitMods, type WoundId } from './data.ts';

export interface Born { traits: TraitId[] }
/** Anything that carries 기질: a soldier (or a hiring cell's would-be soldier). */
export interface Traited { legendWins?: number; traits?: TraitId[]; scars?: TraitId[]; hurt?: boolean; wound?: WoundId }

const RARE = (Object.keys(TRAITS) as TraitId[]).filter((t) => TRAITS[t].rare);

/** A recruit's 기질 from a key (fixed: the same key always gives the same soldier): most have none. */
export function bornTraits(key: number): Born {
  const r = rng(Math.abs(Math.floor(key)) % 2147483646 + 1);
  for (let i = 0; i < 3; i++) r(); // the first draws of a fresh stream are close for close keys
  return { traits: r() < TRAIT.born ? [RARE[Math.floor(r() * RARE.length)]] : [] };
}
/** 기질 축소: an old save's or legend's 기질 put on the nearest kept (or dropped), so none stays a name with no effect. */
export function fixTraits(s: { traits?: TraitId[]; scars?: TraitId[] }) {
  const one = (t: string): TraitId | null => (t in TRAITS ? (t as TraitId) : TRAIT_ALIAS[t] ?? null);
  const list = (l?: TraitId[]) => l && [...new Set(l.map(one).filter((t): t is TraitId => !!t))];
  if (s.traits) s.traits = list(s.traits);
  if (s.scars) s.scars = list(s.scars);
  delete (s as { hidden?: unknown }).hidden; // 숨은 기질 (0.326.0 이전)
}
/** The key of a soldier already in the army (start, events, rescues): the run and its id. */
export const soldierKey = (seed: number, id: number) => seed * 7919 + id * 104729 + 17;
/** The key of a cell on a village's hiring board. */
export const slotKey = (seed: number, row: number, people: number, col: number, kind: string) =>
  seed * 31337 + (row + 3) * 7121 + people * 613 + col * 97 + [...kind].reduce((a, c) => a + c.charCodeAt(0), 0) * 13;

/** Give a soldier its 기질 if it has none yet (old saves, and those who joined other than by hiring). */
export function ensureTraits(seed: number, s: Traited & { id: number }) {
  if (s.traits) return;
  s.traits = bornTraits(soldierKey(seed, s.id)).traits;
}
/** A soldier's 기질 and scars. */
export function shownTraits(seed: number, s: Traited & { id: number }): { traits: TraitId[]; scars: TraitId[] } {
  return { traits: s.traits ?? bornTraits(soldierKey(seed, s.id)).traits, scars: s.scars ?? [] };
}
/** Everything that bears on a soldier's numbers: its 기질, its scars, and the wound it carries. */
export function soldierMods(seed: number, s: Traited & { id: number }): TraitMods {
  const t = shownTraits(seed, s), list = [...t.traits, ...t.scars].map((x) => TRAITS[x].mods);
  if (s.hurt) list.push(WOUNDS[s.wound ?? 'body'].mods);
  const m: TraitMods = {};
  for (const x of list) for (const k of Object.keys(x) as (keyof TraitMods)[]) m[k] = (m[k] ?? 0) + x[k]!;
  return m;
}
/** Which wound a fall leaves, from its own stream. */
export function rollWound(seed: number, id: number, island: number, n = 0): WoundId {
  const r = rng((seed * 52711 + id * 3301 + island * 977 + n * 131) % 2147483646 + 1); r(); r();
  return (['arm', 'leg', 'head', 'body'] as const)[Math.floor(r() * 4)];
}
/** A wound heals: maybe a scar of its kind (not one already carried: each part scars once; no cap on how many). */
export function rollScar(seed: number, s: Traited & { id: number }, island: number): TraitId | null {
  const scar = WOUNDS[s.wound ?? 'body'].scar;
  if ((s.scars ?? []).includes(scar)) return null;
  const r = rng((seed * 9001 + s.id * 7703 + island * 389) % 2147483646 + 1); r(); r();
  return r() < TRAIT.scarChance ? scar : null;
}
/** One line for a tooltip or a report: 기질 names. */
export const traitNames = (ids: TraitId[]) => ids.map((t) => TRAITS[t].name).join(', ');
