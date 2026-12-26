// 4장 왕궁 결전, drawn: the courtyard and its stairs, the palace front with its great doors, the throne hall behind
// (public/models/throne.glb, made by tools/ch4-props.mjs SET=throne), the walled side yards either side.
import * as THREE from 'three';
import { type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { piece } from './decor.ts';
import { groundAt } from './ground.ts';
import { type Island } from './island.ts';
import { type Chapter4Throne } from './chapter4Throne.ts';

type P = { x: number; z: number };
const PAVE = '#c8bca6', STONE = '#7a746c', STONE_DARK = '#5a554f', STONE_TOP = '#8f897f';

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

/** A run of one kit piece from a to b (its length along the run, standing from y0 to y0+h, `deep` through): as many pieces as fit
 *  at their own proportions, eased a little along the run to meet its ends (never stretched out of shape). */
export type KitFit = (name: string) => { w: number; h: number; d: number; mesh: (W: number, H: number, D: number) => THREE.Group } | null;
function run(g: THREE.Group, fit: KitFit, name: string, a: P, b: P, y0: number, h: number, deep?: number, turn = 0, count?: number) {
  const f = fit(name); if (!f) return false;
  const L = Math.hypot(b.x - a.x, b.z - a.z), k = h / f.h, n = count ?? Math.max(1, Math.round(L / (f.w * k))), pl = L / n;
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x) + turn;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, o = f.mesh(pl, h, deep ?? f.d * k);
    o.position.set(a.x + (b.x - a.x) * t, y0 - 0.02, a.z + (b.z - a.z) * t); o.rotation.y = yaw; g.add(o);
  }
  return true;
}

