// 장수 명부: 레벨 없이 패시브 하나와 자동 기술 하나를 가진 고정된 인물들.
// 공용 장수는 어느 마을에서든, 지역 장수는 그 지역 마을에서만 고용할 수 있다. 시작 장수는 공용 장수 중에서 뽑는다.
// 번호 1~5는 예전 장수(바르크·엘린·카이·미라·로탄)와 같아서, 예전 저장의 장수가 그대로 이어진다.
import type { HeroKind, Realm } from './data.ts';

export interface HeroTrait { name: string; note: string }
export interface HeroSkill extends HeroTrait { cooldown: number }
export type HeroKey = 'rena' | 'drek' | 'elin' | 'gunter' | 'mira' | 'oswin' | 'bran' | 'ulric' | 'kai' | 'rowena' | 'rothan' | 'hedwig' | 'barak' | 'sigrid' | 'kasim' | 'laila' | 'marcel' | 'odo' | 'urs' | 'bern' | 'guillaume' | 'nessa' | 'magda' | 'isabel' | 'thorfinn' | 'leopold' | 'matilda' | 'bayar' | 'sorkhan' | 'nico' | 'hagen';
export interface HeroDef {
  id: number;
  key: HeroKey; // which passive and skill the battle gives it (HERO_FX)
  name: string;
  kind: HeroKind; // 바탕 병종: 능력치와 기본 모델
  weapon: string; // 도감에 보이는 무기 이름 (예: 검방패 (곡도))
  origin: string; // 출신
  region: Realm | null; // 지역 장수: 이 지역 마을에서만 나온다. null: 공용
  look: number; // HERO_LOOKS 색
  short: string; // 고용 화면의 한 줄
  bio: string; // 도감의 사연
  passive: HeroTrait;
  skill: HeroSkill;
  merit: string; // 공훈 2단계(자동 기술 강화). 1단계는 총대장일 때의 지휘 방식 강화 (COMMANDS)
}

