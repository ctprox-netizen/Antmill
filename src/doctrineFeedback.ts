import { capsOf, musterDoctrines, mustered, squadOf, armyDoctrines, type Army, type Soldier } from './army.ts';
import { DOCTRINES, type ActiveDoc, type DoctrineId } from './doctrine.ts';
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
  const before = musterDoctrines(a, s && from ? [...rest, s.kind] : rest), after = musterDoctrines(a, dest ? [...rest, kind] : rest);
  const step = (d?: ActiveDoc) => d ? `${d.tier}단계${d.capped ? '(각성 필요)' : ''}` : '없음';
  const changes: string[] = [];
  for (const id of armyDoctrines(a)) {
    const old = step(before.find((d) => d.id === id)), next = step(after.find((d) => d.id === id));
    if (old !== next) changes.push(`${DOCTRINES[id].name} ${old} → ${next}`);
  }
  return changes.join('\n') || '교리 변화 없음';
}

// A label names the counted action, never an estimate of bonus damage.
const events: Partial<Record<DoctrineId, [number, string]>> = {
  firstStrike: [1, '첫 공격'], brawl: [1, '이어 때리기'], aimedShot: [1, '멈춰 쏘기'], runShot: [1, '옮겨 쏘기'],
  forcedMarch: [1, '전진 중 화살 견딤'], holdGround: [1, '자리 지킴'], farLine: [3, '화살 견딤'], nearLine: [1, '근접 피해 줄임'],
  lightHorse: [3, '처치 가속'], heavyHorse: [3, '포위 견딤'],
  riposte: [1, '반격'], vitalStrike: [1, '측후방 공격'], horseBane: [1, '기병 상대'], pikeThrough: [1, '관통'],
  shieldSplit: [1, '방패 상대'], execution: [1, '처형 공격'], armorCrush: [1, '방어 깎기'], subdue: [1, '긴 기절'],
  wideSwing: [1, '함께 베기'], overhead: [1, '내려찍기'], strongBow: [1, '관통'], rapidShot: [3, '추가 사격'],
  piercingBolt: [1, '관통'], quickLoad: [3, '즉시 장전'], sparing: [1, '무기 아낌'], throwAll: [1, '몰아 던지기'],
  shockCharge: [1, '돌격'], chainCharge: [1, '돌격'], ironWall: [1, '되돌림'], shieldBash: [1, '방패 치기'],
};

export function doctrineReport(b: Battle) {
  return (b.docs ?? []).map(d => {
    const def = DOCTRINES[d.id], event = events[d.id];
    const members = b.units.filter(u => u.docIn && def.counts(u.kind));
    const count = members.reduce((n, u) => n + (u.docEvents?.[d.id] ?? 0), 0);
    const action = event && d.tier >= event[0] ? `${event[1]} ${count}회` : '상시 효과';
    return { ...d, members: members.length, action };
  });
}
