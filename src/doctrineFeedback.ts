import { capsOf, musterDoctrines, mustered, squadOf, armyDoctrines, type Army, type Soldier } from './army.ts';
import { coverPairs, DOCTRINES, type ActiveDoc, type DoctrineId } from './doctrine.ts';
import type { UnitKind } from './data.ts';
import type { Battle } from './battle.ts';

/** The doctrines in force at their third step for the first time in this expedition, now written down as seen. */
export function firstCompletions(a: Army, docs: ActiveDoc[]): DoctrineId[] {
  const fresh = docs.filter((d) => d.tier === 3 && !a.completedDoctrines?.includes(d.id)).map((d) => d.id);
  if (fresh.length) (a.completedDoctrines ??= []).push(...fresh);
  return fresh;
}

/** What a hire (no s), a promotion or a move changes in the army's doctrines. Moving between squads changes none. */
export function previewChange(a: Army, s: Soldier | undefined, kind: UnitKind, to?: number, cap = capsOf(a).muster): string {
  const from = s ? squadOf(s) : 0;
  const dest = to ?? (s ? from : mustered(a).length >= cap ? 0 : 1);
  if (!from && !dest) return s ? '대기 중 · 교리 변화 없음' : '대기 합류 · 교리 변화 없음';
  const rest = mustered(a).filter((x) => x.id !== s?.id).map((x) => x.kind);
  const before = musterDoctrines(a, s && from ? [...rest, s.kind] : rest, cap), after = musterDoctrines(a, dest ? [...rest, kind] : rest, cap);
  const step = (d?: ActiveDoc) => d ? `${d.tier}단계${d.capped ? '(각성 필요)' : ''}` : '없음';
  const changes: string[] = [];
  for (const id of armyDoctrines(a)) {
    const old = step(before.find((d) => d.id === id)), next = step(after.find((d) => d.id === id));
    if (old !== next) changes.push(`${DOCTRINES[id].name} ${old} → ${next}`);
  }
  const cover = (ds: ActiveDoc[]) => coverPairs(ds.map((d) => d.id)), next = cover(after);
  if (cover(before).join() !== next.join()) changes.push(`상호 엄호 ${next.length ? next.map((id) => DOCTRINES[id].name).join('·') : '해제'}`);
  return changes.join('\n') || '교리 변화 없음';
}

// A label names the counted action, never an estimate of bonus damage.
const events: Partial<Record<DoctrineId, [number, string]>> = {
  shieldWall: [3, '반사'], spearForest: [2, '저지 강화·관통'], arrowRain: [3, '추가 사격'],
  boltLine: [3, '관통'], javelinStorm: [3, '투창 보존'], cavalryCharge: [1, '돌격 강화'],
  ringShot: [3, '첫 사격 추가 화살'], raidBand: [2, '측후방 공격 강화'],
  maceMarch: [3, '기절 전파'], greatBlades: [3, '재공격 단축'], axeBand: [3, '방패 파괴'],
  veteranPath: [3, '처치 회복'], coastLine: [3, '진형 피해 감소'], mountainBlood: [3, '버팀'],
  forestShade: [3, '기세'], marshGrip: [3, '둔화'], sandWind: [3, '선제 강화'], exileNobles: [3, '맹세의 일격'],
  fewElite: [3, '포위 피해 감소'],
};

export function doctrineReport(b: Battle) {
  return (b.docs ?? []).map(d => {
    const def = DOCTRINES[d.id], event = events[d.id];
    const members = b.units.filter(u => u.docIn && (def.measure || def.counts(u.kind)));
    const count = members.reduce((n, u) => n + (u.docEvents?.[d.id] ?? 0), 0);
    const action = event && d.tier >= event[0] ? `${event[1]} ${count}회` : '상시 효과';
    return { ...d, members: members.length, action };
  });
}
