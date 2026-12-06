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

## Code

- `src/data.ts`: every balance number. Tune here first.
- `src/hex.ts`: axial hex maths and the seeded random generator.
- `src/island.ts`: island generation, ramps, walking (pure, tested).
- `src/battle.ts`: the battle simulation (pure, tested). Units move in world coordinates and push each other apart; tiles only decide walkability (cliffs need ramps, `linked`) and height. Emits events the view plays.
- `src/army.ts`: the army between battles: free-form squads (3 × 6, a hero joins on top), promotions, hiring, death rolls, hero recruiting (pure, tested in `battle.test.ts`).
- `src/route.ts`: the route map: rows of battle / village / boss places and their links (pure, tested).
- `src/view.ts`: Three.js drawing only; reads the battle, never changes it.
- `src/main.ts`: screens, input, game loop.
- `npm test` runs `node --test` on `src/*.test.ts`; `npm run build` type-checks and builds.
- The dev build exposes `window.game` (`battle`, `view`, `step`, `order`); call `game.step(game.battle, 0.05)` in a loop to fast-forward in browser checks.

## Models

- `public/models/*.glb` come from KayKit packs (CC0, Kay Lousberg). `npm run assets -- <folder>` rebuilds them from clones of
  `KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0`, `-Character-Pack-Skeletons-1.0` and `-Medieval-Hexagon-Pack-1.0`.
- All KayKit characters share one rig, so animations live in `anims_hero.glb` / `anims_skel.glb` and the character files carry none.
  To use another animation, add its name in `tools/assets.mjs` and rebuild.
- Three.js drops the dot from node names: the hand bones are `handslotr` / `handslotl`.
