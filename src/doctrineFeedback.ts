import { armyDoctrines, capsOf, mustered, squadOf, type Army, type Soldier } from './army.ts';
import { coverPairs, DOCTRINES, squadDoctrines, type DoctrineId, type SquadDoc } from './doctrine.ts';
import type { UnitKind } from './data.ts';
import type { Battle } from './battle.ts';

type Active = SquadDoc & { q: number };

export function firstCompletions(a: Army, docs: Active[]) {
  const fresh = new Map<DoctrineId, number[]>();
  for (const { id, tier, q } of docs) {
    if (tier !== 3 || a.completedDoctrines?.includes(id)) continue;
    fresh.set(id, [...(fresh.get(id) ?? []), q]);
  }
  if (fresh.size) (a.completedDoctrines ??= []).push(...fresh.keys());
  return fresh;
}

export function previewChange(a: Army, s: Soldier | undefined, kind: UnitKind, to?: number): string {
  const from = s ? squadOf(s) : 0;
  const dest = to ?? (s ? from : mustered(a).length >= capsOf(a).muster ? 0 : 1);
  if (!from && !dest) return s ? '대기 중 · 교리 변화 없음' : '대기 합류 · 교리 변화 없음';
  const open = armyDoctrines(a), awake = a.doctrines ?? [];
  const cover = (ds: SquadDoc[]) => coverPairs(ds.map(d => d.id));
  const step = (d?: SquadDoc) => d ? `${d.tier}단계${d.capped ? '(각성 필요)' : ''}` : '없음';
  const lines: string[] = [];
  for (const q of new Set([from, dest])) {
    if (!q) continue;
    const kinds = a.soldiers.filter(x => squadOf(x) === q && x.id !== s?.id).map(x => x.kind);
    const before = squadDoctrines(s && from === q ? [...kinds, s.kind] : kinds, open, awake);
    const after = squadDoctrines(dest === q ? [...kinds, kind] : kinds, open, awake);
    const changes: string[] = [];
    for (const id of open) {
      const old = step(before.find(d => d.id === id)), next = step(after.find(d => d.id === id));
      if (old !== next) changes.push(`${DOCTRINES[id].name} ${old} → ${next}`);
    }
    const prev = cover(before), next = cover(after);
    if (prev.join() !== next.join()) changes.push(`상호 엄호 ${next.length ? next.map(id => DOCTRINES[id].name).join('·') : '해제'}`);
    if (changes.length) lines.push(`${q}부대 · ${changes.join(' / ')}`);
  }
  return lines.join('\n') || '교리 변화 없음';
}

// A label names the counted action, never an estimate of bonus damage.
const events: Partial<Record<DoctrineId, [number, string]>> = {
  shieldWall: [3, '반사'], spearForest: [2, '저지 강화·관통'], arrowRain: [3, '추가 사격'],
  boltLine: [3, '관통'], javelinStorm: [3, '투창 보존'], cavalryCharge: [1, '돌격 강화'],
  ringShot: [3, '첫 사격 추가 화살'], steppeRider: [3, '화살 회수'], raidBand: [2, '측후방 공격 강화'],
  maceMarch: [3, '기절 전파'], greatBlades: [3, '재공격 단축'], axeBand: [3, '방패 파괴'],
  veteranPath: [3, '처치 회복'], coastLine: [3, '진형 피해 감소'], mountainBlood: [3, '버팀'],
  forestShade: [3, '기세'], marshGrip: [3, '둔화'], sandWind: [3, '선제 강화'], exileNobles: [3, '맹세의 일격'],
  fewElite: [3, '포위 피해 감소'],
};

export function doctrineReport(b: Battle) {
  return (b.docs ?? []).map(d => {
    const def = DOCTRINES[d.id], event = events[d.id];
    const members = b.units.filter(u => u.docSquad === d.q && (def.measure || def.counts(u.kind)));
    const count = members.reduce((n, u) => n + (u.docEvents?.[d.id] ?? 0), 0);
    const action = event && d.tier >= event[0] ? `${event[1]} ${count}회` : '상시 효과';
    return { ...d, members: members.length, action };
  });
}
