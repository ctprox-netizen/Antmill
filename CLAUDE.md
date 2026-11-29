# Antmill

Mobile-first web roguelite: an underground ant colony you steer only at the big-picture level.
Design decisions: `docs/design.md`. UI text is Korean.

## Workflow

- When a requested change is done and checked, ship it without asking: commit on a branch,
  open a PR to `main`, merge it. Merging to `main` deploys to GitHub Pages
  (`.github/workflows/deploy.yml`), live at https://ctprox-netizen.github.io/Antmill/.
- Then check the Deploy workflow run succeeded and tell the user the change is live.

## Code

- `src/data.ts`: every balance number. Tune here first.
- `src/map.ts`: map generation, fog levels, digging routes and walking paths (pure, tested).
- `src/colony.ts`: what the queen lays (pure, tested).
- `src/scene.ts`: the Phaser scene; one simulation for the player, the rival colony and wild beetles.
- `src/main.ts`: HUD wiring, save/load (localStorage), toasts.
- `npm test` runs `node --test` on `src/*.test.ts`; `npm run build` type-checks and builds.
- The dev build exposes the scene as `window.scene`; drive `scene.update(0, 100)` to fast-forward in browser checks.
