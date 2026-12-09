# Isles 설계 (작업용 제목)

쿼터뷰 3D 로우폴리 섬 방어 + 로그라이크식 경로 진행 + 병사 한 명 한 명을 고용하고 키우는 군대.

## 세계

- 직접 만든 판타지 군도. 적은 섬의 무덤에서 일어나는 망자 군단.
- 출신지 3곳, 출신마다 테크트리가 다름
  - 산악 부족: 방패·도끼 중보병, 느리지만 버팀
  - 해안 도시: 석궁·창 정규군, 원거리와 대열 전투
  - 숲 민족: 활·단검 경보병, 빠르고 매복에 강하지만 맞으면 약함

## 군대

- 시작: 뽑기로 장수 1명과 1티어 병사 2명(출신 무작위). 다시 뽑기 3회. 금 55로 출발
- 병사는 이름이 없고 출신·티어별로 묶어 보인다 (예: 산악 1티어 징집병 ×3). 장수는 레벨(최대 10)과 경험치가 있다 (처치 8, 승리 20, 다음 레벨까지 40×레벨, 레벨당 체력·공격 +8%). 1장 끝에 5~6레벨쯤
- 분대 없음. 병사는 최대 18명(장수는 별도), 전투에서 한 명씩 또는 드래그로 여러 명 골라 RTS처럼 움직인다
- 장수는 주무기로 다섯 갈래: 검방패(엘린), 창(미라), 양손검(바르크), 장궁(카이), 석궁(로탄)
- 3·5·7레벨에 무기 갈래마다 정해진 두 기술 중 하나를 고른다 (data.ts HERO_PERKS, 모두 30가지). 기술은 패시브이거나 쿨다운마다 저절로 나가는 자동 기술. 버튼은 없다. 자동 기술이 나가면 장수 머리 위에 이름이 뜬다
- 레벨마다 두 기술은 '직접 싸우기'(장수가 혼자 끌고 감)와 '부대 지휘'(장수 대신 병사가 강해짐) 중 하나. 효과를 크게 하고 대가를 붙였다(막기는 발이 느려지고, 넓게 베기는 휘두르기가 느려지고, 수호자·물러서지 않음은 장수가 더 아프다). 지휘 기술 몇은 그 병과 수만큼 세진다: 방패 교관(방패 병사 한 명당 15%), 창벽(창병 15%), 쇠뇌 교관(석궁병 8%), 모두 최대 60%
- 고르는 곳: 레벨이 오른 전투의 결과 화면, 또는 부대 화면의 장수 정보
- 경로 지도의 보스 칸(망자 장군)을 지키면 장수 1명 영입
- 병사 경험치: 처치 10, 근처(5칸)에서 다른 아군이 망자를 쓰러뜨리면 0.5, 이긴 전투에서 끝까지 살아남으면 20 (data.ts CAMPAIGN). 승급 필요 경험치는 20 → 60 → 140으로 가파르게 (전투 약 1 → 2 → 3번)
- 병사는 각자 경험치를 쌓아 승급(전투 사이에 직접 고름). 출신마다 모양이 다른 트리, 최고 4티어 (경험 20 → 60 → 140). 해안은 창·검방·석궁 세 갈래로 넓게, 산악은 도끼·방패 두 갈래가 길게, 숲은 활·칼로 빠르게. 트리는 data.ts PROMOTIONS
  - 해안 도시: 징집병 → 창병(돌격을 막음) / 석궁병(멀리, 세게)
  - 산악 부족: 징집병 → 도끼 전사(강한 일격) / 방패 수호병(받는 피해 감소)
  - 숲 민족: 징집병 → 사냥꾼(빠른 원거리) / 쌍검 습격병(빠른 연타)
  - 기병(말 탄 병사): 해안 검방병 → 창기병 → 중기병, 숲 습격병 → 궁기병. 평지를 달려오면 첫 일격이 돌격(피해 2배), 경사로에서는 느려진다
