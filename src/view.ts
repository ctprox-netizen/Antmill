// Draws a battle with Three.js: island tiles, houses, units, fog. Reads the simulation, never changes it.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, type UnitKind } from './data.ts';
import { DIRS, fromWorld, key, ring, toWorld } from './hex.ts';
import { propAt, type Tile } from './island.ts';
import type { Battle, Unit } from './battle.ts';

const MODELS = ['Rogue', 'Rogue_Hooded', 'Knight', 'Barbarian', 'Skeleton_Minion', 'Skeleton_Rogue', 'Skeleton_Warrior', 'anims_hero', 'anims_skel',
  'shield_round', 'Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Shield', 'hex_grass', 'hex_ramp', 'hex_water', 'home_A', 'home_B', 'ruin', 'trees', 'tree', 'rock'] as const;
type ModelName = (typeof MODELS)[number];
export type Assets = Record<ModelName, GLTF>;

export async function loadAssets(onProgress: (done: number, total: number) => void): Promise<Assets> {
  const loader = new GLTFLoader();
  let done = 0;
  const entries = await Promise.all(MODELS.map(async (m) => {
    const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${m}.glb`);
    onProgress(++done, MODELS.length);
    return [m, g] as const;
  }));
  return Object.fromEntries(entries) as Assets;
}

// What each unit kind looks like: base model, which optional meshes (weapons, hats) stay visible, what we add to the hands.
const OPTIONAL_MESHES = ['1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', '1H_Sword', '2H_Sword',
  'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Throwable', '1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug',
  'Knight_Helmet', 'Barbarian_Hat'];
interface Look { model: ModelName; show: string[]; right?: 'spear' | 'longSpear' | ModelName; left?: ModelName; scale: number; attack: string; run?: string }
const LOOKS: Record<UnitKind, Look> = {
  conscript: { model: 'Knight', show: ['Round_Shield'], right: 'spear', scale: 0.32, attack: '1H_Melee_Attack_Stab' },
  spearman: { model: 'Knight', show: ['Rectangle_Shield', 'Knight_Helmet'], right: 'longSpear', scale: 0.32, attack: '1H_Melee_Attack_Stab' },
  crossbow: { model: 'Rogue', show: ['2H_Crossbow'], scale: 0.32, attack: '2H_Ranged_Shoot' },
  highlander: { model: 'Barbarian', show: ['1H_Axe'], scale: 0.33, attack: '1H_Melee_Attack_Chop' },
  axeman: { model: 'Barbarian', show: ['2H_Axe', 'Barbarian_Hat'], scale: 0.34, attack: '2H_Melee_Attack_Chop' },
  shieldbearer: { model: 'Barbarian', show: ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat'], scale: 0.36, attack: '1H_Melee_Attack_Chop' },
  woodsman: { model: 'Rogue_Hooded', show: ['Knife'], scale: 0.31, attack: '1H_Melee_Attack_Stab' },
  hunter: { model: 'Rogue_Hooded', show: ['1H_Crossbow'], scale: 0.31, attack: '1H_Ranged_Shoot' },
  skirmisher: { model: 'Rogue_Hooded', show: ['Knife', 'Knife_Offhand'], scale: 0.31, attack: 'Dualwield_Melee_Attack_Slice' },
  heroRally: { model: 'Knight', show: ['2H_Sword', 'Knight_Helmet'], scale: 0.4, attack: '2H_Melee_Attack_Chop' },
  heroWall: { model: 'Knight', show: ['1H_Sword', 'Badge_Shield', 'Knight_Helmet'], scale: 0.4, attack: '1H_Melee_Attack_Chop' },
  skeleton: { model: 'Skeleton_Minion', show: [], right: 'Skeleton_Blade', scale: 0.32, attack: '1H_Melee_Attack_Chop' },
  charger: { model: 'Skeleton_Rogue', show: [], right: 'Skeleton_Axe', scale: 0.32, attack: '1H_Melee_Attack_Chop', run: 'Running_C' },
  general: { model: 'Skeleton_Warrior', show: [], right: 'Skeleton_Axe', left: 'Skeleton_Shield', scale: 0.48, attack: '2H_Melee_Attack_Chop' },
};

interface UnitView {
  unit: Unit;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  base: string;
  busy: number; // seconds a one-shot animation still owns the body
  bar: THREE.Sprite;
  ring: THREE.Mesh;
  last: THREE.Vector3;
  gone: number; // seconds since it fell
  y: number;
}

const ALLY = new THREE.Color('#4f8fe6');
/** World height of one terrain level. Tile meshes are one unit tall; we squash them so hills don't hide the fight. */
export const LEVEL = 0.5;
const SELECTED = new THREE.Color('#ffd45c');

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera();
  private units = new Map<number, UnitView>();
  private pickables: THREE.Object3D[] = [];
  private pickTile = new Map<THREE.Object3D, Tile[]>();
  private houses = new Map<string, THREE.Object3D>();
  private fog = new THREE.Group();
  private fogTarget = 0;
  private bolts: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private marker: THREE.Mesh;
  private markerT = 0;
  private world = new THREE.Group();
  private b: Battle | null = null;
  private yaw = Math.PI / 4;
  private yawTarget = Math.PI / 4;
  readonly focus = new THREE.Vector3();
  selected = -1;

  constructor(private canvas: HTMLCanvasElement, private assets: Assets) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#9fd3e6');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#7a8f6a', 1.5));
    const sun = new THREE.DirectionalLight('#ffffff', 1.8);
    sun.position.set(-12, 24, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
    sun.shadow.bias = -0.0005;
    this.scene.add(sun, this.world, this.fog);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 6), new THREE.MeshBasicMaterial({ color: SELECTED, transparent: true }));
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.camera.near = -100;
    this.camera.far = 200;
    this.camera.zoom = 1;
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    const span = 9; // world units visible across the shorter side at zoom 1
    const a = w / h;
    Object.assign(this.camera, a > 1 ? { left: -span * a, right: span * a, top: span, bottom: -span } : { left: -span, right: span, top: span / a, bottom: -span / a });
    this.camera.updateProjectionMatrix();
  }

  rotate(dir: 1 | -1) { this.yawTarget += (dir * Math.PI) / 2; }
  zoom(f: number) { this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * f, 0.7, 3); this.camera.updateProjectionMatrix(); }

  /** Move the camera focus by a screen drag in pixels. */
  pan(dx: number, dy: number) {
    const perPx = (this.camera.right - this.camera.left) / this.camera.zoom / this.canvas.clientWidth;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.focus.addScaledVector(right, -dx * perPx).addScaledVector(fwd, (dy * perPx) / Math.sin(0.6));
    this.focus.clampLength(0, 14);
  }

  show(b: Battle) {
    this.b = b;
    this.world.clear();
    this.fog.clear();
    for (const v of this.units.values()) this.scene.remove(v.root, v.bar);
    this.units.clear();
    this.houses.clear();
    this.pickables = [];
    this.pickTile.clear();
    this.focus.set(0, 0, 0);
    this.buildIsland(b);
  }

  private instanced(model: ModelName, placements: { m: THREE.Matrix4; tile?: Tile }[], shadow = { cast: false, receive: true }) {
    if (!placements.length) return;
    this.assets[model].scene.updateMatrixWorld(true);
    this.assets[model].scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const src = o as THREE.Mesh;
      const im = new THREE.InstancedMesh(src.geometry, src.material, placements.length);
      placements.forEach((p, i) => im.setMatrixAt(i, p.m.clone().multiply(src.matrixWorld)));
      im.castShadow = shadow.cast;
      im.receiveShadow = shadow.receive;
      this.world.add(im);
      if (placements[0].tile) { this.pickables.push(im); this.pickTile.set(im, placements.map((p) => p.tile!)); }
    });
  }

  private buildIsland(b: Battle) {
    const at = (x: number, y: number, z: number, rotY = 0, s = 1, sy = s) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, sy, s));
    const grass: { m: THREE.Matrix4; tile?: Tile }[] = [], ramps: typeof grass = [], water: typeof grass = [];
    const props: Record<'trees' | 'tree' | 'rock', THREE.Matrix4[]> = { trees: [], tree: [], rock: [] };
    for (const t of b.island.tiles.values()) {
      const { x, z } = toWorld(t);
      // a mesh spans y -1..0 (ramps -1..1): the top piece, then one stretched filler down to -1
      const top = t.h * LEVEL;
      let bottom: number;
      if (t.ramp >= 0) {
        const d = toWorld(DIRS[t.ramp]);
        ramps.push({ m: at(x, top, z, Math.atan2(-d.z, d.x), 1, LEVEL), tile: t });
        bottom = top - LEVEL;
      } else { grass.push({ m: at(x, top, z), tile: t }); bottom = top - 1; }
      if (bottom > -1) grass.push({ m: at(x, bottom, z, 0, 1, bottom + 1), tile: t });
      if (t.tree) { const p = propAt(t); props[(t.q * 7 + t.r * 13) % 3 === 0 ? 'rock' : (t.q + t.r) % 2 ? 'trees' : 'tree'].push(at(p.x, top, p.z, t.q + t.r, 0.8)); }
    }
    for (const h of ring(b.island.tiles.size ? 11 : 0)) if (!b.island.tiles.has(key(h))) { const { x, z } = toWorld(h); water.push({ m: at(x, 0, z) }); }
    this.instanced('hex_grass', grass);
    this.instanced('hex_ramp', ramps);
    this.instanced('hex_water', water);
    for (const [k, ms] of Object.entries(props)) this.instanced(k as ModelName, ms.map((m) => ({ m })), { cast: true, receive: true });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(200, 6), new THREE.MeshLambertMaterial({ color: '#3f8fb8' }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.3;
    this.world.add(sea);

    b.island.houses.forEach((t, i) => {
      const o = this.assets[i % 2 ? 'home_B' : 'home_A'].scene.clone();
      const { x, z } = toWorld(t);
      o.position.set(x, t.h * LEVEL, z);
      o.scale.setScalar(1.6);
      o.rotation.y = (i * Math.PI) / 3;
      o.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
      this.world.add(o);
      this.houses.set(key(t), o);
    });
  }

  private makeUnit(u: Unit): UnitView {
    const look = LOOKS[u.kind];
    const { root, mixer, actions } = character(this.assets, u.kind);
    const ringMat = new THREE.MeshBasicMaterial({ color: u.side === 'ally' ? ALLY : '#c04a4a', transparent: true, opacity: u.hero ? 0.9 : 0.5 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(u.hero ? 0.4 : 0.3, u.hero ? 0.5 : 0.38, 16), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = u.side === 'ally';
    root.add(ring);
    ring.scale.setScalar(1 / look.scale);
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: u.side === 'ally' ? '#7fe07f' : '#ff6a5c', depthTest: false }));
    bar.center.set(0, 0.5);
    bar.visible = false;
    this.scene.add(root, bar);
    const v: UnitView = { unit: u, root, mixer, actions, base: '', busy: 0, bar, ring, last: new THREE.Vector3(u.x, 0, u.z), gone: 0, y: groundAt(this.b!, u.x, u.z) };
    root.position.set(u.x, v.y, u.z);
    if (u.rising > 0) this.once(v, 'Spawn_Ground_Skeletons', 1);
    else this.loop(v, 'Idle');
    return v;
  }

  private loop(v: UnitView, name: string) {
    if (v.base === name) return;
    const next = v.actions.get(name);
    if (!next) return;
    if (v.busy <= 0) for (const a of v.actions.values()) if (a !== next && a.isRunning()) a.fadeOut(0.2);
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play();
    v.base = name;
  }

  private once(v: UnitView, name: string, speed = 1, hold = false) {
    const a = v.actions.get(name);
    if (!a) return;
    for (const o of v.actions.values()) if (o !== a && o.isRunning()) o.fadeOut(0.1);
    a.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.05).play();
    a.timeScale = speed;
    a.clampWhenFinished = hold;
    v.busy = hold ? Infinity : a.getClip().duration / speed - 0.1;
    v.base = '';
  }

  /** Advance animations and sync everything to the simulation. */
  frame(dt: number, real = dt) {
    const b = this.b;
    if (!b) return;
    for (const e of b.events.splice(0)) this.onEvent(e);

    for (const u of b.units) {
      let v = this.units.get(u.id);
      if (!v) { v = this.makeUnit(u); this.units.set(u.id, v); }
      v.mixer.update(dt);
      v.busy -= dt;
      if (u.fallen) {
        v.gone += dt;
        v.bar.visible = false;
        v.ring.visible = false;
        if (v.gone > 3) v.root.position.y -= dt * 0.4;
        if (v.gone > 5) { this.scene.remove(v.root); v.root.visible = false; }
        continue;
      }
      const target = groundAt(b, u.x, u.z);
      v.y += (target - v.y) * Math.min(1, dt * 12);
      v.root.position.set(u.x, v.y, u.z);
      let dyaw = u.facing - v.root.rotation.y;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      v.root.rotation.y += dyaw * Math.min(1, dt * 10);
      const moving = v.last.distanceToSquared(v.root.position) > (dt * 0.5) ** 2;
      v.last.copy(v.root.position);
      if (v.busy <= 0 && u.rising <= 0) this.loop(v, moving ? LOOKS[u.kind].run ?? 'Running_A' : 'Idle');

      const hurt = u.hp < u.maxHp;
      v.bar.visible = hurt;
      if (hurt) {
        const w = 0.6 * (u.hero ? 1.4 : 1);
        v.bar.scale.set((w * u.hp) / u.maxHp, 0.07, 1);
        v.bar.position.set(u.x - w / 2, v.y + (u.hero ? 1.05 : 0.9), u.z);
      }
      if (u.side === 'ally') {
        const sel = u.squad === this.selected;
        (v.ring.material as THREE.MeshBasicMaterial).color.copy(sel ? SELECTED : ALLY);
        (v.ring.material as THREE.MeshBasicMaterial).opacity = sel || u.hero ? 0.95 : 0.5;
      }
    }

    // fog drifts in and out
    const f = this.fog.userData.level ?? 0;
    const level = f + (this.fogTarget - f) * Math.min(1, dt * 1.5);
    this.fog.userData.level = level;
    this.fog.children.forEach((c, i) => {
      const m = c as THREE.Mesh;
      (m.material as THREE.MeshLambertMaterial).opacity = 0.8 * level;
      m.position.y = m.userData.y + Math.sin(b.t * 0.8 + i) * 0.15;
      m.rotation.y += dt * 0.1 * ((i % 2) - 0.5);
    });
    if (level < 0.01 && this.fogTarget === 0) this.fog.clear();

    for (const bolt of this.bolts) {
      bolt.t += dt / 0.25;
      bolt.mesh.position.lerpVectors(bolt.from, bolt.to, Math.min(1, bolt.t));
      bolt.mesh.lookAt(bolt.to);
      if (bolt.t >= 1) this.scene.remove(bolt.mesh);
    }
    this.bolts = this.bolts.filter((x) => x.t < 1);

    this.markerT -= real;
    this.marker.visible = this.markerT > 0;
    (this.marker.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.markerT);

    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, real * 8);
    const pitch = 0.6;
    const offset = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch)).multiplyScalar(40);
    this.camera.position.copy(this.focus).add(offset);
    this.camera.lookAt(this.focus);
    this.renderer.render(this.scene, this.camera);
  }

  private onEvent(e: Battle['events'][number]) {
    const b = this.b!;
    const v = 'id' in e ? this.units.get(e.id) : undefined;
    switch (e.type) {
      case 'attack': if (v) this.once(v, LOOKS[v.unit.kind].attack, 1.4); break;
      case 'shoot': {
        if (v) this.once(v, LOOKS[v.unit.kind].attack, 1.2);
        const t = b.units.find((u) => u.id === e.target);
        if (v && t) {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3b2a1a' }));
          const from = v.root.position.clone().setY(v.y + 0.5), to = new THREE.Vector3(t.x, groundAt(b, t.x, t.z) + 0.4, t.z);
          mesh.position.copy(from);
          this.scene.add(mesh);
          this.bolts.push({ mesh, from, to, t: 0 });
        }
        break;
      }
      case 'hit': if (v && v.busy <= 0) this.once(v, 'Hit_A', 1.5); break;
      case 'fall': if (v) this.once(v, 'Death_A', 1, true); break;
      case 'skill': {
        const sq = b.squads[e.squad];
        const hv = sq.hero && this.units.get(sq.hero.id);
        if (hv) this.once(hv, sq.skill === 'rally' ? 'Cheer' : 'Blocking', 1.2);
        break;
      }
      case 'house': {
        const o = this.houses.get(key(e.tile));
        if (o) {
          const ruin = this.assets.ruin.scene.clone();
          ruin.position.copy(o.position);
          ruin.scale.copy(o.scale);
          this.world.remove(o);
          this.world.add(ruin);
        }
        break;
      }
      case 'fog': {
        this.fog.clear();
        this.fog.userData.level = 0;
        const geo = new THREE.IcosahedronGeometry(1, 0);
        for (const k of e.tiles) {
          const [q, r] = k.split(',').map(Number);
          const { x, z } = toWorld({ q, r });
          for (let i = 0; i < 3; i++) {
            const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#e9eef2', transparent: true, opacity: 0, flatShading: true, depthWrite: false }));
            const s = 0.6 + Math.random() * 0.6;
            m.scale.set(s * 1.3, s * 0.7, s);
            m.position.set(x + (Math.random() - 0.5) * 1.4, 0, z + (Math.random() - 0.5) * 1.4);
            m.userData.y = 0.4 + Math.random() * 0.6;
            this.fog.add(m);
          }
        }
        this.fogTarget = 1;
        break;
      }
      case 'fogLift': this.fogTarget = 0; break;
    }
  }

  /** The tile and ground point under a screen point. */
  pick(clientX: number, clientY: number): { tile: Tile; x: number; z: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObjects(this.pickables, false)[0];
    if (!hit || hit.instanceId === undefined) return null;
    return { tile: this.pickTile.get(hit.object)![hit.instanceId], x: hit.point.x, z: hit.point.z };
  }

  showMarker(x: number, z: number) {
    this.marker.position.set(x, groundAt(this.b!, x, z) + 0.06, z);
    this.markerT = 1.2;
  }
}

/** A posed, animatable model of a unit kind, with its weapons. */
function character(assets: Assets, kind: UnitKind) {
  const look = LOOKS[kind];
  const root = SkeletonUtils.clone(assets[look.model].scene);
  root.scale.setScalar(look.scale);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) { o.castShadow = true; if (OPTIONAL_MESHES.includes(o.name)) o.visible = look.show.includes(o.name); }
  });
  const hand = (side: 'l' | 'r') => root.getObjectByName(`handslot${side}`)!; // three drops the dot in "handslot.r"
  const attach = (side: 'l' | 'r', what: Look['right']) => {
    if (!what) return;
    const o = what === 'spear' || what === 'longSpear' ? spear(what === 'longSpear') : assets[what].scene.clone();
    o.traverse((m) => { m.castShadow = true; });
    hand(side).add(o);
  };
  attach('r', look.right);
  attach('l', look.left);
  const mixer = new THREE.AnimationMixer(root);
  const enemy = kind === 'skeleton' || kind === 'charger' || kind === 'general';
  const clips = assets[enemy ? 'anims_skel' : 'anims_hero'].animations;
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  return { root, mixer, actions };
}

/** One unit turning slowly on a pedestal, for the roster and the starting draw. Draws into its own canvas. */
export class Preview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private model: ReturnType<typeof character> | null = null;
  private kind: UnitKind | null = null;
  private turn = 0.6;

  constructor(readonly canvas: HTMLCanvasElement, private assets: Assets) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#55606a', 2));
    const key = new THREE.DirectionalLight('#ffffff', 2);
    key.position.set(2, 4, 3);
    this.scene.add(key);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.12, 6), new THREE.MeshLambertMaterial({ color: '#3a6a84', flatShading: true }));
    base.position.y = -0.06;
    this.scene.add(base);
    this.camera.position.set(0, 1.3, 5);
    this.camera.lookAt(0, 0.6, 0);
  }

  show(kind: UnitKind) {
    if (kind === this.kind) return;
    if (this.model) this.scene.remove(this.model.root);
    this.kind = kind;
    this.model = character(this.assets, kind);
    this.model.root.scale.multiplyScalar(1.2);
    this.model.root.rotation.y = this.turn;
    this.scene.add(this.model.root);
    this.model.actions.get('Idle')?.play();
  }

  frame(dt: number) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || !this.model) return;
    if (this.canvas.width !== Math.floor(w * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.turn += dt * 0.7;
    this.model.root.rotation.y = this.turn;
    this.model.mixer.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

/** Ground height under a world point. The ramp mesh climbs over its low half and is flat on top over its high half. */
function groundAt(b: Battle, x: number, z: number) {
  const h = fromWorld(x, z);
  const t = b.island.tiles.get(key(h));
  if (!t) return 0;
  if (t.ramp < 0) return t.h * LEVEL;
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  const along = ((x - c.x) * d.x + (z - c.z) * d.z) / 2; // -1..1 across the tile
  return (t.h + THREE.MathUtils.clamp(along + 1, 0, 1)) * LEVEL;
}

function spear(long: boolean) {
  const g = new THREE.Group();
  const len = long ? 2.4 : 1.8;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 5), new THREE.MeshLambertMaterial({ color: '#8a5a33', flatShading: true }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), new THREE.MeshLambertMaterial({ color: '#c9d1d6', flatShading: true }));
  shaft.position.y = len * 0.25;
  tip.position.y = len * 0.75 + 0.2;
  g.add(shaft, tip);
  return g;
}

export const kindName = (k: UnitKind) => UNITS[k].name;
