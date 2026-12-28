// 지형물과 장식: sculpted props (public/models/decor.glb). The solid ones (walls, logs, the watchtower, the raiders' tent)
// stand where the battle put them (Battle.features); the rest are only for the eye, scattered by the island's own seed:
// old battle leavings everywhere, a graveyard round the graves of the dead, a raiders' camp on the north's landing beach.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { toWorld } from './hex.ts';
import type { Battle } from './battle.ts';
import type { Tile } from './island.ts';

/** How big each stands in the world: its height, or (`len`) its length along the ground. */
const SIZE: Record<string, { h?: number; len?: number; sink?: number }> = {
  tower: { h: 2.7 }, wall: { len: 1.5 }, wallCorner: { len: 1.15 }, log: { len: 1.5 }, logCross: { len: 1.5 }, tent: { h: 0.85 },
  campfire: { len: 0.85 }, bonfire: { len: 1.3 }, rack: { h: 0.75 }, loot: { len: 0.85 },
  spears: { h: 0.85 }, shield: { len: 0.55 }, sword: { h: 0.75 }, wheel: { h: 0.55 }, helmet: { h: 0.3 }, armor: { h: 0.38 },
  bones: { len: 0.7 }, coffin: { len: 0.95 }, graveLean: { h: 0.6 }, skullStake: { h: 0.95 }, grave: { h: 0.48 }, grave2: { h: 0.55 }, grave3: { h: 0.45 },
  fence: { h: 0.4 }, banner: { h: 1.6 },
  // from the buildings set (public/models/build.glb)
  well: { h: 1.1 }, woodpile: { h: 1.0 }, haystack: { h: 0.95 }, stall: { h: 1.15 },
  netRack: { len: 1.25 }, fishRack: { h: 1.0 }, rowboat: { len: 1.35, sink: 0.07 }, posts: { h: 1.05 },
  barricade: { len: 1.4 }, spikes: { len: 1.35 },
  // 0.244.6: 해적 진영 (public/models/realms.glb)
  cannon: { len: 0.95 }, powderKegs: { h: 0.55 }, pirateFlag: { h: 1.9 },
  gibbet: { h: 1.6 }, lanternPost: { h: 1.15 }, lootCart: { len: 1.15 }, crowBanner: { h: 1.9 },
  whiteBanner: { h: 1.9 }, lionBanner: { h: 2.0 }, wolfTotem: { h: 1.6 }, horsePost: { len: 1.1 },
};
const LEAVINGS = ['spears', 'shield', 'sword', 'wheel', 'helmet', 'armor'];
const GRAVEYARD = ['grave', 'grave2', 'grave3', 'graveLean', 'grave', 'bones', 'coffin', 'skullStake', 'fence'];
const CAMP = ['campfire', 'rack', 'loot'];
const REALM_CAMP: Partial<Record<string, string[]>> = { // 세력 진영 (realms.glb)
  bandits: ['campfire', 'lootCart', 'crowBanner'], // 검은까마귀: what they took, under their black banner
  pirates: ['campfire', 'cannon', 'powderKegs', 'pirateFlag'], // 해적단: their guns and powder ashore, their flag planted
  white: ['campfire', 'rack', 'whiteBanner'], // 백십자: the company's red banner with its white cross
  lion: ['campfire', 'rack', 'lionBanner'], // 황금사자: the royal gold banner
  wolf: ['campfire', 'horsePost', 'wolfTotem'], // 푸른늑대: the horses tied up, the wolf post
};

interface Put { name: string; x: number; z: number; turn: number; s?: number }

