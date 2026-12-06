// Draws a battle with Three.js: island tiles, houses, units, fog. Reads the simulation, never changes it.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, type UnitKind } from './data.ts';
import { DIRS, fromWorld, key, ring, toWorld } from './hex.ts';
import { linked, propAt, type Island, type Tile } from './island.ts';
import type { Battle, Unit } from './battle.ts';

const MODELS = ['Rogue', 'Rogue_Hooded', 'Knight', 'Barbarian', 'Skeleton_Minion', 'Skeleton_Rogue', 'Skeleton_Warrior', 'anims_hero', 'anims_skel',
  'shield_round', 'Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Shield', 'home_A', 'home_B', 'ruin', 'trees', 'tree', 'rock'] as const;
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
// Tier reads at a glance: recruits wear no cape, tier 2 a cape in its branch's colour, tier 3 a deeper shade and a bigger frame.
interface Look { model: ModelName; show: string[]; right?: Prop; left?: Prop; scale: number; attack: string; run?: string; cape?: string; gold?: boolean }
type Prop = 'spear' | 'longSpear' | 'bow' | ModelName;
const LOOKS: Record<UnitKind, Look> = {
  // 해안: 기사 몸, 파란 계열
  conscript: { model: 'Knight', show: ['Round_Shield'], right: 'spear', scale: 0.31, attack: '1H_Melee_Attack_Stab' },
  spearman: { model: 'Knight', show: ['Rectangle_Shield', 'Knight_Helmet'], right: 'longSpear', scale: 0.33, attack: '1H_Melee_Attack_Stab', cape: '#3d7be0' },
  crossbow: { model: 'Rogue', show: ['2H_Crossbow'], scale: 0.33, attack: '2H_Ranged_Shoot', cape: '#2fb8a8' },
  pikeman: { model: 'Knight', show: ['Knight_Helmet'], right: 'longSpear', scale: 0.37, attack: '1H_Melee_Attack_Stab', cape: '#1b3c9e', gold: true },
  sentinel: { model: 'Knight', show: ['Badge_Shield', 'Knight_Helmet'], right: 'spear', scale: 0.38, attack: '1H_Melee_Attack_Stab', cape: '#eef0f8', gold: true },
  arbalest: { model: 'Rogue', show: ['2H_Crossbow'], scale: 0.37, attack: '2H_Ranged_Shoot', cape: '#0f6b60', gold: true },
  repeater: { model: 'Rogue', show: ['1H_Crossbow', 'Knife_Offhand'], scale: 0.36, attack: '1H_Ranged_Shoot', cape: '#86d8ff', gold: true },
  // 산악: 바바리안 몸, 붉은·갈색 계열
  highlander: { model: 'Barbarian', show: ['1H_Axe'], scale: 0.32, attack: '1H_Melee_Attack_Chop' },
  axeman: { model: 'Barbarian', show: ['2H_Axe'], scale: 0.34, attack: '2H_Melee_Attack_Chop', cape: '#c4382b' },
  shieldbearer: { model: 'Barbarian', show: ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat'], scale: 0.35, attack: '1H_Melee_Attack_Chop', cape: '#8a5a2b' },
  berserker: { model: 'Barbarian', show: ['1H_Axe', '1H_Axe_Offhand'], scale: 0.38, attack: 'Dualwield_Melee_Attack_Slice', cape: '#ff6a1f', gold: true },
  warlord: { model: 'Barbarian', show: ['2H_Axe', 'Barbarian_Hat'], scale: 0.42, attack: '2H_Melee_Attack_Chop', cape: '#5c0d14', gold: true },
  ironwall: { model: 'Barbarian', show: ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat'], scale: 0.42, attack: '1H_Melee_Attack_Chop', cape: '#55585e', gold: true },
  vanguard: { model: 'Knight', show: ['1H_Sword', 'Spike_Shield'], scale: 0.39, attack: '1H_Melee_Attack_Chop', cape: '#c9962a', gold: true },
  // 숲: 두건 몸, 초록·보라 계열
  woodsman: { model: 'Rogue_Hooded', show: ['Knife'], scale: 0.3, attack: '1H_Melee_Attack_Stab' },
  hunter: { model: 'Rogue_Hooded', show: ['1H_Crossbow'], scale: 0.32, attack: '1H_Ranged_Shoot', cape: '#3f9a3a' },
  skirmisher: { model: 'Rogue_Hooded', show: ['Knife', 'Knife_Offhand'], scale: 0.32, attack: 'Dualwield_Melee_Attack_Slice', cape: '#7d4fc0' },
  longbow: { model: 'Rogue_Hooded', show: [], left: 'bow', scale: 0.36, attack: '1H_Ranged_Shoot', cape: '#1f4f22', gold: true },
  tracker: { model: 'Rogue_Hooded', show: ['1H_Crossbow', 'Knife_Offhand'], scale: 0.35, attack: '1H_Ranged_Shoot', cape: '#b6dc4a', gold: true },
  bladedancer: { model: 'Rogue', show: ['Knife', 'Knife_Offhand'], scale: 0.35, attack: 'Dualwield_Melee_Attack_Slice', cape: '#d04fb8', gold: true },
  ambusher: { model: 'Rogue_Hooded', show: ['Knife', 'Throwable'], scale: 0.35, attack: '1H_Melee_Attack_Stab', cape: '#22222e', gold: true },
  // 장수: 기사 몸, 붉은 망토
  heroRally: { model: 'Knight', show: ['2H_Sword', 'Knight_Helmet'], scale: 0.42, attack: '2H_Melee_Attack_Chop', cape: '#d8342c', gold: true },
  heroWall: { model: 'Knight', show: ['1H_Sword', 'Badge_Shield', 'Knight_Helmet'], scale: 0.42, attack: '1H_Melee_Attack_Chop', cape: '#d8342c', gold: true },
  skeleton: { model: 'Skeleton_Minion', show: [], right: 'Skeleton_Blade', scale: 0.32, attack: '1H_Melee_Attack_Chop' },
  charger: { model: 'Skeleton_Rogue', show: [], right: 'Skeleton_Axe', scale: 0.32, attack: '1H_Melee_Attack_Chop', run: 'Running_C' },
  general: { model: 'Skeleton_Warrior', show: [], right: 'Skeleton_Axe', left: 'Skeleton_Shield', scale: 0.48, attack: '2H_Melee_Attack_Chop' },
};
const ENEMY: UnitKind[] = ['skeleton', 'charger', 'general'];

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
  speed: number; // smoothed ground speed, so a shove doesn't flick the run animation on and off
  running: boolean;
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
  private ground: THREE.Mesh | null = null;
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
  readonly selected = new Set<number>(); // ally unit ids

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
    this.ground = null;
    this.focus.set(0, 0, 0);
    this.buildIsland(b);
  }

  private instanced(model: ModelName, placements: { m: THREE.Matrix4 }[], shadow = { cast: false, receive: true }) {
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
    });
  }

  private buildIsland(b: Battle) {
    const at = (x: number, y: number, z: number, rotY = 0, s = 1, sy = s) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, sy, s));
    const props: Record<'trees' | 'tree' | 'rock', THREE.Matrix4[]> = { trees: [], tree: [], rock: [] };
    for (const t of b.island.tiles.values()) {
      if (!t.tree) continue;
      const p = propAt(t);
      props[(t.q * 7 + t.r * 13) % 3 === 0 ? 'rock' : (t.q + t.r) % 2 ? 'trees' : 'tree'].push(at(p.x, groundAt(b.island, p.x, p.z), p.z, t.q + t.r, 0.8));
    }
    for (const [k, ms] of Object.entries(props)) this.instanced(k as ModelName, ms.map((m) => ({ m })), { cast: true, receive: true });
    this.ground = terrain(b.island);
    this.world.add(this.ground);
    const sea = new THREE.Mesh(new THREE.CircleGeometry(200, 48), new THREE.MeshLambertMaterial({ color: '#3f8fb8', transparent: true, opacity: 0.82 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = SEA_Y;
    sea.receiveShadow = true;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(200, 48), new THREE.MeshLambertMaterial({ color: DEEP }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.45; // below the ground mesh's deepest point, same colour, so its square edge can't be seen
    this.world.add(sea, floor);

    b.island.houses.forEach((t, i) => {
      const o = this.assets[i % 2 ? 'home_B' : 'home_A'].scene.clone();
      const { x, z } = toWorld(t);
      o.position.set(x, groundAt(b.island, x, z), z);
      o.scale.setScalar(1.15); // keep BATTLE.houseRadius in step with this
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
    const v: UnitView = { unit: u, root, mixer, actions, base: '', busy: 0, bar, ring, last: new THREE.Vector3(u.x, 0, u.z), gone: 0, y: groundAt(this.b!.island, u.x, u.z), speed: 0, running: false };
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
      const target = groundAt(b.island, u.x, u.z);
      v.y += (target - v.y) * Math.min(1, dt * 12);
      v.root.position.set(u.x, v.y, u.z);
      let dyaw = u.facing - v.root.rotation.y;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      v.root.rotation.y += dyaw * Math.min(1, dt * 10);
      if (dt > 0) {
        v.speed += (Math.hypot(u.x - v.last.x, u.z - v.last.z) / dt - v.speed) * Math.min(1, dt * 8);
        v.running = v.speed > (v.running ? 0.35 : 0.8);
      }
      v.last.set(u.x, 0, u.z);
      if (v.busy <= 0 && u.rising <= 0) this.loop(v, v.running ? LOOKS[u.kind].run ?? 'Running_A' : 'Idle');

      const hurt = u.hp < u.maxHp;
      v.bar.visible = hurt;
      if (hurt) {
        const w = 0.6 * (u.hero ? 1.4 : 1);
        v.bar.scale.set((w * u.hp) / u.maxHp, 0.07, 1);
        v.bar.position.set(u.x - w / 2, v.y + (u.hero ? 1.05 : 0.9), u.z);
      }
      if (u.side === 'ally') {
        const sel = this.selected.has(u.id);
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
          const from = v.root.position.clone().setY(v.y + 0.5), to = new THREE.Vector3(t.x, groundAt(b.island, t.x, t.z) + 0.4, t.z);
          mesh.position.copy(from);
          this.scene.add(mesh);
          this.bolts.push({ mesh, from, to, t: 0 });
        }
        break;
      }
      case 'hit': if (v && v.busy <= 0) this.once(v, 'Hit_A', 1.5); break;
      case 'fall': if (v) this.once(v, 'Death_A', 1, true); break;
      case 'skill': {
        if (v) this.once(v, b.skills.get(e.id)?.skill === 'rally' ? 'Cheer' : 'Blocking', 1.2);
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
    const hit = this.ground && ray.intersectObject(this.ground, false)[0];
    const tile = hit && this.b!.island.tiles.get(key(fromWorld(hit.point.x, hit.point.z)));
    return hit && tile ? { tile, x: hit.point.x, z: hit.point.z } : null;
  }

  /** Where a unit appears on screen, in client pixels. */
  screenOf(u: Unit): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector3(u.x, groundAt(this.b!.island, u.x, u.z) + 0.4, u.z).project(this.camera);
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  showMarker(x: number, z: number) {
    this.marker.position.set(x, groundAt(this.b!.island, x, z) + 0.06, z);
    this.markerT = 1.2;
  }
}

/** A posed, animatable model of a unit kind, with its weapons. */
function character(assets: Assets, kind: UnitKind) {
  const look = LOOKS[kind];
  const root = SkeletonUtils.clone(assets[look.model].scene);
  root.scale.setScalar(look.scale);
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    m.castShadow = true;
    if (OPTIONAL_MESHES.includes(m.name)) m.visible = look.show.includes(m.name);
    if (m.name.endsWith('_Cape') && !ENEMY.includes(kind)) {
      m.visible = !!look.cape;
      if (look.cape) m.material = new THREE.MeshLambertMaterial({ color: look.cape, side: THREE.DoubleSide });
    }
    // tier 3 and heroes: gilded helmet or hat
    if (look.gold && (m.name === 'Knight_Helmet' || m.name === 'Barbarian_Hat'))
      m.material = new THREE.MeshLambertMaterial({ color: '#e2b43c', emissive: '#4a3300', flatShading: true });
  });
  const hand = (side: 'l' | 'r') => root.getObjectByName(`handslot${side}`)!; // three drops the dot in "handslot.r"
  const attach = (side: 'l' | 'r', what: Look['right']) => {
    if (!what) return;
    const o = what === 'spear' || what === 'longSpear' ? spear(what === 'longSpear') : what === 'bow' ? bow() : assets[what].scene.clone();
    o.traverse((m) => { m.castShadow = true; });
    hand(side).add(o);
  };
  attach('r', look.right);
  attach('l', look.left);
  if (look.cape) root.add(banner(look.cape, !!look.gold));
  const mixer = new THREE.AnimationMixer(root);
  const enemy = ENEMY.includes(kind);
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
    this.camera.position.set(0, 1.5, 5.8);
    this.camera.lookAt(0, 0.78, 0);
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

// ---------- natural ground ----------
// The battle still thinks in hex tiles (where you may walk, who stands higher). The ground we draw is one smooth
// mesh over the same heights: blurred so coasts round off and cliffs become steep slopes, wobbled so nothing looks
// hexagonal. Units stand on exactly the height the mesh shows, so they never sink into it.
const SEA_LEVEL = -0.6; // in levels, what the sea floor near land counts as
const SEA_Y = -0.2; // the water surface
const DEEP = new THREE.Color('#2d6f93'); // sea floor, so the square edge of the ground mesh doesn't show through

/** Terrain level (not world height) of the tile under a point; ramps rise across their tile. */
function levelAt(island: Island, x: number, z: number) {
  const t = island.tiles.get(key(fromWorld(x, z)));
  if (!t) return SEA_LEVEL;
  if (t.ramp < 0) return t.h;
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  const along = ((x - c.x) * d.x + (z - c.z) * d.z) / 2; // -1 at the low edge .. 1 at the high edge
  return t.h + THREE.MathUtils.clamp((along + 1) * 0.6, 0, 1);
}

const BLUR = [[0, 0, 2], ...[...Array(6)].map((_, i) => [Math.cos(i * 1.047 + 0.3) * 0.38, Math.sin(i * 1.047 + 0.3) * 0.38, 1])];

/** World height of the drawn ground at a point. */
export function groundAt(island: Island, x: number, z: number) {
  const [wx, wz] = wobble(island, x, z);
  const here = island.tiles.get(key(fromWorld(wx, wz)));
  const mine = levelAt(island, wx, wz);
  let sum = 0, w = 0;
  for (const [dx, dz, k] of BLUR) {
    const o = island.tiles.get(key(fromWorld(wx + dx, wz + dz)));
    // blur the coast and along ramps, but never across a cliff: plateaus stay flat right up to a sharp edge
    const cliff = here && o && o !== here && o.h !== here.h && !linked(here, o);
    sum += (cliff ? mine : levelAt(island, wx + dx, wz + dz)) * k;
    w += k;
  }
  return (sum / w) * LEVEL;
}

/** The same gentle sideways wobble everywhere, so tile edges never draw straight lines. */
function wobble(island: Island, x: number, z: number) {
  const s = island.seed % 97;
  // small enough (0.13) that a unit kept off a cliff wall (battle.ts EDGE) is never drawn on the wrong side of it
  return [x + 0.13 * Math.sin(0.9 * z + 1.7 * Math.sin(0.5 * x + s) + s), z + 0.13 * Math.sin(0.8 * x + 1.3 * Math.sin(0.6 * z - s) + 2 * s)];
}

/** Is this point on the face of a cliff, i.e. between two land tiles you cannot walk between? */
function onCliff(island: Island, x: number, z: number) {
  const [wx, wz] = wobble(island, x, z);
  const here = island.tiles.get(key(fromWorld(wx, wz)));
  if (!here) return false;
  for (const [dx, dz] of BLUR) {
    const o = island.tiles.get(key(fromWorld(wx + dx * 0.45, wz + dz * 0.45)));
    if (o && o !== here && o.h !== here.h && !linked(here, o)) return true;
  }
  return false;
}

function terrain(island: Island) {
  const size = 34, seg = 204;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundAt(island, x, z);
    pos.setY(i, y > SEA_Y ? y + 0.015 * Math.sin(x * 3.1 + z * 2.3) : y); // a little lumpiness on land
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color('#8fbf4f'), grass2 = new THREE.Color('#a9c95a'), rock = new THREE.Color('#9a8f80'), rockDark = new THREE.Color('#6f665b'), high = new THREE.Color('#e4f0a0'),
    sand = new THREE.Color('#e2cf94'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    c.copy(grass).lerp(grass2, 0.5 + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.6));
    c.lerp(high, Math.max(0, y / LEVEL) * 0.22); // higher ground a shade lighter, so levels read at a glance
    if (y < SEA_Y + 0.17) c.copy(sand);
    if (y < SEA_Y - 0.02) c.copy(sand).lerp(DEEP, Math.min(1, (SEA_Y - 0.02 - y) * 15));
    if (onCliff(island, x, z)) c.copy(rock).lerp(rockDark, 0.5 + 0.5 * Math.sin(y * 40 + x * 2)); // layered rock face
    else { const steep = 1 - nrm.getY(i); if (steep > 0.25) c.lerp(rock, Math.min(0.6, (steep - 0.25) * 3)); }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

/** A small flag on a pole strapped to the back, in the unit's colour: it shows from above and from any side.
 * Tier 3 (and heroes) get a gold finial and trim. */
function banner(color: string, gold: boolean) {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#5a3a1e', flatShading: true });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 5), wood);
  pole.position.y = 1.05;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.95), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  cloth.position.set(0, 1.55, -0.33);
  cloth.rotation.y = Math.PI / 2; // flat side faces the camera when the unit walks sideways
  cloth.position.set(0, 1.6, 0);
  cloth.rotation.y = 0;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 4), wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 2.08, 0);
  // the flag hangs beside the pole, off to the side, like a sashimono
  cloth.position.x = 0.33;
  bar.position.x = 0.33;
  g.add(pole, cloth, bar);
  if (gold) {
    const gild = new THREE.MeshLambertMaterial({ color: '#e2b43c', emissive: '#4a3300', flatShading: true });
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), gild);
    tip.position.y = 2.2;
    const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.1), new THREE.MeshLambertMaterial({ color: '#e2b43c', side: THREE.DoubleSide }));
    trim.position.set(0.33, 1.1, 0.002);
    g.add(tip, trim);
  }
  g.position.set(0, 1.1, -0.45); // strapped behind the shoulders, rising over the head
  g.traverse((m) => { m.castShadow = true; });
  return g;
}

function bow() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#6b3f1f', flatShading: true });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 4, 10, Math.PI), wood);
  arc.rotation.z = Math.PI / 2;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 3), new THREE.MeshBasicMaterial({ color: '#e8e0c8' }));
  g.add(arc, string);
  g.position.y = 0.2;
  return g;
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
/** The colour of a kind's crest and cape (recruits have none). */
export const kindColor = (k: UnitKind) => LOOKS[k].cape ?? null;
