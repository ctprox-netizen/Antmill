import { heroDef, heroLook } from './heroes.ts';
import { RELICS, PEOPLES } from './data.ts';
// The run in progress, kept in localStorage so it can be continued later. Pure apart from the storage passed in.
import { rng } from './hex.ts';
import { extendChapter4 } from './route.ts';
import { fixEquipment, restoreDeveloperGold, type Army } from './army.ts';

/** Where the run stood: on the route map, or at the place just entered (a village, or a battle not yet won). */
export type At = 'map' | 'here';
export interface Saved { army: Army; at: At }

const KEY = 'isles-run';
const DEV_KEY = 'isles-run-developer';
const FORMAT = 3; // 2: heroes by weapon, with skills; 3: the branching chapter map

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** 0.244.3 저장 보호: a short check over the stored text, so a save cut short or garbled is known as such. */
export const sumOf = (text: string) => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
const bakKey = (key: string, n: 1 | 2) => `${key}:bak${n}`;
const orphanKey = (key: string) => `${key}:orphan`;
/** What the last load found: the time of the save it read, whether that came from a backup, or why none could be read. */
export type LoadReport = { t?: number; recovered?: boolean; problem?: 'corrupt' | 'future' };
export let loadReport: LoadReport = {};
/** Whole and checked: the parsed object of a stored text, or null (cut short, garbled, or its check does not match). */
function intact(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return null;
    if (typeof s.sum === 'string') { const { sum, ...rest } = s; if (sumOf(JSON.stringify(rest)) !== sum) return null; }
    return s;
  } catch { return null; }
}

/** Saves the run; returns when it was saved. The save before it is kept as the first backup (and that one as the second),
 *  so a save spoilt on the disk can be recovered — a backup is never used to undo a lost battle. Throws when it cannot be
 *  written (storage full or blocked), after giving up the backups to make room, so the game can warn. */
export function save(store: Store, army: Army, at: At, now = Date.now()): number {
  const key = army.developerMode ? DEV_KEY : KEY;
  const { rand: _, ...rest } = army;
  const body = JSON.stringify({ format: FORMAT, at, t: now, army: rest });
  const text = body.slice(0, -1) + `,"sum":"${sumOf(body)}"}`;
  let prev: string | null = null;
  try { prev = store.getItem(key); } catch { /* unreadable: nothing to keep */ }
  if (prev && prev !== text && intact(prev)?.format === FORMAT) {
    try { const b1 = store.getItem(bakKey(key, 1)); if (b1) store.setItem(bakKey(key, 2), b1); store.setItem(bakKey(key, 1), prev); }
    catch { try { store.removeItem(bakKey(key, 2)); } catch { /* */ } }
  }
  const put = () => { store.setItem(key, text); if (store.getItem(key) !== text) throw new Error('save did not read back'); };
  try { put(); } catch (e) {
    try { store.removeItem(bakKey(key, 2)); put(); } catch {
      try { store.removeItem(bakKey(key, 1)); put(); } catch { throw e; }
    }
  }
  return now;
}