- 영구 사망·부상 없음. 쓰러진 병사와 장수도 다음 전투에 그대로 나온다
- 장수는 직접 싸우고, 배운 기술은 알아서 쓴다
- 고용: 경로 지도의 마을 칸에서 금 55로. 마을마다 출신지가 정해져 있고 지원자는 2명까지. 다른 출신 병사를 섞어 꾸릴 수 있다

## 경로 지도

- 한 장은 11걸음 뒤 망자 장군. 매 판 새로 그리는 갈래길: 길 5줄이 6칸 너비 격자를 가로지르며 위·옆·아래로 갈라지고 만난다(엇갈리지 않음). 이어진 칸 하나를 골라 오른쪽으로 나아간다 (route.ts, data.ts ROUTE)
- 칸: 전투, 정예, 마을(고용), 야영지, 갈림길(사건), 망자 장군(장 끝 하나뿐). 첫 걸음은 모두 해안 전투, 6·11번째 걸음은 모두 마을(중간 정비, 장군 직전 정비). 정예는 5번째 걸음부터. 한 길에 마을 둘이나 정예 둘이 연달아 오지 않는다
- 정예 무리 네 갈래 (data.ts ELITES): 방패 대열(방패·창), 활잡이 무리(궁수), 돌격대(돌격 해골), 망자의 의식(주술사 여럿). 무리마다 망자 구성이 따로고(다른 섬에서 아직 안 나온 병종도 나온다), 마지막 웨이브에 대장이 선다: 그 병종 3티어에 체력·공격 2배(CAPTAIN), 한 머리 크고, 화면 위에 대장 체력바
- 야영지: 훈련(병사 모두 경험치 +25) 또는 약탈품 정리(금 +50) 중 하나
- 갈림길: 버려진 무기고(병사 하나 바로 승급 가능 / 금 +45), 피난민 무리(금 30에 1티어 병사 하나 / 병사 경험치 +10), 무너진 예배당(장수 경험치 +60 / 금 +70) 중 하나가 나오고, 둘 중 하나를 고른다
- 정예: 티어 +1, 망자 수는 0.85배(정예다운 고티어는 두고 수로 맞춘다). 어느 칸에서든 정예를 피해 가는 갈래가 하나는 있다(정예는 들어오는 모든 칸이 갈래길일 때만 선다). 이기면 붙잡혀 있던 2티어 병사 하나(세 출신의 첫 승급 중 무작위)를 구해 부대에 들인다. 자리가 없으면 돌려보낸다
- 장군 섬은 망자 1배, 마지막 웨이브에 장군. 장 끝의 관문. 장군의 기술 (data.ts GENERAL, 마법 없는 싸움 솜씨):
  - 휩쓸기: 8초마다(방패를 버린 뒤 6초) 도끼를 1초 들어 올리고(바닥에 붉은 부채꼴), 앞 120°·반경 2를 벤다. 방패 든 병사는 절반. 기절하면 취소
  - 돌격: 12초마다 3~8 거리의 가장 먼 사수에게 달려가 2배로 들이받는다. 창병(또는 창 대열 기술)과 부딪히면 멈추고 기절하며 다친다
  - 방패를 버림: 체력 50% 아래에서 한 번. 받는 피해 100%, 공격 30% 빨라짐
  - 뿔나팔: 방패를 버린 3초 뒤부터 15초마다 두 번, 가장 가까운 무덤에서 3티어 갑옷·방패 해골 친위대 둘
  - 화면 위 장군 체력바(50% 표시)와 알림
- 장수는 시작 장수 하나. 장 끝 장군을 쓰러뜨리면 장수 영입 (1장에선 그게 곧 클리어). 시작 병사는 2명. 부대는 병사 9명까지(장수 별도), 고용 금 55. 적도 그만큼 적다(웨이브 1·2·2명에서 섬마다 0.7명씩)
- 근접 보강: 근접 병사(원거리가 아닌 병사) 체력은 원래보다 30% 높다. 대열(BATTLE.lineReach 1.3 안에 다른 근접 아군)이면 받는 피해 70%(lineCut), 발밑 고리가 커진다. 근접만 모아도 깰 수 있게(시뮬 40판 중 근접만 16 / 섞어서 20 / 원거리 위주 22)
- 장군을 넘으면 다음 장의 새 지도. 적은 싸운 섬 수에 따라 계속 늘어난다(마을은 세지 않는다)
- 캠페인은 3장 계획. 지금은 1장만 있어서 1장 마지막 장군을 이기면 클리어(data.ts CAMPAIGN.chapters)
- 부대 화면(지도에서 언제든, 전투 직전): 장수와 병사 종류별 목록, 승급

