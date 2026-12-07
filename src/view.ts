// Draws a battle with Three.js: island tiles, houses, units, fog. Reads the simulation, never changes it.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BATTLE, UNITS, type UnitKind } from './data.ts';
import { Figure } from './figure.ts';
import { DIRS, fromWorld, key, ring, toWorld } from './hex.ts';
import { linked, propAt, type Island, type Tile } from './island.ts';
import type { Battle, Unit } from './battle.ts';

const MODELS = ['home_A', 'home_B', 'ruin', 'trees', 'tree', 'rock'] as const;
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

interface UnitView {
  unit: Unit;
  root: THREE.Object3D;
  fig: Figure;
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
  private bits: { m: THREE.Mesh; v: THREE.Vector3; floor: number; life: number; max: number; size: number; spin: THREE.Vector3 }[] = [];
  private shake = 0;
  private flames: { m: THREE.Mesh; v: THREE.Vector3; life: number; max: number; size: number; grow: number }[] = [];
  // health bars drawn as page elements over the canvas: crisp text at any zoom (allies and houses; enemies keep a sprite)
  private tags = new Map<string, { el: HTMLElement; fill: HTMLElement; text: HTMLElement; shown: string }>();
  private houseSpots = new Map<string, { tile: Tile; pos: THREE.Vector3; ruinT: number }>();
  private marker: THREE.Mesh;
  private markerT = 0;
  private world = new THREE.Group();
  private b: Battle | null = null;
  private yaw = Math.PI / 4;
  private yawTarget = Math.PI / 4;
  readonly focus = new THREE.Vector3();
  readonly selected = new Set<number>(); // ally unit ids