/** One stored run, read and brought up to date: null when it is not a whole save of this game, 'future' when a newer game made it. */
function parseRun(raw: string | null, developer: boolean): { saved: Saved; t?: number } | 'future' | 'empty' | null {
  const s = intact(raw) as any;
  if (!s) return null;
  if (typeof s.format === 'number' && s.format > FORMAT) return 'future';
  try {
    if (!!s.army?.developerMode !== developer || s.format !== FORMAT || !s.army?.route || !Array.isArray(s.army.heroes) || !Array.isArray(s.army.soldiers) || (!s.army.heroes.length && !s.army.soldiers.length)) return 'empty'; // a landing preview is not a started expedition (whole, but nothing to go on with)
    // the run's random stream is not kept; a fresh one from where the run stands is just as good
    for (const h of s.army.heroes) { const d = heroDef(h.id); if (d) { h.name = d.name; h.look = heroLook(d.id); } if (h.level !== undefined) { delete h.level; delete h.xp; h.perks = []; } } // 레벨이 없어진 뒤: 장수는 정해진 인물, 기술은 명부에서
    s.army.relics = (s.army.relics ?? []).filter((r: string) => r in RELICS); // 사기 유물(부대 깃발·기도서·해골 전리품)이 없어진 뒤
    for (const x of s.army.soldiers) { // 부상 · 흉터 before left and right: the old arm and leg went to the right
      if (x.wound === 'arm' || x.wound === 'leg') x.wound += 'R';
      if (Array.isArray(x.scars)) x.scars = x.scars.map((t: string) => t === 'stiffArm' || t === 'limp' ? t + 'R' : t);
    }
    if (!s.army.peoples?.length) { // 0.233.1까지: the five peoples picked before the voyage were dropped on landing; a foe people still on the road (or the ally) says it was taken along
      const foe = [...(s.army.route.peoples ?? []), s.army.ally].filter((o) => typeof o === 'string' && o.startsWith('f_'));
      if (foe.length) s.army.peoples = [...new Set([...PEOPLES, ...foe])];
    }
    extendChapter4(s.army.route); // 4장: the road past the coast, for a run saved with the coast alone
    if (!s.army.heroSquads) { for (const h of s.army.heroes ?? []) if (!h.squad) h.squad = 1; s.army.heroSquads = true; } // a hero that stood apart now leads 1부대
    return { t: typeof s.t === 'number' ? s.t : undefined, saved: { at: s.at === 'here' ? 'here' : 'map', army: fixEquipment(restoreDeveloperGold({ relics: [], equipmentInventory: {}, ...s.army, rand: rng(s.army.seed * 31 + s.army.nextId) })) } }; // fixEquipment: the pieces cut in the rework // a run saved before relics has none
  } catch {
    return null;
  }
}

/** The run in progress. A save spoilt on the disk is recovered from the last good one before it (the spoilt one is kept
 *  aside, never thrown away); one that cannot be read at all is kept aside too, and loadReport says why. */
export function load(store: Store, developer = false): Saved | null {
  loadReport = {};
  const key = developer ? DEV_KEY : KEY;
  let main: string | null = null;
  try { main = store.getItem(key); } catch { return null; }
  if (!main) return null; // nothing saved, or the run was ended: a backup never brings an ended run back
  const first = parseRun(main, developer);
  if (first === 'empty') return null;
  if (first && first !== 'future') { loadReport = { t: first.t }; return first.saved; }
  const keepAside = () => { try { if (store.getItem(orphanKey(key)) !== main) store.setItem(orphanKey(key), main!); } catch { /* no room: it stays where it is */ } };
  if (first !== 'future') for (const n of [1, 2] as const) {
    let raw: string | null = null;
    try { raw = store.getItem(bakKey(key, n)); } catch { /* */ }
    const r = parseRun(raw, developer);
    if (r && r !== 'future' && r !== 'empty') {
      keepAside();
      try { store.setItem(key, raw!); } catch { /* read from the backup this time */ }
      loadReport = { t: r.t, recovered: true };
      return r.saved;
    }
  }
  keepAside();
  loadReport = { problem: first === 'future' ? 'future' : 'corrupt' };
  return null;
}

// Equipment is a device-wide discovery collection, like relics.
const GEAR_SEEN = 'isles-equipment-seen';
export function seenEquipment(store: Pick<Storage, 'getItem'>): Record<string, number> {
  try { return JSON.parse(store.getItem(GEAR_SEEN) ?? '{}') ?? {}; } catch { return {}; }
}
export function noteEquipment(store: Pick<Storage, 'getItem' | 'setItem'>, id: string) {
  const seen = seenEquipment(store);
  if (seen[id]) return;
  seen[id] = 1;
  try { store.setItem(GEAR_SEEN, JSON.stringify(seen)); } catch { /* no storage */ }
}
/** The run is over (won, lost or given up): its save and its backups go, so no backup can bring it back. */
export const forget = (store: Store, developer = false) => { const key = developer ? DEV_KEY : KEY; store.removeItem(key); for (const k of [bakKey(key, 1), bakKey(key, 2)]) try { store.removeItem(k); } catch { /* */ } };

