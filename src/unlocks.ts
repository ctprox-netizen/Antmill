import { FOE_PEOPLES, PEOPLES, RELIC_POOL, type FoePeople, type Origin, type RelicId } from './data.ts';
import { DOCTRINES, DOCTRINE_LIST, type DocTarget, type DoctrineId } from './doctrine.ts';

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

// ---- 해금 (첫 판의 선택지 줄이기): what a run can be offered grows with the first fall of each chapter's boss ----
/** How far this device has opened the pool: the highest chapter whose boss has fallen in any run, 0 to 3. */
export type PoolStage = 0 | 1 | 2 | 3;
/** The boss a relic waits for. Not named: there from the first run (plain, one line, always of use). A boss's own relic is never shut. */
export const RELIC_OPEN_AT: Partial<Record<RelicId, PoolStage>> = {
  cloak: 1, horn: 1, ledger: 1, smith: 1,
  contract: 2, mapmaker: 2, dealer: 2,
  prisoners: 3, crownHelm: 3,
};
/** The boss a doctrine's subject waits for; its two opposite ways open together. Not named: 근접·원거리·보병·궁병·방패, from the first run. */
export const DOCTRINE_OPEN_AT: Partial<Record<DocTarget, PoolStage>> = {
  sword: 1, spear: 1, axe: 1, bow: 1, xbow: 1,
  cavalry: 2, mace: 2, great: 2, throw: 2, mount: 2,
};
/** Open in a run of this stage? No stage: everything (an old save, 개발자 모드). */
export const relicOpen = (r: RelicId, stage?: number) => stage === undefined || stage >= (RELIC_OPEN_AT[r] ?? 0);
export const doctrineOpen = (d: DoctrineId, stage?: number) => stage === undefined || stage >= (DOCTRINE_OPEN_AT[DOCTRINES[d].target] ?? 0);
/** What the fall of this chapter's boss opens. */
export const opensAt = (stage: number) => ({
  relics: RELIC_POOL.filter((r) => RELIC_OPEN_AT[r] === stage),
  doctrines: DOCTRINE_LIST.filter((d) => DOCTRINE_OPEN_AT[DOCTRINES[d].target] === stage),
});
const POOL_KEY = 'isles.pool';
/** `cleared`: the highest level won (-1 none). `reached`: the furthest chapter any past run stood in; those played before this opened count. */
export function poolStage(store: Store, cleared: number, reached: number): PoolStage {
  let kept = 0;
  try { kept = Math.floor(Number(store.getItem(POOL_KEY))) || 0; } catch { /* nothing kept */ }
  return Math.max(0, Math.min(3, Math.max(kept, cleared >= 0 ? 3 : 0, reached - 1))) as PoolStage;
}
export function notePool(store: Store, chapter: number) {
  try { if (chapter > (Math.floor(Number(store.getItem(POOL_KEY))) || 0)) store.setItem(POOL_KEY, String(Math.min(3, chapter))); } catch { /* this visit only */ }
}

const IGNITE_KEY = 'isles.igniteDry';
/** 점화 천장: runs in a row with no ignition, kept on the device across runs. */
export function igniteDry(store: Store): number {
  try { return Math.max(0, Math.floor(Number(store.getItem(IGNITE_KEY))) || 0); } catch { return 0; }
}
/** Settle one finished run: an ignition resets the dry count, none adds one. */
export function noteIgniteRun(store: Store, fired: boolean) {
  try { store.setItem(IGNITE_KEY, String(fired ? 0 : igniteDry(store) + 1)); } catch { /* this visit only */ }
}