## 전투

- 아군은 섬 가장자리 진영에서 시작. 망자는 건너편 무덤 3곳에서 웨이브로 일어나 곧장 가장 가까운 아군에게 온다
- 웨이브: 5초 뒤 첫 웨이브, 그 뒤 16초마다(앞 웨이브를 다 쓰러뜨리면 3초 뒤 바로). 일어나기 3초 전 그 무덤에 안개가 껴 예고
- 승리: 모든 웨이브의 망자를 쓰러뜨림 / 패배: 아군이 모두 쓰러짐
- 보상: 금 = 승리 45 + 처치 수에 비례
- 섬마다 적이 늘어난다(첫 섬 웨이브당 2·2·3명, 섬마다 1·1·2명씩 증가)
- 전장 유형(경로 지도의 섬 칸마다 정해짐, 첫 섬은 해안). 유형마다 땅 모양과 망자 구성이 다르다 (data.ts FIELDS)
  - 해안: 언덕 한두 개. 고루 섞인 망자
  - 평원: 넓은 평지에 낮은 둔덕 하나. 돌격 해골이 많고, 트인 땅이라 망자 수가 1.15배
  - 고개: 바다까지 이어진 능선 사이로 굽은 골짜기 하나, 진영은 골짜기 끝, 무덤은 골짜기 반대쪽 바닥(능선 위가 아님: 높은 곳은 아군이 잡을 자리). 방패 해골이 많다
  - 숲: 나무가 빽빽하다. 기본 해골이 많다
  - 시가지: 포장된 길 사이로 건물이 칸을 막는다(지나갈 수 없음). 갑옷 해골이 많다
- 시야·엄폐: 건물 칸 너머로는 쏠 수 없고, 나무 칸이 2개 이상 사이에 있어도 못 쏜다. 나무 칸에 선 대상은 화살 피해 0.6배
- 병사는 한 명 한 명이 실제 위치에서 움직이고 싸운다. 서로 밀어내므로 좁은 길에는 몇 명만 설 수 있다
- 섬은 시드로 무작위 생성(높낮이, 경사로, 좁은 길, 해안). 절벽은 경사로로만 오르내림. 경사로는 계단 무늬 흙길로, 평지에는 풀·꽃·돌·덤불 소품
- 높은 곳의 원거리병은 사거리·피해 증가. 밀어 떨어뜨리기 없음
- 조작: 한 손가락/왼쪽 드래그로 선택 박스, 병사 탭으로 한 명 선택, 땅 탭으로 이동(근접 앞줄·장수·원거리 뒷줄 자동 대형). 땅 탭은 일반 이동: 지나가며 닿는 적만 치고 멈추지 않는다(세밀한 조작용). 같은 곳을 바로 한 번 더(350ms·40px 안) 누르면 어택 땅: 가다가 6칸 안에 적이 있으면 멈춰 싸우고, 다 잡으면 다시 목적지로. 적 탭으로 공격: 고른 병사가 그 적을 끝까지 쫓아가 싸우고(길이 멀어도), 쓰러뜨리면 그 자리에 선다. 땅 명령을 내리면 공격 명령은 풀린다. 표시는 작은 원: 이동은 흰색, 어택 땅은 주황, 공격은 적을 따라다니는 빨간색. 아래 카드를 섬으로 끌어 놓아도 명령: 그 무리를 고르고, 놓은 곳으로 어택 땅(적 위면 공격). 끄는 동안 카드 초상이 핀처럼 놓일 곳을 가리키고(손가락이면 손끝 48px 위), 시간은 0.2배. 카드 줄 위에서 놓으면 취소. 적은 44px 안이면 잡히고 땅보다 먼저 두 손가락/오른쪽 드래그로 화면 이동, 핀치/휠로 확대. 드래그하는 동안 0.2배 느려짐
- 카메라: 쿼터뷰 고정, 90도씩 회전, 두 손가락·휠로 확대

