// Copies the KayKit (CC0) models the game uses into public/models as .glb, keeping only the animations we play.
// Usage: npm run assets -- <folder holding the KayKit-Character-Pack-Adventures-1.0, -Skeletons-1.0 and Medieval-Hexagon-Pack-1.0 clones>
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample } from '@gltf-transform/functions';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) throw new Error('KayKit 폴더 경로를 주세요');
const out = 'public/models';
mkdirSync(out, { recursive: true });

const adv = join(src, 'KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures');
const skel = join(src, 'KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons');
const hex = join(src, 'KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf');

// Every KayKit character shares one rig, so animations live in two files and the models carry none.
const ANIMS = {
  anims_hero: [`${adv}/Characters/gltf/Knight.glb`, ['Idle', 'Running_A', '1H_Melee_Attack_Stab', '1H_Melee_Attack_Chop',
    '2H_Melee_Attack_Chop', '2H_Ranged_Shoot', '1H_Ranged_Shoot', 'Dualwield_Melee_Attack_Slice', 'Hit_A', 'Death_A', 'Cheer', 'Blocking']],
  anims_skel: [`${skel}/Characters/gltf/Skeleton_Minion.glb`, ['Idle', 'Running_A', 'Running_C', '1H_Melee_Attack_Chop', '2H_Melee_Attack_Chop',
    'Hit_A', 'Death_A', 'Spawn_Ground_Skeletons']],
};

const files = {
  Rogue: `${adv}/Characters/gltf/Rogue.glb`,
  Rogue_Hooded: `${adv}/Characters/gltf/Rogue_Hooded.glb`,
  Knight: `${adv}/Characters/gltf/Knight.glb`,
  Barbarian: `${adv}/Characters/gltf/Barbarian.glb`,
  Skeleton_Minion: `${skel}/Characters/gltf/Skeleton_Minion.glb`,
  Skeleton_Rogue: `${skel}/Characters/gltf/Skeleton_Rogue.glb`,
  Skeleton_Warrior: `${skel}/Characters/gltf/Skeleton_Warrior.glb`,
  Skeleton_Shield: `${skel}/Assets/gltf/Skeleton_Shield_Large_A.gltf`,
  shield_round: `${adv}/Assets/gltf/shield_round.gltf`,
  Skeleton_Blade: `${skel}/Assets/gltf/Skeleton_Blade.gltf`,
  Skeleton_Axe: `${skel}/Assets/gltf/Skeleton_Axe.gltf`,
  hex_grass: `${hex}/tiles/base/hex_grass.gltf`,
  hex_ramp: `${hex}/tiles/base/hex_grass_sloped_high.gltf`,
  hex_water: `${hex}/tiles/base/hex_water.gltf`,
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
for (const [name, [file, keep]] of Object.entries(ANIMS)) {
  const doc = await io.read(file);
  for (const a of doc.getRoot().listAnimations()) if (!keep.includes(a.getName())) drop(a);
  for (const m of doc.getRoot().listMeshes()) m.dispose(); // bones and clips only
  await doc.transform(resample(), prune({ keepLeaves: true }), dedup());
  await io.write(join(out, `${name}.glb`), doc);
}
console.log('done');
