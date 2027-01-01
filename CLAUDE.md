# Isles

Windows portable game (Tauri; web and mobile are dropped, 2027-01-01): low-poly 3D island defence with a roguelike run, where every soldier is hired, levelled and lost one by one, and fights as an individual.
UI text is Korean.

게임 설계 작업은 [게임 디자인 헌장](docs/GAME_DESIGN_PILLARS.md)부터 읽는다. 헌장에 연결된 계통별 설계 규칙과 밸런스 기준을 따르고, [기존 설계 기록](docs/design.md)은 구현 배경을 확인할 때 참고한다.

장르별 재미와 개발 우선순위는 [Claude 인수인계 자료](docs/GENRE_DESIGN_HANDOFF.txt)의 1~10번과 결론을 참고한다.

## Workflow (mandatory)

- Read and follow [AGENTS.md](AGENTS.md) before starting. It is the shared policy for all AI tools.
- Accumulate fixes on the active draft PR branch. Never merge into main or deploy without the user's explicit deployment request. Do not run full builds or release checks for every small edit.
- On explicit deployment authorization, follow the release procedure in AGENTS.md. Talk to the user in Korean.
- 사용자에게 보이는 모든 문장은 한국어로 쓴다. 작업 중 도구 호출 사이에 쓰는 한 줄 메모도 포함한다(영어로 쓰면 사용자가 읽지 못한다). 코드·커밋 메시지는 예외.
- 속도: 고치는 동안에는 관련 테스트 파일만 돌린다(`npx tsx --test --test-name-pattern=... src/x.test.ts`). 전체 `npm test`(약 1분 30초)와 build는 커밋 직전에 한 번만 돌린다. 화면 확인 스크린샷은 꼭 필요한 화면만 찍고, 같은 화면을 여러 번 다시 찍지 않는다. 오래 걸리는 작업 중에는 무엇을 하는지 한국어로 짧게 알린다.
- 화면 캡처: 항상 `tools/shot-boot.cjs`의 `boot()`로 시작한다(dev 서버 `npx vite --port 5199` 필요). 타이틀 화면에는 `game.army`가 없어서, army를 기다리는 스크립트는 시간 초과로 실패한다. `__TAURI_INTERNALS__ = {}` 흉내는 넣지 않는다(시작 시 오류). 캡처는 1600×900으로 한다.

## Code

- `src/data.ts`: every balance number. Tune here first.
- `src/hex.ts`: axial hex maths and the seeded random generator.
- `src/island.ts`: island generation, ramps, walking (pure, tested).
- `src/battle.ts`: the battle simulation (pure, tested). Units move in world coordinates and push each other apart; tiles only decide walkability (cliffs need ramps, `linked`) and height. Emits events the view plays.
- `src/skills.ts`: 병종 특수 기술의 이름과 정확한 수치 (도감 기술 탭, 병종 카드의 기술 칩).
- `src/army.ts`: the army between battles: soldiers (14 kept at first, up to 32 in 4장; `capsAt`) and heroes in 2-4 squads (`squadSlots`), each squad led by a hero, promotions, hiring, experience, hero recruiting (pure, tested in `battle.test.ts`).
- `src/route.ts`: the route map: rows of battle / village / boss places and their links (pure, tested).
- `src/view.ts`: Three.js drawing only; reads the battle, never changes it.
- `src/save.ts`: the run in localStorage (army + whether it stood on the map or at the place entered), for 이어하기.
- `src/main.ts`: screens (title with a self-playing battle behind it, codex of heroes and the dead, draw, map, village, roster, tree, battle, end), input, game loop.
- `npm test` runs `node --test` on `src/*.test.ts` with small samples; `npm run test:full` (before a release) runs the same tests with the large ones (`src/testScale.ts`); `npm run build` type-checks and builds.
- The dev build exposes `window.game` (`battle`, `view`, `step`, `order`); call `game.step(game.battle, 0.05)` in a loop to fast-forward in browser checks.

## Models

- Soldiers and skeletons are drawn in code from simple shapes (`src/figure.ts`): one spec per kind (body colour, helmet,
  weapon, shield, cape, gold), baked once per kind into vertex-coloured meshes, animated by moving the body and arms in code.
- `public/models/`의 GLB는 Tripo AI Pro로 생성한 모델(제작자 확인). 일부 병종은 자체 코드 모델을 사용한다. 에셋을 추가하거나 교체할 때 `docs/asset-licenses.md`에 출처와 생성 요금제 및 상업 이용 조건을 기록한다.

## 패치 노트
- 버전을 올려 내보낼 때마다 `src/patchnotes.ts`의 `PATCH_NOTES` 맨 앞에 그 버전 항목을 넣는다: 플레이어가 읽을 한국어 요약 몇 줄(메인 화면 '패치 노트'에서 보인다).
- 문체: "~다." 서술형 금지. "~추가", "~개선", "~수정", "~변경", "~제거"처럼 명사형으로 짧게 끝낸다(예: "진형 메뉴에 ▣ 방진 추가.").