## 형태

- 웹(TypeScript, Vite, Three.js), GitHub Pages, PWA
- 모바일 가로 화면 위주, PC 마우스로도 같은 조작
- 모델: 병사와 해골은 코드로 만든 단순한 도형(둥근 몸통, 부족별 투구, 병종별 무기, 2티어 망토, 3티어부터 금장식, 4티어는 더 크게). 나무·바위는 KayKit CC0 에셋
- 전투 연출: 교전 중엔 자세를 낮추고 발을 옮기며, 공격은 내려찍기·가로베기·올려치기·찌르기를 섞는다. 맞으면 번쩍이며 밀려나고(방패병은 막는다), 불꽃·먼지가 튄다. 해골은 뼈로 무너진다. 무거운 일격(12 이상)은 실제로 상대를 밀쳐내고, 근접병은 공격 사이에 적 주위를 돈다
- 방어·명중·회피 (0.65): 방어력은 한 대마다 그만큼 빼되 최소 30%는 들어간다(작은 연타가 갑옷에 막히고, 큰 한 방은 뚫는다). 명중 = 명중률 − 상대 회피(최소 10%), 근접 기본 95(망자 90), 빗나가면 '빗나감'. 달리는 기병·돌격병은 회피 +15. 관통은 방어력을 n% 무시. 출신 성격: 해안 = 관통·균형, 산악 = 방어력·큰 한 방, 숲 = 회피·명중. 갑옷 망자는 티어마다 방어 +1, 방패를 버린 장군은 방어 0
- 새 특징: 근위병 호위(옆 아군 피해 20% 대신), 방패병 방패벽(1.8 안 아군 화살 피해 -25%), 철벽수호병 도발(3.5 안 망자가 먼저 노림), 광전사 분노(체력 절반 아래 공격 간격 -30%, 회피 +15), 투창·투척도끼는 맞히면 0.5초 경직, 기병은 돌격 뒤 0.8초 빠졌다가 다시 돌격, 명궁은 회피 무시·관통 30%
- 숙련 ★ (0.66, 투척병 0.67.2: 배율 1.6 + 2배 빨리 던짐): 3티어에서 끝나는 갈래(근위병·투창병·중석궁병·연노병·투척도끼병·검활병·쌍검병·궁기병)는 2티어에서 경험치 40으로 승급(빠른 승급, 원래 60). 그 뒤 경험치 100이 더 쌓이면 전투 정산 때 자동으로 숙련 ★: 체력·공격 배율(병종마다 1.25~2.1, 늦은 섬에서 약해지는 갈래일수록 큼), 방어 +2, 고유 강화(MASTERY.note). 4티어보다 조금 약하게: 늦은 섬(11) 자동 전투 승률 숙련 27~57%, 4티어 53~80%. 투척병은 적에게 다가가 던지고, 붙으면 칼을 뽑는다
- 메인 화면 (0.67): 무작위 부대(장수 1, 2~4티어 병사 5~8)와 같은 값어치의 망자 무리(SKIRMISH_EDGE 1.45, 시뮬로 승률 약 50%)가 한 번에 일어나 서로 끝까지 쫓아 싸우는 섬멸전을 끝없이 반복
- 도감 (0.67): 병종·장수·망자(티어별)를 누르면 세부 카드: 체력·공격·간격·초당 피해·사거리·이동·방어·명중·회피, 특징 줄, 숙련 ★, 승급 경로
- 밸런스 기준: 같은 티어 앞줄 3 + 병종 3, 티어에 맞는 섬 30판 자동 전투에서 3·4티어 승률 47~83%
- 계통 규칙: 방패는 화살·투척 피해를 줄이고(검방·방패병 계열), 도끼는 방패에 1.5배, 양손도끼와 양손검 장수는 옆의 적까지 벤다. 투창병은 5번, 투척도끼병은 4번 던진 뒤 근접전, 검활병은 적이 붙으면 칼을 뽑는다. 화살을 맞은 근접병은 할 일이 없으면 쏜 적을 쫓는다
- 망자: 해골·돌격병, 2번째 섬부터 방패 망자, 3번째부터 궁수, 4번째부터 갑옷 망자·창병(돌격을 막음), 5번째부터 주술사(근처에 쓰러진 망자를 6초마다 하나씩, 체력 60%로 한 번 다시 일으킴)
- 망자 티어: 1~3번째 섬은 1티어, 4·5번째는 1·2티어 섞임, 6번째 2티어, 7·8번째 2·3티어, 9번째부터 3티어. 티어마다 체력·공격력 ×1.25. 2티어는 붉은 망토, 3티어는 금 관테와 큰 몸집. 3티어 궁수는 두 발씩, 3티어 돌격병은 달려올 때마다 돌격 (data.ts FOES)
- 웨이브 수는 천천히 늘고(섬마다 +1씩), 첫 망자 장군은 체력·공격력 70%, 그 뒤 장군은 티어마다 +15%만 (부하 망자는 +25%)
- 지도의 다음 칸과 전투 준비 화면에 주력 망자 두 종과 티어를 보여준다
- 지형: 전투 규칙은 육각 타일(걷기, 높이)로 계산하지만, 화면에는 그 높이를 부드럽게 이은 지형 하나로 그린다 (view.ts groundAt). 유닛도 같은 높이 함수를 써서 땅에 박히지 않는다
- 화면 글자는 한국어

