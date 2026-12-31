// 병종 역할: what a soldier is good at and what beats it, read from its numbers so every kind (and any new one) gets it
// without a hand-written line. The first rule that fits names the soldier's role: the most telling thing about it.
import { UNITS, type UnitKind } from './data.ts';
import { roleOf as unitRole, ROLE_NAME, targetsOf, TARGETS } from './doctrine.ts';

export interface Role {
  icon: string;
  /** a few words for the hire cell: the soldier's strength */
  tag: string;
  /** the strength in a sentence, for the card */
  strong: string;
  /** what beats it */
  weak: string;
  /** what the doctrines count it under: how it fights, how it moves, its weapon, its shield */
  doctrine: string;
}

const pct = (x: number) => Math.round(x * 100);

/** The words for a soldier's role. Which role it is comes from the one rule the army counts by (doctrine.ts unitRole), so the
 *  hire card, the codex and the 순혈·혼성 군기 never disagree; only what is said about it is read here. */
export function roleOf(k: UnitKind): Role {
  const u = UNITS[k], r = unitRole(k);
  const shieldNote = u.shield !== undefined && u.shield < 1 ? ` (화살 피해 ${pct(1 - u.shield)}% 막음)` : '';
  const doc = targetsOf(k).map((t) => TARGETS[t].name).join('·');
  const say = (icon: string, strong: string, weak: string): Role => ({ icon, tag: r ? ROLE_NAME[r] : '보병', strong, weak, doctrine: doc });
  switch (r) {
    case 'horseArcher': return say('🏹', '빠르게 돌며 활을 쏜다', '창병 · 방패 든 보병');
    case 'cavalry': return say('🐎', '도움닫기 돌격으로 궁수·가벼운 보병을 덮친다', '창병 · 창 든 방진');
    case 'xbow': return say('🏹', (u.pierce ?? 0) >= 0.4 ? `한 방이 세고 갑옷을 뚫는다 (방어 ${pct(u.pierce!)}% 무시)` : '쇠뇌로 멀리서 꿰뚫는다', '기병 · 빠른 보병');
    case 'throw': return say('🎯', '가까이서 던져 적을 비틀거리게 하고, 다 던지면 직접 싸운다', '궁수 · 방패 든 보병');
    case 'bow': return say('🏹', u.cooldown < 1.3 ? '멀리서 빠르게 쏜다' : '멀리서 쏜다', '기병 · 방패 든 보병');
    case 'spear': return say('🔱', `기병 돌격을 막고 되받아친다${shieldNote}`, '궁수 · 투석병');
    case 'mace': return say('🔨', '맞은 적이 비틀거리고, 갑옷을 깨뜨린다', '궁수 · 빠른 보병');
    case 'blades': return say('🪓', '한 번에 앞의 여러 적을 벤다', '궁수 · 창병');
    case 'axe': return say('🪓', '방패 든 적을 방패째 깨뜨린다', '궁수 · 빠른 보병');
    case 'shield': return say('🛡', u.shield !== undefined ? `화살·투척을 막고 앞줄을 지킨다${shieldNote}` : '두꺼운 갑옷으로 오래 버틴다', '기병 돌격 · 철퇴·도끼');
    case 'raid': return say('🗡', u.flank ? '옆이나 뒤를 치면 피해가 크다' : '빠르게 파고들어 공격을 잘 피한다', '무거운 보병 · 철퇴');
  }
  // no role yet: a 징집병 or a trunk soldier, the step before one
  if ((u.eva ?? 0) >= 15 || u.speed >= 2.6) return say('💨', '빠르게 움직이고 공격을 잘 피한다', '무거운 보병 · 철퇴');
  if (u.hp >= 65) return say('⚔', '체력이 높아 앞줄을 오래 지킨다', '기병 돌격 · 궁수');
  return say('⚔', '앞줄에서 맞붙어 싸운다', '기병 돌격 · 궁수');
}