export function throneWorks(island: Island, map: Chapter4Throne, model: GLTF, city?: GLTF, kit?: KitFit, pal?: KitFit): ThroneWorks {
  const still = new THREE.Group(), doors = new THREE.Group(), broken = new THREE.Group();
  const H = map.hall, F = map.facade, S = map.stairs, T = map.terrace, Y = map.yard, SD = map.side, D = map.dais;
  const floor = groundAt(island, 0, (H.z0 + H.z1) / 2), yard = groundAt(island, 0, (Y.z0 + Y.z1) / 2);
  const put = (g: THREE.Group, m: GLTF, name: string, sz: { h?: number; len?: number }, p: P, yaw: number, y?: number) => {
    const o = piece(m, name, sz); o.position.set(p.x, (y ?? groundAt(island, p.x, p.z)) - 0.02, p.z); o.rotation.y = yaw; g.add(o); return o;
  };
  const wallH = 5.6; // a king's hall: its walls stand high
  if (kit?.('hWall')) {
    // the hall's walls in the hall set (알현실 모델): its sides and back, the palace front's wings either side of the great portal
    const y0 = yard - 0.5, top = floor + wallH;
    const hw = pal?.('palWall') ? pal : kit!, hn = pal?.('palWall') ? 'palWall' : 'hWall'; // the hall's walls: the palace set's (made to the hall's measures), else the hall set's
    run(still, hw, hn, { x: -H.w - 0.8, z: F.z0 }, { x: -H.w - 0.8, z: H.z0 - 0.6 }, y0, top - y0, 2);
    run(still, hw, hn, { x: H.w + 0.8, z: H.z0 - 0.6 }, { x: H.w + 0.8, z: F.z0 }, y0, top - y0, 2);
    run(still, hw, hn, { x: H.w + 0.8, z: H.z0 - 0.9 }, { x: -H.w - 0.8, z: H.z0 - 0.9 }, y0, top - y0 + 1.2, 2.2);
    if (hn === 'hWall') for (const s of [-1, 1]) run(still, kit!, 'hCorner', { x: s * (H.w + 0.8) - 1, z: H.z0 - 0.9 }, { x: s * (H.w + 0.8) + 1, z: H.z0 - 0.9 }, y0, top - y0 + 1.2, 2.2);
    const fz = (F.z0 + F.z1) / 2, fd = F.z1 - F.z0;
    // the great portal: its opening (the middle 30% of the model, 64% of its height) exactly over the door tiles
    const pw = F.door * 2 / 0.3, ph = Math.min(pw / 1.13 * 0.85, 11);
    const wk = pal?.('palWing') ? pal : kit!, wn = pal?.('palWing') ? 'palWing' : 'facadeWing', wt = wn === 'palWing' ? 0 : Math.PI;
    run(still, wk, wn, { x: -T.w - 0.6, z: fz }, { x: -pw / 2 + 0.3, z: fz }, y0, floor + 2.6 - y0, fd, wt);
    run(still, wk, wn, { x: pw / 2 - 0.3, z: fz }, { x: T.w + 0.6, z: fz }, y0, floor + 2.6 - y0, fd, wt);
    run(still, kit!, 'portal', { x: -pw / 2, z: fz }, { x: pw / 2, z: fz }, floor - 0.3, ph + 0.2, fd + 0.8, Math.PI, 1);
    const dk = kit!('hDoors');
    if (dk) { const g = dk.mesh(F.door * 2 + 0.1, ph * 0.64 - 0.05, 0.5); g.position.set(0, floor - 0.1, fz); g.rotation.y = Math.PI; doors.add(g); }
  } else {
  // the hall's walls: its sides and back, a little outside its floor; buttresses down the outside
    still.add(block(-H.w - 1.8, -H.w + 0.2, H.z0 - 1.6, F.z0, yard - 0.5, floor + wallH));
    still.add(block(H.w - 0.2, H.w + 1.8, H.z0 - 1.6, F.z0, yard - 0.5, floor + wallH));
    still.add(block(-H.w - 1.8, H.w + 1.8, H.z0 - 2, H.z0 + 0.3, yard - 0.5, floor + wallH + 1.2));
    for (let z = F.z0 - 4; z > H.z0; z -= 6.5) for (const s of [-1, 1]) still.add(block(s > 0 ? H.w + 1.8 : -H.w - 3, s > 0 ? H.w + 3 : -H.w - 1.8, z - 0.8, z + 0.8, yard - 0.5, floor + wallH - 0.6, STONE_DARK));
    // the palace front: low enough that the hall behind it is seen over it, the doors in its middle; a tall arch over them
    still.add(block(-T.w - 0.6, -F.door - 0.2, F.z0, F.z1, yard - 0.5, floor + 2.4));
    still.add(block(F.door + 0.2, T.w + 0.6, F.z0, F.z1, yard - 0.5, floor + 2.4));
    for (const s of [-1, 1]) still.add(block(s > 0 ? F.door - 0.2 : -F.door - 1, s > 0 ? F.door + 1 : -F.door + 0.2, F.z0 - 0.3, F.z1 + 0.4, yard - 0.5, floor + 4.6, STONE_DARK));
    still.add(block(-F.door - 1, F.door + 1, F.z0 - 0.3, F.z1 + 0.4, floor + 3.6, floor + 4.8, STONE_DARK));
  }
  if (kit?.('courtWall')) {
    // the terrace's wings faced in the court set's stone, the flanks between the stairs as stair wings, the court's walls
    const K2 = kit, cw = (a: P, b: P, y0: number, y1: number, deep = 1.2) => run(still, K2, 'courtWall', a, b, y0, y1 - y0, deep);
    for (const s of [-1, 1]) {
      const xo = s * S.sideOut, xw = s * (T.w + 0.6);
      cw({ x: xo, z: S.z1 + 0.3 }, { x: xw, z: S.z1 + 0.3 }, yard - 0.5, floor + 0.6); // the wing's front, over the court
      cw({ x: xo, z: T.z0 }, { x: xo, z: S.z1 + 0.3 }, yard - 0.5, floor + 0.6, 0.9); // its side, along the outer stair
      const a = s * S.main, b = s * S.sideIn;
      // the fill under the wing and the flank (its top is the terrace's paving), its faces in the court set's stone
      still.add(block(Math.min(xo, xw) + 0.3, Math.max(xo, xw) - 0.3, T.z0, S.z1, yard - 0.5, floor - 0.02, PAVE));
      const fl = pal?.('palFlank');
      if (fl) { const o = fl.mesh(Math.abs(b - a), floor - yard + 0.5 + (fl.h - 2.7) * (floor - yard + 0.5) / 2.7, S.z1 - S.z0 + 0.2); o.position.set((a + b) / 2, yard - 0.5, (S.z0 + S.z1 + 0.2) / 2); still.add(o); } // the flank: the palace set's, its top the terrace's paving
      else {
        still.add(block(Math.min(a, b) + 0.35, Math.max(a, b) - 0.35, S.z0, S.z1, yard - 0.5, floor - 0.05, PAVE));
        cw({ x: a, z: S.z1 + 0.3 }, { x: b, z: S.z1 + 0.3 }, yard - 0.5, floor + 0.5, 0.6); // the flank's front, over the court
        for (const x of [a, b]) cw({ x: x - Math.sign(b - a) * 0.3 * Math.sign(x - (a + b) / 2) * -1, z: S.z1 }, { x: x - Math.sign(b - a) * 0.3 * Math.sign(x - (a + b) / 2) * -1, z: S.z0 }, yard - 0.5, floor - 0.1, 0.6); // its sides, down to the stairs
      }
      for (const x of [a, b]) for (let z = S.z0 + 0.9; z < S.z1; z += 1.8) put(still, model, 'balustrade', { len: 1.8 }, { x, z }, Math.PI / 2);
      cw({ x: s > 0 ? Y.w : -Y.w, z: SD.z0 - 1.5 }, { x: s > 0 ? Y.w : -Y.w, z: Y.z1 + 0.4 }, yard - 0.3, yard + 1.8); // between the court and its side yard
      cw({ x: s * (SD.x1 + 0.8), z: SD.z0 - 1.5 }, { x: s * (SD.x1 + 0.8), z: Y.z1 + 0.4 }, yard - 0.3, yard + 2.6, 1.6); // the side yard's far wall
      cw({ x: s * T.w, z: SD.z0 - 1 }, { x: s * (SD.x1 + 1.6), z: SD.z0 - 1 }, yard - 0.3, floor + 0.8, 1.6); // closing it toward the palace
      cw({ x: s * 4, z: Y.z1 + 1.2 }, { x: s * (SD.x1 + 1.6), z: Y.z1 + 1.2 }, yard - 0.3, yard + 2.6, 1.6); // the court's front wall either side of the way in
      put(still, model, 'wallBallista', { len: 2.6 }, { x: s * (T.w - 1.6), z: T.z0 + 1.8 }, 0);
    }
  } else {
  // the terrace's wings and the stone under it, the flanks between the stairs
    still.add(block(-T.w - 0.6, -S.sideOut, T.z0, S.z1, yard - 0.5, floor));
    still.add(block(S.sideOut, T.w + 0.6, T.z0, S.z1, yard - 0.5, floor));
    for (const s of [-1, 1]) {
      const a = s * S.main, b = s * S.sideIn;
      still.add(block(Math.min(a, b) + 0.15, Math.max(a, b) - 0.15, S.z0, S.z1 + 0.2, yard - 0.5, floor - 0.05));
      // balustrades down each flank, climbing with the stairs
      for (const x of [a, b]) for (let z = S.z0 + 0.9; z < S.z1; z += 1.8) put(still, model, 'balustrade', { len: 1.8 }, { x, z }, Math.PI / 2);
      // the wall between the courtyard and its side yard, the side yard's far wall, and the wall closing it toward the palace
      still.add(block(s > 0 ? Y.w : -SD.x0, s > 0 ? SD.x0 : -Y.w, SD.z0 - 1.5, Y.z1 + 0.4, yard - 0.3, yard + 1.8));
      still.add(block(s > 0 ? SD.x1 : -SD.x1 - 1.6, s > 0 ? SD.x1 + 1.6 : -SD.x1, SD.z0 - 1.5, Y.z1 + 0.4, yard - 0.3, yard + 2.6));
      still.add(block(s > 0 ? T.w : -SD.x1 - 1.6, s > 0 ? SD.x1 + 1.6 : -T.w, S.z1 - 2, SD.z0, yard - 0.3, floor + 0.8));
      // the courtyard's front wall either side of the way in
      still.add(block(s > 0 ? 4 : -SD.x1 - 1.6, s > 0 ? SD.x1 + 1.6 : -4, Y.z1 + 0.4, Y.z1 + 2, yard - 0.3, yard + 2.6));
      // the terrace: a heavy crossbow at either end
      put(still, model, 'wallBallista', { len: 2.6 }, { x: s * (T.w - 1.6), z: T.z0 + 1.8 }, 0);
    }
  }
  // the hall: two rows of pillars a side, tapestries along the walls, the altars where the priests stand, the throne on its dais
  for (const p of map.pillars) put(still, model, 'pillar', { h: 5.2 }, p, 0, floor);
  for (let z = F.z0 - 4; z > H.z0 + 2; z -= 6.5) for (const s of [-1, 1]) put(still, model, 'tapestry', { h: 3.8 }, { x: s * (H.w - 0.35), z: z - 3.2 }, s > 0 ? -Math.PI / 2 : Math.PI / 2, floor);
  for (const p of map.braziers) put(still, model, 'altar', { h: 1.6 }, p, Math.atan2(-p.x, 0), floor);
  for (const p of map.sideDoors) put(still, model, 'greatDoors', { h: 3 }, { x: p.x + Math.sign(p.x) * 1.1, z: p.z }, p.x > 0 ? Math.PI : 0, floor);
  put(still, model, 'throne', { len: 4.4 }, map.throneAt, 0, groundAt(island, map.throneAt.x, map.throneAt.z + 1.4));
  // the dais's edge: a step of dark stone across the nave
  const fires: ThroneWorks['fires'] = [];
  const brazier = (p: P, y = groundAt(island, p.x, p.z)) => { put(still, model, 'brazier', { h: 1.4 }, p, 0, y); fires.push({ x: p.x, y: y + 1.32, z: p.z }); };
  for (const p of map.pillars.filter((p) => Math.abs(p.x) < 12)) brazier({ x: p.x * 0.62, z: p.z + 3.2 }); // down the nave between the pillars
  for (const s of [-1, 1]) { brazier({ x: s * (D.w - 1.2), z: D.z - 1 }); brazier({ x: s * (F.door + 2), z: T.z1 - 0.8 }); brazier({ x: s * 5, z: Y.z1 - 3 }); }
  // the great doors, and what is left of them
  if (!doors.children.length) for (const s of [-1, 1]) put(doors, model, 'greatDoors', { h: 4 }, { x: s * F.door * 0.5, z: (F.z0 + F.z1) / 2 + 0.2 }, Math.PI / 2, floor); // two leaves side by side (no hall set)
  put(broken, model, 'brokenPillar', { len: 3 }, { x: -F.door - 0.8, z: F.z1 + 0.6 }, 0.4, floor);
  if (city) put(broken, city, 'rubble', { len: 2 }, { x: F.door + 0.6, z: F.z1 + 0.5 }, 1.2, floor);
  broken.visible = false;
  // the chandeliers, hanging high over the nave; each with its wreck, shown once it has come down
  const hang = 4.6;
  const chandeliers = map.chandeliers.map((p) => { const g = new THREE.Group(); put(g, model, 'chandelier', { h: 1.6 }, { x: 0, z: 0 }, 0, 0); g.position.set(p.x, floor + hang, p.z); return g; });
  const fallen = map.chandeliers.map((p, i) => { const g = new THREE.Group(); put(g, model, 'fallenChandelier', { len: 2.8 }, p, i * 1.3, floor); g.visible = false; return g; });
  // the courtyard: lanterns and the Crown's red banners down its sides; in the side yards, the wreck of an older fight
  if (city) for (let z = Y.z0 + 3, i = 0; z < Y.z1 - 1; z += 5.5, i++) for (const s of [-1, 1]) {
    put(still, city, i % 2 ? 'bannerRed' : 'lantern', { h: i % 2 ? 3 : 1.8 }, { x: s * (Y.w - 0.9), z }, s > 0 ? -Math.PI / 2 : Math.PI / 2, yard);
  }
  if (city) for (const s of [-1, 1]) for (let z = SD.z0 + 3; z < SD.z1; z += 7) put(still, city, 'rubble', { len: 1.5 }, { x: s * (SD.x0 + 3 + (z % 5) * 0.6), z }, z, yard);
  const altars = map.braziers.map((p) => ({ x: p.x, y: floor + 1.6, z: p.z }));
  // the carpet: up the nave from the doors to the dais, and up the dais to the throne
  const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/terrain/palace-carpet.webp`);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const runner = (z0: number, z1: number) => { // laid over the floor as it lies, never sunk into it
    const len = z1 - z0, t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, len / 7.2);
    const geo = new THREE.PlaneGeometry(5.4, len, 6, Math.ceil(len * 2)).rotateX(-Math.PI / 2), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i) + (z0 + z1) / 2; pos.setY(i, groundAt(island, x, z) + 0.05); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(0, 0, (z0 + z1) / 2); m.receiveShadow = true; return m;
  };
  still.add(runner(D.z + 0.6, F.z0));
  still.add(runner(map.throneAt.z + 1.6, D.z + 0.6));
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
  const ex = Math.max(0, Math.abs(x) - (z > 13 ? 38 : 21)), ez = Math.max(0, z - 54, -57 - z);
  const t = Math.max(0, Math.min(1, Math.hypot(ex, ez) / 6));
  return t * t * (3 - 2 * t);
}