export const HERO_DEFS: HeroDef[] = [
  // ---------- 공용 장수 9명 ----------
  { id: 2, key: 'elin', name: '엘린', kind: 'heroSword', weapon: '검방패', origin: '해안 도시', region: null, look: 1,
    short: '함락된 항구의 마지막 성문 수비대장',
    bio: '망자가 바다에서 올라온 밤, 엘린은 항구 도시의 마지막 성문을 사흘 동안 지켰다. 성문 뒤에서는 피난민들이 배에 오르고 있었고, 마지막 배가 떠날 때까지 그녀는 한 걸음도 물러서지 않았다. 성문이 무너진 뒤 살아남은 병사는 일곱 명뿐이었다. 그날 이후 엘린은 누구도 뒤에 두고 가지 않는다. 방패 뒤에 선 사람은 끝까지 지키고, 앞에서 쓰러진 사람은 반드시 데려온다.',
    passive: { name: '성문지기', note: '2초 동안 움직이지 않으면 받는 피해 -25%, 방어력 +1' },
    skill: { name: '방패 세우기', note: '적 둘 이상이 다가오면 3초 동안 받는 피해 -40%', cooldown: 18 },
    merit: '방패 세우기 5초' },
  { id: 6, key: 'gunter', name: '군터', kind: 'heroSword', weapon: '검방패 (전투 망치)', origin: '산악 부족', region: null, look: 4,
    short: '무너진 산성의 고집 센 문지기',
    bio: '돌로 쌓은 산성의 문지기였다. 부족 사람들은 그를 두고 성벽보다 군터가 먼저 무너지는 날은 오지 않을 거라고 농담하곤 했다. 성벽은 결국 무너졌지만, 그 말은 틀리지 않았다. 군터는 무너진 돌 더미 위에서 마지막까지 버텼고, 부족의 아이들이 산을 넘을 시간을 벌었다. 말수는 적고 고집은 세다. 그가 앞에 서면 아무도 그 자리를 지나가지 못한다.',
    passive: { name: '바위 같은', note: '밀려나거나 기절하지 않음, 방어력 +2' },
    skill: { name: '방패 돌진', note: '앞으로 2 돌진해 부딪힌 적을 밀치고 1초 기절', cooldown: 14 },
    merit: '방패 돌진 기절 1.5초' },
  { id: 4, key: 'mira', name: '미라', kind: 'heroSpear', weapon: '창', origin: '산악 부족', region: null, look: 3,
    short: '마을은 잃었지만 길은 지킨 고갯길 창잡이',
    bio: '고갯길 마을에서 나고 자랐다. 미라의 가문은 대대로 산길로 내려오는 약탈자를 창 하나로 막아 왔고, 그녀도 열다섯에 처음 고갯길에 섰다. 망자가 산을 넘어온 해, 마을은 불탔지만 미라가 지킨 고갯길로는 아무것도 지나가지 못했다. 그녀는 지금도 그것을 자랑으로 여긴다. 높은 곳에 서면 눈빛이 달라지고, 내려다보는 적에게는 한 치의 자비도 없다.',
    passive: { name: '고갯길 사냥꾼', note: '자기보다 낮은 곳의 적에게 피해 +25%, 밀려나지 않음' },
    skill: { name: '꿰뚫어 찌르기', note: '일직선의 적 3명에게 1.5배 피해', cooldown: 10 },
    merit: '꿰뚫어 찌르기 5명' },
  { id: 7, key: 'oswin', name: '오스윈', kind: 'heroSpear', weapon: '날개창', origin: '해안 도시', region: null, look: 1,
    short: '방진 서는 법부터 가르치는 노병 교관',
    bio: '항구 수비대의 창병 교관이었다. 삼십 년 동안 신병들에게 방진 서는 법을 가르쳤고, 그가 가르친 병사들은 아무리 겁에 질려도 창끝을 내리지 않았다. 도시가 무너지던 날 오스윈의 제자들은 마지막까지 대열을 지켰고, 그는 그 대열의 맨 앞에 서 있었다. 지금도 새로 들어온 병사를 보면 습관처럼 창 잡는 손을 고쳐 준다. 엄하지만, 그 밑에서 오래 버틴 병사는 쉽게 죽지 않는다.',
    passive: { name: '방진 교관', note: '방어력 +2, 돌격으로 받는 피해 -30%' },
    skill: { name: '창대 후리기', note: '주변 적 모두에게 0.8배 피해와 0.8초 기절', cooldown: 14 },
    merit: '창대 후리기 기절 1.4초' },
  { id: 8, key: 'bran', name: '브란', kind: 'heroGreat', weapon: '양손검 (넓은 날)', origin: '숲 민족', region: null, look: 2,
    short: '나무 대신 방패를 베는 벌목꾼',
    bio: '숲의 벌목꾼이었다. 숲 민족 사이에서 브란의 도끼질은 유명했다. 한 번 휘두르면 아름드리나무도 쓰러졌다. 망자가 숲으로 밀려들던 날 그는 도끼를 버리고 쓰러진 경비대장의 대검을 집어 들었고, 그 뒤로 다시는 도끼를 잡지 않았다. 지금 그의 검에는 나무꾼 시절의 버릇이 그대로 남아 있다. 방패를 든 적을 보면 나무를 보듯 고개를 갸웃하고, 다음 순간 방패가 쪼개진다.',
    passive: { name: '벌목꾼', note: '방패를 든 적과 나무 사이의 적에게 피해 +30%' },
    skill: { name: '벌목 베기', note: '주변 적 모두에게 1.2배 피해', cooldown: 9 },
    merit: '벌목 베기 1.5배' },
  { id: 9, key: 'ulric', name: '울릭', kind: 'heroGreat', weapon: '물결 날 양손검', origin: '해안 도시', region: null, look: 0,
    short: '관중을 잃은 투기장의 스타',
    bio: '항구 도시 투기장의 스타 검투사였다. 울릭이 모래판에 나오는 날이면 관중석이 가득 찼고, 그는 관중의 함성을 들으며 싸울 때 가장 강했다. 도시가 무너진 지금 관중은 사라졌다. 그래도 울릭은 여전히 화려하게 싸운다. 적이 자기를 보고 있다는 것만으로 충분하다고 말한다. 일대일 승부에서 그를 이긴 사람은 아직 아무도 없다.',
    passive: { name: '투기장 출신', note: '주변 적이 한 명뿐이면 공격 속도 +30%' },
    skill: { name: '도발 일격', note: '반경 4 적이 3초 동안 울릭을 노리고, 그동안 받는 피해 -30%', cooldown: 14 },
    merit: '도발 일격 반경 6' },
  { id: 3, key: 'kai', name: '카이', kind: 'heroBow', weapon: '장궁', origin: '숲 민족', region: null, look: 2,
    short: '불타는 숲에서 마지막 화살까지 쏜 사냥꾼',
    bio: '숲 민족의 사냥꾼이었다. 망자를 막으려고 숲에 불을 놓던 날, 카이는 연기 속에 숨어 마지막 화살이 떨어질 때까지 쏘았다. 그날 불탄 숲은 그가 태어난 곳이었다. 카이는 그 이야기를 하지 않는다. 다만 나무 사이에 서면 말수가 줄고 눈빛이 달라진다. 잎사귀 하나 흔들리지 않는 곳에서도 그의 화살은 적을 찾아낸다.',
    passive: { name: '숲의 눈', note: '나무에 가려진 적도 피해가 줄지 않음, 나무 위에서 회피 +15' },
    skill: { name: '연속 사격', note: '3초 동안 공격 간격이 1/3', cooldown: 12 },
    merit: '연속 사격 5초' },
  { id: 10, key: 'rowena', name: '로웨나', kind: 'heroBow', weapon: '흰 장궁', origin: '해안 도시', region: null, look: 1,
    short: '가장 먼저 보고 가장 먼저 쏘는 등대지기의 딸',
    bio: '곶의 등대지기 딸. 어릴 때부터 등대 꼭대기에서 바다를 건너오는 배를 가장 먼저 찾아냈고, 해적이 오는 밤이면 아버지 옆에서 활을 쏘았다. 망자가 바다에서 올라온 밤에도 그녀는 등대를 지켰다. 등잔 기름이 다 떨어질 때까지 불을 밝혀 배들을 항구로 이끌었다. 지금도 화살통에 작은 등잔을 매달고 다닌다. 높은 곳에 오르면 그녀의 화살은 누구보다 멀리 날아간다.',
    passive: { name: '등대지기', note: '높은 곳에서 얻는 사거리 보너스 2배, 사거리 +1' },
    skill: { name: '화염 화살', note: '맞은 적 주변 2명까지 불이 번진다', cooldown: 12 },
    merit: '화염 화살 4명까지 번짐' },
  { id: 5, key: 'rothan', name: '로탄', kind: 'heroXbow', weapon: '왕실 쇠뇌', origin: '옛 왕국', region: null, look: 4,
    short: '고향 왕도로 가는 길을 아는 왕실 쇠뇌 교관',
    bio: '몰락한 옛 왕국 왕실 쇠뇌대의 교관이었다. 왕도가 무너지던 날의 일은 좀처럼 말하지 않는다. 다만 빛바랜 왕실 견장을 아직 떼지 않았고, 밤이면 혼자 쇠뇌를 손질하며 낮은 소리로 옛 군가를 흥얼거린다. 고향 왕도로 돌아가는 길을 아는 사람은 용병단에서 그뿐이다. 첫 화살은 반드시 맞힌다. 그것이 왕실 쇠뇌대의 규율이었고, 로탄은 아직도 그 규율을 지킨다.',
    passive: { name: '첫 발', note: '웨이브가 나올 때마다 첫 사격은 반드시 맞고 피해 2배' },
    skill: { name: '관통 볼트', note: '일직선의 적을 모두 관통하며 1.5배 피해', cooldown: 10 },
    merit: '관통 볼트 2배' },

  { id: 23, key: 'nessa', name: '네사', kind: 'heroThrow', weapon: '투창', origin: '초원 유목민', region: null, look: 0,
    short: '말을 잃고 걸어서 싸우게 된 초원의 투창 사냥꾼',
    bio: '네사는 초원에서 말 위에서 투창으로 영양을 쫓던 사냥꾼이었다. 망자가 처음 바다를 건너온 해, 무리를 지키다 말이 쓰러졌고 네사는 그 자리에 남아 말 곁에서 해가 질 때까지 투창을 던졌다. 그 뒤로 다시 말을 타지 않는다. 얼굴의 붉은 줄은 그날 말의 피로 그은 것이라고들 하지만, 네사는 그냥 사냥꾼의 칠이라고만 한다.',
    passive: { name: '방패 꿰기', note: '투창에 맞은 적은 5초 동안 방패로 막지 못함' },
    skill: { name: '세 자루 연투', note: '가까운 적 3명에게 차례로 투창, 맞은 적 1초 둔화', cooldown: 12 },
    merit: '네 자루 연투' },
  { id: 24, key: 'magda', name: '마그다', kind: 'heroSling', weapon: '돌팔매', origin: '산악 부족', region: null, look: 3,
    short: '늑대 잡던 덫과 돌팔매로 망자를 잡는 산골 사냥꾼',
    bio: '마그다는 산골 마을에서 늑대 덫을 놓던 사냥꾼의 딸이다. 망자가 고갯길을 넘어오던 밤, 마을 장정들이 창을 들고 나갈 때 마그다는 덫 사슬을 메고 앞질러 갔다. 아침에 장정들이 본 것은 사슬에 묶여 버둥거리는 해골들과 그 앞에 앉아 돌을 고르던 열다섯 살짜리였다. 몸집은 작아도 아무도 마그다의 가방에 손대지 않는다.',
    passive: { name: '사냥꾼의 눈', note: '묶이거나 기절·둔화된 적에게 피해 +40%' },
    skill: { name: '덫 사슬', note: '적이 가장 많이 몰린 곳에 덫 사슬을 던져 반경 1.6 안의 적을 2초 묶음(이동 불가)', cooldown: 15 },
    merit: '덫 사슬 3초' },
  { id: 27, key: 'isabel', name: '이자벨', kind: 'heroRapier', weapon: '레이피어와 단검', origin: '해안 도시 귀족가', region: null, look: 3,
    short: '귀족 결투로 이름을 날리다 가문에서 쫓겨난 검객',
    bio: '이자벨은 항구 도시 귀족가의 막내딸로, 오빠들 대신 결투에 나가 한 번도 진 적이 없었다. 망자가 항구를 덮친 밤, 가문은 배를 타고 달아나며 피난민의 자리를 금으로 샀다. 이자벨은 배에서 내려 부두에 남았고, 그 일로 가문의 이름을 잃었다. 지금은 부대마다 가장 강한 적 하나만 골라 찌른다. 나머지는 병사들 몫이라고 말한다.',
    passive: { name: '결투가의 눈', note: '정예 지휘관·장군·기마병 등 강한 적에게 피해 +30%' },
    skill: { name: '응수', note: '근접 공격을 처음 받는 순간 발동. 3.5초 동안 받는 근접 공격을 모두 쳐내고, 쳐낼 때마다 그 적을 찌름(공격력 75%)', cooldown: 16 },
    merit: '응수 5초' },
  { id: 28, key: 'nico', name: '니코', kind: 'heroBuckler', weapon: '경쇠뇌·숏소드·버클러', origin: '항구 경비대', region: null, look: 2,
    short: '부두에서 밀수꾼을 쫓던 경비대원. 쏘다가 붙으면 칼을 뽑는다',
    bio: '니코는 항구 경비대에서 밤마다 부두를 돌며 밀수꾼을 쫓았다. 좁은 골목에서는 긴 쇠뇌를 장전할 틈이 없어서, 가벼운 쇠뇌를 허리 고리에 걸고 숏소드와 손바닥만 한 버클러를 함께 들고 다녔다. 망자가 부두로 밀려온 밤에도 니코는 같은 방식으로 싸웠다. 멀리서는 쏘고, 붙으면 버클러로 밀쳐 낸 뒤 다시 쐈다. 경비대가 무너진 뒤에도 그 습관은 그대로 남았다.',
    passive: { name: '재빠른 손', note: '쇠뇌와 칼을 바꿔 드는 시간 절반. 칼을 뽑은 뒤 첫 근접 공격 피해 +50%' },
    skill: { name: '방패 쳐내기', note: '붙은 적을 버클러로 쳐서 1.5 밀쳐내고 0.8초 경직. 곧바로 쇠뇌를 들어 다음 한 발 피해 2배', cooldown: 12 },
    merit: '경직 1.2초' },
  { id: 29, key: 'hagen', name: '하겐', kind: 'heroStaff', weapon: '긴 막대', origin: '떠돌이 순례 수도사', region: null, look: 4,
    short: '날붙이를 들지 않겠다고 맹세한 순례자. 죽이기보다 쓰러뜨린다',
    bio: '하겐은 산중 수도원의 문지기였다. 망자가 수도원 문을 넘던 밤, 형제들은 칼과 창을 들었지만 하겐은 날붙이를 들지 않겠다는 맹세를 끝내 깨지 않았다. 대신 문빗장으로 쓰던 참나무 막대를 들었다. 아침이 되었을 때 문 앞에는 쓰러진 망자들이 겹겹이 쌓여 있었고, 그 막대에는 날 하나 없이 손때만 짙게 배어 있었다. 지금은 순례길에서 만난 부대와 함께 걷는다. 하겐이 앞에 서면 적의 앞줄이 자꾸만 뒤로 밀려난다.',
    passive: { name: '막대술', note: '근접 공격이 맞을 때마다 적을 0.5 밀쳐내고 0.3초 경직. 정면 근접 공격 15% 쳐냄' },
    skill: { name: '회전 휩쓸기', note: '주변에 적이 둘 이상이면 막대를 크게 돌려 반경 1.8 안의 적을 1.5 밀쳐내고 1초 넘어뜨림(공격력 60%). 장군은 밀려나기만 함', cooldown: 12 },
    merit: '2초 넘어뜨림' },
  // ---------- 지역 장수: 망자 (1장) ----------
  { id: 11, key: 'hedwig', name: '헤드윅', kind: 'heroSword', weapon: '검방패 (십자 장검)', origin: '안개섬 수도원', region: 'dead', look: 1,
    short: '수도원의 동료들을 다시 잠들게 하려는 퇴마 기사',
    bio: '안개섬 수도원의 퇴마 기사. 수도원은 섬의 무덤을 지키는 곳이었고, 헤드윅은 그 수도원을 지키는 기사였다. 어느 안개 낀 밤 무덤이 열리고 수도사들이 모두 망자가 되어 일어났을 때, 살아남은 것은 그 혼자였다. 그는 그날 지키지 못한 사람들을 다시 잠들게 하겠다고 맹세했다. 이제는 곁에 선 사람만큼은 절대 쓰러지게 두지 않겠다는 맹세도 함께 지고 다닌다.',
    passive: { name: '수호의 맹세', note: '쓰러질 피해를 받으면 20초에 한 번 체력 1로 버팀' },
    skill: { name: '축성', note: '체력 70% 아래에서 자신의 체력 20% 회복', cooldown: 20 },
    merit: '축성 회복 30%' },

  // ---------- 지역 장수: 검은까마귀 도적단 (1장) ----------
  { id: 30, key: 'rena', name: '레나', kind: 'heroBow', weapon: '긴 사냥활', origin: '검은까마귀 숲', region: 'bandits', look: 2,
    short: '두목의 목을 노리게 된 도적단의 망꾼',
    bio: '레나는 검은까마귀 도적단에서 나무 위에 올라 망을 보던 사냥꾼이었다. 길손을 털 때 그녀가 맡은 일은 단 하나, 맨 앞에서 칼을 뽑는 자를 먼저 쏘는 것이었다. 두목이 굶주린 마을의 겨울 곡식까지 빼앗으라고 명한 날, 레나는 처음으로 화살을 거꾸로 겨눴다. 숲은 이제 그녀를 배신자라 부르지만, 그녀는 여전히 같은 일을 한다. 무리를 이끄는 자부터 쓰러뜨리는 일이다.',
    passive: { name: '약자 사냥', note: '체력이 절반 아래인 적에게 피해 +30%' },
    skill: { name: '목 사냥', note: '사거리 안의 적 장수·정예 대장(없으면 체력이 가장 적은 적)에게 강한 한 발. 그 한 발로 쓰러뜨리면 재사용 시간 절반', cooldown: 12 },
    merit: '목 사냥 3배 피해' },
  // ---------- 지역 장수: 붉은돛 해적단 (1장) ----------
  { id: 31, key: 'drek', name: '드렉', kind: 'heroAxes', weapon: '손도끼와 쇠갈고리', origin: '붉은돛 함대', region: 'pirates', look: 0,
    short: '해적왕의 배에서 쫓겨난 일등 항해사',
    bio: '드렉은 해적왕의 기함에서 갈고리를 던져 적선을 끌어당기던 일등 항해사였다. 약탈한 금화를 나누던 밤, 해적왕은 몫을 따진 선원 셋을 바다에 던졌고 드렉의 동생도 그 셋 중 하나였다. 드렉은 그날 밤 작은 배 한 척을 훔쳐 달아났다. 그는 이제 남의 깃발 아래서 싸우지만 갈고리 끝은 늘 한곳을 향한다. 배 위에서 가장 높은 자리에 앉은 자다.',
    passive: { name: '선장의 원한', note: '적 장수·보스·정예 대장에게 피해 +40%' },
    skill: { name: '선상 난도질', note: '앞쪽 부채꼴의 적을 두 번 베어 각 1.1배 피해', cooldown: 11 },
    merit: '난도질 각 1.4배' },

  // ---------- 지역 장수: 북방 (2장) ----------
  { id: 1, key: 'barak', name: '바르크', kind: 'heroGreat', weapon: '양손검 (이 빠진 대검)', origin: '피오르 가문', region: 'north', look: 0,
    short: '주군을 잃고 바다를 건넌 피오르의 선봉장',
    bio: '피오르 영주의 선봉장이었다. 붉은 돛의 침략자들이 영지를 삼킨 날, 바르크는 영주의 깃발 아래서 마지막까지 싸웠지만 주군은 쓰러졌고 그는 살아남았다. 그는 그날 뒤로 물러서지 않은 자신을 미워하고, 동시에 더 앞으로 나아가지 못한 자신을 더 미워한다. 이제 그는 적이 가장 많이 몰린 곳으로 뛰어든다. 둘러싸일수록 웃음소리가 커지는 사내다.',
    passive: { name: '광전', note: '반경 1.5 안의 적 한 명당 공격 +8% (최대 32%), 적 셋 이상에게 둘러싸이면 받는 피해 +10%' },
    skill: { name: '전투 함성', note: '자신의 공격 속도 +40% (5초)', cooldown: 16 },
    merit: '전투 함성 8초' },
  { id: 12, key: 'sigrid', name: '시그리드', kind: 'heroSpear', weapon: '작살', origin: '피오르 고래잡이 마을', region: 'north', look: 4,
    short: '작살을 사람에게 던지게 된 고래잡이',
    bio: '피오르 고래잡이 마을의 작살잡이. 시그리드는 얼음 바다에서 고래를 잡으며 자랐고, 마을에서 그녀보다 작살을 멀리 던지는 사람은 없었다. 침략자들이 고래잡이 배를 모조리 빼앗아 전함으로 바꾸자, 그녀는 처음으로 작살을 사람에게 던졌다. 큰 것을 쓰러뜨리는 법은 고래에게서 배웠다고 말한다. 말 위의 기병이든 갑옷 입은 거한이든, 그녀의 밧줄이 닿으면 끌려온다.',
    passive: { name: '작살잡이', note: '기병과 큰 적에게 피해 +30%' },
    skill: { name: '작살 던지기', note: '사거리 5 안의 가장 강한 적을 끌어오고 1초 기절', cooldown: 12 },
    merit: '작살 기절 2초' },
  { id: 26, key: 'thorfinn', name: '토르핀', kind: 'heroAxes', weapon: '쌍도끼', origin: '피오르의 광전사', region: 'north', look: 1,
    short: '방패도 투구도 버리고 두 자루 도끼만 든 피오르의 광전사',
    bio: '토르핀은 피오르 전사단에서 늘 맨 앞에 서던 광전사였다. 망자의 배가 처음 피오르에 닿던 날, 방패벽 뒤에 숨으라는 족장의 명을 듣지 않고 혼자 뛰어들었다가 동료 열두 명이 그를 구하러 나와 죽었다. 그 뒤로 토르핀은 방패를 들지 않는다. 남을 대신 죽게 하지 않으려면 자기가 먼저 끝내야 한다고 믿기 때문이다. 쓰러뜨릴수록 도끼는 빨라진다.',
    passive: { name: '피의 열기', note: '적을 쓰러뜨릴 때마다 공격 간격 -8% (최대 5번, 전투 끝까지)' },
    skill: { name: '피의 도약', note: '반경 4.5 안에서 체력이 가장 적은 적에게 뛰어올라 쌍도끼로 내려찍음. 내려앉은 자리 주변 적도 충격 피해와 0.5초 기절', cooldown: 15 },
    merit: '내려찍기 1.5배' },

  // ---------- 지역 장수: 남부 (2장) ----------
  { id: 13, key: 'kasim', name: '카심', kind: 'heroSword', weapon: '곡도와 둥근 방패', origin: '황금 초승달 가문', region: 'south', look: 0,
    short: '주인의 땅을 되찾을 칼을 모으는 근위대장',
    bio: '황금 초승달 가문의 근위대장. 붉은 모래 연맹이 남방의 옛 귀족가들을 차례로 무너뜨릴 때, 카심은 어린 주인을 업고 사막을 건넜다. 주인은 지금 먼 오아시스에 숨어 있고, 카심은 언젠가 가문의 땅을 되찾을 칼과 금을 모으려 용병이 되었다. 정면으로 부딪히는 싸움은 하지 않는다. 적의 옆구리를 파고들어 대열을 무너뜨리는 것, 그것이 초승달 근위대의 싸움법이다.',
    passive: { name: '초승달 근위', note: '적의 옆이나 뒤를 치면 피해 +40%' },
    skill: { name: '파고드는 베기', note: '적 사이를 지나며 2명을 베고 1초 둔화', cooldown: 10 },
    merit: '파고드는 베기 3명' },
  { id: 14, key: 'laila', name: '라일라', kind: 'heroBow', weapon: '합성궁', origin: '사막 대상', region: 'south', look: 2,
    short: '모래바람을 뚫고 살아남은 대상의 길잡이',
    bio: '사막 대상의 길잡이 척후. 라일라는 별과 바람만 보고 모래 바다를 건너는 법을 알았다. 연맹군이 대상을 습격한 날, 그녀는 혼자 모래바람을 뚫고 살아남았다. 그 뒤로 사막의 길을 팔아 먹고산다. 누구보다 빠르고 누구에게도 잡히지 않는다. 쫓아오는 적에게는 등을 보이지 않고, 달리면서도 정확히 쏜다.',
    passive: { name: '모래바람', note: '이동 속도 +15%, 회피 +10' },
    skill: { name: '부채 사격', note: '앞쪽 부채꼴로 화살 3발', cooldown: 12 },
    merit: '부채 사격 5발' },

  // ---------- 지역 장수: 철왕국 (2장) ----------
  { id: 15, key: 'marcel', name: '마르셀', kind: 'heroSword', weapon: '장검과 대형 방패 (중갑)', origin: '철왕국 근위대', region: 'west', look: 4,
    short: '마을을 불태우라는 명령을 거부한 탈영 기사',
    bio: '철왕국 근위대의 기사였다. 항복한 마을을 불태우라는 명령을 받았을 때, 마르셀은 처음으로 명령을 거부했다. 그날 밤 그는 근위대를 떠났고, 갑옷에 새겨진 왕국의 문장을 스스로 긁어 지웠다. 지금도 그 갑옷을 입는다. 왕국의 것이 아니라 자기 것이라고 말한다. 쇠뇌의 화살비 속에서도 그는 꿈쩍하지 않고, 그 뒤에 선 사람들도 꿈쩍하지 않는다.',
    passive: { name: '중갑 기사', note: '방어력 +3, 화살 피해 -20%, 이동 속도 -10%' },
    skill: { name: '철벽', note: '4초 동안 받는 피해 -50%, 주변 적이 마르셀을 노림', cooldown: 18 },
    merit: '철벽 6초' },
  { id: 16, key: 'odo', name: '오도', kind: 'heroXbow', weapon: '대형 쇠뇌와 파비스', origin: '철왕국 무기고', region: 'west', look: 3,
    short: '자기가 만든 쇠뇌가 마을을 향하자 떠난 장인',
    bio: '철왕국 무기고의 쇠뇌 장인. 오도가 만든 쇠뇌는 왕국에서 가장 정확했고, 그는 그것을 자랑으로 여겼다. 어느 날 자기가 만든 쇠뇌들이 굶주린 마을을 향해 줄지어 선 것을 보고, 그는 연장을 챙겨 무기고를 떠났다. 지금은 용병단의 쇠뇌를 손본다. 그가 손댄 쇠뇌는 더 빨리 장전되고 더 세게 쏜다. 큰 파비스를 등에 지고 다니며, 한 자리에 버티고 서서 쏠 때 가장 무섭다.',
    passive: { name: '파비스', note: '등에 진 큰 방패: 장전 -20%, 받는 화살 피해 -40%' },
    skill: { name: '온 힘 장전', note: '자신의 다음 사격 피해 +50%', cooldown: 20 },
    merit: '온 힘 장전 +100%' },

  // ---------- 지역 장수: 백십자 (3장) ----------
  { id: 17, key: 'urs', name: '우르스', kind: 'heroSpear', weapon: '미늘창', origin: '은고개 가문', region: 'white', look: 2,
    short: '빼앗긴 고개를 되찾을 용병단을 찾던 미늘창 전사',
    bio: '은고개 가문의 미늘창 전사. 백십자 연맹이 산간 교역로를 장악하면서 은고개 성주는 대대로 지켜 온 고개를 빼앗겼다. 우르스는 성주의 명을 받아 고개를 되찾아 줄 용병단을 찾아 산을 내려왔다. 미늘창의 갈고리로 방패를 걸어 젖히고, 도끼날로 그 틈을 찍는다. 연맹의 장창 방진도, 쇠뇌병의 파비스도 그의 앞에서는 오래 버티지 못한다.',
    passive: { name: '미늘창', note: '방패를 든 적에게 1.5배 피해, 기병을 맞히면 1초 기절' },
    skill: { name: '찍어 당기기', note: '앞의 적을 끌어와 넘어뜨림 (2초 기절)', cooldown: 12 },
    merit: '찍어 당기기 기절 3초' },
  { id: 18, key: 'bern', name: '베른', kind: 'heroGreat', weapon: '츠바이핸더', origin: '백십자 연맹', region: 'white', look: 0,
    short: '급료가 밀리자 미련 없이 떠난 두 배 급료의 대검병',
    bio: '백십자 연맹의 대검병이었다. 연맹에서 대검병은 두 배의 급료를 받았다. 적의 장창 방진 앞에 맨 먼저 뛰어들어 창대를 베어 내는, 가장 위험한 일을 맡았기 때문이다. 연맹의 급료가 석 달째 밀리자 베른은 미련 없이 떠났다. 의리보다 금화를 믿는다고 당당히 말하지만, 돈을 제때 주는 한 그만큼 충성스러운 사람도 없다. 이기는 날이면 어디선가 금화를 더 챙겨 온다.',
    passive: { name: '이중 급료', note: '전투에서 이기면 금 +10, 창을 든 적에게 피해 +30%' },
    skill: { name: '창대 베기', note: '앞쪽 부채꼴의 적이 2초 동안 공격하지 못함', cooldown: 14 },
    merit: '창대 베기 3초' },

  // ---------- 지역 장수: 황금사자 (3장) ----------
  { id: 19, key: 'guillaume', name: '기욤', kind: 'heroGreat', weapon: '폴액스', origin: '잿빛 장원 가문', region: 'lion', look: 3,
    short: '말도 영지도 잃고 폴액스 한 자루만 남은 장원의 후계자',
    bio: '잿빛 장원은 대대로 황금사자 왕가에 기사를 바쳐 온 작은 영지였다. 왕이 전쟁 비용을 대지 못한 영주들의 땅을 거두어 총신들에게 나눠 줄 때, 잿빛 장원도 그렇게 사라졌다. 아버지는 항의하러 왕도에 갔다가 돌아오지 못했고, 기욤에게 남은 것은 낡은 판금 갑옷과 폴액스뿐이었다. 말을 살 돈도 없어 걸어서 싸운다. 하지만 걸어서 싸우는 기사가 얼마나 무서운지, 말 위에서 내려다보던 자들은 아직 모른다.',
    passive: { name: '갑주 가르기', note: '방어력이 높은 적에게 피해 +40%, 때린 적의 방어력 5초 동안 -2' },
    skill: { name: '내려찍기', note: '앞의 적 1명에게 큰 피해, 1.5초 기절', cooldown: 12 },
    merit: '내려찍기 기절 2.5초' },
  { id: 20, key: 'matilda', name: '마틸다', kind: 'heroBow', weapon: '장궁', origin: '왕령 자유민', region: 'lion', look: 2,
    short: '마을 장정을 끌고 가던 기사들에게 처음 활을 겨눈 사냥꾼',
    bio: '왕령의 숲가 마을에서 사냥으로 먹고살던 자유민. 왕가의 징발관이 마을 장정을 모조리 끌고 가려던 날, 마틸다는 이웃들과 함께 숲길에 말뚝을 박고 기다렸다. 그날 돌격해 온 기사들의 말은 말뚝 앞에서 멈췄고, 그 뒤로 그녀는 왕령 어디에도 돌아갈 수 없게 되었다. 중기병이 땅을 울리며 달려와도 그녀는 물러서지 않는다. 가장 앞에서 달려오는 기사부터, 투구의 틈을 노려 쏜다.',
    passive: { name: '말뚝 사수', note: '기병에게 화살 피해 +30%, 받는 돌격 피해 -40%' },
    skill: { name: '기병 저격', note: '사거리 안 가장 강한 기병(없으면 가장 강한 적)에게 강한 한 발, 1초 둔화', cooldown: 12 },
    merit: '기병 저격 피해 +40%' },
  { id: 25, key: 'leopold', name: '레오폴트', kind: 'heroLance', weapon: '기창과 사자 방패', origin: '황금사자 기사단', region: 'lion', look: 0,
    short: '기사단에서 쫓겨나 옛 형제들에게 창끝을 돌린 막내 기사',
    bio: '레오폴트는 황금사자 기사단의 가장 어린 기사였다. 기사단이 마을 장정을 징발하고 거부한 마을을 불태우라는 명을 받았을 때, 그는 마을 앞에서 말을 돌려 세우고 창을 내렸다. 그날 밤 박차와 문장을 빼앗기고 쫓겨났지만, 말과 창은 끝내 내주지 않았다. 기사단이 가르친 돌격을 이제는 기사단을 향해 쓴다. 사자 문장은 스스로 다시 그려 넣었다.',
    passive: { name: '기사의 돌격', note: '돌격 피해 +25%. 돌격한 뒤 2초 동안 이동 +20%' },
    skill: { name: '창끝 돌파', note: '앞의 적을 향해 일직선으로 돌진(도중에는 조종 불가). 실제로 부딪힌 적 최대 3명에게 돌격 피해(공격력 3배, 회피 불가)와 0.6초 기절', cooldown: 18 },
    merit: '최대 4명 돌파' },

  // ---------- 지역 장수: 푸른늑대 (3장) ----------
  { id: 21, key: 'bayar', name: '바야르', kind: 'heroBow', weapon: '각궁', origin: '흰매 부족', region: 'wolf', look: 0,
    short: '칸에게 형을 잃고 부족을 이끌고 떠난 흰매의 명궁',
    bio: '흰매 부족은 대대로 푸른늑대 칸의 오른쪽 날개를 맡아 온 궁기병 부족이었다. 칸이 초원의 모든 부족에게 아들 하나씩을 볼모로 바치라 명했을 때, 족장이던 바야르의 형은 이를 거절했고 그날 밤 천막째 불탔다. 바야르는 남은 사람들을 수레에 태워 칸의 땅을 떠났다. 그는 서두르는 법이 없다. 달리는 말 위에서도, 걸어서도, 언제나 가장 먼 적부터 겨눈다. 흰매가 하늘에서 먼저 보고 먼저 내리꽂듯이.',
    passive: { name: '달리며 쏘기', note: '이동 명령 중에도 활을 쏨. 이동 속도 +15%, 움직이며 쏘면 명중 +15' },
    skill: { name: '흰매의 눈', note: '사거리 안 가장 먼 적에게 한 발과 표식. 표식이 붙은 적은 4초 동안 아군 화살 피해 +30%', cooldown: 12 },
    merit: '표식 6초' },
  { id: 22, key: 'sorkhan', name: '소르칸', kind: 'heroSpear', weapon: '갈고리창', origin: '칸국에서 도망친 목동', region: 'wolf', look: 4,
    short: '칸의 말을 돌보다 도망쳐, 기병을 말에서 끌어내리는 갈고리창 사내',
    bio: '소르칸은 칸의 마구간에서 자랐다. 말을 길들이는 솜씨가 좋아 칸의 백마를 맡았지만, 백마가 다리를 다친 날 그 벌로 아버지가 끌려갔다. 소르칸은 그 밤 마구간에서 말 갈고리 하나를 들고 도망쳤다. 말이 어디를 밟고 어떻게 넘어지는지 누구보다 잘 안다. 그래서 그의 창은 말 탄 자를 찌르지 않는다. 걸어서, 당겨서, 땅바닥으로 끌어내린다.',
    passive: { name: '말 끌어내리기', note: '기병에게 피해 +40%, 맞은 기병은 1초 동안 절반 속도' },
    skill: { name: '갈고리 걸기', note: '앞의 기병 1명(없으면 가장 가까운 적)을 걸어 넘어뜨려 1.5초 기절, 돌격 끊음', cooldown: 13 },
    merit: '갈고리 걸기 기절 2.5초' },
];