## 지금 들어 있는 것

- 출신지 3곳, 장수 5명(무기 갈래마다 한 명), 병종 21종(출신마다 1+2+4)
- 적: 망자 병사, 망자 돌격병(첫 타격이 강하지만 창병에게 막히면 멈춤), 망자 장군(보스)
- 경로 지도와 마을 고용(저장 없음, 새로고침하면 처음부터)

## 다음 단계

1. 이벤트 칸, 쉼터 같은 다른 칸
2. 아이템
3. 판 저장

## 소리와 첫 안내

- 효과음은 파일 없이 Web Audio로 그 자리에서 만든다 (sound.ts): 휘두르기, 맞는 소리, 활·석궁 시위, 뼈가 부서지는 소리, 망자가 일어나는 소리, 장군의 휩쓸기·돌격·방패·뿔나팔, 장군 섬의 북소리, 승리·패배. 같은 소리는 잠깐 사이를 두고 하나만 낸다. 전투 화면 ♪ 버튼으로 끄고 켠다 (localStorage isles-mute)
- 튜토리얼: 메인 화면의 튜토리얼 버튼. 원정과 따로인 작은 군대(장수 엘린, 징집병 넷)로 해안 섬에서 망자 두 웨이브. 네 단계 안내(묶어 고르기 → 땅 눌러 보내기 → 화면 이동·확대 → 망자가 오는 곳)는 해보면 넘어가고, 안내 동안 첫 웨이브가 기다린다. 끝나면 한마디와 메인으로. 저장된 원정은 건드리지 않는다