/** Every prop of the island, instanced per model. `ground` gives the height to stand on, or null where nothing may go. */
export function buildDecor(model: GLTF, build: GLTF, b: Battle, realms: GLTF | undefined, ground: (x: number, z: number) => number | null, height: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  let seed = b.island.seed * 4211 + 977;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const puts: Put[] = (b.features ?? []).map((f) => ({ name: f.kind, x: f.x, z: f.z, turn: f.turn }));
  const firm = (x: number, z: number) => ground(x, z) !== null && [0, 1, 2, 3, 4, 5].every((k) => ground(x + Math.cos(k * 1.047) * 0.45, z + Math.sin(k * 1.047) * 0.45) !== null); // land all round, not half over the water
  const free = (x: number, z: number) => firm(x, z) && !(b.features ?? []).some((f) => f.parts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.35));
  const near = (t: Tile, from: number, to: number) => { // a spot on a ring round a tile's centre
    const c = toWorld(t);
    for (let k = 0; k < 8; k++) {
      const a = rand() * Math.PI * 2, d = from + rand() * (to - from), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (free(x, z) && !puts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.55)) return { x, z };
    }
    return null;
  };
  // the leavings of some old fight, here and there
  const open = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree && t.ramp < 0);
  for (let n = 3 + Math.floor(rand() * 4); n > 0 && open.length; n--) {
    const t = open[Math.floor(rand() * open.length)], p = near(t, 0.2, 1.1);
    if (p) puts.push({ ...p, name: LEAVINGS[Math.floor(rand() * LEAVINGS.length)], turn: rand() * Math.PI * 2 });
  }
  if (b.realm === 'dead') { // a graveyard round each grave the dead climb out of; a black banner by the farthest
    b.island.graves.forEach((g, gi) => {
      for (let n = 2 + Math.floor(rand() * 3); n > 0; n--) {
        const p = near(g, 0.9, 1.6);
        if (p) puts.push({ ...p, name: GRAVEYARD[Math.floor(rand() * GRAVEYARD.length)], turn: rand() * Math.PI * 2 });
      }
      if (gi === b.island.graves.length - 1) { const p = near(g, 0.9, 1.4); if (p) puts.push({ ...p, name: 'banner', turn: rand() * Math.PI * 2 }); }
      if (realms) { const p = near(g, 1.2, 1.9); if (p) puts.push({ ...p, name: gi % 2 ? 'gibbet' : 'lanternPost', turn: rand() * Math.PI * 2 }); } // 0.244.9: a gibbet or a dim lantern by each grave
    });
  } else if (b.island.graves.length) { // the raiders' camp by their tent: a fire, a rack of arms, their plunder
    const tent = b.features?.find((f) => f.kind === 'tent');
    const at = tent ? { x: tent.x, z: tent.z } : toWorld(b.island.graves[0]);
    for (const name of (realms && REALM_CAMP[b.realm]) || CAMP) {
      for (let k = 0; k < 10; k++) {
        const a = rand() * Math.PI * 2, d = 1.3 + rand() * 0.9, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
        if (free(x, z) && !puts.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) { puts.push({ name, x, z, turn: rand() * Math.PI * 2 }); break; }
      }
    }
  }
  // one instanced mesh per model, each drawn with its sheet's own texture
  const mats = new Map<THREE.Material, THREE.Material>();
  const byName = new Map<string, Put[]>();
  for (const p of puts) (byName.get(p.name) ?? byName.set(p.name, []).get(p.name)!).push(p);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [name, list] of byName) {
    const node = model.scene.getObjectByName(name === 'bonfire' ? 'campfire' : name) ?? build.scene.getObjectByName(name) ?? realms?.scene.getObjectByName(name); // 모닥불 진지: the camp's fire, built bigger
    const src = (node as THREE.Mesh)?.isMesh ? (node as THREE.Mesh) : (node?.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
    if (!src) continue;
    const geo = src.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox!, sz = SIZE[name] ?? { h: 0.5 };
    const scale = sz.h ? sz.h / (bb.max.y - bb.min.y) : sz.len! / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    const base = src.material as THREE.MeshStandardMaterial;
    const mat = mats.get(base) ?? (() => { const m = new THREE.MeshLambertMaterial({ map: base.map ?? null, flatShading: true }); m.color.setScalar(1.12); mats.set(base, m); return m; })();
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      const s = scale * (p.s ?? 1), y = height(p.x, p.z);
      mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, y - bb.min.y * s - 0.01 - (sz.sink ?? 0), p.z), q.setFromAxisAngle(up, -p.turn), new THREE.Vector3(s, s, s)));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** One piece of the buildings set, standing on y = 0 at its own centre: `h` its height, or `len` its longest side along the ground. */
export function piece(model: GLTF, name: string, size: { h?: number; len?: number }): THREE.Group {
  const g = new THREE.Group();
  const node = model.scene.getObjectByName(name);
  const src = (node as THREE.Mesh)?.isMesh ? (node as THREE.Mesh) : (node?.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
  if (!src) return g;
  src.geometry.computeBoundingBox();
  const bb = src.geometry.boundingBox!;
  const s = size.h ? size.h / (bb.max.y - bb.min.y) : size.len! / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
  const base = src.material as THREE.MeshStandardMaterial;
  const mat = new THREE.MeshLambertMaterial({ map: base.map ?? null, flatShading: true });
  mat.color.setScalar(1.12);
  const mesh = new THREE.Mesh(src.geometry, mat);
  mesh.scale.setScalar(s);
  mesh.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s - 0.01, -(bb.min.z + bb.max.z) / 2 * s);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}