export const heroDef = (id: number) => HERO_DEFS.find((h) => h.id === id);
/** The look a hero's figure is drawn by: its own model (from 100 up), not one of the kind's five colours. */
export const heroLook = (id: number) => 100 + id;
export const lookColor = (look: number | undefined) => look !== undefined && look >= 100 ? heroDef(look - 100)?.look ?? 0 : look ?? 0;
/** 시작 장수와 어느 마을에서든 나오는 공용 장수. */
export const COMMON_HEROES = HERO_DEFS.filter((h) => h.region === null);
/** 고용 비용: 장마다 오른다 (지역 장수도 같다). */
export const HERO_HIRE = { base: 120, perChapter: 60 };
export const heroHireCost = (chapter: number) => HERO_HIRE.base + Math.max(0, chapter - 1) * HERO_HIRE.perChapter;
/** 마을에서 고용할 수 있는 장수 수: 0명 40%, 1명 50%, 2명 10%. */
export const HERO_OFFER = [0.4, 0.5, 0.1];
/** 여관에 장수가 머물 때, 한 명 한 명이 그 지역 장수일 확률 (나머지는 공용 장수). */
export const HERO_LOCAL = 0.3;
/** 데리고 다닐 수 있는 장수 수: 장마다 하나씩, 1장 1명 ~ 3장 3명. */
export const heroCap = (chapter: number) => Math.max(1, Math.min(3, chapter));
/** 장별 기본 강화: 장이 바뀔 때마다 모든 장수의 체력·공격이 오른다. */
export const HERO_CHAPTER_UP = 0.1;
/** 공훈: 출전 전투 수나 처치 수가 기준을 넘으면 단계가 오른다. 1단계 패시브 강화, 2단계 자동 기술 강화. 내보내면 사라진다. */
export const MERIT = { battles: [4, 15], kills: [25, 120], sealMul: 1.4, ledShare: 0.25 }; // ledShare (총대장): of the soldiers' kills while he commands; sealMul only for 기사단 인장 kept in an old save // 0.229.20: was 8/24 battles, 60/200 kills — hardly anyone got there

