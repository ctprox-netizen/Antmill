// 해금 기록: the deeds that open the later doctrines, kept across runs. Each is judged after a fight from what it showed
// (army.ts DeedFacts); two of them are tallies that grow over many runs. Once done, a deed stays done.
import { UNITS, type UnitKind } from './data.ts';
import { hasSkill } from './skills.ts';
import { LOCKED_DOCTRINES, lineEnd, type DoctrineId } from './doctrine.ts';
import type { DeedFacts } from './army.ts';

export const DEED = { maceKills: 150, axeKills: 150, cleaveSent: 6, veteransSent: 6, houses: 3, origins: 6, lost: 10, merit2: 2, empty: 4 };

export interface DeedBook { open: DoctrineId[]; mace: number; axe: number }

/** What each later doctrine asks, as the codex tells it. */
export const DEED_NOTE: Record<string, string> = {
  maceMarch: `여러 원정에 걸쳐 기절 공격 병사가 적 ${DEED.maceKills}명 처치`,
  greatBlades: `양손 무기 병사 ${DEED.cleaveSent}명 이상을 내보낸 전투에서 장 보스 처치`,
  axeBand: `여러 원정에 걸쳐 방패 깨기 병사가 방패 든 적 ${DEED.axeKills}명 처치`,
  veteranPath: `4단계 병종 병사 ${DEED.veteransSent}명 이상을 내보낸 전투에서 장 보스 처치`,
  recruitDrill: '3단계 이상 병사 없이 1장 보스 처치',
  exileNobles: `한 원정에서 서로 다른 가문 병사 ${DEED.houses}종 고용`,
  unionBanner: `출신 ${DEED.origins}종 이상을 내보낸 전투에서 승리`,
  fallenOath: `한 원정에서 병사 ${DEED.lost}명을 잃고도 장 보스 처치`,
  heroStandard: `한 원정에서 장수 ${DEED.merit2}명을 공훈 2단계까지 올림`,
  fewElite: `출전 정원에서 ${DEED.empty}자리 이상 비우고 장 보스 처치`,
};

const count = (kinds: UnitKind[], f: (k: UnitKind) => boolean) => kinds.filter(f).length;
const MET: Record<string, (f: DeedFacts, b: DeedBook) => boolean> = {
  maceMarch: (_f, b) => b.mace >= DEED.maceKills,
  greatBlades: (f) => f.won && f.boss && count(f.kinds, (k) => hasSkill(k, 'cleave')) >= DEED.cleaveSent,
  axeBand: (_f, b) => b.axe >= DEED.axeKills,
  veteranPath: (f) => f.won && f.boss && count(f.kinds, lineEnd) >= DEED.veteransSent,
  recruitDrill: (f) => f.won && f.boss && f.chapter === 1 && f.topTier < 3,
  exileNobles: (f) => f.houses >= DEED.houses,
  unionBanner: (f) => f.won && new Set(f.kinds.map((k) => UNITS[k].origin).filter(Boolean)).size >= DEED.origins,
  fallenOath: (f) => f.won && f.boss && f.lostRun >= DEED.lost,
  heroStandard: (f) => f.merit2 >= DEED.merit2,
  fewElite: (f) => f.won && f.boss && f.empty >= DEED.empty,
};

/** After a fight: the tallies grow, and the doctrines whose deeds are now done are named (and written into the book). */
export function judgeDeeds(book: DeedBook, f: DeedFacts): DoctrineId[] {
  book.mace += f.mace; book.axe += f.axe;
  const now = LOCKED_DOCTRINES.filter((d) => !book.open.includes(d) && MET[d]?.(f, book));
  book.open.push(...now);
  return now;
}

const KEY = 'isles-deeds';
export function loadDeeds(store: Pick<Storage, 'getItem'>): DeedBook {
  try {
    const v = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<DeedBook> | null;
    return { open: (v?.open ?? []).filter((d) => LOCKED_DOCTRINES.includes(d)), mace: Number(v?.mace) || 0, axe: Number(v?.axe) || 0 };
  } catch { return { open: [], mace: 0, axe: 0 }; }
}
export function saveDeeds(store: Pick<Storage, 'setItem'>, book: DeedBook) {
  try { store.setItem(KEY, JSON.stringify(book)); } catch { /* storage blocked: this visit only */ }
}
