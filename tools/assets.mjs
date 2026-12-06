// Copies the KayKit (CC0) models the game uses into public/models as .glb, (houses, ruins, trees, rocks; soldiers are drawn in code, see src/figure.ts).
// Usage: npm run assets -- <folder holding the KayKit-Medieval-Hexagon-Pack-1.0 clone>
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup } from '@gltf-transform/functions';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) throw new Error('KayKit 폴더 경로를 주세요');
const out = 'public/models';
mkdirSync(out, { recursive: true });

const hex = join(src, 'KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf');

const files = {
  home_A: `${hex}/buildings/blue/building_home_A_blue.gltf`,
  home_B: `${hex}/buildings/blue/building_home_B_blue.gltf`,
  ruin: `${hex}/buildings/neutral/building_destroyed.gltf`,
  trees: `${hex}/decoration/nature/trees_A_small.gltf`,
  tree: `${hex}/decoration/nature/tree_single_A.gltf`,
  rock: `${hex}/decoration/nature/rock_single_A.gltf`,
};

const io = new NodeIO();
// Animation.dispose() leaves its samplers alive, which keeps their keyframes from being pruned.
const drop = (a) => { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); };
for (const [name, file] of Object.entries(files)) {
  const doc = await io.read(file);
  for (const a of doc.getRoot().listAnimations()) drop(a);
  await doc.transform(prune(), dedup());
  await io.write(join(out, `${name}.glb`), doc);
}
console.log('done');
