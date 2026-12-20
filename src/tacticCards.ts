import type { BattleMode, GoalKind, Realm } from './data.ts';
import type { Tactic } from './battle.ts';

export interface TacticCard { icon: string; title: string; detail: string } // one short line: what the foe does, never how to answer it
export interface TacticBriefing {
  realm: Realm; boss: boolean; elite: boolean; mode?: BattleMode; goal?: GoalKind;
  tactics?: readonly Tactic[]; lopsidedName?: string;
}
const special: Record<Tactic, TacticCard> = {
  pincer: { icon: '⇆', title: '협공', detail: '두 곳에서 동시에 진격' },
  cleave: { icon: '✦', title: '휩쓸기', detail: '밀집한 병사를 한 번에 공격' },
  raid: { icon: '➶', title: '기습', detail: '빠른 적이 사수를 노림' },
};
const modes: Record<BattleMode, TacticCard> = {
  breach: { icon: '⚑', title: '진지 방어', detail: '깃발 주위 진지를 지킴' },
  height: { icon: '▲', title: '고지 공격', detail: '고지로 올라와 공격' },
  ring: { icon: '⊕', title: '포위 공격', detail: '사방에서 압박' },
  escort: { icon: '⚑', title: '수레 공격', detail: '호송 수레를 노림' },
};
const goals: Record<GoalKind, TacticCard> = {
  seal: { icon: '✚', title: '지속 증원', detail: '출현지에서 계속 증원' },
  hunt: { icon: '◎', title: '후방 지휘', detail: '지휘 병력이 증원을 부름' },
  hold: { icon: '♜', title: '거점 집중 공격', detail: '거점을 집중 공격' },
};
export function tacticCards(b: TacticBriefing): TacticCard[] {
  const cards: TacticCard[] = [];
  if (b.boss) cards.push({ icon: '♛', title: '보스 전투', detail: '우두머리가 직접 참전' });
  else if (b.goal) cards.push(goals[b.goal]);
  else if (b.mode) cards.push(modes[b.mode]);
  else if (!b.tactics?.length && b.realm !== 'west' && b.realm !== 'white' && b.realm !== 'lion' && b.realm !== 'wolf') cards.push(b.realm === 'dead'
    ? { icon: '⚔', title: '기본 돌진', detail: '출현 후 곧장 진격' }
    : { icon: '▦', title: '진형 진격', detail: '상륙 후 대형을 갖춰 접근' });
  if (b.realm === 'west' && !b.goal && b.mode !== 'breach' && b.mode !== 'escort') cards.push({ icon: '▦', title: '철왕국 대열 유지', detail: '대열을 유지하며 행군' });
  if (b.realm === 'white' && b.mode !== 'breach') cards.push({icon:'▦',title:'백십자 장창 방진',detail:'장창 방진 뒤에서 쇠뇌 지원'});
  if (b.realm === 'lion' && b.mode !== 'breach') cards.push({ icon: '♞', title: '황금사자 기사단', detail: '방패 대열과 장궁, 기사 반복 돌격' });
  if (b.realm === 'wolf' && b.mode !== 'breach') cards.push({ icon: '♘', title: '푸른늑대 기마 군단', detail: '궁기병 기마 사격과 창기병 돌격' });
  for (const t of new Set(b.tactics ?? [])) cards.push(special[t]);
  if (b.elite && !b.boss) cards.push({ icon: '⛨', title: '정예 대장', detail: '마지막에 강한 대장 등장' });
  if (b.lopsidedName) cards.push({ icon: '▥', title: '극단 편성', detail: `대부분 ${b.lopsidedName}` });
  return cards;
}