## 유물 (data.ts RELICS, 그림 relicArt.ts)
- 35종, 마법 없는 중세 물건. 등급 셋: ◆ 1단계 20종(작은 보너스), ◆◆ 2단계 10종(빌드를 정하는 효과, 대가가 붙은 것도), ◆◆◆ 3단계 5종(판을 바꾸는 효과). 같은 유물은 한 번만
- 얻는 곳 (RELIC_DROP): 일반 전투 승리 40%로 하나(1단계 90%, 2단계 10%), 정예 승리 셋 중 하나 고르기(8번째 칸 전 50/42/8%, 뒤 30/50/20%, 셋 중 하나는 지금 병사에 맞는 것), 갈림길의 행상인(둘 중 하나를 금 50/90/160에), 버려진 진지(하나 또는 금 50)
- 한 판에 3개 남짓, 정예를 찾아다니면 3단계를 네 판에 한 번쯤 (지도 4,000개 계산)
- 고르지 않은 정예 전리품은 저장에 남아(army.offer) 이어하기에서 다시 고른다. 유물이 없던 저장은 유물 없이 이어진다
- 전투 화면 왼쪽 아래와 지도 아래에 가진 유물 그림, 누르면 설명
- 지도에서 행상인(저울)과 버려진 진지(무너진 탑)는 금색 동그라미로 따로 보인다. 다른 사건은 보라 ?
- 메인 화면의 '도감' 하나에 탭 넷: 병종(출신별 승급 트리, 누르면 설명), 장수, 망자, 유물
- 도감 유물 탭: 이 기기에서 한 번이라도 챙긴 유물만 그림과 효과가 보이고(isles-relics-seen, 원정과 따로), 나머지는 실루엣
- 전투에서 작동하는 순간: 군악대 북(웨이브), 피 묻은 깃발(아군이 쓰러질 때, 아이콘에 ×숫자), 용병 계약서(시작)는 유물 칸이 빛나고 한 줄 알림. 궁수대장의 화살통 '두 발!', 성벽 쇠뇌 '관통!'은 병사 머리 위. 용병과 왕의 군기 대열은 발밑 고리가 금색

## 화면 스타일 (설정)
- 메인 화면 설정에서 두 가지 중 고른다: 나무와 놋쇠(기본), 양피지와 먹. html[data-ui], 이 기기에 저장(isles-ui)
- 색은 CSS 변수(--ink, --panel, --btn, --hi …)로 묶여 스타일마다 값만 바뀐다. 제목은 나눔명조(구글 폰트, 없으면 기본 명조)
- 전투 위쪽: 웨이브 방패(지난 웨이브는 칠함), 다음 웨이브까지 원형 게이지, 남은 망자 해골. 가운데 섬 이름 리본. 오른쪽 동전 버튼(그린 아이콘)
- 전투 아래쪽: 전체 카드, 장수 카드(초상·레벨), 병종 카드(초상·남은 수·체력 합). 누르면 그 무리를 고른다
- 안내 문구는 핵심만 짧게: 서술체("~했다") 대신 게임식 명사형("승리 · 1번째 섬", "장군 격파", "전리품", "기술 선택", "망자 출현")

## 지도와 결과 (0.57)
- 지도의 칸은 어느 것이든 누르면 아래 줄에 무엇인지 나온다(이름 · 하는 일). 갈 수 있는 칸은 한 번 더 누르면 출발(넓은 화면은 바로 출발)
- 전투 결과는 화면 가운데 작은 창에 한 장씩: 결과(금·처치·경험치, 레벨 업, 구출) → 주운 전리품(? 상자를 눌러 열면 흔들리고 빛이 터지며 유물이 나온다) → 장수마다 기술 배우기(레벨 업 띠, 카드를 고르고 '배우기') → 장군을 이겼으면 장수 영입(고르고 '함께 간다'). 열거나 고르기 전에는 다음으로 못 간다
- 결과의 첫 장에 이번 싸움으로 승급할 수 있게 된 병사(병종 ×수)와, 이미 기다리는 수를 알린다
- 고르는 화면(기술, 장수 영입, 정예 전리품)은 한 번 눌러 표시하고 확인 버튼으로 정한다

## 섬의 모습 (0.56)
- 잔잔하고 뿌연 바다 위에 솟은 작은 섬. 섬 전체가 한 화면에 들어온다
- 땅은 물 위로 낮은 벽처럼 솟고(SHORE), 층마다 높은 절벽(LEVEL 1.3). 높이는 그림에만 있고 규칙(고지, 경사로)은 그대로
- 색은 차분하게: 세이지 풀, 위가 밝고 아래가 차가운 절벽, 물가에 옅은 띠. 병사만 진한 색이라 눈에 띈다. 병사는 1.4배로 그린다
- 바다에 섬이 흐리게 비친다(뒤집은 사본을 물 아래 그림). 집은 비치지 않는다. 먼 곳은 안개로 흐려진다
- 풀잎과 꽃은 거의 없고 덤불은 드문드문, 나무는 둥근 덩어리. 언덕길은 풀 비탈 위에 곧게 깔린 계단 길(테두리 분명, 옅은 단). 물가의 집은 안쪽으로 물러서 작아진다

