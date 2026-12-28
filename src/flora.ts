// 식물: sculpted plants (public/models/flora.glb) scattered over an island by its field. They sway in the wind and
// give way as soldiers walk through, springing back after. Only for the eye: nothing here touches the fight.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { TILE, toWorld } from './hex.ts';
import type { Field } from './data.ts';
import type { Island, Tile } from './island.ts';

export type FloraKind = 'bush' | 'flowers' | 'fern' | 'reeds' | 'mushrooms' | 'stump';
const KINDS: FloraKind[] = ['bush', 'flowers', 'fern', 'reeds', 'mushrooms', 'stump'];

/** How tall each stands (world units), how much the wind moves it, how far it gives way under a passing body. */
const LOOK: Record<FloraKind, { h: number; sway: number; give: number }> = {
  bush: { h: 0.62, sway: 0.45, give: 0.55 },
  flowers: { h: 0.36, sway: 1, give: 1 },
  fern: { h: 0.48, sway: 0.8, give: 0.9 },
  reeds: { h: 0.85, sway: 1.25, give: 1 },
  mushrooms: { h: 0.3, sway: 0.05, give: 0.15 },
  stump: { h: 0.42, sway: 0, give: 0 },
};

/** Plants per tile, by field (a fraction is a chance of one more). */
const PER: Record<Field, Partial<Record<FloraKind, number>>> = {
  coast: { bush: 0.8, flowers: 0.8, fern: 0.2, stump: 0.18, mushrooms: 0.06, reeds: 0.3 },
  plain: { bush: 0.4, flowers: 1.2, stump: 0.1 },
  openfield: { bush: 0.2, flowers: 1.4, stump: 0.05 },
  meadow: { bush: 0.7, flowers: 1.8, fern: 0.25, stump: 0.08 },
  pass: { bush: 0.5, fern: 0.4, flowers: 0.35, stump: 0.18 },
  forest: { fern: 1.5, bush: 0.8, mushrooms: 0.6, stump: 0.45, flowers: 0.2 },
  marsh: { reeds: 1.2, bush: 0.35, fern: 0.4, mushrooms: 0.15, stump: 0.12, flowers: 0.3 },
  town: { bush: 0.25, flowers: 0.35 },
};
/** The north is in winter: no flowers or mushrooms, a few hardy ones. */
const COLD: Partial<Record<FloraKind, number>> = { stump: 0.3, reeds: 0.45 };

/** Overall thickness: a scatter that dresses the ground without crowding the fight. */
const FLORA_DENSITY = 0.55;
/** The least room between two plants, and between two of a kind (world units). */
const SPACE = { gap: 1.05, same: 1.5 };

export const BEND = { reach: 0.55, push: 0.16, mounted: 1.7, spring: 70, damp: 7 };
const WIND = { x: 0.032, z: 0.014 };
/** The wind's clock and direction, shared by every swaying thing (plants, trees). */
const WIND_U = { uTime: { value: 0 }, uWind: { value: new THREE.Vector2(WIND.x, WIND.z) } };

interface Spot { x: number; y: number; z: number; rot: number; s: number }