/** 장수 효과의 수치: [기본, 공훈 강화]. 패시브는 공훈 1단계, 자동 기술은 공훈 2단계에서 두 번째 값을 쓴다. */
export const HERO_FX = {
  elin: { stillFor: 2, stillCut: 0.25, def: 1, shoutCut: 0.4, shoutFor: [3, 5] },
  gunter: { def: 2, dashLen: 2, dashStun: [1, 1.5] },
  mira: { lowDmg: 0.25, lineN: [3, 5], lineMul: 1.5 },
  oswin: { def: 2, chargeCut: 0.3, sweepR: 1.7, sweepMul: 0.8, stun: [0.8, 1.4] },
  bran: { shieldDmg: 0.3, sweepMul: [1.2, 1.5], sweepR: 1.7 },
  ulric: { aloneR: 2.5, alonePace: 0.3, tauntR: [4, 6], tauntFor: 3, tauntCut: 0.3 },
  kai: { treeEva: 15, burstFor: [3, 5] },
  rowena: { range: 1, fireN: [2, 4] },
  rothan: { firstMul: 2, pierceMul: [1.5, 2] },
  hedwig: { pledgeEvery: 20, heal: [0.2, 0.3], healBelow: 0.7 },
  barak: { rageR: 1.5, rageEach: 0.08, rageMax: 0.32, crowdTake: 0.1, shoutPace: 0.4, shoutFor: [5, 8] },
  sigrid: { bigDmg: 0.3, reach: 5, stun: [1, 2] },
  rena: { lowDmg: 0.3, below: 0.5, snipeMul: [2.2, 3] },
  drek: { bossDmg: 0.4, arcR: 1.9, arc: 0.5, hackMul: [1.1, 1.4] },
  kasim: { flankDmg: 0.4, cutN: [2, 3], slowFor: 1, slow: 0.5 },
  laila: { speed: 0.15, eva: 10, arrows: [3, 5], arc: 0.82 },
  marcel: { def: 3, arrowCut: 0.2, slow: 0.1, wallR: 3, wallFor: [4, 6], wallCut: 0.5 },
  odo: { stillPace: 0.2, arrowCut: 0.4, volleyMul: [1.5, 2] },
  urs: { shieldMul: 1.5, riderStun: 1, reach: 2.8, stun: [2, 3] },
  bern: { gold: 10, spearDmg: 0.3, cleaveR: 1.9, disarmFor: [2, 3] },
  guillaume: { heavyDef: 4, heavyDmg: 0.4, sunder: 2, sunderFor: 5, chopMul: 2.2, reach: 2.4, stun: [1.5, 2.5] },
  matilda: { riderDmg: 0.3, chargeCut: 0.4, snipeMul: [2.5, 3.5], slowFor: 1 },
  bayar: { speed: 0.15, moveAcc: 15, markMul: 1.6, markFor: [4, 6], markDmg: 0.3 },
  sorkhan: { riderDmg: 0.4, slowFor: 1, reach: 2.8, stun: [1.5, 2.5], hookMul: 1.4 },
  nessa: { breakFor: 5, volleyN: [3, 4], volleyMul: 1.0, slowFor: 1 },
  magda: { heldDmg: 0.4, snareR: 1.6, snareFor: [2, 3], reach: 6.5 },
  isabel: { bigDmg: 0.3, parryFor: [3.5, 5], parryMul: 0.75 },
  thorfinn: { killPace: 0.08, killMax: 5, reach: 4.5, hitMul: [2.0, 3.0], slamR: 1.4, slamMul: 0.6, slamStun: 0.5 },
  leopold: { chargeDmg: 0.25, rushFor: 2, rush: 0.2, reach: 6, lineN: [3, 4], lineMul: 3, lineStun: 0.6 },
  nico: { swap: 0.5, freshMul: 0.5, reach: 1.5, push: 1.5, stun: [0.8, 1.2], shotMul: 2 },
  hagen: { push: 0.5, stun: 0.3, parry: 0.15, spinR: 1.8, spinPush: 1.5, spinMul: 0.6, down: [1, 2], genPush: 0.5 },
} as const satisfies Record<HeroKey, Record<string, number | readonly [number, number]>>;
/** The value at this merit step: a pair's first value before the step that strengthens it, its second from then on. */
export const fx = (v: number | readonly [number, number], strong: boolean) => (typeof v === 'number' ? v : v[strong ? 1 : 0]);