## 안내와 지도 (0.55)
- 글로 된 하는 법은 없앴다. 메인 화면 '튜토리얼'은 연습 전투: 한 단계씩 안내(고르기 → 이동 → 화면 → 웨이브·대열), 원정과 따로
- 지도 아래 '메인' 버튼: 저장된 채로 메인으로, 이어하기로 돌아온다
- 낮은 화면(폰 가로)에서는 지도가 패널 비율에 맞춰 넓어지고 칸이 커진다. 이름은 첫 탭에 지도 아래에 나오고, 한 번 더 누르면 출발
- 활·석궁은 걸으면서 쏘지 않는다: 행군 중 사거리에 적이 들면 멈춰 한 발 쏘고 0.6초 뒤 다시 걷는다(BATTLE.marchHalt). 기마궁수만 달리며 쏜다

## 0.68 중간 목표 섬

Every chapter has one step (`GOAL.row`, after the halfway village) whose places pair up into three, one of each goal. Every way across the map passes through that step, so each run fights exactly one goal island per chapter, picked by the route.

- **무덤 봉인 (seal)**: no waves. Every grave not yet shut sends a few of the dead at the start and every `sealEvery` seconds, until the island's usual count has come. An ally standing within `sealReach` of a grave, with no foe within `sealGuard`, shuts it after `sealTime` seconds. Won when every grave is shut and the last foe is down. Reward: a better chance at a relic.
- **주술사 사냥 (hunt)**: three marked shamans (gold rings), stronger, wait by the graves behind the usual waves and call the fallen back up from further away. They stay back until an ally comes within `huntHome`. When the last one falls the rest of the dead crumble. Reward: gold.
- **거점 사수 (hold)**: a chapel stands halfway between the camp and the graves. The dead go for it unless an ally is close, and lose the island if it falls. Reward: gold, and experience for survivors by how much of the chapel still stands.

Each brings a few more of the dead than an ordinary island (`GOAL.crowd`), so it plays like a mid-chapter boss.

## 0.69 템포와 초반 난이도

- **Tempo**: battles run at `BATTLE.tempo` = 0.8 of real time (the title skirmish too). Wave timers and cooldowns are in battle time, so everything slows together.
- **Early islands**: the waves start bigger and grow slower (`WAVES.base` [2,3,4], `growth` 0.5), so the first islands carry more of the dead while later ones stay about the same. A fresh hero starts at `HERO_LEVEL.start` = 85% health and damage and reaches full strength by level 3.
- **Promotions**: tier 1→2 takes 40 xp, 2→3 takes 100, 3→4 takes 160, and a tier-3 line end takes 70. Survivors of a win get 10 xp. In a no-orders chapter sim, about a third of soldiers reach tier 2 after the first island, tier 3 comes around islands 4–5, and tier 4 is rare before the general.

## 0.70 진형 · 사기 · 출신 평판