/** Where each kind grows on this island: fixed by its seed. `ground` gives the height to stand on, or null where none may grow. */
export function placeFlora(island: Island, cold: boolean, ground: (x: number, z: number) => number | null, dry = false): Record<FloraKind, Spot[]> {
  let seed = island.seed * 7121 + 3301;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out = Object.fromEntries(KINDS.map((k) => [k, [] as Spot[]])) as Record<FloraKind, Spot[]>;
  const per = cold ? COLD : dry ? { bush: (PER[island.field].bush ?? 0) * 0.5, stump: PER[island.field].stump } : PER[island.field]; // 붉은 모래: half the scrub, no ferns or flowers
  // patches: a slow rolling field over the island, so plants gather in some stretches and leave others bare
  const waves = [0, 1, 2].map((i) => { const a = rand() * Math.PI * 2, f = (0.16 + rand() * 0.14) * (1 + i * 0.6); return { x: Math.cos(a) * f, z: Math.sin(a) * f, p: rand() * Math.PI * 2 }; });
  const patch = (x: number, z: number) => 0.5 + waves.reduce((s, w) => s + Math.sin(x * w.x + z * w.z + w.p), 0) / 6;
  // never two too close: a grid of what is already placed
  const grid = new Map<number, { x: number; z: number; k: FloraKind }[]>();
  const cellOf = (x: number, z: number) => (Math.floor(x / SPACE.gap) + 512) * 4096 + Math.floor(z / SPACE.gap) + 512;
  const roomy = (x: number, z: number, k: FloraKind) => {
    const cx = Math.floor(x / SPACE.gap) + 512, cz = Math.floor(z / SPACE.gap) + 512;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
      for (const o of grid.get((cx + dx) * 4096 + cz + dz) ?? []) if (Math.hypot(o.x - x, o.z - z) < (o.k === k ? SPACE.same : SPACE.gap)) return false;
    return true;
  };
  const tiles = [...island.tiles.values()].filter((t) => !t.wall);
  for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; } // no row-by-row pattern
  for (const t of tiles) {
    const c = toWorld(t);
    for (const k of KINDS) {
      let n = (per[k] ?? 0) * here(t, k) * FLORA_DENSITY;
      for (; n > 0; n--) {
        if (n < 1 && rand() > n) break;
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.95 * TILE;
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        if (rand() > Math.min(1, patch(x, z) ** 1.6 * 1.5)) continue; // thin out between the patches
        if (!roomy(x, z, k)) continue;
        const y = ground(x, z);
        if (y === null) continue;
        out[k].push({ x, y, z, rot: rand() * Math.PI * 2, s: 0.75 + rand() * 0.55 });
        const cl = cellOf(x, z);
        (grid.get(cl) ?? grid.set(cl, []).get(cl)!).push({ x, z, k });
      }
    }
  }
  return out;
}

/** More of a kind where it belongs on the tile: reeds by water and mud, mushrooms and ferns by trees, none of either in the open. */
function here(t: Tile, k: FloraKind) {
  if (k === 'reeds') return t.mud ? 2.5 : t.coast && t.h === 0 ? 1.4 : 0.15;
  if (k === 'mushrooms') return t.tree ? 2 : 0.5;
  if (k === 'fern') return t.tree ? 1.6 : 0.8;
  if (k === 'flowers') return t.mud ? 0.2 : 1;
  return 1;
}

/** The island's plants as one instanced mesh per kind, swaying and giving way. */
export class Flora {
  readonly group = new THREE.Group();
  private kinds: { mesh: THREE.InstancedMesh; give: number; xz: Float32Array; bend: Float32Array; vel: Float32Array; attr: THREE.InstancedBufferAttribute; cells: Map<number, number[]> }[] = [];
  private active = new Set<string>();
  private uniforms = WIND_U;