/** 장수마다 다른 몸: 바탕 병종의 능력치에 곱하는 체력·공격·이동·공격 간격, 더하는 방어·사거리·회피. 같은 몸을 가진 장수는 없다. */
export interface HeroBody { hp: number; dmg: number; def: number; speed: number; cooldown: number; range: number; eva: number }
export const HERO_BODY: Record<HeroKey, HeroBody> = {
  elin: { hp: 1.05, dmg: 0.95, def: 0, speed: 1.0, cooldown: 1.0, range: 0, eva: 0 },
  gunter: { hp: 1.2, dmg: 0.9, def: 1, speed: 0.9, cooldown: 1.05, range: 0, eva: 0 },
  hedwig: { hp: 1.45, dmg: 1.2, def: 1, speed: 0.95, cooldown: 1.0, range: 0, eva: 0 },
  kasim: { hp: 1.05, dmg: 1.1, def: 0, speed: 1.1, cooldown: 0.9, range: 0, eva: 5 },
  marcel: { hp: 1.3, dmg: 1.15, def: 1, speed: 0.9, cooldown: 1.0, range: 0, eva: 0 },
  mira: { hp: 0.95, dmg: 1.1, def: 0, speed: 1.05, cooldown: 0.95, range: 0.2, eva: 0 },
  oswin: { hp: 1.2, dmg: 1.0, def: 1, speed: 0.9, cooldown: 1.05, range: 0.3, eva: 0 },
  sigrid: { hp: 1.2, dmg: 1.2, def: 0, speed: 0.95, cooldown: 1.0, range: 0, eva: 0 },
  rena: { hp: 1.05, dmg: 1.2, def: 0, speed: 1.0, cooldown: 1.0, range: 0.6, eva: 5 },
  drek: { hp: 1.25, dmg: 1.1, def: 1, speed: 1.0, cooldown: 0.95, range: 0, eva: 0 },
  urs: { hp: 1.25, dmg: 1.3, def: 0, speed: 0.95, cooldown: 1.1, range: 0.2, eva: 0 },
  bran: { hp: 1.1, dmg: 1.05, def: 0, speed: 1.0, cooldown: 1.0, range: 0, eva: 0 },
  ulric: { hp: 0.95, dmg: 1.0, def: 0, speed: 1.1, cooldown: 0.9, range: 0, eva: 5 },
  barak: { hp: 1.15, dmg: 1.1, def: -1, speed: 1.0, cooldown: 1.05, range: 0, eva: 0 },
  bern: { hp: 1.15, dmg: 1.3, def: 0, speed: 0.95, cooldown: 1.1, range: 0, eva: 0 },
  guillaume: { hp: 1.3, dmg: 1.25, def: 1, speed: 0.9, cooldown: 1.15, range: 0, eva: 0 },
  kai: { hp: 1.1, dmg: 1.15, def: 0, speed: 1.0, cooldown: 0.95, range: 0, eva: 5 },
  rowena: { hp: 1.2, dmg: 1.25, def: 0, speed: 1.0, cooldown: 1.05, range: 1, eva: 0 },
  laila: { hp: 1.15, dmg: 1.05, def: 0, speed: 1.15, cooldown: 0.9, range: 0, eva: 5 },
  matilda: { hp: 1.3, dmg: 1.3, def: 0, speed: 0.95, cooldown: 1.05, range: 0.5, eva: 0 },
  bayar: { hp: 1.2, dmg: 1.2, def: 0, speed: 1.05, cooldown: 0.95, range: 0.3, eva: 5 },
  sorkhan: { hp: 1.2, dmg: 1.2, def: 0, speed: 1.05, cooldown: 1.0, range: 0.4, eva: 0 },
  rothan: { hp: 1.0, dmg: 1.1, def: 0, speed: 1.0, cooldown: 1.0, range: 0.5, eva: 0 },
  odo: { hp: 1.25, dmg: 1.35, def: 1, speed: 0.9, cooldown: 0.9, range: 0, eva: 0 },
  nessa: { hp: 1.0, dmg: 1.05, def: 0, speed: 1.05, cooldown: 1.0, range: 0, eva: 5 },
  magda: { hp: 1.2, dmg: 1.25, def: 0, speed: 1.0, cooldown: 0.95, range: 0.3, eva: 5 },
  isabel: { hp: 0.95, dmg: 1.0, def: 0, speed: 1.05, cooldown: 0.95, range: 0.1, eva: 5 },
  thorfinn: { hp: 1.1, dmg: 1.1, def: 0, speed: 1.05, cooldown: 0.95, range: 0, eva: 5 },
  leopold: { hp: 0.85, dmg: 0.85, def: -2, speed: 1.0, cooldown: 1.0, range: 0, eva: 0 },
  nico: { hp: 1.1, dmg: 1.1, def: 0, speed: 1.0, cooldown: 1.0, range: 0, eva: 0 },
  hagen: { hp: 1.0, dmg: 1.0, def: 0, speed: 1.0, cooldown: 1.0, range: 0, eva: 0 },
};
export const heroBody = (id: number): HeroBody | undefined => { const d = heroDef(id); return d ? HERO_BODY[d.key] : undefined; };

