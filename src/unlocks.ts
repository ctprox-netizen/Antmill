import { FOE_PEOPLES, PEOPLES, type FoePeople, type Origin } from './data.ts';

/** The level whose win opens an island people; the three not named are there from the first run. */
export const PEOPLE_OPEN_AT: Partial<Record<Origin, number>> = { wetland: 1, nomad: 2 };
/** The island peoples a run can meet (`cleared`: the highest level won, -1 none). */
export const openPeoples = (cleared: number): Origin[] => PEOPLES.filter((o) => cleared >= (PEOPLE_OPEN_AT[o] ?? -1));

/** 적 세력 플레이어블: a foe realm's host may be taken along as one of the run's five peoples once its boss has fallen this often. */
export const FOE_UNLOCK = 3;
/** 0.239.0: the foe peoples stay unseen till 승천 3 has been won once (no picker at all before it, the army sails with the five
 *  island peoples); from then a foe realm's boss counts toward its unlock (at any level) and a run may take one foe people,
 *  two once 승천 6 has been won. */
export const FOE_OPEN_AT = 3, FOE_TWO_AT = 6;
export const foeSlots = (cleared: number) => (cleared >= FOE_TWO_AT ? 2 : cleared >= FOE_OPEN_AT ? 1 : 0);
const KEY = 'isles.foeBosses';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** How often each foe realm's boss has fallen (runs of every level; not 개발자 모드). */
export function foeBossKills(store: Store): Record<FoePeople, number> {
  let got: Partial<Record<FoePeople, number>> = {};
  try { got = JSON.parse(store.getItem(KEY) ?? '{}') ?? {}; } catch { /* a broken record counts as none */ }
  return Object.fromEntries(FOE_PEOPLES.map((r) => [r, Math.max(0, Math.floor(Number(got[r]) || 0))])) as Record<FoePeople, number>;
}
/** One more boss down, counted only once the foe peoples are open (`cleared`: the highest 승천 won). */
export function noteFoeBoss(store: Store, realm: string, cleared: number) {
  if (!foeSlots(cleared) || !(FOE_PEOPLES as readonly string[]).includes(realm)) return;
  const kills = foeBossKills(store);
  kills[realm as FoePeople]++;
  try { store.setItem(KEY, JSON.stringify(kills)); } catch { /* storage full or off: the count is lost, nothing else */ }
}
export function forgetFoeBosses(store: Store & Pick<Storage, 'removeItem'>) { try { store.removeItem(KEY); } catch { /* nothing kept */ } }
export const unlockedFoes = (store: Store): FoePeople[] => { const k = foeBossKills(store); return FOE_PEOPLES.filter((r) => k[r] >= FOE_UNLOCK); };
