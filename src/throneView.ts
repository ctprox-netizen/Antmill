// 4장 왕궁 결전, drawn: the courtyard and its stairs, the palace front with its great doors, the throne hall behind
// (public/models/throne.glb, made by tools/ch4-props.mjs SET=throne), the walled side yards either side.
import * as THREE from 'three';
import { type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { piece } from './decor.ts';
import { groundAt } from './ground.ts';
import { type Island } from './island.ts';
import { type Chapter4Throne } from './chapter4Throne.ts';

type P = { x: number; z: number };
const STONE = '#7a746c', STONE_DARK = '#5a554f', STONE_TOP = '#8f897f';

/** A box of stone from y0 up to y1 over a rectangle (x0..x1, z0..z1). */
function block(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color = STONE) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [
    new THREE.MeshLambertMaterial({ color }), new THREE.MeshLambertMaterial({ color }),
    new THREE.MeshLambertMaterial({ color: STONE_TOP }), new THREE.MeshLambertMaterial({ color: STONE_DARK }),
    new THREE.MeshLambertMaterial({ color }), new THREE.MeshLambertMaterial({ color }),
  ]);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export interface ThroneWorks {
  still: THREE.Group; // what never changes
  doors: THREE.Group; // the great doors, gone once broken
  broken: THREE.Group; // what lies there after
  chandeliers: THREE.Group[]; fallen: THREE.Group[]; // each chandelier hanging, and lying where it fell
  fires: { x: number; y: number; z: number }[]; // the braziers' bowls, for their flames
  altars: { x: number; y: number; z: number }[]; // the priests' altars, for the shield's beams
  hang: number; // how high the chandeliers hang over the floor
}