  constructor(private canvas: HTMLCanvasElement, private assets: Assets, private overlay: HTMLElement) {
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
    for (const v of this.units.values()) { this.scene.remove(v.root); v.fig.dispose(); }
    this.units.clear();
    for (const p of this.bits) this.scene.remove(p.m);
    this.bits = [];
    for (const p of this.flames) this.scene.remove(p.m);
    this.flames = [];
    this.overlay.replaceChildren();
    this.tags.clear();
    this.houseSpots.clear();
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
    this.world.add(this.ground, ...scatter(b.island));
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
      this.houseSpots.set(key(t), { tile: t, pos: o.position.clone(), ruinT: -1 });
    });
  }

  private makeUnit(u: Unit): UnitView {
    const fig = new Figure(u.kind);
    const root = fig.root;
    const ringMat = new THREE.MeshBasicMaterial({ color: u.side === 'ally' ? ALLY : '#c04a4a', transparent: true, opacity: u.hero ? 0.9 : 0.5 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(u.hero ? 0.4 : 0.3, u.hero ? 0.5 : 0.38, 16), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = u.side === 'ally';
    root.add(ring);
    this.scene.add(root);
    const v: UnitView = { unit: u, root, fig, ring, last: new THREE.Vector3(u.x, 0, u.z), gone: 0, y: groundAt(this.b!.island, u.x, u.z), speed: 0, running: false };
    root.position.set(u.x, v.y, u.z);
    if (u.rising > 0) fig.climb();
    return v;
  }

  /** Advance animations and sync everything to the simulation. */
  frame(dt: number, real = dt) {
    const b = this.b;
    if (!b) return;
    for (const e of b.events.splice(0)) this.onEvent(e);

    for (const u of b.units) {
      let v = this.units.get(u.id);
      if (!v) { v = this.makeUnit(u); this.units.set(u.id, v); }
      if (u.fallen) {
        v.fig.update(dt, false);
        v.gone += dt;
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
      const foe = u.foe && !u.foe.fallen ? u.foe : null;
      const fighting = !!foe && Math.hypot(foe.x - u.x, foe.z - u.z) < UNITS[u.kind].range + 1.2;
      v.fig.update(dt, v.running && u.rising <= 0, fighting);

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

    for (const p of this.bits) {
      p.life += dt;
      p.v.y -= 9 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < p.floor) { p.m.position.y = p.floor; p.v.set(p.v.x * 0.4, Math.abs(p.v.y) * 0.25, p.v.z * 0.4); p.spin.multiplyScalar(0.5); }
      p.m.rotation.x += p.spin.x * dt; p.m.rotation.z += p.spin.z * dt;
      p.m.scale.setScalar(p.size * Math.max(0.01, 1 - Math.max(0, p.life - p.max * 0.6) / (p.max * 0.4)));
      if (p.life >= p.max) this.scene.remove(p.m);
    }
    this.bits = this.bits.filter((p) => p.life < p.max);

    this.markerT -= real;
    this.marker.visible = this.markerT > 0;
    (this.marker.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.markerT);

    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, real * 8);
    const pitch = 0.6;
    const offset = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch)).multiplyScalar(40);
    this.camera.position.copy(this.focus).add(offset);
    if (this.shake > 0.002) { // a heavy blow jolts the camera, briefly
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-real * 16);
    }
    this.camera.lookAt(this.focus);
    this.renderer.render(this.scene, this.camera);
    this.fire(dt);
    this.drawTags();
  }

  /** Burning houses: smoke from three quarters health, flames from half, more of both the lower it gets; ruins smoulder. */
  private fire(dt: number) {
    const b = this.b!;
    for (const [k, spot] of this.houseSpots) {
      const hp = b.houses.get(k) ?? 0, r = hp / BATTLE.houseHp;
      if (spot.ruinT >= 0) spot.ruinT += dt;
      const smoke = spot.ruinT >= 0 ? Math.max(0, 6 - spot.ruinT * 0.4) : r < 0.75 ? (0.75 - r) * 16 : 0;
      const flame = spot.ruinT >= 0 ? Math.max(0, 10 - spot.ruinT * 2) : r < 0.5 ? (0.5 - r) * 80 + 6 : 0;
      for (let n = poisson(smoke * dt); n > 0; n--) this.flame(spot.pos, SMOKE[Math.floor(Math.random() * SMOKE.length)], 0.6, 1.6, 0.13, 1.4);
      for (let n = poisson(flame * dt); n > 0; n--) this.flame(spot.pos, FIRE[Math.floor(Math.random() * FIRE.length)], 0.9, 0.6, 0.24, -1);
    }
    for (const p of this.flames) {
      p.life += dt;
      p.m.position.addScaledVector(p.v, dt);
      p.v.x *= 1 - dt; p.v.z *= 1 - dt;
      const k = p.life / p.max;
      p.m.scale.setScalar(Math.max(0.01, p.size * (p.grow > 0 ? 1 + k * p.grow : 1 - k) * Math.min(1, (1 - k) * 4)));
      p.m.rotation.y += dt * 2;
      if (p.life >= p.max) this.scene.remove(p.m);
    }
    this.flames = this.flames.filter((p) => p.life < p.max);
  }

  private flame(at: THREE.Vector3, mat: THREE.Material, rise: number, life: number, size: number, grow: number) {
    const m = new THREE.Mesh(BLOB, mat);
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.55;
    m.position.set(at.x + Math.sin(a) * r, at.y + 0.5 + Math.random() * 0.7, at.z + Math.cos(a) * r);
    this.scene.add(m);
    this.flames.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.3, rise * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * 0.3),
      life: 0, max: life * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), grow });
  }

  /** Health bars: with numbers over hurt allies and standing houses, a thin red line over hurt enemies. Bars that would overlap are stacked upward. */
  private drawTags() {
    const b = this.b!;
    const r = this.canvas.getBoundingClientRect();
    const seen = new Set<string>();
    const placed: { id: string; t: { el: HTMLElement }; x: number; y: number; w: number; h: number }[] = [];
    const tag = (id: string, cls: string, x: number, y: number, z: number, hp: number, max: number) => {
      const p = new THREE.Vector3(x, y, z).project(this.camera);
      if (p.z > 1 || p.x < -1.2 || p.x > 1.2 || p.y < -1.2 || p.y > 1.2) return;
      seen.add(id);
      let t = this.tags.get(id);
      if (!t) {
        const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
        el.append(fill, text);
        this.overlay.append(el);
        t = { el, fill, text, shown: '' };
        this.tags.set(id, t);
      }
      const className = `hb ${cls}`;
      if (t.el.className !== className) t.el.className = className;
      const now = `${Math.ceil(hp)}/${max}`;
      if (now !== t.shown) {
        t.shown = now;
        const f = hp / max;
        t.fill.style.width = `${f * 100}%`;
        t.fill.style.background = cls === 'foe' ? '#ff5a4a' : cls.includes('house') ? (f > 0.5 ? '#e6b450' : f > 0.25 ? '#ef7a2a' : '#e03c22') : f > 0.5 ? '#5fd35f' : f > 0.25 ? '#e8c440' : '#e8503a';
        if (cls !== 'foe') t.text.textContent = now;
      }
      const w = cls === 'foe' ? 32 : cls.includes('house') ? 62 : cls.includes('hero') ? 56 : 46, h = cls === 'foe' ? 7 : cls.includes('house') ? 15 : 14;
      placed.push({ id, t, x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height, w, h });
    };
    for (const v of this.units.values()) {
      const u = v.unit;
      if (u.fallen || u.rising > 0 || u.hp >= u.maxHp) continue; // a full bar says nothing: hide it
      if (u.side === 'enemy') tag(`u${u.id}`, 'foe', u.x, v.y + (u.kind === 'general' ? 1.35 : 0.9), u.z, u.hp, Math.round(u.maxHp));
      else tag(`u${u.id}`, u.hero ? 'hero' : this.selected.has(u.id) ? 'sel' : '', u.x, v.y + (u.hero ? 1.15 : 0.95) + (UNITS[u.kind].mounted ? 0.6 : 0), u.z, u.hp, Math.round(u.maxHp));
    }
    for (const [k, spot] of this.houseSpots) {
      const hp = b.houses.get(k) ?? 0;
      if (hp > 0) tag(`h${k}`, 'house', spot.pos.x, spot.pos.y + 2.1, spot.pos.z, hp, BATTLE.houseHp);
    }
    // declutter: from the bottom of the screen up, lift each bar above any already placed bar it would cover
    // (rows are coarse and ties go by id, so two bars at about the same height don't trade places every frame)
    placed.sort((p, q) => Math.round(q.y / 10) - Math.round(p.y / 10) || (p.id < q.id ? -1 : 1));
    const done: typeof placed = [];
    for (const p of placed) {
      for (let moved = true, n = 0; moved && n < 12; n++) {
        moved = false;
        for (const q of done) {
          if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < (p.h + q.h) / 2) { p.y = q.y - (p.h + q.h) / 2 - 1; moved = true; }
        }
      }
      done.push(p);
      p.t.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    for (const [id, t] of this.tags) if (!seen.has(id)) { t.el.remove(); this.tags.delete(id); }
  }


  private onEvent(e: Battle['events'][number]) {
    const b = this.b!;
    const v = 'id' in e ? this.units.get(e.id) : undefined;
    switch (e.type) {
      case 'attack': v?.fig.attack(); break;
      case 'shoot': {
        v?.fig.play('shoot');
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
      case 'hit': {
        if (!v) break;
        const by = b.units.find((u) => u.id === e.by);
        const heavy = e.dmg >= BATTLE.heavyHit && !e.ranged;
        v.fig.hurt(heavy);
        const at = v.root.position.clone().setY(v.y + 0.45);
        const away = by ? new THREE.Vector3(v.unit.x - by.x, 0, v.unit.z - by.z).normalize() : new THREE.Vector3();
        if (by) at.addScaledVector(away, -0.15);
        this.burst(at, '#fff2b0', heavy ? 7 : 4, 2.2, away, 0.05, 0.3, v.y); // sparks
        if (heavy) {
          this.burst(v.root.position.clone().setY(v.y + 0.05), '#cdbf9a', 5, 1.2, away, 0.08, 0.5, v.y); // dust kicked up
          if (by && (by.hero || by.kind === 'general' || e.dmg >= 20)) this.shake = Math.max(this.shake, 0.12);
        }
        break;
      }
      case 'fall': {
        if (!v) break;
        const enemy = v.unit.side === 'enemy';
        v.fig.fall(enemy);
        const at = v.root.position.clone().setY(v.y + 0.4);
        if (enemy) this.burst(at, '#ede6d6', 10, 2.0, null, 0.09, 1.6, v.y); // the skeleton falls apart into bones
        else this.burst(at.setY(v.y + 0.05), '#cdbf9a', 6, 1.0, null, 0.08, 0.6, v.y);
        break;
      }
      case 'skill': {
        v?.fig.play(b.skills.get(e.id)?.skill === 'rally' ? 'cheer' : 'block');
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
          const spot = this.houseSpots.get(key(e.tile));
          if (spot) { spot.ruinT = 0; this.burst(spot.pos.clone().setY(spot.pos.y + 0.8), '#5a5550', 14, 2.2, null, 0.14, 1.4, spot.pos.y); }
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

  /** Little flying chips: sparks, dust, bones. Thrown outward (and along `dir` if given), they fall, bounce and shrink away. */
  private burst(at: THREE.Vector3, color: string, n: number, speed: number, dir: THREE.Vector3 | null, size: number, life: number, floor: number) {
    let mat = BIT_MATS.get(color);
    if (!mat) { mat = new THREE.MeshLambertMaterial({ color, emissive: color === '#fff2b0' ? '#ffb030' : '#000000' }); BIT_MATS.set(color, mat); }
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(BIT, mat);
      m.position.copy(at);
      const a = Math.random() * Math.PI * 2, up = 0.5 + Math.random();
      const v = new THREE.Vector3(Math.sin(a), up, Math.cos(a)).multiplyScalar(speed * (0.5 + Math.random() * 0.5));
      if (dir) v.addScaledVector(dir, speed * 0.8);
      this.scene.add(m);
      this.bits.push({ m, v, floor: floor + size / 2, life: 0, max: life * (0.7 + Math.random() * 0.6), size, spin: new THREE.Vector3(Math.random() * 12 - 6, 0, Math.random() * 12 - 6) });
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

/** One unit turning slowly on a pedestal, for the roster and the starting draw. Draws into its own canvas. */
export class Preview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private model: Figure | null = null;
  private kind: UnitKind | null = null;
  private turn = 0.6;

  constructor(readonly canvas: HTMLCanvasElement) {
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
    this.model = new Figure(kind);
    this.model.root.scale.setScalar(1.45);
    this.model.root.rotation.y = this.turn;
    this.scene.add(this.model.root);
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
    this.model.update(dt, false);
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

/** How far up a ramp a point is (-1 low edge .. 1 high edge), or null off ramps. */
function rampAt(island: Island, x: number, z: number) {
  const [wx, wz] = wobble(island, x, z);
  const t = island.tiles.get(key(fromWorld(wx, wz)));
  if (!t || t.ramp < 0) return null;
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  return ((wx - c.x) * d.x + (wz - c.z) * d.z) / 2;
}

/** Small things on open grass (tufts, flowers, pebbles, bushes) so the flat ground isn't bare. Fixed per island. */
function scatter(island: Island) {
  let seed = island.seed * 9301 + 49297;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blades = mergeGeometries([-0.5, 0, 0.5].map((a, i) =>
    new THREE.ConeGeometry(0.03, 0.15 - i * 0.02, 3).translate(0, 0.07, 0).rotateZ(a * 0.5).rotateY(i * 2.1)));
  const kinds = [
    { geo: blades, colors: ['#6fa83c', '#7db848', '#5e9634'], size: [0.7, 1.1], per: 5 },
    { geo: mergeGeometries([0, 1, 2].map((i) => new THREE.IcosahedronGeometry(0.05, 0).translate(Math.cos(i * 2.1) * 0.07, 0.05, Math.sin(i * 2.1) * 0.07))), colors: ['#f4f0e0', '#f2d04a', '#e88aa8', '#b8a0e8'], size: [0.8, 1.2], per: 1.5 },
    { geo: new THREE.DodecahedronGeometry(0.08, 0).scale(1, 0.6, 1), colors: ['#a8a196', '#8f887c', '#bdb6aa'], size: [0.7, 1.6], per: 0.8 },
    { geo: new THREE.IcosahedronGeometry(0.15, 0).scale(1, 0.7, 1).translate(0, 0.06, 0), colors: ['#5f9a38', '#4f8a30', '#6aa640'], size: [0.8, 1.3], per: 0.3 },
  ];
  const houses = island.houses.map((t) => toWorld(t));
  const meshes: THREE.InstancedMesh[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  for (const k of kinds) {
    const spots: [number, number, number][] = [];
    for (const t of island.tiles.values()) {
      if (t.coast || t.ramp >= 0) continue;
      const c = toWorld(t);
      for (let n = k.per + rand() - 0.5; n > 0; n--) {
        if (n < 1 && rand() > n) break;
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.9, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < BATTLE.houseRadius + 0.35)) continue;
        if (onCliff(island, x, z) || rampAt(island, x, z) !== null) continue;
        const y = groundAt(island, x, z);
        if (y < SEA_Y + 0.2) continue;
        spots.push([x, y, z]);
      }
    }
    const im = new THREE.InstancedMesh(k.geo, new THREE.MeshLambertMaterial({ flatShading: true }), spots.length);
    spots.forEach(([x, y, z], i) => {
      const s = k.size[0] + rand() * (k.size[1] - k.size[0]);
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, rand() * 6.3), new THREE.Vector3(s, s, s)));
      im.setColorAt(i, col.set(k.colors[Math.floor(rand() * k.colors.length)]));
    });
    im.receiveShadow = true;
    meshes.push(im);
  }
  return meshes;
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
    sand = new THREE.Color('#e2cf94'), dirt = new THREE.Color('#c9a36a'), dirtDark = new THREE.Color('#9c7a4a'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    c.copy(grass).lerp(grass2, 0.5 + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.6));
    c.lerp(high, Math.max(0, y / LEVEL) * 0.22); // higher ground a shade lighter, so levels read at a glance
    if (y < SEA_Y + 0.17) c.copy(sand);
    if (y < SEA_Y - 0.02) c.copy(sand).lerp(DEEP, Math.min(1, (SEA_Y - 0.02 - y) * 15));
    const ramp = rampAt(island, x, z);
    if (ramp !== null && y > SEA_Y + 0.17) { // a trodden dirt path with a step every so often, so ramps read at a glance
      const step = (((ramp + 1) * 1.6) % 1 + 1) % 1;
      c.copy(dirt).lerp(dirtDark, step < 0.4 ? 0.9 : 0.1 * Math.sin(x * 9 + z * 7));
    }
    if (onCliff(island, x, z)) c.copy(rock).lerp(rockDark, 0.5 + 0.5 * Math.sin(y * 40 + x * 2)); // layered rock face
    else { const steep = 1 - nrm.getY(i); if (steep > 0.25) c.lerp(rock, Math.min(0.6, (steep - 0.25) * 3)); }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

export const kindName = (k: UnitKind) => UNITS[k].name;
export { kindColor } from './figure.ts';

// small still pictures of each kind, for the tree screen; drawn once on a renderer of their own
let still: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
const stills = new Map<UnitKind, string>();
export function portrait(kind: UnitKind): string {
  const hit = stills.get(kind);
  if (hit) return hit;
  if (!still) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(128, 128);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#55606a', 2));
    const key = new THREE.DirectionalLight('#ffffff', 2);
    key.position.set(2, 4, 3);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    cam.position.set(0, 2.2, 5.6);
    cam.lookAt(0, 1.15, 0);
    still = { r, scene, cam };
  }
  const f = new Figure(kind);
  f.root.scale.setScalar(2.4);
  f.root.rotation.y = 0.5;
  f.update(0, false);
  still.scene.add(f.root);
  still.r.render(still.scene, still.cam);
  still.scene.remove(f.root);
  f.dispose();
  const url = still.r.domElement.toDataURL();
  stills.set(kind, url);
  return url;
}
const BIT = new THREE.BoxGeometry(1, 1, 1);
const BLOB = new THREE.IcosahedronGeometry(0.6, 0);
const FIRE = ['#ffd84a', '#ff9a2a', '#f05a1c'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
const SMOKE = ['#4a4644', '#6a6562', '#8a8582'].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
/** How many things happen this frame, for a rate of `mean` per frame on average. */
function poisson(mean: number) { let n = 0; for (let l = Math.exp(-mean), p = Math.random(); p > l; p *= Math.random()) n++; return n; }
const BIT_MATS = new Map<string, THREE.Material>();
