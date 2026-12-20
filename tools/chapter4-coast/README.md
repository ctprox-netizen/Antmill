# 4장 1번 노드 — 해안 정면 돌파전 (독립 시안)
- 0.193.0 기준 독립 브랜치. 최신 main 0.196.0 및 다른 AI의 작업은 변경하지 않았다. 캠페인/저장/UI/배포 미연결.
- 세로 12행, 좌우 통과 불가, 20명 일반병 출전(장수 별도), 32명 보유 유지. 전열 16/예비대 10/거점 2, 총 28명.
- 검은왕관 전용 7종: crownShield, crownPike, crownCrossbow, crownMace, crownHeavy, crownKnight, crownGuard. 기존 병종 alias가 아닌 독립 UnitKind/UNITS/상성/무게/직사/철퇴 규칙 및 figure.ts 프로시저럴 3D 정의. 기존 세력의 능력치, 고용/승급 및 생성 풀 미변경. 시안 색상은 검은 철갑, 먹색 천, 황동 왕관 표식. 전용 GLB 및 팩션 도감은 미연결.
- 방패병 체력 67, 중갑병 83, 친위병 108 및 공격력 12.1. 다른 네 병종 기존 기준값 유지. 정면 밀집 방패벽, 장창 엄호, 쇠뇌 직사, 철퇴 역습. 첫 방어선 통과/절반 손실 시 전열 잔존병과 예비대 활성화. 친위병은 거점 유지.
- `startCoastBattle(army, seed)` 생성, `stepCoastBattle(coast, dt)` 진행. `order` 사용. 원본 Army 변경 없음(유물 임시 증원 유지). 예약되지 않은 빈 웨이브로 일반 전멸 승리 비활성, 3초 비경합 점령 시 승리. west realm은 임시 호환값.
- 검사: node --test src/chapter4Coast.test.ts src/chapter4Enemies.test.ts (14개 통과), 전투/figure 의존 모듈 strict TypeScript 검사 통과. 7개 3D Figure 생성 및 해제 성공. 자동 명령 샘플 3개는 56.9–61.3초 승리로 이전 44.65초보다 길지만 목표 90–140초에는 미달. 실제 조작, 화면, 프레임 성능, 최신 main 통합 검사 필요.
- Blender 프리뷰는 기존 독립 지형 렌더이며 실제 게임 화면이 아님.
- 패치노트 후보: 검은왕관 수비군 7종 전용 병종과 전열/예비대 방어 전술. 병합 및 배포는 명시 승인 전 금지.

재현 (Node 24+, Blender 4.3+):
```sh
node --test src/chapter4Coast.test.ts src/chapter4Enemies.test.ts
node tools/chapter4-coast/export.mjs
blender -b -P tools/chapter4-coast/render.py
```
