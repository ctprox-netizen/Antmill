// 병종 역할: what a soldier is good at and what beats it, read from its numbers so every kind (and any new one) gets it
// without a hand-written line. The first rule that fits names the soldier's role: the most telling thing about it.
import { MACE_KINDS, UNITS, type UnitKind } from './data.ts';

export interface Role {
  icon: string;
  /** a few words for the hire cell: the soldier's strength */
  tag: string;
  /** the strength in a sentence, for the card */
  strong: string;
  /** what beats it */
  weak: string;
}

const pct = (x: number) => Math.round(x * 100);

export function roleOf(k: UnitKind): Role {
  const u = UNITS[k];
  const shieldNote = u.shield !== undefined && u.shield < 1 ? ` (화살 피해 ${pct(1 - u.shield)}% 막음)` : '';
  if (u.mounted && u.charge) return { icon: '🐎', tag: '돌격 기병', strong: '도움닫기 돌격으로 궁수·가벼운 보병을 덮친다', weak: '창병 · 창 든 방진' };
  if (u.mounted && (u.ranged || u.quiver !== undefined)) return { icon: '🏹', tag: '말 위 사격', strong: '빠르게 돌며 활을 쏜다', weak: '창병 · 방패 든 보병' };
  if (u.mounted) return { icon: '🐎', tag: '빠른 기병', strong: '빠르게 측면과 후방을 친다', weak: '창병' };
  if (u.antiCharge) return { icon: '🔱', tag: '기병을 막음', strong: `기병 돌격을 막고 되받아친다${shieldNote}`, weak: '궁수 · 투석병' };
  if (u.ranged && u.ammo !== undefined) return { icon: '🎯', tag: u.throwStun ? '투척 · 기절' : '투척', strong: '가까이서 던져 적을 비틀거리게 하고, 다 던지면 직접 싸운다', weak: '궁수 · 기병' };
  if (u.ranged && (u.pierce ?? 0) >= 0.4) return { icon: '🏹', tag: '갑옷 관통', strong: `한 방이 세고 갑옷을 뚫는다 (방어 ${pct(u.pierce!)}% 무시)`, weak: '기병 · 빠른 보병' };
  if (u.ranged) return { icon: '🏹', tag: u.cooldown < 1.3 ? '빠른 연사' : '원거리', strong: u.cooldown < 1.3 ? '멀리서 빠르게 쏜다' : '멀리서 쏜다', weak: '기병 · 방패병' };
  if (u.shieldBreak || u.stunHit || MACE_KINDS.has(k)) return { icon: '🔨', tag: '갑옷·방패 깨기', strong: `갑옷과 방패를 깨뜨린다${u.stunHit ? ', 맞은 적이 비틀거린다' : ''}`, weak: '궁수 · 기병' };
  if (u.cleave) return { icon: '🪓', tag: '휩쓸기', strong: '한 번에 앞의 여러 적을 벤다', weak: '궁수 · 창병' };
  if (u.shield !== undefined && u.shield <= 0.8) return { icon: '🛡', tag: '화살에 강함', strong: `화살·투척을 막는다${shieldNote}`, weak: '기병 돌격 · 철퇴·도끼' };
  if (u.flank) return { icon: '🗡', tag: '측면 공격', strong: '옆이나 뒤를 치면 피해가 크다', weak: '궁수 · 방패 든 보병' };
  if ((u.eva ?? 0) >= 15 || u.speed >= 2.6) return { icon: '💨', tag: '빠름 · 회피', strong: '빠르게 움직이고 공격을 잘 피한다', weak: '무거운 보병 · 철퇴' };
  if ((u.def ?? 0) >= 4) return { icon: '🧱', tag: '단단함', strong: '두꺼운 갑옷으로 오래 버틴다', weak: '석궁 · 철퇴·도끼' };
  if (u.hp >= 65) return { icon: '⚔', tag: '튼튼한 보병', strong: '체력이 높아 앞줄을 오래 지킨다', weak: '기병 돌격 · 궁수' };
  return { icon: '⚔', tag: '보병', strong: '앞줄에서 맞붙어 싸운다', weak: '기병 돌격 · 궁수' };
}