  constructor(model: GLTF, island: Island, cold: boolean, ground: (x: number, z: number) => number | null, dry = false) {
    const spots = placeFlora(island, cold, ground, dry);
    const material = swayMaterial(model, this.uniforms);
    if (dry) material.color.setRGB(1.3, 1.1, 0.68); // 붉은 모래: the scrub sun-dried
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const k of KINDS) {
      const list = spots[k];
      const src = model.scene.getObjectByName(k) as THREE.Mesh | undefined;
      const geo = src && (src.isMesh ? src.geometry : (src.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined)?.geometry);
      if (!list.length || !geo) continue;
      const g = flexGeometry(geo, LOOK[k].sway);
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2);
      attr.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aBend', attr);
      const mesh = new THREE.InstancedMesh(g, material, list.length);
      const scale = LOOK[k].h / (g.userData.height as number);
      const xz = new Float32Array(list.length * 2), cells = new Map<number, number[]>();
      list.forEach((p, i) => {
        const s = p.s * scale;
        mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y - 0.01, p.z), q.setFromAxisAngle(up, p.rot), new THREE.Vector3(s, s, s)));
        xz[i * 2] = p.x; xz[i * 2 + 1] = p.z;
        const c = cell(p.x, p.z);
        (cells.get(c) ?? cells.set(c, []).get(c)!).push(i);
      });
      mesh.receiveShadow = true;
      mesh.castShadow = k === 'stump' || k === 'bush';
      mesh.frustumCulled = false; // swaying tips can lean past the bounds three works out
      this.group.add(mesh);
      this.kinds.push({ mesh, give: LOOK[k].give, xz, bend: new Float32Array(list.length * 2), vel: new Float32Array(list.length * 2), attr, cells });
    }
  }

  /** Each frame: the wind's clock, then every plant a body stands in leans away from it, and every leaning one springs back. */
  update(dt: number, time: number, bodies: { x: number; z: number; big: boolean }[]) {
    this.uniforms.uTime.value = time;
    if (dt <= 0) return;
    const step = Math.min(dt, 1 / 30);
    const push = new Map<string, [number, number]>();
    const R = BEND.reach;
    this.kinds.forEach((k, ki) => {
      if (!k.give) return;
      for (const b of bodies) {
        const reach = R * (b.big ? 1.35 : 1);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const list = k.cells.get(cell(b.x, b.z, dx, dz));
          if (!list) continue;
          for (const i of list) {
            const ox = k.xz[i * 2] - b.x, oz = k.xz[i * 2 + 1] - b.z, d = Math.hypot(ox, oz);
            if (d >= reach) continue;
            const f = (1 - d / reach) * BEND.push * k.give * (b.big ? BEND.mounted : 1) / Math.max(d, 0.05);
            const id = `${ki}:${i}`, p = push.get(id) ?? [0, 0];
            p[0] += ox * f; p[1] += oz * f;
            push.set(id, p);
            this.active.add(id);
          }
        }
      }
    });
    if (!this.active.size) return;
    const dirty = new Set<number>();
    for (const id of this.active) {
      const [ks, is] = id.split(':'), ki = +ks, i = +is, k = this.kinds[ki];
      const p = push.get(id) ?? [0, 0];
      const lim = 0.22 * k.give; // never laid flat
      const tx = Math.max(-lim, Math.min(lim, p[0])), tz = Math.max(-lim, Math.min(lim, p[1]));
      for (const [a, t] of [[0, tx], [1, tz]] as const) {
        const j = i * 2 + a;
        k.vel[j] += (BEND.spring * (t - k.bend[j]) - BEND.damp * k.vel[j]) * step;
        k.bend[j] += k.vel[j] * step;
      }
      k.attr.setXY(i, k.bend[i * 2], k.bend[i * 2 + 1]);
      dirty.add(ki);
      if (!push.has(id) && Math.abs(k.bend[i * 2]) + Math.abs(k.bend[i * 2 + 1]) < 1e-3 && Math.abs(k.vel[i * 2]) + Math.abs(k.vel[i * 2 + 1]) < 1e-2) {
        k.bend[i * 2] = k.bend[i * 2 + 1] = k.vel[i * 2] = k.vel[i * 2 + 1] = 0;
        k.attr.setXY(i, 0, 0);
        this.active.delete(id);
      }
    }
    for (const ki of dirty) this.kinds[ki].attr.needsUpdate = true;
  }

  dispose() {
    for (const k of this.kinds) { k.mesh.geometry.dispose(); k.mesh.dispose(); }
    (this.kinds[0]?.mesh.material as THREE.Material | undefined)?.dispose();
    this.group.clear();
  }
}

const cell = (x: number, z: number, dx = 0, dz = 0) => (Math.floor(x) + dx + 512) * 4096 + (Math.floor(z) + dz + 512);

