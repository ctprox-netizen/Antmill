// Chapter 4, node 1 only: a hand-authored landing battlefield.
// Not registered in the campaign. No shared combat/route rules are changed.
import { DIRS, add, key, neighbours, rng, type Hex } from './hex.ts';
import type { Island, Tile } from './island.ts';

export interface CoastDefense { tile: Tile; kind: 'palisade' | 'stoneWall' | 'tower' }
export interface Chapter4Coast {
  island: Island;
  landing: Tile;
  approaches: { left: Tile; center: Tile; right: Tile };
  firstGate: Tile;
  finalGate: Tile;
  objective: Tile;
  defenses: CoastDefense[];
}
const col = (t: Hex) => t.q + t.r / 2;
const at = (x: number, r: number): Hex => ({ q: Math.round(x - r / 2), r });

export function makeChapter4Coast(seed = 401): Chapter4Coast {
  const random = rng(seed);
  const tiles = new Map<string, Tile>();
  // Inside the existing non-continental renderer's ±25.5 world-unit bounds.
  const bounds = [7, 7.5, 7, 7.5, 7, 7.5, 7, 7.5, 7, 7.5, 7, 7.5, 7, 7.5, 7, 6.5, 6];
  for (let r = -8; r <= 8; r++) {
    for (let q = -13; q <= 13; q++) {
      const x = q + r / 2, width = bounds[r + 8];
      if (x < -width + (r === 7 ? 1 : 0) || x > width - (r === 6 ? .5 : 0)) continue;
      const a = Math.abs(x);
      // The three broad routes remain level. Bluffs sit between them and
      // protrude towards the beach, with distinct rocky height steps.
      let h = 0;
      if (r >= 0 && r <= 5 && a >= 2.5 && a <= 4.5) h = (r >= 1 && r <= 3 && a >= 3 && a <= 4) ? 2 : 1;
      if (r <= -1 && r >= -6 && a >= 6.5) h = 1;
      const road = (a <= 1 || (a >= 5 && a <= 6 && r >= -2)) && r <= 6;
      tiles.set(key({q,r}), { q, r, h, ramp: -1, coast: false, tree: false, wall: false,
        ...(road ? { road: true, trail: 'dirt' as const } : {}) });
    }
  }
  for (const t of tiles.values()) {
    t.coast = neighbours(t).some(n => !tiles.has(key(n)));
    if (t.coast) t.h = 0;
  }
  for (const t of tiles.values()) {
    const a = Math.abs(col(t));
    // Explicit ramps on the north and south ends of the bluffs.
    if (t.r === 0 || t.r === 4 || t.r === 6 || t.r === -1) {
      const up = DIRS.findIndex(d => tiles.get(key(add(t,d)))?.h === t.h+1);
      if (up >= 0) t.ramp = up;
    }
    if (t.h > 0 && t.ramp < 0 && !t.coast && random() < .28) t.rock = true;
    if (t.r <= -4 && a >= 5.5 && !t.coast && !t.road && random() < .35) t.tree = true;
  }
  const get = (x: number,r: number) => {
    const t = tiles.get(key(at(x,r)));
    if (!t) throw new Error('Missing authored coast landmark');
    return t;
  };
  const defenses: CoastDefense[] = [];
  const block = (t: Tile, kind: CoastDefense['kind']) => {
    t.wall = true; t.tree = false; delete t.rock; delete t.road; delete t.trail;
    defenses.push({ tile: t, kind });
  };
  // First line: a short naval outpost; the center and outer flank gaps are open.
  for (const t of tiles.values()) {
    const a = Math.abs(col(t));
    if (t.r === 0 && a >= 2 && a <= 4) block(t,'palisade');
    // Second line: a stone gatehouse with three-tile central approach.
    if (t.r === -4 && a >= 2 && a <= 5) block(t, a === 2 || a === 5 ? 'tower' : 'stoneWall');
    if (t.r >= -7 && t.r <= -5 && a >= 4 && a <= 5) block(t,'stoneWall');
    if (t.r === -7 && a >= 1 && a <= 3) block(t,'stoneWall');
  }
  const landing = get(0,6), objective = get(0,-6);
  const approaches = { left: get(-5,2), center: get(0,2), right: get(5,2) };
  const firstGate = get(0,0), finalGate = get(0,-4);
  const island: Island = {seed, field: 'coast', tiles, camp: landing, graves: [firstGate, finalGate]};
  return {island, landing, approaches, firstGate, finalGate, objective, defenses};
}