export function throneWorks(island: Island, map: Chapter4Throne, model: GLTF, city?: GLTF): ThroneWorks {
  const still = new THREE.Group(), doors = new THREE.Group(), broken = new THREE.Group();
  const floor = groundAt(island, 0, -12), yard = groundAt(island, 0, 22);
  const put = (g: THREE.Group, m: GLTF, name: string, sz: { h?: number; len?: number }, p: P, yaw: number, y?: number) => {
    const o = piece(m, name, sz); o.position.set(p.x, (y ?? groundAt(island, p.x, p.z)) - 0.02, p.z); o.rotation.y = yaw; g.add(o); return o;
  };
  const H = map.hall, F = map.facade, S = map.stairs, T = map.terrace, Y = map.yard;
  const wallH = 3.2;
  // the hall's walls: its sides and back, a little outside its floor
  still.add(block(-H.w - 1.4, -H.w + 0.2, H.z0 - 1.2, F.z0, yard - 0.5, floor + wallH));
  still.add(block(H.w - 0.2, H.w + 1.4, H.z0 - 1.2, F.z0, yard - 0.5, floor + wallH));
  still.add(block(-H.w - 1.4, H.w + 1.4, H.z0 - 1.6, H.z0 + 0.3, yard - 0.5, floor + wallH + 0.6));
  // the palace front: low enough that the hall behind it is seen over it, the doors in its middle
  still.add(block(-T.w - 0.6, -F.door - 0.2, F.z0, F.z1, yard - 0.5, floor + 1.9));
  still.add(block(F.door + 0.2, T.w + 0.6, F.z0, F.z1, yard - 0.5, floor + 1.9));
  // the terrace's wings and the stone under it, the flanks between the stairs, the outer walls along the stairs
  still.add(block(-T.w - 0.6, -S.sideOut, T.z0, S.z1, yard - 0.5, floor));
  still.add(block(S.sideOut, T.w + 0.6, T.z0, S.z1, yard - 0.5, floor));
  for (const s of [-1, 1]) {
    const a = s * S.main, b = s * S.sideIn;
    still.add(block(Math.min(a, b) + 0.15, Math.max(a, b) - 0.15, S.z0, S.z1 + 0.2, yard - 0.5, floor - 0.05));
    // balustrades down each flank, climbing with the stairs
    for (const x of [a, b]) put(still, model, 'balustrade', { len: S.z1 - S.z0 + 0.4 }, { x: x - s * 0.1, z: (S.z0 + S.z1) / 2 }, s > 0 === (x === a) ? -Math.PI / 2 : Math.PI / 2, yard + 0.02);
    // the wall between the courtyard and its side yard
    still.add(block(s > 0 ? Y.w : -17, s > 0 ? 17 : -Y.w, 11, Y.z1 + 0.4, yard - 0.3, yard + 1.6));
    // the side yard's own far walls
    still.add(block(s > 0 ? 24 : -25.4, s > 0 ? 25.4 : -24, 11, Y.z1 + 0.4, yard - 0.3, yard + 2.2));
    still.add(block(s > 0 ? 14 : -25.4, s > 0 ? 25.4 : -14, 9.6, 12, yard - 0.3, floor + 0.6));
    // the terrace: a heavy crossbow at either end, a brazier either side of the doors
    put(still, model, 'wallBallista', { len: 2.2 }, { x: s * 12.4, z: T.z0 + 1.6 }, 0);
  }
  // the hall: pillars, tapestries along the walls, the braziers, the altars where the priests stand, the throne on its dais
  for (const p of map.pillars) put(still, model, 'pillar', { h: 3.6 }, p, 0, floor);
  for (const z of [-8, -14, -20, -26, -32]) for (const s of [-1, 1]) put(still, model, 'tapestry', { h: 2.5 }, { x: s * (H.w - 0.35), z }, s > 0 ? -Math.PI / 2 : Math.PI / 2, floor);
  for (const p of map.braziers) put(still, model, 'altar', { h: 1.5 }, p, Math.atan2(-p.x, 0), floor);
  for (const p of map.sideDoors) put(still, model, 'greatDoors', { h: 2.4 }, { x: p.x + Math.sign(p.x) * 0.9, z: p.z }, p.x > 0 ? -Math.PI / 2 : Math.PI / 2, floor);
  put(still, model, 'throne', { len: 3.4 }, map.throneAt, 0, groundAt(island, map.throneAt.x, map.throneAt.z + 1.4));
  const fires: ThroneWorks['fires'] = [];
  const brazier = (p: P, y = groundAt(island, p.x, p.z)) => { put(still, model, 'brazier', { h: 1.25 }, p, 0, y); fires.push({ x: p.x, y: y + 1.18, z: p.z }); };
  for (const z of [-7.5, -19, -25]) for (const s of [-1, 1]) brazier({ x: s * 9.8, z });
  for (const s of [-1, 1]) { brazier({ x: s * 3.6, z: -30.4 }); brazier({ x: s * 4.2, z: T.z1 - 0.6 }); }
  // the great doors, and what is left of them
  put(doors, model, 'greatDoors', { len: F.door * 2 + 0.4 }, { x: 0, z: (F.z0 + F.z1) / 2 + 0.2 }, 0, floor);
  put(broken, model, 'brokenPillar', { len: 2.4 }, { x: -F.door - 0.6, z: F.z1 + 0.5 }, 0.4, floor);
  if (city) put(broken, city, 'rubble', { len: 1.6 }, { x: F.door + 0.5, z: F.z1 + 0.4 }, 1.2, floor);
  broken.visible = false;
  // the chandeliers, hanging over the nave; each with its wreck, shown once it has come down
  const hang = 3.4;
  const chandeliers = map.chandeliers.map((p) => { const g = new THREE.Group(); put(g, model, 'chandelier', { h: 1.3 }, { x: 0, z: 0 }, 0, 0); g.position.set(p.x, floor + hang, p.z); return g; });
  const fallen = map.chandeliers.map((p, i) => { const g = new THREE.Group(); put(g, model, 'fallenChandelier', { len: 2.3 }, p, i * 1.3, floor); g.visible = false; return g; });
  // the courtyard: lanterns and the Crown's red banners down its sides
  if (city) for (const z of [14, 20, 26, 32]) for (const s of [-1, 1]) {
    put(still, city, z % 12 === 2 ? 'bannerRed' : 'lantern', { h: z % 12 === 2 ? 2.4 : 1.6 }, { x: s * (Y.w - 0.9), z }, s > 0 ? -Math.PI / 2 : Math.PI / 2, yard);
  }
  if (city) for (const s of [-1, 1]) for (const z of [15, 24, 30]) put(still, city, 'rubble', { len: 1.3 }, { x: s * (21 + (z % 5) * 0.4), z }, z, yard);
  const altars = map.braziers.map((p) => ({ x: p.x, y: floor + 1.5, z: p.z }));
  // the carpet: up the nave from the doors to the dais, and up the dais to the throne
  const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/terrain/palace-carpet.webp`);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const runner = (z0: number, z1: number, y: number) => {
    const len = z1 - z0, t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, len / 4.8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, len).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t }));
    m.position.set(0, y + 0.03, (z0 + z1) / 2); m.receiveShadow = true; return m;
  };
  still.add(runner(-29.4, F.z0, floor));
  still.add(runner(map.throneAt.z + 1.2, -29.4, groundAt(island, 0, -31)));
  return { still, doors, broken, chandeliers, fallen, fires, altars, hang };
}

/** The king's crown, as it falls from him: a spiked black iron ring with a gold band. */
export function crownMesh() {
  const g = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: '#2a2a30' }), gold = new THREE.MeshLambertMaterial({ color: '#c9a240' });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 16, 1, true), iron); ring.material.side = THREE.DoubleSide; g.add(ring);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.025, 6, 20).rotateX(Math.PI / 2), gold); band.position.y = -0.05; g.add(band);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, s = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 5), iron); s.position.set(Math.cos(a) * 0.22, 0.17, Math.sin(a) * 0.22); g.add(s); }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** The outline the mist closes in round: the courtyard with its side yards, the palace and its hall. */
export function throneMist(x: number, z: number) {
  const ex = Math.max(0, Math.abs(x) - (z > 9 ? 25 : 14)), ez = Math.max(0, z - 35, -38 - z);
  const t = Math.max(0, Math.min(1, Math.hypot(ex, ez) / 6));
  return t * t * (3 - 2 * t);
}
