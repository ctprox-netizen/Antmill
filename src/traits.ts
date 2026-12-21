// 기질 · 부상 · 흉터: each soldier born with a 기질 (now and then a second, hidden till the first fight), each wound a kind of
// its own, each healed wound maybe a scar. All drawn from their own seeded streams (the army's seed and the soldier's id or
// the hiring cell), so they never move the campaign's own dice: the same run plays the same with or without them.
import { rng } from './hex.ts';
import { TRAIT, TRAITS, WOUNDS, type TraitId, type TraitMods, type WoundId } from './data.ts';

export interface Born { traits: TraitId[]; hidden?: TraitId }
/** Anything that carries 기질: a soldier (or a hiring cell's would-be soldier). */
export interface Traited { traits?: TraitId[]; hidden?: TraitId; scars?: TraitId[]; hurt?: boolean; wound?: WoundId }

const ALL = Object.keys(TRAITS) as TraitId[];
const GOOD = ALL.filter((t) => TRAITS[t].good && !TRAITS[t].rare && !TRAITS[t].scar);
const BAD = ALL.filter((t) => !TRAITS[t].good && !TRAITS[t].scar);
const RARE = ALL.filter((t) => TRAITS[t].rare);
const clash = (a: TraitId, b: TraitId) => a === b || TRAITS[a].not === b || TRAITS[b].not === a;

/** A recruit's 기질 from a key (fixed: the same key always gives the same soldier). */
export function bornTraits(key: number): Born {
  const r = rng(Math.abs(Math.floor(key)) % 2147483646 + 1);
  for (let i = 0; i < 3; i++) r(); // the first draws of a fresh stream are close for close keys
  const from = (list: TraitId[], not?: TraitId) => { const ok = list.filter((t) => !not || !clash(t, not)); return ok[Math.floor(r() * ok.length)]; };
  const first = r() < TRAIT.rare ? from(RARE) : r() < TRAIT.goodShare ? from(GOOD) : from(BAD);
  const born: Born = { traits: [first] };
  if (r() < TRAIT.second) born.hidden = from(r() < TRAIT.secondGood ? GOOD : BAD, first);
  return born;
}
/** The key of a soldier already in the army (start, events, rescues): the run and its id. */
export const soldierKey = (seed: number, id: number) => seed * 7919 + id * 104729 + 17;
/** The key of a cell on a village's hiring board. */
export const slotKey = (seed: number, row: number, people: number, col: number, kind: string) =>
  seed * 31337 + (row + 3) * 7121 + people * 613 + col * 97 + [...kind].reduce((a, c) => a + c.charCodeAt(0), 0) * 13;

/** Give a soldier its 기질 if it has none yet (old saves, and those who joined other than by hiring). */
export function ensureTraits(seed: number, s: Traited & { id: number }) {
  if (s.traits) return;
  const b = bornTraits(soldierKey(seed, s.id));
  s.traits = b.traits;
  if (b.hidden) s.hidden = b.hidden;
}
/** What the player can see of a soldier's 기질 (the hidden one stays a question mark). */
export function shownTraits(seed: number, s: Traited & { id: number }): { traits: TraitId[]; hidden: boolean; scars: TraitId[] } {
  const b = s.traits ? { traits: s.traits, hidden: s.hidden } : bornTraits(soldierKey(seed, s.id));
  return { traits: b.traits, hidden: !!b.hidden, scars: s.scars ?? [] };
}
/** Everything that bears on a soldier's numbers: its 기질 (the hidden one too: it is there before anyone knows), its scars,
 *  and the wound it carries. known: only what the player knows of (the cards: a hidden 기질 must not show in the numbers). */
export function soldierMods(seed: number, s: Traited & { id: number }, known = false): TraitMods {
  const b = s.traits ? { traits: s.traits, hidden: s.hidden } : bornTraits(soldierKey(seed, s.id));
  const list = [...b.traits, ...(b.hidden && !known ? [b.hidden] : []), ...(s.scars ?? [])].map((t) => TRAITS[t].mods);
  if (s.hurt) list.push(WOUNDS[s.wound ?? 'body'].mods);
  const m: TraitMods = {};
  for (const x of list) for (const k of Object.keys(x) as (keyof TraitMods)[]) m[k] = (m[k] ?? 0) + x[k]!;
  return m;
}
/** Which wound a fall leaves, from its own stream. */
export function rollWound(seed: number, id: number, island: number, n = 0): WoundId {
  const r = rng((seed * 52711 + id * 3301 + island * 977 + n * 131) % 2147483646 + 1); r(); r();
  const list = Object.keys(WOUNDS) as WoundId[];
  return list[Math.floor(r() * list.length)];
}
/** A wound heals: maybe a scar of its kind (not one already carried, and not past the most a soldier may carry). */
export function rollScar(seed: number, s: Traited & { id: number }, island: number): TraitId | null {
  const scar = WOUNDS[s.wound ?? 'body'].scar;
  if ((s.scars ?? []).includes(scar) || (s.scars?.length ?? 0) >= TRAIT.maxScars) return null;
  const r = rng((seed * 9001 + s.id * 7703 + island * 389) % 2147483646 + 1); r(); r();
  return r() < TRAIT.scarChance ? scar : null;
}
/** One line for a tooltip or a report: 기질 names. */
export const traitNames = (ids: TraitId[]) => ids.map((t) => TRAITS[t].name).join(', ');