/** 0.244.3 영구 데이터 보호: unlocks, deeds, the codex, legends and the like — everything kept from run to run but the
 *  settings, the run in progress and the war record (large; it goes into the save file and exports) — copied into one
 *  checked backup. A value found garbled is put back from it, and if all of it is gone at once (the storage wiped) all of
 *  it is. A value removed on purpose (a perk spent) is simply left out of the next copy. */
const PERM_BAK = 'isles:perm-bak';
export const PERM_CORE = ['isles-deeds', 'isles.cleared', 'isles.legends', 'isles.foeBosses', 'isles-boss-beaten', 'isles-relics-seen', 'isles-equipment-seen'];
const runKey = (k: string) => k === KEY || k === DEV_KEY || k.startsWith(KEY + ':') || k.startsWith(DEV_KEY + ':');
/** Which keys are lasting progress: the game's own keys, less the settings (keep), the runs, the backups and the war record. */
export const permanentKeys = (all: string[], keep: Set<string>) => all.filter((k) => /^isles[-.:]/.test(k) && !keep.has(k) && !runKey(k) && !k.startsWith('isles:') && k !== 'isles-run-history-v1');
const healthy = (v: string | null) => { if (v === null) return false; try { JSON.parse(v); return true; } catch { return false; } };
/** Puts back what was lost, then takes a fresh copy; returns how many values were put back. */
export function guardPermanent(store: Store, all: string[], keep: Set<string>): number {
  let data: Record<string, string> = {};
  try { const b = intact(store.getItem(PERM_BAK)); if (b && b.data && typeof b.data === 'object') data = b.data as Record<string, string>; } catch { /* */ }
  let restored = 0;
  const wiped = !PERM_CORE.some((k) => { try { return store.getItem(k) !== null; } catch { return false; } }) && PERM_CORE.some((k) => k in data);
  for (const [k, v] of Object.entries(data)) {
    let cur: string | null = null; try { cur = store.getItem(k); } catch { /* */ }
    if (typeof v === 'string' && ((wiped && cur === null) || (cur !== null && !healthy(cur) && healthy(v)))) { try { store.setItem(k, v); restored++; } catch { /* */ } }
  }
  snapshotPermanent(store, restored ? [...new Set([...all, ...Object.keys(data)])] : all, keep, data);
  return restored;
}
export function snapshotPermanent(store: Store, all: string[], keep: Set<string>, old?: Record<string, string>) {
  if (!old) { old = {}; try { const b = intact(store.getItem(PERM_BAK)); if (b?.data) old = b.data as Record<string, string>; } catch { /* */ } }
  const next: Record<string, string> = {};
  for (const k of permanentKeys(all, keep)) { let v: string | null = null; try { v = store.getItem(k); } catch { /* */ } if (healthy(v)) next[k] = v!; else if (v !== null && k in old) next[k] = old[k]; }
  const body = JSON.stringify({ t: Date.now(), data: next });
  try { store.setItem(PERM_BAK, body.slice(0, -1) + `,"sum":"${sumOf(body)}"}`); } catch { /* no room: the last copy stays */ }
}

// ---------- relics ever taken: kept apart from the run, for the codex ----------
const SEEN = 'isles-relics-seen';
/** How many times each relic has been taken, over every run on this device. */
export function seenRelics(store: Pick<Storage, 'getItem'>): Record<string, number> {
  try { return JSON.parse(store.getItem(SEEN) ?? '{}') ?? {}; } catch { return {}; }
}
export function noteRelic(store: Store, r: string) {
  const seen = seenRelics(store);
  seen[r] = (seen[r] ?? 0) + 1;
  try { store.setItem(SEEN, JSON.stringify(seen)); } catch { /* storage full or blocked */ }
}

// ---------- 특전: earned by clearing chapter 1, spent by the next run started (one run each time it is earned) ----------
const PERK = 'isles-perk-earned';
export const perkEarned = (store: Pick<Storage, 'getItem'>) => { try { return store.getItem(PERK) === '1'; } catch { return false; } };
export function earnPerk(store: Pick<Storage, 'setItem'>) { try { store.setItem(PERK, '1'); } catch { /* no storage */ } }
export function spendPerk(store: Pick<Storage, 'removeItem'>) { try { store.removeItem(PERK); } catch { /* no storage */ } }