// ---------- 총대장 (docs/COMMANDER_DESIGN.md): one hero sent in commands, and his way of fighting is every ally's in that fight ----------
export type CommandId = 'hold' | 'pincer' | 'focus' | 'breach' | 'rotate' | 'ranks' | 'ground' | 'hunt' | 'mercy' | 'hamper';
/** What each way gives and costs. A pair: plain, and at 공훈 1. The damage is added to what the doctrines add, under their one cap. */
export const COMMAND_FX = {
  hold: { cut: [0, 0.05], slow: 0.1 },
  pincer: { gain: [0.2, 0.3], cost: 0.03, reach: 2.2 },
  focus: { gain: [0.15, 0.22], cost: 0.05 },
  breach: { speed: [0.15, 0.22], arrow: [0.2, 0.3], hold: 0.5 },
  rotate: { speed: [0.35, 0.5], from: 3, last: 3, every: 8, hp: 0.03 },
  ranks: { def: [2, 3], beside: 1.3, two: 2, alone: 2.6, take: 0.1 },
  ground: { mul: [1.5, 1.8], cost: 1.5 },
  hunt: { gain: [0.25, 0.35], cost: 0.03 },
  mercy: { times: [3, 4], stand: 1.5, cost: 0.05 },
  hamper: { gain: [0.25, 0.35], cost: 0.03 },
} as const satisfies Record<CommandId, Record<string, number | readonly [number, number]>>;
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** The words of each way, from the numbers above: at: 0 plain, 1 at 공훈 1. */
export const COMMANDS: Record<CommandId, { name: string; gain: (at: 0 | 1) => string; cost: string }> = {
  hold: { name: '버티기', gain: (at) => `걷는 근접병 모두 위치 사수 효과${at ? `, 피해 ${pct(COMMAND_FX.hold.cut[1])} 더 감소` : ''}`, cost: `이동 -${pct(COMMAND_FX.hold.slow)}` },
  pincer: { name: '협공', gain: (at) => `다른 아군과 붙은 적의 옆·뒤를 근접으로 치면 피해 +${pct(COMMAND_FX.pincer.gain[at])}`, cost: `정면 근접 피해 -${pct(COMMAND_FX.pincer.cost)}` },
  focus: { name: '집중', gain: (at) => `공격 명령을 내린 적에게 피해 +${pct(COMMAND_FX.focus.gain[at])}`, cost: `다른 적에게 -${pct(COMMAND_FX.focus.cost)}` },
  breach: { name: '돌파', gain: (at) => `공격 이동 중 이동 +${pct(COMMAND_FX.breach.speed[at])}, 화살 피해 -${pct(COMMAND_FX.breach.arrow[at])}`, cost: '위치 사수 효과 절반' },
  rotate: { name: '교대', gain: (at) => `적 곁에서 이동 명령으로 물러나면 3초간 이동 +${pct(COMMAND_FX.rotate.speed[at])}`, cost: `최대 체력 -${pct(COMMAND_FX.rotate.hp)}` },
  ranks: { name: '대열', gain: (at) => `진형을 잡고 바로 옆에 아군 둘이면 방어 +${COMMAND_FX.ranks.def[at]}`, cost: `혼자 떨어지면 받는 피해 +${pct(COMMAND_FX.ranks.take)}` },
  ground: { name: '지형', gain: (at) => `높은 곳 피해·나무 엄폐 이점 ${COMMAND_FX.ground.mul[at]}배`, cost: `낮은 곳 불이익 ${COMMAND_FX.ground.cost}배` },
  hunt: { name: '강적 사냥', gain: (at) => `적 대장·정예·보스에게 피해 +${pct(COMMAND_FX.hunt.gain[at])}`, cost: `다른 적에게 -${pct(COMMAND_FX.hunt.cost)}` },
  mercy: { name: '구호', gain: (at) => `전투마다 ${COMMAND_FX.mercy.times[at]}명, 쓰러질 병사가 체력 1로 버팀`, cost: `공격 -${pct(COMMAND_FX.mercy.cost)}` },
  hamper: { name: '저지', gain: (at) => `기절·둔화·묶인 적에게 피해 +${pct(COMMAND_FX.hamper.gain[at])}`, cost: `멀쩡한 적에게 -${pct(COMMAND_FX.hamper.cost)}` },
};
const WAYS: Record<CommandId, readonly HeroKey[]> = {
  hold: ['elin', 'gunter', 'marcel'],
  pincer: ['kasim', 'drek', 'thorfinn'],
  focus: ['bayar', 'rena', 'rothan', 'odo'],
  breach: ['barak', 'leopold', 'bran', 'bern'],
  rotate: ['nico', 'laila', 'nessa'],
  ranks: ['oswin', 'urs', 'hagen'],
  ground: ['mira', 'kai', 'rowena'],
  hunt: ['isabel', 'sigrid', 'guillaume'],
  mercy: ['hedwig', 'ulric'],
  hamper: ['magda', 'sorkhan', 'matilda'],
};
export const COMMAND_OF = Object.fromEntries((Object.keys(WAYS) as CommandId[]).flatMap((c) => WAYS[c].map((h) => [h, c]))) as Record<HeroKey, CommandId>;
