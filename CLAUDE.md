# Isles

Mobile-first (landscape) web game: low-poly 3D island defence with a roguelike run, where every soldier is hired, levelled and lost one by one, and fights as an individual.
Design decisions: `docs/design.md`. UI text is Korean.

## Workflow

- When a requested change is done and checked, ship it without asking: commit on a branch,
  open a PR to `main`, merge it yourself (the owner allowed this; `.claude/settings.json`
  permits the merge call). Never merge if `npm test` fails. Merging to `main` deploys to GitHub Pages
  (`.github/workflows/deploy.yml`), live at https://ctprox-netizen.github.io/Antmill/.
- Then check the Deploy workflow run succeeded and tell the user the change is live, always with the link
  https://ctprox-netizen.github.io/Antmill/ . Talk to the user in Korean.
- Every change that ships bumps `version` in `package.json` (minor, e.g. 0.37.0 → 0.38.0; patch for a quick fix).
  The title screen shows it with the build date, so the owner can tell which build they are playing.

## Code

- `src/data.ts`: every balance number. Tune here first.
- `src/hex.ts`: axial hex maths and the seeded random generator.
- `src/island.ts`: island generation, ramps, walking (pure, tested).
- `src/battle.ts`: the battle simulation (pure, tested). Units move in world coordinates and push each other apart; tiles only decide walkability (cliffs need ramps, `linked`) and height. Emits events the view plays.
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
- `public/models/*.glb` (trees, rock) come from the KayKit Medieval Hexagon pack (CC0, Kay Lousberg).
  `npm run assets -- <folder>` rebuilds them from a clone of `KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0`.

## 패치 노트
- 버전을 올려 내보낼 때마다 `src/patchnotes.ts`의 `PATCH_NOTES` 맨 앞에 그 버전 항목을 넣는다: 플레이어가 읽을 한국어 요약 몇 줄(메인 화면 '패치 노트'에서 보인다).
- 문체: "~다." 서술형 금지. "~추가", "~개선", "~수정", "~변경", "~제거"처럼 명사형으로 짧게 끝낸다(예: "진형 메뉴에 ▣ 방진 추가.").
