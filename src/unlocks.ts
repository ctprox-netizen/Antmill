import { FOE_PEOPLES, type FoePeople } from './data.ts';

/** 적 세력 플레이어블: a foe realm's host may be taken along as one of the run's five peoples once its boss has fallen this often. */
export const FOE_UNLOCK = 3;
const KEY = 'isles.foeBosses';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** How often each foe realm's boss has fallen (runs of every level; not 개발자 모드). */
export function foeBossKills(store: Store): Record<FoePeople, number> {
  let got: Partial<Record<FoePeople, number>> = {};
  try { got = JSON.parse(store.getItem(KEY) ?? '{}') ?? {}; } catch { /* a broken record counts as none */ }
  return Object.fromEntries(FOE_PEOPLES.map((r) => [r, Math.max(0, Math.floor(Number(got[r]) || 0))])) as Record<FoePeople, number>;
}
export function noteFoeBoss(store: Store, realm: string) {
  if (!(FOE_PEOPLES as readonly string[]).includes(realm)) return;
  const kills = foeBossKills(store);
  kills[realm as FoePeople]++;
  try { store.setItem(KEY, JSON.stringify(kills)); } catch { /* storage full or off: the count is lost, nothing else */ }
}
export const unlockedFoes = (store: Store): FoePeople[] => { const k = foeBossKills(store); return FOE_PEOPLES.filter((r) => k[r] >= FOE_UNLOCK); };