/** A copy of the shape that knows how far each point may move: nothing at the root, most at the top. */
function flexGeometry(src: THREE.BufferGeometry, swayAmount: number) {
  const g = src.clone();
  // a packed model keeps its corners as small whole numbers in -1..1: unpack them before moving, or the moved part is cut off
  const raw = g.getAttribute('position');
  if (!(raw.array instanceof Float32Array) || raw.normalized || (raw as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    const f = new Float32Array(raw.count * 3);
    for (let i = 0; i < raw.count; i++) { f[i * 3] = raw.getX(i); f[i * 3 + 1] = raw.getY(i); f[i * 3 + 2] = raw.getZ(i); }
    g.setAttribute('position', new THREE.BufferAttribute(f, 3));
  }
  g.computeBoundingBox();
  const bb = g.boundingBox!, h = Math.max(1e-4, bb.max.y - bb.min.y);
  g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  const pos = g.getAttribute('position'), flex = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / h; flex[i] = y * y; }
  g.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
  g.userData.height = h;
  // the wind's share is kept per vertex so one material serves every kind
  g.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(pos.count).fill(swayAmount), 1));
  return g;
}

/** Fixed things from a model, instanced per node: trees that lean a little in the wind, rocks that do not.
 *  Each put names its node, where it stands, its turn and its height in the world. */
export function swaying(model: GLTF, puts: { name: string; x: number; y: number; z: number; rot: number; h: number }[], sway: Record<string, number>, shadow: boolean) {
  const out: THREE.InstancedMesh[] = [];
  const material = swayMaterial(model, WIND_U);
  const byName = new Map<string, typeof puts>();
  for (const p of puts) (byName.get(p.name) ?? byName.set(p.name, []).get(p.name)!).push(p);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [name, list] of byName) {
    const node = model.scene.getObjectByName(name);
    const src = (node as THREE.Mesh)?.isMesh ? (node as THREE.Mesh) : (node?.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
    if (!src) continue;
    const g = flexGeometry(src.geometry, sway[name] ?? 0);
    g.setAttribute('aBend', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2));
    const mesh = new THREE.InstancedMesh(g, nodeMaterial(src, material), list.length);
    list.forEach((p, i) => { const s = p.h / (g.userData.height as number); mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y - 0.01, p.z), q.setFromAxisAngle(up, p.rot), new THREE.Vector3(s, s, s))); });
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    out.push(mesh);
  }
  return out;
}

/** The sway material carries one texture; a model of several sheets gets a copy per sheet. */
function nodeMaterial(src: THREE.Mesh, first: THREE.MeshLambertMaterial) {
  const map = (src.material as THREE.MeshStandardMaterial).map ?? null;
  if (first.map === map) return first;
  const cache = (first.userData.byMap ??= new Map<THREE.Texture | null, THREE.MeshLambertMaterial>()) as Map<THREE.Texture | null, THREE.MeshLambertMaterial>;
  let m = cache.get(map);
  if (!m) { m = first.clone(); m.map = map; m.onBeforeCompile = first.onBeforeCompile; cache.set(map, m); }
  return m;
}

/** The model's own textured material, bent in the vertex stage: wind (a steady lean, gusts rolling across, a flutter) plus the push. */
function swayMaterial(model: GLTF, uniforms: { uTime: { value: number }; uWind: { value: THREE.Vector2 } }) {
  let base: THREE.MeshStandardMaterial | null = null;
  model.scene.traverse((o) => { const m = o as THREE.Mesh; if (!base && m.isMesh) base = m.material as THREE.MeshStandardMaterial; });
  const mat = new THREE.MeshLambertMaterial({ map: (base as THREE.MeshStandardMaterial | null)?.map ?? null, flatShading: true });
  mat.color.setScalar(1.18); // a touch lighter, to sit with the sunlit grass
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aFlex; attribute float aSway; attribute vec2 aBend; uniform float uTime; uniform vec2 uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float ph = wp.x * 0.9 + wp.z * 0.7;
  vec2 wd = normalize(uWind);
  float gust = 0.5 + 0.5 * sin(uTime * 0.7 - dot(wp.xz, wd) * 0.4);
  float flutter = sin(uTime * 2.3 + ph) * 0.45 + sin(uTime * 3.9 + ph * 1.7) * 0.2;
  vec2 off = uWind * (0.35 + gust * gust * 1.1 + flutter) * aSway + aBend;
  vec3 lean = inverse(mat3(instanceMatrix)) * vec3(off.x, -dot(off, off) * 0.8, off.y);
  transformed += lean * aFlex;
}`);
  };
  return mat;
}
