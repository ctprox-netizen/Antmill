// The run in progress, kept in localStorage so it can be continued later. Pure apart from the storage passed in.
import { rng } from './hex.ts';
import type { Army } from './army.ts';

/** Where the run stood: on the route map, or at the place just entered (a village, or a battle not yet won). */
export type At = 'map' | 'here';
export interface Saved { army: Army; at: At }

const KEY = 'isles-run';
const FORMAT = 3; // 2: heroes by weapon, with skills; 3: the branching chapter map

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function save(store: Store, army: Army, at: At) {
  const { rand: _, ...rest } = army;
  store.setItem(KEY, JSON.stringify({ format: FORMAT, at, army: rest }));
}

export function load(store: Store): Saved | null {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s.format !== FORMAT || !s.army?.route) return null;
    // the run's random stream is not kept; a fresh one from where the run stands is just as good
    return { at: s.at === 'here' ? 'here' : 'map', army: { relics: [], ...s.army, rand: rng(s.army.seed * 31 + s.army.nextId) } }; // a run saved before relics has none
  } catch {
    return null;
  }
}

export const forget = (store: Store) => store.removeItem(KEY);
