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

export function save(store: Store, army: Army, at: At) {
  const { rand: _, ...rest } = army;
  store.setItem(army.developerMode ? DEV_KEY : KEY, JSON.stringify({ format: FORMAT, at, army: rest }));
}

export function load(store: Store, developer = false): Saved | null {
  try {
    const raw = store.getItem(developer ? DEV_KEY : KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!!s.army?.developerMode !== developer || s.format !== FORMAT || !s.army?.route || !Array.isArray(s.army.heroes) || !Array.isArray(s.army.soldiers) || (!s.army.heroes.length && !s.army.soldiers.length)) return null; // a landing preview is not a started expedition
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
    return { at: s.at === 'here' ? 'here' : 'map', army: fixEquipment(restoreDeveloperGold({ relics: [], equipmentInventory: {}, ...s.army, rand: rng(s.army.seed * 31 + s.army.nextId) })) }; // fixEquipment: the pieces cut in the rework // a run saved before relics has none
  } catch {
    return null;
  }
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
export const forget = (store: Store, developer = false) => store.removeItem(developer ? DEV_KEY : KEY);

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
