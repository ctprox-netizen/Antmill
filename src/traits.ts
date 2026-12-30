// 기질 · 부상 · 흉터: each soldier born with a 기질 (now and then a second, hidden till the first fight), each wound a kind of
// its own, each healed wound maybe a scar. All drawn from their own seeded streams (the army's seed and the soldier's id or
// the hiring cell), so they never move the campaign's own dice: the same run plays the same with or without them.
import { rng } from './hex.ts';
import { CORE } from './core.ts'; // 시험판 2: no 기질 at all (wounds stay)
import { TRAIT, TRAITS, TRAIT_ALIAS, WOUNDS, type TraitId, type TraitMods, type WoundId } from './data.ts';

export interface Born { traits: TraitId[]; hidden?: TraitId }
/** Anything that carries 기질: a soldier (or a hiring cell's would-be soldier). */
export interface Traited { legendWins?: number; traits?: TraitId[]; hidden?: TraitId; scars?: TraitId[]; hurt?: boolean; wound?: WoundId }

const ALL = Object.keys(TRAITS) as TraitId[];
const GOOD = ALL.filter((t) => TRAITS[t].good && !TRAITS[t].mixed && !TRAITS[t].rare && !TRAITS[t].scar);
const BAD = ALL.filter((t) => !TRAITS[t].good && !TRAITS[t].scar);
const MIXED = ALL.filter((t) => TRAITS[t].mixed);
const RARE = ALL.filter((t) => TRAITS[t].rare);
const clash = (a: TraitId, b: TraitId) => a === b || !!TRAITS[a].not?.includes(b) || !!TRAITS[b].not?.includes(a);

/** A recruit's 기질 from a key (fixed: the same key always gives the same soldier). Now and then none at all (평범함). */
export function bornTraits(key: number): Born {
  if (CORE) return { traits: [] };
  const r = rng(Math.abs(Math.floor(key)) % 2147483646 + 1);
  for (let i = 0; i < 3; i++) r(); // the first draws of a fresh stream are close for close keys
  const from = (list: TraitId[], not?: TraitId) => { const ok = list.filter((t) => !not || !clash(t, not)); return ok[Math.floor(r() * ok.length)]; };
  const roll = r(), kind = r(), pick = r(); // always the same draws, so one chance does not move the next
  const first = roll < TRAIT.none ? undefined
    : kind < TRAIT.rare ? from(RARE) : kind < TRAIT.rare + TRAIT.mixed ? from(MIXED) : pick < TRAIT.goodShare ? from(GOOD) : from(BAD);
  const born: Born = { traits: first ? [first] : [] };
  if (r() < TRAIT.second) { const w = r(); born.hidden = from(w < TRAIT.secondGood ? GOOD : w < TRAIT.secondGood + TRAIT.secondMixed ? MIXED : BAD, first); }
  // very seldom a third: a second 기질 in plain sight (drawn after all the rest, so no other soldier changes)
  if (first && born.hidden && r() < TRAIT.third) {
    const w = r(), list = w < TRAIT.secondGood ? GOOD : w < TRAIT.secondGood + TRAIT.secondMixed ? MIXED : BAD;
    const ok = list.filter((t) => !clash(t, first) && !clash(t, born.hidden!));
    if (ok.length) born.traits.push(ok[Math.floor(r() * ok.length)]);
  }
  return born;
}
/** 기질 축소: an old save's or legend's 기질 put on the nearest kept (or dropped), so none stays a name with no effect. */
export function fixTraits(s: { traits?: TraitId[]; hidden?: TraitId; scars?: TraitId[] }) {
  const one = (t: string): TraitId | null => (t in TRAITS ? (t as TraitId) : TRAIT_ALIAS[t] ?? null);
  const list = (l?: TraitId[]) => l && [...new Set(l.map(one).filter((t): t is TraitId => !!t))];
  if (s.traits) s.traits = list(s.traits);
  if (s.scars) s.scars = list(s.scars);
  if (s.hidden !== undefined) { const h = one(s.hidden); if (h && !s.traits?.includes(h)) s.hidden = h; else delete s.hidden; }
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
  if (CORE) return { traits: [], hidden: false, scars: [] };
  const b = s.traits ? { traits: s.traits, hidden: s.hidden } : bornTraits(soldierKey(seed, s.id));
  return { traits: b.traits, hidden: !!b.hidden, scars: s.scars ?? [] };
}
/** Everything that bears on a soldier's numbers: its 기질 (the hidden one too: it is there before anyone knows), its scars,
 *  and the wound it carries. known: only what the player knows of (the cards: a hidden 기질 must not show in the numbers). */
export function soldierMods(seed: number, s: Traited & { id: number }, known = false): TraitMods {
  const b = s.traits ? { traits: s.traits, hidden: s.hidden } : bornTraits(soldierKey(seed, s.id));
  const list = CORE ? [] : [...b.traits, ...(b.hidden && !known ? [b.hidden] : []), ...(s.scars ?? [])].map((t) => TRAITS[t].mods);
  if (s.hurt) list.push(WOUNDS[s.wound ?? 'body'].mods);
  const m: TraitMods = {};
  for (const x of list) for (const k of Object.keys(x) as (keyof TraitMods)[]) m[k] = (m[k] ?? 0) + x[k]!;
  return m;
}
/** Which wound a fall leaves, from its own stream. */
export function rollWound(seed: number, id: number, island: number, n = 0): WoundId {
  const r = rng((seed * 52711 + id * 3301 + island * 977 + n * 131) % 2147483646 + 1); r(); r();
  // the part first (팔 · 다리 · 머리 · 몸통 alike), then for a limb its side, half and half
  const part = Math.floor(r() * 4), left = r() < 0.5;
  return part === 0 ? (left ? 'armL' : 'armR') : part === 1 ? (left ? 'legL' : 'legR') : part === 2 ? 'head' : 'body';
}
/** A wound heals: maybe a scar of its kind (not one already carried: each part and side scars once; no cap on how many). */
export function rollScar(seed: number, s: Traited & { id: number }, island: number): TraitId | null {
  if (CORE) return null;
  const scar = WOUNDS[s.wound ?? 'body'].scar;
  if ((s.scars ?? []).includes(scar)) return null;
  const r = rng((seed * 9001 + s.id * 7703 + island * 389) % 2147483646 + 1); r(); r();
  return r() < TRAIT.scarChance ? scar : null;
}
/** One line for a tooltip or a report: 기질 names. */
export const traitNames = (ids: TraitId[]) => ids.map((t) => TRAITS[t].name).join(', ');