- **진형** (`FORMATIONS`, `FORM`): each kind of soldier holds one, set by holding (or right-clicking) its battle card or from the roster. The choice is kept in `army.formation`. A change stops that kind from striking for `FORM.regroup` seconds.
  - 방패벽: arrows ×0.6, blows ×0.9, slower, strikes slower.
  - 산개: area blows (the general's sweep) ×0.4, the dead shoot at it with 25 less accuracy, a little faster, never 대열.
  - 쐐기: faster, first blow on a fresh foe ×1.3, takes ×1.15.
  - In a no-orders sim, 방패벽 does best on plain islands and 산개 does best against the general.
- **사기** (`MORALE`): the army's, 0..100 per battle.
  - Falls bring it down; felling leaders, captains and the general brings it up.
  - At 40 or below (흔들림) blows come 10% slower. At 20 or below (동요) soldiers under 30% health fall back to camp unless ordered. Near a hero a soldier feels it one step less.
- **붕괴**: each wave has a 우두머리 (a gold skull). When it falls, its wave's dead within 4 stop short for 3 s and take 20% more. A captain's fall does this to all the dead, and the general's fall ends the battle.
- **출신 평판** (`REP`, `army.rep`): per people, raised by hiring there (+1) and the refugees (+2). Surviving a win does not raise it.
  - 호의 (3): hiring costs 10 gold less.
  - 신뢰 (6): a village spares one more recruit.
  - 맹우 (10): a tier-2 soldier joins for 90 gold.
- New relics: 부대 깃발 (morale starts +20), 낡은 기도서 (losses −30%), 해골 전리품 (+5 more per leader).

## 0.71 대열 제거

대열 (a close-fighter next to another took 30% less) is gone. Only the formation a kind holds changes how it fights now.
- 방패벽 is the tanky choice: arrows ×0.6, blows ×0.75, slower, strikes ×1.2 slower. 쐐기 takes ×1.1.
- 해안 연대 군기: spearmen in 방패벽 deal +25%.
- 왕의 군기: 방패벽 takes a further ×0.8, and 산개 takes half again from area blows.
- The battle ring under a soldier no longer widens. The tutorial's last step points at the formation menu.
- No-orders sims got a little harder (island 3: 22/30 → 16/30 wins for a fresh army).

## 0.72 진형 버튼

The formation is set with a 진형 button beside 전체 in the battle cards, for whoever is selected (heroes too), instead of holding a card.
- Each soldier and hero keeps its own (`Soldier.form`, `Hero.form`), for the rest of the run. A 0.70–0.71 save's per-kind choice is used until one is set.
- The button shows the shared formation of the selection (± if mixed). It is dimmed with nothing selected, and says 먼저 아군을 고르세요.
- A soldier card shows an icon when everyone on it shares a formation other than 기본. The roster's four buttons set every soldier of that kind.
- On a short screen the menu goes wide so each choice keeps to two lines.

## 0.73 진형은 모양만

- 진형 효과를 모두 뺐다. 기본·방패벽·산개·쐐기는 서는 모양만 다르고 싸우는 힘은 같다. 버튼에도 효과 글이 없다.
- 진형을 고르면 고른 유닛이 그 자리에서 바로 새 모양으로 걸어가 선다. 이후 이동 명령도 그 모양을 지킨다.
  - 방패벽: 12명까지 한 줄로 길게, 넘으면 두 줄.
  - 산개: 1.5 간격의 넓은 격자.
  - 쐐기: 1·2·3… 줄, 꼭짓점이 적 쪽.
- 진형에 묶였던 유물은 따로 섰다: 해안 연대 군기 = 창병 공격력 +20%, 왕의 군기 = 병사가 받는 피해 −15%.

## 0.74 자유 · 사각

- 기본 → 자유(대형 없음): 모양을 맞추지 않는다. 각자 지금 무리 안의 자리 그대로 따라가고, 너무 흩어진 무리(2.6 넘게)만 안으로 모은다. 새 병사의 기본값.
- 사각 추가: 촘촘한 네모 뭉치. 근접이 앞, 영웅, 궁수가 뒤.
- 산개: 줄마다 반 칸씩 엇갈린 넓은 격자.
- 쐐기: 속 빈 ∧. 꼭짓점 한 명, 두 날개가 뒤로 벌어지고 영웅은 꼭짓점 바로 뒤 안쪽. 4명이어도 ∧로 보인다.
- 진형 메뉴는 5칸.

## 0.74.1 진형은 전투 안에서만

- 대기실(출전 준비)의 진형 버튼을 뺐다. 진형은 전투 중 진형 버튼으로만 고른다.
- 전투마다 모두 자유로 시작하고, 전투 중 고른 진형은 다음 전투로 이어지지 않는다.
