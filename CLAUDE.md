# Isles

Mobile-first (landscape) web game: low-poly 3D island defence with a roguelike run, where every soldier is hired, levelled and lost one by one, and fights as an individual.
Design decisions: `docs/design.md`. UI text is Korean.

## Workflow (mandatory)

- Read and follow [AGENTS.md](AGENTS.md) before starting. It is the shared policy for all AI tools.
- Accumulate fixes on the active draft PR branch. Never merge into main or deploy without the user's explicit deployment request. Do not run full builds or release checks for every small edit.
- On explicit deployment authorization, follow the release procedure in AGENTS.md. Talk to the user in Korean.

## Code

- `src/data.ts`: every balance number. Tune here first.
- `src/hex.ts`: axial hex maths and the seeded random generator.
- `src/island.ts`: island generation, ramps, walking (pure, tested).
- `src/battle.ts`: the battle simulation (pure, tested). Units move in world coordinates and push each other apart; tiles only decide walkability (cliffs need ramps, `linked`) and height. Emits events the view plays.
- `src/skills.ts`: 병종 특수 기술의 이름과 정확한 수치 (도감 기술 탭, 병종 카드의 기술 칩).
- `src/army.ts`: the army between battles: soldiers (up to 18) and heroes, no squads, promotions, hiring, experience, hero recruiting (pure, tested in `battle.test.ts`).
- `src/route.ts`: the route map: rows of battle / village / boss places and their links (pure, tested).
- `src/view.ts`: Three.js drawing only; reads the battle, never changes it.
- `src/save.ts`: the run in localStorage (army + whether it stood on the map or at the place entered), for 이어하기.
- `src/main.ts`: screens (title with a self-playing battle behind it, codex of heroes and the dead, draw, map, village, roster, tree, battle, end), input, game loop.
- `npm test` runs `node --test` on `src/*.test.ts`; `npm run build` type-checks and builds.
- The dev build exposes `window.game` (`battle`, `view`, `step`, `order`); call `game.step(game.battle, 0.05)` in a loop to fast-forward in browser checks.

## Models

- Soldiers and skeletons are drawn in code from simple shapes (`src/figure.ts`): one spec per kind (body colour, helmet,
  weapon, shield, cape, gold), baked once per kind into vertex-coloured meshes, animated by moving the body and arms in code.
- `public/models/`의 GLB는 Tripo AI Pro로 생성한 모델(제작자 확인). 일부 병종은 자체 코드 모델을 사용한다. 에셋을 추가하거나 교체할 때 `docs/asset-licenses.md`에 출처와 생성 요금제 및 상업 이용 조건을 기록한다.

## 패치 노트
- 버전을 올려 내보낼 때마다 `src/patchnotes.ts`의 `PATCH_NOTES` 맨 앞에 그 버전 항목을 넣는다: 플레이어가 읽을 한국어 요약 몇 줄(메인 화면 '패치 노트'에서 보인다).
- 문체: "~다." 서술형 금지. "~추가", "~개선", "~수정", "~변경", "~제거"처럼 명사형으로 짧게 끝낸다(예: "진형 메뉴에 ▣ 방진 추가.").
