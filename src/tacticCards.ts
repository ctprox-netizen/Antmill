import type { BattleMode, GoalKind, Realm } from './data.ts';
import type { Tactic } from './battle.ts';

export interface TacticCard { icon: string; title: string; detail: string; advice: string }
export interface TacticBriefing {
  realm: Realm; boss: boolean; elite: boolean; mode?: BattleMode; goal?: GoalKind;
  tactics?: readonly Tactic[]; lopsidedName?: string;
}
const special: Record<Tactic, TacticCard> = {
  pincer: { icon: '⇆', title: '협공', detail: '두 출현지에서 적이 잇달아 진격합니다.', advice: '한쪽만 쫓지 말고 양쪽을 견제하세요.' },
  cleave: { icon: '✦', title: '휩쓸기', detail: '중장 적의 공격이 밀집한 병사에게도 피해를 줍니다.', advice: '넓은 방진으로 병력을 펼치세요.' },
  raid: { icon: '➶', title: '기습', detail: '빠른 적이 후방의 사수를 노립니다.', advice: '근접병으로 사수를 보호하세요.' },
};
const modes: Record<BattleMode, TacticCard> = {
  breach: { icon: '⚑', title: '진지 방어', detail: '적이 깃발 주위의 진지를 지키며 기다립니다.', advice: '수비대를 제압하고 깃발을 점령하세요.' },
  height: { icon: '▲', title: '고지 공격', detail: '적이 고지로 올라와 아군을 공격합니다.', advice: '높은 지형의 이점을 활용하세요.' },
  ring: { icon: '⊕', title: '포위 공격', detail: '적이 사방에서 아군을 압박합니다.', advice: '후방과 측면도 함께 방어하세요.' },
  escort: { icon: '⚑', title: '수레 공격', detail: '적이 호송 수레를 공격하며 이동을 방해합니다.', advice: '수레 곁을 지키고 접근하는 적을 제거하세요.' },
};
const goals: Record<GoalKind, TacticCard> = {
  seal: { icon: '✚', title: '지속 증원', detail: '봉인하지 않은 출현지에서 적이 계속 등장합니다.', advice: '주변 적을 제거하고 출현지를 봉인하세요.' },
  hunt: { icon: '◎', title: '후방 지휘', detail: '적의 지휘 병력이 출현지 근처에서 증원을 유지합니다.', advice: '표시된 목표를 우선 처치하세요.' },
  hold: { icon: '♜', title: '거점 집중 공격', detail: '적이 지켜야 할 거점을 집중 공격합니다.', advice: '거점 주변에 방어 병력을 배치하세요.' },
};
export function tacticCards(b: TacticBriefing): TacticCard[] {
  const cards: TacticCard[] = [];
  if (b.boss) cards.push({ icon: '♛', title: '보스 전투', detail: '강력한 우두머리가 직접 전투에 나섭니다.', advice: '광역 공격에 대비해 병력을 분산하세요.' });
  else if (b.goal) cards.push(goals[b.goal]);
  else if (b.mode) cards.push(modes[b.mode]);
  else if (!b.tactics?.length && b.realm !== 'west' && b.realm !== 'white' && b.realm !== 'lion' && b.realm !== 'wolf') cards.push(b.realm === 'dead'
    ? { icon: '⚔', title: '기본 돌진', detail: '적이 출현한 뒤 아군을 향해 진격합니다.', advice: '전열을 정비하고 적을 맞이하세요.' }
    : { icon: '▦', title: '진형 진격', detail: '적이 상륙 후 대형을 갖춰 다가옵니다.', advice: '아군 진형을 정비하고 접근에 대비하세요.' });
  if (b.realm === 'west' && !b.goal && b.mode !== 'breach' && b.mode !== 'escort') cards.push({ icon: '▦', title: '철왕국 대열 유지', detail: '안개 너머에서 대열을 갖춰 걸어오며 첫 공격이 오가기 전까지 진형을 유지합니다.', advice: '대열 이동에 주의하고 첫 교전에 대비하세요.' });
  if (b.realm === 'white' && b.mode !== 'breach') cards.push({icon:'▦',title:'백십자 장창 방진',detail:'장창병이 선두에서 진형을 유지하고 쇠뇌병은 뒤에서 지원합니다. 인접 장창 대열은 정면에 강합니다.',advice:'정면 기병 돌격을 피하고 원거리와 측면으로 압박하세요.'});
  if (b.realm === 'lion' && b.mode !== 'breach') cards.push({ icon: '♞', title: '황금사자 기사단', detail: '검방병이 대열을 지키고 장궁병이 뒤에서 쏘며, 기사들은 평지에서 돌격한 뒤 물러나 다시 돌격합니다. 화살로는 대열이 흩어지지 않습니다.', advice: '창병을 앞에 세워 돌격을 받아내고, 갑옷이 두꺼운 보병은 석궁·도끼로 상대하세요.' });
  if (b.realm === 'wolf' && b.mode !== 'breach') cards.push({ icon: '♘', title: '푸른늑대 기마 군단', detail: '궁기병이 거리를 두고 돌며 쏘다 화살이 떨어지면 곡도를 뽑아 돌격하고, 창기병은 평지에서 돌격합니다. 올가미 기수는 떨어진 병사를 끌어당겨 넘어뜨리고, 늑대기 주변 기병은 더 빨리 달립니다.', advice: '대열을 붙여 세우고 창병으로 돌격을 받아내세요. 궁기병은 대열로 버텨 화살을 다 쓰게 하거나 아군 기병으로 따라잡고, 기수부터 노리세요.' });
  for (const t of new Set(b.tactics ?? [])) cards.push(special[t]);
  if (b.elite && !b.boss) cards.push({ icon: '⛨', title: '정예 대장', detail: '강력한 대장이 마지막 병력과 함께 등장합니다.', advice: '대장의 위치와 체력에 주의하세요.' });
  if (b.lopsidedName) cards.push({ icon: '▥', title: '극단 편성', detail: `적 대부분이 ${b.lopsidedName}입니다.`, advice: '상대 병종에 유리한 병력을 활용하세요.' });
  return cards;
}

