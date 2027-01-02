import { BOAT_LEN, DECK_PACE, landingDeck, deckPath } from './landingDeck.ts';
import { icon } from './icons.ts';
// Draws a battle with Three.js: island ground, units, grave mist. Reads the simulation, never changes it.
import { boltFor } from './boltQueue.ts';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TRAIT_FX, ISLE_MOVES, isIsleBoss, type WoundId, BATTLE, foeKinds, MASS, CLASH, STREET, THRONE, DIRECT_FIRE, CROSSBOW_SHOTS, GENERAL, bossKit, BOSS_SAY, BOSS_OWN, BOSS_EPITHET, GOAL, MODE, PERKS, RAID, REALMS, UNITS, type Realm, type UnitKind } from './data.ts';
import { Figure, setUnitModel } from './figure.ts';
import { coastFor } from './chapter4Enemies.ts';
import { convoyFor, type Chapter4Convoy } from './chapter4Convoy.ts';
import { streetFor, STREET_SCALE, type Chapter4Street } from './chapter4Street.ts';
import { throneFor } from './chapter4Throne.ts';
import { throneWorks, crownMesh, throneMist, type ThroneWorks } from './throneView.ts';
import { type Chapter4Coast } from './chapter4Coast.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Flora, swaying } from './flora.ts';
import { buildDecor, piece } from './decor.ts';
import { DIRS, TILE, fromWorld, key, neighbours, ring, rng, toWorld, type Hex } from './hex.ts';
import { BATTLE_MIN_ZOOM, WATER_LEVEL, continentalMist, linked, propAt, type Island, type Tile } from './island.ts';
import { SIG } from './signature.ts';
import { tileAt, plannedWay, wavePoints, silentWave, type General, CITADEL_SWAP, citadelWeaponBlend, hasSwordSwap, attackAnticipation, mountedCharging, type Battle, type Unit } from './battle.ts';
import { EQUIPMENT, equipmentArtId } from './equipment.ts';
/** 설정: 전투 중 머리 위 장비 표시 (on unless turned off). */
export const GEAR_TAG = { on: (() => { try { return localStorage.getItem('isles-gear-tag') !== '0'; } catch { return true; } })() };
import { deckAt, watchTop, siegeLadder, BLUR, INLAND_LEVEL, LEVEL, SEA_Y, SHORE, groundAt, levelAt, rayGround, shipSpot, wobble } from './ground.ts';
export { LEVEL, groundAt, shipSpot };

const MODELS = ['nature', 'flora', 'decor', 'build'] as const;
// Tripo coast models are preserved under public/models/units but paused. Use the original procedural figures consistently.
const UNIT_MODELS: UnitKind[] = [];
type ModelName = (typeof MODELS)[number];
export type Assets = Record<ModelName, GLTF>;
/** Models wanted only later in a run (4장's props, public/models/ch4.glb): fetched in the background once the game is open,
 *  so they cost the first load nothing. A battle drawn before one has come simply goes without it. */
export const lateModels: { walls?: GLTF; ram?: GLTF; ch4?: GLTF; city?: GLTF; throne?: GLTF; siege?: GLTF; bars?: GLTF; castle?: GLTF; palace?: GLTF; realms?: GLTF } = {};

export async function loadAssets(onProgress: (done: number, total: number) => void): Promise<Assets> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let done = 0;
  // Load only the four scene essentials before opening the game; soldier models can arrive while the map is shown.
  const total = MODELS.length;
  const entries = await Promise.all(MODELS.map(async (m) => {
    const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${m}.glb`);
    onProgress(++done, total);
    return [m, g] as const;
  }));
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/ch4.glb`).then((g) => { lateModels.ch4 = g; }, () => { /* the battles draw without them */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/city.glb`).then((g) => { lateModels.city = g; }, () => { /* the old town's own houses then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/throne.glb`).then((g) => { lateModels.throne = g; }, () => { /* the palace goes without */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/ram.glb`).then((g) => { lateModels.ram = g; }, () => { /* the siege set's ram then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/walls.glb`).then((g) => { lateModels.walls = g; }, () => { /* the siege set's walls then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/palace.glb`).then((g) => { lateModels.palace = g; }, () => { /* the palace from the hall set then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/castle.glb`).then((g) => { lateModels.castle = g; }, () => { /* the capital's gate in code then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/barricade.glb`).then((g) => { lateModels.bars = g; }, () => { /* the street's barricades from the town set then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/realms.glb`).then((g) => { lateModels.realms = g; }, () => { /* 1~3장 세력 소품: the shared trees and houses then */ });
  void loader.loadAsync(`${import.meta.env.BASE_URL}models/siege.glb`).then((g) => { lateModels.siege = g; }, () => { /* walls, gate, camp and palace stonework in code then */ });
  void Promise.all(UNIT_MODELS.map(async (k) => {
    try {
      const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/units/${k}.glb`);
      setUnitModel(k, g.scene);
    } catch { /* the procedural figure remains a usable fallback if a model cannot be fetched */ }
  }));
  return Object.fromEntries(entries) as Assets;
}

interface UnitView {
  unit: Unit;
  emerging?: boolean;
  unseen?: boolean; misty?: boolean; // 보스 입장: kept out of sight till its own entrance · coming out of the mist in it
  rope?: THREE.Mesh; landed?: boolean; // 해적단: the rope he swings in on, and whether his feet have touched sand
  deck?: { x: number; z: number; y: number }; // 상륙선: where it stood aboard, to go over the side from
  dashing?: boolean; // 순간 이동 (작살에 끌려옴, 장수의 돌진): drawn rushing across instead of popping up there
  wallAt?: number; // 거목 방벽: when the shield went down (the earth flies as it lands)
  leapAt?: number; leapLanding?: boolean; // 피의 도약: the leap whose chop has been played, and whether it was in the air last frame
  sx: number; sz: number; // where the figure is drawn: it eases after the unit, so a body jostled back and forth in a crowd does not shiver
  root: THREE.Object3D;
  fig: Figure;
  ring: THREE.Mesh;
  selRim: THREE.Mesh; // 선택 표시: 흰 코어 링 바깥의 어두운 테두리
  selMark: THREE.Mesh; // 선택 표시: 머리 위 ▼
  wasSel?: boolean; selAt?: number; // 선택 순간 맥동용
  last: THREE.Vector3;
  gone: number; // seconds since it fell
  deadY?: number; // where it came to lie, before it went into the ground
  y: number;
  groundSample?: { x: number; z: number; tile: Tile; height: number }; // static terrain, reused when standing still
  speed: number; // smoothed ground speed, so a shove doesn't flick the run animation on and off
  running: boolean;
  glide?: { vx: number; vz: number; x: number; z: number }; // the drawn figure's own speed, and where it was last drawn: it gathers way and loses it
  blow?: { x: number; z: number; force: number }; // which way the last blow sent it (world), and how hard, for how it falls
  fallV?: number; // falling speed, when it went over an edge
  drop?: { t: number; yaw: number; up: number }; // 굴러떨어짐: time since it went over, the way it faces (its back to the fall), how far it has got up
  body?: Body; // thrown by the killing blow: flies, bounces, rolls to a stop, lies a while, then goes
  sea?: { vel: THREE.Vector3; wet: boolean }; // shoved off the shore: an arc out over the water, a splash, then under
}

const ALLY = new THREE.Color('#4f8fe6');
const CLASH_GAP = 0.09; // seconds between two clash thumps
const GOLD = new THREE.Color('#ffcf4a');
const LEGION = new THREE.Color('#9fc4ff'); // 4장 대회전: the coalition's fighters, ours but not under command
/** World height of one terrain level. Tile meshes are one unit tall; we squash them so hills don't hide the fight. */
// The look: a small island of tall pale rock standing in a still, hazy sea, soft muted colours, figures in strong colour.

const HAZE = new THREE.Color('#b7c4c0');
const DESERT_HAZE=new THREE.Color('#c5b499'); // sky, distance and the sea's far reaches
const FIG = 1.4; // figures drawn larger than life, so they read with the whole island in view
const SELECTED = new THREE.Color('#ffd45c');
const SEL_CORE = new THREE.Color('#ffffff'); // 선택 링 흰 코어: 금색(용병·목표)과 겹치지 않게 명암으로 읽힌다
const SEL_RIM = new THREE.Color('#14161a'); // 선택 링 어두운 테두리
const DANGER_RING = new THREE.Color('#ff8a2a'); // 위험 병사
/** 히트스톱 (seconds): a crushing blow, a body sent flying this far; and the least gap between two holds. */
/** A thrown body: gravity, how much of a bounce comes back, how fast rolling dies away on the ground; when it falls apart, sinks and goes (seconds at rest). */
const BODY = { g: 14, bounce: 0.35, roll: 3.2, slide: 5, crumbleAt: 1.2, sinkAt: 3.5, goneAt: 5, sinkDepth: 0.45 };
interface Body { pos: THREE.Vector3; vel: THREE.Vector3; ang: THREE.Vector3; rest: number; homer: boolean; crumbled: boolean; corners: THREE.Vector3[] }
// Keep the impact readable without repeatedly freezing the whole battle.
/** How the drawn figure follows the unit: how closely, how far its speeding up and slowing down leans it, and the most it leans. */
const GLIDE = { w: 21, lean: 0.009, most: 0.13 };
/** The dead fall to bones; men fall as men. */
const BONES = new Set<UnitKind>(foeKinds('dead'));
const HITSTOP = { heavy: 0.025, kill: 0.045, homer: 0.065, killFly: 1.2, gap: 0.65 };

const BIG_BARS = matchMedia('(min-width:1100px) and (min-height:650px) and (pointer:fine)');

const BOSS_BANNERS = new Set<UnitKind>(['general', 'jarl', 'sandLord', 'ironMarshal', 'whiteCaptain', 'lionCommander', 'wolfKhan', 'varkan', 'roque']);

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera();
  private units = new Map<number, UnitView>();
  private flora: Flora | null = null;
  /** 북방: each landing's longship, out of sight until its first band sails in (t: seconds into sailing in, or -1). */
  /** 4장 상륙: one boat per 부대, beached below the landing; playLanding() sails them in from the open sea first. */
  private fleet: { g: THREE.Group; crew: number[]; x: number; z: number; bow: number; from: number; sail: number; leave: number; oars?: Oar[]; seats?: THREE.Vector3[]; exit?: { mid: THREE.Vector3; inside: THREE.Vector3; out: THREE.Vector3; rail: number } }[] = [];
  private coastSignal?: { model: THREE.Object3D; down: boolean };
  private wake: Wake | null = null; // 4장 상륙: the foam the boats cut and leave behind them
  private fleetT = -1; private fleetSail = 7; // seconds since the landing began (-1: not sailing); how long a boat takes in
  private waterTex: THREE.CanvasTexture | null = null; // 4장: the sea's ripples, drifting
  private creekTex: THREE.Texture | null = null; // 호송 골짜기의 개울: its ripples run downstream
  private glintTex: THREE.CanvasTexture | null = null; // …and the finer glints over them, the other way
  private seaTime = { value: 0 };
  private march: { t: number; hold: number; cam: number; end: number; units: Map<number, { at: number; walk: number; x: number; z: number }>; zoom: number; from: { x: number; z: number }; home: { x: number; z: number }; done: () => void } | null = null; // 능선 대회전 진입
  private intro: { t: number; sail: number; units: Map<number, { at: number; walk: number; x: number; z: number; boat: number; seat: number; start: number; deck: number }>; end: number; zoom: number; done: () => void } | null = null;
  private dist = 40; private distTarget = 40;
  private prizes: { lid: THREE.Object3D; open: boolean; t: number; cage: boolean; folk?: THREE.Object3D }[] = []; // 포로 구출의 철창 문·보물 약탈의 상자 뚜껑, by grave
  private crewAt = new Map<number, number>(); private crewN: number[] = []; // 상륙선: each man's place on his boat's deck
  private ships: { g: THREE.Group; x: number; z: number; dx: number; dz: number; hx: number; hz: number; gx: number; gz: number; S: number; t: number; sail: number }[] = [];
  private seals: { fill: THREE.Mesh; rim: THREE.Mesh; done: boolean }[] = []; // 무덤 봉인: a gold disc fills each grave as it is shut
  private ground: THREE.Object3D | null = null;
  private readonly sun: THREE.DirectionalLight;
  private fog = new THREE.Group();
  private fogTarget = 0;
  private bolts: { shellOwner?: Unit; mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; arc: number; dur: number; shooterId: number; targetId: number; finisherCandidate?: boolean; finisher?: boolean; pending?: number; carries?: boolean; held?: Battle['events'][number][] }[] = [];
  private bits: { m: THREE.Mesh; v: THREE.Vector3; floor: number; life: number; max: number; size: number; spin: THREE.Vector3 }[] = [];
  /** 도끼 부대: the pieces of a broken shield, thrown off, come to lie flat, then gone into the ground as the dead are (BODY). */
  private shards: { m: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; half: number; t: number; rest: boolean; k: number; from: THREE.Quaternion; flat: THREE.Quaternion }[] = [];
  private trails: { mesh: THREE.Mesh; life: number; max: number }[] = [];
  /** Set by main: the battle sound bus, or null when there is none yet or the sound is off. */
  audioOut: () => { ctx: AudioContext; out: AudioNode } | null = () => null;
  /** Set by main: a pirate takes the rope from the mast. */
  onRopeSwing: () => void = () => {};
  private dusts: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; max: number; floor: number }[] = [];
  private dustPool: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>[] = [];
  private bitPool: THREE.Mesh[] = [];
  private takeDust(color: string, opacity: number) {
    const mesh = this.dustPool.pop() ?? new THREE.Mesh(DUST_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    mesh.material.color.set(color); mesh.material.opacity = opacity;
    mesh.rotation.set(0, 0, 0);
    return mesh;
  }
  private releaseDust(mesh: THREE.Mesh) {
    this.scene.remove(mesh);
    if (this.dustPool.length < 80) this.dustPool.push(mesh as THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>);
    else (mesh.material as THREE.Material).dispose();
  }
  private releaseBit(mesh: THREE.Mesh) {
    this.scene.remove(mesh);
    if (this.bitPool.length < 256) this.bitPool.push(mesh);
  }
  private dustClock = 0;
  private dustCursor = 0;
  private shake = 0;
  /** 0.244 겹침: only the drawing — two standing men closer than their bodies are drawn a little apart (the battle's own places are untouched). */
  private spreadBodies() {
    const vs = [...this.units.values()].filter((v) => v.root.visible && !v.unit.fallen && !v.drop && !v.fig.down);
    if (vs.length < 2) return;
    const R2 = 0.62, cell = new Map<number, typeof vs>();
    for (const v of vs) { const k = Math.floor(v.root.position.x / R2) * 4096 + Math.floor(v.root.position.z / R2); const l = cell.get(k); if (l) l.push(v); else cell.set(k, [v]); }
    for (const a of vs) {
      const ax = Math.floor(a.root.position.x / R2), az = Math.floor(a.root.position.z / R2);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cell.get((ax + i) * 4096 + az + j) ?? []) {
        if (o.unit.id <= a.unit.id) continue;
        const dx = o.root.position.x - a.root.position.x, dz = o.root.position.z - a.root.position.z, d = Math.hypot(dx, dz);
        if (d >= R2 || d < 1e-4) continue;
        const push = Math.min(0.12, (R2 - d) / 2), nx = dx / d, nz = dz / d;
        a.root.position.x -= nx * push; a.root.position.z -= nz * push;
        o.root.position.x += nx * push; o.root.position.z += nz * push;
      }
    }
  }
  private siege: { doors: THREE.Object3D[]; rubble: THREE.Object3D; gate: { x: number; z: number; y: number } | null } | null = null; // 4장 공성: the curtain wall's gate (its doors, the wreck once broken)
  private rams = new Map<number, THREE.Group>(); // 4장 공성: the coalition's rams, by id
  private campBanners: THREE.Group[] = []; // 능선 대회전: the banner over each of the Crown's small camps, taken down when it falls
  private clashAt = -1; // when the last clash thump started (audio clock)
  private chargeCalled = -9; // when a charge was last called out
  private stop = 0; // 히트스톱: the fight holds still this long after a crushing blow
  private stopCool = 0;
  private finisher: { t: number; fromFocus: THREE.Vector3; toFocus: THREE.Vector3; byId: number; targetId: number; ranged: boolean; fromZoom: number; toZoom: number; el: HTMLDivElement } | null = null;
  private fans: { mesh: THREE.Mesh; u: Battle['units'][number]; t: number; at?: boolean }[] = []; // the general's swing, marked on the ground while the axe goes up
  // health bars drawn as page elements over the canvas: crisp text at any zoom (allies; enemies get a thin line)
  private huts: THREE.Group[] = []; // 오두막, by b.huts index
  private barricades: THREE.Group[] = []; // 시가전: each barricade's timber, hidden once it falls
  private tour: { t: number; end: number; stops: { x: number; z: number; zoom: number; at: number }[]; zoom: number; said: boolean; done: () => void } | null = null; // 왕궁 결전: the camera's way through the palace
  private throneW: ThroneWorks | null = null; // 왕궁 결전: the palace's moving parts
  private throneFx: { beams: THREE.Mesh[]; drops: Map<number, { t: number; g: THREE.Group }>; crown: { g: THREE.Group; t: number; dx: number; dz: number; x: number; z: number; y0: number } | null; dark: boolean; doorsDown: boolean } = { beams: [], drops: new Map(), crown: null, dark: false, doorsDown: false };
  private districtFlags: { ours: THREE.Object3D; theirs: THREE.Object3D }[] = []; // 시가전: each district's banner, blue once the army holds it, red while the Crown does
  private cart: THREE.Group | null = null; // 호송: the supply cart, rolled along with b.shrine
  private cartRing: THREE.Mesh | null = null; // ...and the ground it must be stood within to roll
  private fires: { flames: THREE.Mesh[]; light: THREE.PointLight; x: number; y: number; z: number }[] = []; // 모닥불 진지
  private streetRings: { rim: THREE.Mesh; fill: THREE.Mesh; kind: 'district' | 'prison'; i: number }[] = []; // 시가전: where to stand, on the ground (blue ours, orange the Crown's; it fills as it is taken)
  private flagRing: { fill: THREE.Mesh; rim: THREE.Mesh } | null = null; // 진지 돌파: a gold disc fills as the banner is taken
  private called = new Map<string, number>(); // 상성 callouts: when each unit last had each word
  private clock = 0;
  private tags = new Map<string, { el: HTMLElement; fill: HTMLElement; text: HTMLElement; shown: string; ly?: number; lift?: number }>(); // ly, lift: where the bar stood last frame and how far it was lifted (bars in a crowd keep their order and glide)
  private pops: { el: HTMLElement; v: UnitView; t: number; life?: number; hi?: number }[] = []; // skill and healing popups (life, hi: a boss's call, held longer and higher)
  /** 보스 패턴의 바닥 표시: rings, lanes and dust, faded in over the warning, held, then faded out. follow: kept under a unit. */
  private marks: { mesh: THREE.Mesh; t: number; warn: number; life: number; peak: number; follow?: Unit; by?: Unit }[] = []; // by: the boss whose move it is (its marks go with it)
  private casting?: Unit; // the boss whose move is being drawn
  /** 기절 별: three little stars round the head of each one stunned for long enough to read (not the blink of a 경직). */
  private stars = (() => {
    const shape = new THREE.Shape(); // a five-pointed star, flat, always facing up a little
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.11, a = (i / 10) * Math.PI * 2; i ? shape.lineTo(Math.sin(a) * r, Math.cos(a) * r) : shape.moveTo(Math.sin(a) * r, Math.cos(a) * r); }
    const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#ffe066', side: THREE.DoubleSide, depthTest: false, transparent: true }), 96);
    m.renderOrder = 20; m.frustumCulled = false; m.count = 0;
    return m;
  })();
  /** 도발: a red mark over the head of one held to a 도발 (it must strike that one); 둔화: a cold blue ring round the feet of one slowed. */
  private taunts = (() => {
    const bar = new THREE.Shape(); bar.moveTo(-0.045, 0.06); bar.lineTo(0.045, 0.06); bar.lineTo(0.03, 0.3); bar.lineTo(-0.03, 0.3); bar.lineTo(-0.045, 0.06);
    const dot = new THREE.Shape(); dot.moveTo(-0.04, -0.04); dot.lineTo(0.04, -0.04); dot.lineTo(0.04, 0.03); dot.lineTo(-0.04, 0.03); dot.lineTo(-0.04, -0.04);
    const m = new THREE.InstancedMesh(new THREE.ShapeGeometry([bar, dot]), new THREE.MeshBasicMaterial({ color: '#ff3b2a', side: THREE.DoubleSide, depthTest: false, transparent: true }), 64);
    m.renderOrder = 20; m.frustumCulled = false; m.count = 0;
    return m;
  })();
  private slows = (() => {
    const chev = (y: number) => { const c = new THREE.Shape(); c.moveTo(-0.13, y + 0.1); c.lineTo(0, y); c.lineTo(0.13, y + 0.1); c.lineTo(0.13, y + 0.04); c.lineTo(0, y - 0.06); c.lineTo(-0.13, y + 0.04); c.lineTo(-0.13, y + 0.1); return c; };
    const m = new THREE.InstancedMesh(new THREE.ShapeGeometry([chev(0.1), chev(-0.02)]), new THREE.MeshBasicMaterial({ color: '#7cc8ff', side: THREE.DoubleSide, depthTest: false, transparent: true }), 64);
    m.renderOrder = 20; m.frustumCulled = false; m.count = 0;
    return m;
  })();
  private stunned = new Set<number>(); // shown stars: from a stun of at least half a second till it wears off
  private dazed = new Map<number, number>(); // 회전베기 뒤 비틀거림: until when (clock)
  /** 보스 입장: the fight holds still while the boss walks in under the camera, makes its move and is named. */
  showBoss = false; // set by main for a real fight (not the title's)
  private entry: { id: number; t: number; sx: number; sz: number; fromFocus: THREE.Vector3; fromZoom: number; toZoom: number; el: HTMLDivElement; struck: boolean } | null = null;
  private veiled: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; // 보스 입장: the men about the boss, seen through while it is shown
  private shownBoss = false;
  get showing() { return !!this.entry; }
  /** 보스 입장, skipped (Esc): straight to where it ends, the camera back on the fight. */
  skipShow() {
    const sh = this.entry; if (!sh) return;
    sh.el.remove(); this.entry = null; this.unveil();
    this.focus.copy(sh.fromFocus); this.camera.zoom = sh.fromZoom; this.camera.updateProjectionMatrix();
  }
  private marker: THREE.Mesh;
  private markerT = 0;
  private terrainAid = false;
  private terrainLines: THREE.LineSegments | null = null;
  private routeLines: THREE.LineSegments | null = null;
  private routeTime = 0;
  private clearAidLine(line: THREE.LineSegments | null) {
    if (!line) return;
    this.scene.remove(line);
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
  }
  setTerrainAid(on: boolean) {
    this.terrainAid = on;
    if (this.terrainLines) this.terrainLines.visible = on;
    else if (on && this.b) this.buildTerrainAid(this.b.island);
  }
  /** Draw only actual height boundaries: ochre means blocked, pale green means walkable. */
  private buildTerrainAid(isl: Island) {
    this.clearAidLine(this.terrainLines);
    const pos: number[] = [], colors: number[] = [];
    for (const a of isl.tiles.values()) for (const dir of DIRS.slice(0,3)) {
      const b = isl.tiles.get(key({ q:a.q+dir.q,r:a.r+dir.r }));
      if (!b || a.h === b.h || a.watch || b.watch) continue; // (망루: its own legs and ladder show it)
      const open = linked(a,b), c = new THREE.Color(open ? '#c4e7a0' : '#ffb45e');
      const low = a.h < b.h ? a : b, high = low === a ? b : a;
      const l = toWorld(low), h = toWorld(high), dx = (h.x-l.x)/(2*TILE), dz = (h.z-l.z)/(2*TILE);
      // Place a line slightly onto the upper terrace so it reads from above.
      const x = (l.x+h.x)/2+dx*.24, z = (l.z+h.z)/2+dz*.24;
      const span = TILE/Math.sqrt(3)*.88;
      for (let i=0;i<6;i++) {
        for (const k of [i,i+1]) {
          const d = (k/6*2-1)*span, px=x-dz*d,pz=z+dx*d;
          pos.push(px,groundAt(isl,px,pz)+.09,pz); colors.push(c.r,c.g,c.b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    this.terrainLines = new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.9,depthWrite:false,toneMapped:false}));
    this.terrainLines.visible = this.terrainAid;
    this.scene.add(this.terrainLines);
  }
  /** A representative selected soldier's terrain path to its assigned post.
   * Calculated once per order; dynamic obstacle avoidance may change the walk. */
  clearOrderPath() { this.clearAidLine(this.routeLines); this.routeLines=null; this.routeTime=0; }
  showOrderPath() {
    this.clearOrderPath();
    const b=this.b;
    if (!b) return;
    const members=b.units.filter(u=>this.selected.has(u.id)&&u.side==='ally'&&!u.fallen&&u.post&&u.march);
    if (!members.length) return;
    const mx=members.reduce((v,u)=>v+u.x,0)/members.length,mz=members.reduce((v,u)=>v+u.z,0)/members.length;
    const u=members.reduce((a,c)=>Math.hypot(c.x-mx,c.z-mz)<Math.hypot(a.x-mx,a.z-mz)?c:a), post=u.post!;
    if (!b.island.tiles.get(key(fromWorld(post.x,post.z)))) return;
    const points=plannedWay(b,u,post), pos:number[]=[]; // the same way the unit will walk: straight where it can
    for(let i=1;i<points.length;i++){
      const a=points[i-1],c=points[i],n=Math.max(1,Math.ceil(Math.hypot(c.x-a.x,c.z-a.z)/.28));
      for(let j=0;j<n;j++)for(const k of [j,j+1]){
        const x=a.x+(c.x-a.x)*k/n,z=a.z+(c.z-a.z)*k/n;
        pos.push(x,groundAt(b.island,x,z)+.13,z);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    this.routeLines=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#ffe7a5',transparent:true,opacity:.95,depthWrite:false,toneMapped:false}));
    this.scene.add(this.routeLines); this.routeTime=3;
  }
  private markerOn: Unit | null = null;
  private aiming = false;
  private world = new THREE.Group();
  private b: Battle | null = null;
  private yaw = Math.PI / 4;
  /** The camera's heading now (전장 미리보기 turns its map to match). */
  get heading() { return this.yaw; }
  private yawTarget = Math.PI / 4;
  readonly focus = new THREE.Vector3();
  readonly selected = new Set<number>(); // ally unit ids

  constructor(private canvas: HTMLCanvasElement, private assets: Assets, private overlay: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.localClippingEnabled = true; // for the island's reflection
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene.fog = new THREE.Fog(HAZE, 36, 72);
    this.scene.background = HAZE;
    this.scene.add(new THREE.HemisphereLight('#fff6ea', '#a49cb4', 2.2)); // a strong soft sky; shade turns a little violet
    const sun = this.sun = new THREE.DirectionalLight('#ffe9d2', 1.1);
    sun.position.set(-12, 24, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 80 });
    sun.shadow.bias = -0.0005;
    sun.shadow.radius = 6;
    this.scene.add(sun, this.world, this.fog);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 24), new THREE.MeshBasicMaterial({ color: SELECTED, transparent: true, depthTest: false }));
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.camera.near = -100;
    this.camera.far = 200;
    this.camera.zoom = 1;
  }

  /** 그림자: on 고품질 every part of a soldier casts one; otherwise only its biggest part (body), since each small part
   *  (an arm, a bowstring, a spearhead) is one more draw in the shadow pass for a shadow too small to see. */
  private fullUnitShadows = true;
  private shadeUnit(v: UnitView) {
    let big: THREE.Mesh | null = null, most = -1;
    const parts: THREE.Mesh[] = [];
    v.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || o === v.ring) return; if (m.userData.shade === undefined) m.userData.shade = m.castShadow; if (!m.userData.shade) return; parts.push(m); const n = m.geometry.attributes.position?.count ?? 0; if (n > most) { most = n; big = m; } });
    for (const m of parts) m.castShadow = this.fullUnitShadows || m === big;
  }
  private readonly sunAim = { ray: new THREE.Raycaster(), ground: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit: new THREE.Vector3(), c: new THREE.Vector3(), r: 0 };
  /** The sun's shadow covers what the camera sees and no more: its box is laid round the ground in view (a margin for
   *  what stands just outside and throws its shadow in), so a big field (시가전's town) does not draw the shadows of
   *  houses nobody sees, and its far end is not left without shadows. The box moves in whole shadow texels, so panning
   *  does not make the edges crawl. */
  private fitSun() {
    const a = this.sunAim, sun = this.sun, cam = sun.shadow.camera;
    this.camera.updateMatrixWorld();
    a.c.set(0, 0, 0); let n = 0;
    const pts: THREE.Vector3[] = [];
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
      a.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
      if (a.ray.ray.intersectPlane(a.ground, a.hit)) { pts.push(a.hit.clone()); a.c.add(a.hit); n++; }
    }
    if (!n) return;
    a.c.divideScalar(n);
    const reach = Math.max(...pts.map((p) => p.distanceTo(a.c)));
    const r = Math.min(40, Math.max(10, Math.ceil((reach + 4) / 2) * 2)); // in steps of 2, so the box keeps its size while panning
    if (r !== a.r) { a.r = r; Object.assign(cam, { left: -r, right: r, top: r, bottom: -r }); cam.updateProjectionMatrix(); }
    // snap the centre to the shadow map's texels, measured across the light
    const texel = (2 * r) / sun.shadow.mapSize.x;
    const back = new THREE.Vector3(-12, 24, 10).normalize(), side = new THREE.Vector3().crossVectors(back, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, back);
    const u = Math.round(a.c.dot(side) / texel) * texel, v = Math.round(a.c.dot(up) / texel) * texel, w = a.c.dot(back);
    const at = side.multiplyScalar(u).add(up.multiplyScalar(v)).add(back.clone().multiplyScalar(w));
    sun.target.position.copy(at); sun.target.updateMatrixWorld();
    sun.position.copy(at).add(new THREE.Vector3(-12, 24, 10));
  }
  /** Only explicit graphics settings change the render buffer or shadows; the tactical grid never changes. */
  setQuality(pixelCap: number, shadowSize: number, fullShadows = pixelCap >= 2) {
    if (fullShadows !== this.fullUnitShadows) { this.fullUnitShadows = fullShadows; for (const v of this.units.values()) this.shadeUnit(v); }
    const ratio = Math.min(devicePixelRatio, pixelCap);
    if (this.renderer.getPixelRatio() !== ratio) {
      this.renderer.setPixelRatio(ratio); this.resize();
    }
    if (this.sun.shadow.mapSize.x !== shadowSize) {
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      this.sun.shadow.needsUpdate = true;
    }
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    const span = 12; // world units visible across the shorter side at zoom 1
    const a = w / h;
    Object.assign(this.camera, a > 1 ? { left: -span * a, right: span * a, top: span, bottom: -span } : { left: -span, right: span, top: span / a, bottom: -span / a });
    const s = this.shift * (this.camera.right - this.camera.left); // the picture slides right, out from under a menu
    this.camera.left -= s; this.camera.right -= s;
    this.camera.updateProjectionMatrix();
  }
  private shift = 0;
  /** Slide the picture right by this share of the screen's width (0: centred), e.g. to keep the title's battle clear of its menu. */
  setShift(f: number) { this.shift = f; this.resize(); }

  rotate(dir: 1 | -1) { this.yawTarget += (dir * Math.PI) / 2; }
  /** Turn the camera smoothly by an angle (the title screen's slow drift). */
  orbit(da: number) { this.yaw += da; this.yawTarget += da; }
  /** 4장's authored fields: the drawn ground ends in a square, so the camera never shows past it. */
  /** Half the drawn ground, less a margin for raised ground (terrain(): 96 across, the ridge's 124). */
  private groundEdge() { return longField(this.b?.island) ? 74 : 46; } // the camera's reach; the ground drawn runs well past it, since on the high ground at the near edge the view sees further down than on the flat (the sea showed in the corner)
  private walled() { return !!(this.b?.island.coastAssault || longField(this.b?.island)); }
  /** How far the picture reaches from its centre over the ground, along world x and z, at a zoom (the camera turned as it is). */
  private reachAt(zoom: number) {
    const across = Math.max(Math.abs(this.camera.left), Math.abs(this.camera.right)) / zoom, deep = Math.max(Math.abs(this.camera.top), Math.abs(this.camera.bottom)) / Math.sin(0.6) / zoom;
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw));
    return { x: across * c + deep * s, z: across * s + deep * c };
  }
  /** The box the picture must stay inside: the drawn ground's square, or 왕궁 결전's palace walls (nothing outside is ever seen there). */
  private walledBox() { const e = this.groundEdge(); return this.b?.island.throne ? { x0: -38, x1: 38, z0: -57, z1: 53.5 } : { x0: -e, x1: e, z0: -e, z1: e }; }
  private minZoom() { if (this.walled()) { const r = this.reachAt(1), w = this.walledBox(); return Math.max(this.b?.island.throne ? 0 : this.b?.island.street ? STREET_MIN_ZOOM : 0.40, r.x / ((w.x1 - w.x0) / 2), r.z / ((w.z1 - w.z0) / 2)); } return BATTLE_MIN_ZOOM; }
  /** Keep the focus where the picture stays on the drawn ground. */
  private keepOnGround() {
    if (!this.walled() || this.intro || this.march || this.tour) return;
    if (this.camera.zoom < this.minZoom()) { this.camera.zoom = this.minZoom(); this.camera.updateProjectionMatrix(); } // the window grown or the view turned: still nothing past the walls
    const r = this.reachAt(this.camera.zoom), w = this.walledBox();
    const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, lx = Math.max(0, (w.x1 - w.x0) / 2 - r.x), lz = Math.max(0, (w.z1 - w.z0) / 2 - r.z);
    const hall = !!this.b?.island.throne; // 왕궁 결전: as far as the throne itself, which the walls' own limit kept in the screen's corner
    const x0 = Math.min(cx - lx, hall ? -12 : Infinity), x1 = Math.max(cx + lx, hall ? 12 : -Infinity), z0 = Math.min(cz - lz, hall ? -46 : Infinity), z1 = cz + lz;
    for (const p of [this.focus, this.glideTo]) if (p) { p.x = THREE.MathUtils.clamp(p.x, x0, x1); p.z = THREE.MathUtils.clamp(p.z, z0, z1); }
  }
  zoom(f: number) { this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * f, this.minZoom(), 5); this.camera.updateProjectionMatrix(); }

  private glideTo: THREE.Vector3 | null = null;
  private sigView: SigView | null = null; // 세력 고유 전투 (0.246.0): its stones, carts, ship and circles
  private boarders: Boarder[] = []; // 0.245.3 훈련 부두: refugees who walk down the jetty onto the ship once the hold starts
  private boardAt = -1;
  /** 훈련 부두: the 승선 countdown has begun at this battle time; the refugees start down the jetty. */
  boardStart(t: number) { this.boardAt = t; }
  private panic: PanicMan[] = []; // 훈련 성문: townsfolk soldiers running every way, for show (never in the battle)
  /** Bring the camera smoothly over a spot on the field (a squad called up twice). A drag takes over at once. */
  /** 상륙선 (0.244.6): where a man stands on his boat's deck, in the world, and the way the bow faces; null past its room. */
  private deckSpot(u: Unit, ship: number, sh: { g: THREE.Group }) {
    let i = this.crewAt.get(u.id);
    if (i === undefined) { i = this.crewN[ship] ?? 0; this.crewN[ship] = i + 1; this.crewAt.set(u.id, i); }
    const slot = DECK[i];
    if (!slot) return null;
    sh.g.updateMatrixWorld();
    const p = new THREE.Vector3(slot[0], 0.2, slot[1]).applyMatrix4(sh.g.matrixWorld);
    return { x: p.x, y: p.y, z: p.z, face: sh.g.rotation.y + Math.PI };
  }
  lookAt(x: number, z: number) { this.glideTo = this.walled() ? new THREE.Vector3(x, 0, z).clampLength(0, this.groundEdge()) : this.inField(new THREE.Vector3(x, 0, z)); }
  /** How far the camera's centre may go: over any tile of the island, to its very edge (not a fixed 14 from the middle, which kept a fight at the misty rim off centre when zoomed in). */
  private fieldBox: { x0: number; x1: number; z0: number; z1: number } | null = null;
  private inField(v: THREE.Vector3) {
    if (!this.fieldBox && this.b) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const t of this.b.island.tiles.values()) { const w = toWorld(t); x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); z0 = Math.min(z0, w.z); z1 = Math.max(z1, w.z); }
      if (x0 < x1) this.fieldBox = { x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 };
    }
    const f = this.fieldBox;
    if (!f) return v.clampLength(0, 14);
    v.x = THREE.MathUtils.clamp(v.x, Math.min(f.x0, -14), Math.max(f.x1, 14)); v.z = THREE.MathUtils.clamp(v.z, Math.min(f.z0, -14), Math.max(f.z1, 14));
    return v;
  }
  /** Move the camera focus by a screen drag in pixels. */
  pan(dx: number, dy: number) {
    const perPx = (this.camera.right - this.camera.left) / this.camera.zoom / this.canvas.clientWidth;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.glideTo = null;
    this.focus.addScaledVector(right, -dx * perPx).addScaledVector(fwd, (dy * perPx) / Math.sin(0.6));
    if (this.walled()) this.keepOnGround(); else this.inField(this.focus);
  }

  show(b: Battle) {
    this.b = b; this.fieldBox = null;
    this.warmed = false;
    // 4장's fields run from the bottom left of the screen to the top right: the landing north from the beach, the ridge along its line
    if (b.island.coastAssault || b.island.escape) this.yaw = this.yawTarget = Math.PI / 4;
    else if (b.clash?.dir || b.island.axis) { const d = (b.clash?.dir ?? b.island.axis)!; this.yaw = this.yawTarget = Math.atan2(-(d.x + d.z), d.x - d.z); }
    if (this.intro) { const done = this.intro.done; this.intro = null; done(); } // a new field: the old landing is over
    if (this.march) { const done = this.march.done; this.march = null; done(); }
    if (this.tour) { const done = this.tour.done; this.tour = null; done(); }
    this.fleet = []; this.coastSignal = undefined; this.wake = null; this.fleetT = -1; this.waterTex = this.glintTex = this.creekTex = null; this.dist = this.distTarget = 40;
    const haze=b.realm==='south'?DESERT_HAZE:HAZE;
    this.scene.background=haze;
    if(this.scene.fog instanceof THREE.Fog)this.scene.fog.color.copy(haze);
    this.clearAidLine(this.terrainLines); this.terrainLines=null;
    this.clearAidLine(this.routeLines); this.routeLines=null; this.routeTime=0;
    this.disposeWorld();
    this.clearFog();
    this.fogTarget = 0;
    for (const v of this.units.values()) {
      this.scene.remove(v.root);
      v.fig.dispose();
      v.ring.geometry.dispose();
      (v.ring.material as THREE.Material).dispose();
    }
    this.clearFans();
    this.entry?.el.remove(); this.entry = null; this.shownBoss = false; this.unveil();
    this.units.clear();
    this.selected.clear();
    this.shake = 0;
    this.chargeCalled = -9;
    this.stop = 0;
    this.stopCool = 0;
    this.finisher?.el.remove();
    this.finisher = null;
    this.markerT = 0;
    this.markerOn = null;
    this.marker.visible = false;
    this.aiming = false;
    for (const p of this.pops) p.el.remove();
    this.pops = [];
    for (const p of this.bits) this.releaseBit(p.m);
    this.bits = [];
    for (const p of this.shards) this.scene.remove(p.m);
    this.shards = [];
    // Projectiles live in the scene (not the battle world): remove and dispose them on every battle reset.
    for (const bolt of this.bolts) {
      this.scene.remove(bolt.mesh);
      bolt.mesh.geometry.dispose();
      const materials = Array.isArray(bolt.mesh.material) ? bolt.mesh.material : [bolt.mesh.material];
      for (const material of materials) material.dispose();
    }
    this.bolts = [];
    for (const p of this.trails) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); }
    this.trails = [];
    for (const p of this.dusts) this.releaseDust(p.mesh);
    this.dusts = [];
    this.dustClock = 0;
    this.dustCursor = 0;
    this.overlay.replaceChildren();
    this.markerNote = null; this.notePos = null; this.cueEdge = null; this.cueBar = null; // their boxes went with the overlay: made anew when next needed (the countdown bar too: kept, it stayed off the page after the first battle)
    this.called.clear();
    this.tags.clear();
    this.ground = null;
    // Begin every battle at the army's actual spawn point, with a modest 50% zoom-in.
    const camp = toWorld(b.island.camp);
    this.focus.set(camp.x, 0, camp.z);
    this.camera.zoom = Math.max(1.5, this.minZoom());
    this.camera.updateProjectionMatrix();
    this.buildIsland(b);
    if (this.terrainAid) this.buildTerrainAid(b.island);
  }

  /** Dispose per-battle world resources without touching geometry/materials owned by loaded GLTF assets. */
  private entryMist: THREE.Texture | null = null;
  private disposeWorld() {
    this.entryMist?.dispose(); this.entryMist = null;
    const sharedGeometry = new Set<THREE.BufferGeometry>();
    const sharedMaterials = new Set<THREE.Material>();
    for (const asset of [...Object.values(this.assets), ...Object.values(lateModels)]) {
      asset.scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        sharedGeometry.add(mesh.geometry);
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) sharedMaterials.add(material);
      });
    }

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const instanced: THREE.InstancedMesh[] = [];
    this.world.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!sharedGeometry.has(mesh.geometry)) geometries.add(mesh.geometry);
      const ownMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of ownMaterials) if (!sharedMaterials.has(material)) materials.add(material);
      if (mesh instanceof THREE.InstancedMesh) instanced.push(mesh);
    });
    this.world.clear();
    for (const mesh of instanced) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.ground = null;
    this.flora = null;
    this.huts = [];
    this.seals = [];
    this.cart = null;
    this.cartRing = null;
    this.flagRing = null; this.streetRings = [];
    this.fires = [];
    this.throneW = null; this.throneFx = { beams: [], drops: new Map(), crown: null, dark: false, doorsDown: false };
  }

  /** 왕궁 결전, each frame: the doors down, the chandeliers falling, the shield's beams, the braziers gone dark, the crown rolling. */
  private throneFrame(b: Battle, real: number) {
    const th = b.throne!, w = this.throneW!, fx = this.throneFx, floor = groundAt(b.island, 0, -12);
    if (th.doors.broken && !fx.doorsDown) {
      fx.doorsDown = true; w.doors.visible = false; w.broken.visible = true;
      this.shake = Math.max(this.shake, 0.55);
      this.burst(new THREE.Vector3(th.doors.x, floor + 1, th.doors.z), '#bfb5a2', 40, 4, null, 0.14, 1.2, floor);
    }
    th.chandeliers.forEach((ch, i) => {
      const g = w.chandeliers[i];
      if (ch.warnUntil !== undefined && !ch.fallen) { g.rotation.z = Math.sin(this.clock * 18) * 0.06; g.rotation.x = Math.cos(this.clock * 15) * 0.05; } // it sways, about to give
      if (ch.fallen && g.visible && !fx.drops.has(i)) fx.drops.set(i, { t: 0, g });
    });
    for (const [i, d] of fx.drops) {
      if (d.t < 0) continue;
      d.t += real;
      const y = floor + w.hang - 0.5 * 22 * d.t * d.t;
      if (y > floor + 0.2) { d.g.position.y = y; continue; }
      d.t = -1; d.g.visible = false; w.fallen[i].visible = true;
      const p = th.chandeliers[i];
      this.shake = Math.max(this.shake, 0.4);
      this.burst(new THREE.Vector3(p.x, floor + 0.3, p.z), '#cbbfa6', 28, 3.4, null, 0.12, 1, floor);
      this.burst(new THREE.Vector3(p.x, floor + 0.4, p.z), '#ffcf6a', 10, 2.2, null, 0.05, 0.5, floor); // its candles
    }
    // the shield: a purple beam from each priest's altar to the king, broken as each priest falls
    const king = b.units.find((u) => u.id === th.king);
    w.altars.forEach((a, n) => {
      const on = th.shield && !!th.priests[n]?.alive && !!king && !king.fallen;
      let m = fx.beams[n];
      if (on && !m) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8a3aff', transparent: true, opacity: 0.7, depthWrite: false })); m.userData.noMirror = true; this.world.add(m); fx.beams[n] = m; }
      if (!m) return;
      m.visible = on;
      if (!on || !king) return;
      const kv = this.units.get(king.id)?.root.position, to = kv ? kv.clone().setY(kv.y + 1.6) : new THREE.Vector3(king.x, groundAt(b.island, king.x, king.z) + 1.6, king.z), pv = this.units.get(th.priests[n].id)?.root.position, from = pv ? pv.clone().setY(pv.y + 1) : new THREE.Vector3(a.x, a.y + 0.3, a.z); // out of the priest himself
      m.position.copy(from); m.lookAt(to); m.scale.set(1, 1, from.distanceTo(to));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.2 * Math.sin(this.clock * 9 + n);
    });
    // 최후의 왕좌: every brazier in the hall burns black while the shield stands
    if (th.shield !== fx.dark) {
      fx.dark = th.shield;
      for (const f of this.fires) {
        f.flames.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.set(fx.dark ? (i ? '#5a2a8a' : '#8a5ac0') : (i ? '#ff8a2a' : '#ffd36a')));
        f.light.color.set(fx.dark ? '#7a4ad0' : '#ff9a4a');
      }
    }
    // the king down: his crown falls from his head and rolls away across the floor
    if (king?.fallen && !fx.crown) {
      const g = crownMesh(), a = Math.random() * Math.PI * 2, y0 = groundAt(b.island, king.x, king.z);
      g.position.set(king.x, y0 + 2.2, king.z); g.userData.noMirror = true; this.world.add(g);
      fx.crown = { g, t: 0, dx: Math.cos(a), dz: Math.sin(a), x: king.x, z: king.z, y0 };
    }
    if (fx.crown) {
      const c = fx.crown, k = Math.min(real, 0.05) * (this.finisher ? 0.45 : 1);
      c.t += k;
      const g = c.g, t = c.t;
      if (t < 0.5) { g.position.y = c.y0 + 2.2 - (2.2 - 0.24) * (t / 0.5) ** 2; g.rotation.x = t * 3; } // it drops
      else if (t < 2.4) { // it rolls on its rim, slowing
        const s = (t - 0.5) / 1.9, d = 2.2 * (1 - (1 - s) ** 2), gy = groundAt(b.island, c.x + c.dx * d, c.z + c.dz * d);
        g.position.set(c.x + c.dx * d, gy + 0.24, c.z + c.dz * d);
        g.rotation.set(0, Math.atan2(c.dx, c.dz), 0); g.rotateZ(Math.PI / 2 * Math.min(1, s * 4)); g.rotateY(d * 4.2);
      } else if (t < 3) { const s = (t - 2.4) / 0.6; g.rotation.set(0, Math.atan2(c.dx, c.dz), 0); g.rotateZ(Math.PI / 2 * (1 - s) + 0.12 * s); g.position.y = groundAt(b.island, g.position.x, g.position.z) + 0.24 - 0.12 * s; } // and topples over
    }
  }
  /** A brazier's flame with its warm light (as a bonfire's). */
  private addFlame(x: number, y: number, z: number) {
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(FLAME_GEO, new THREE.MeshBasicMaterial({ color: i ? '#ff8a2a' : '#ffd36a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      const a = i * 2.1, r = i ? 0.1 : 0;
      m.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r); m.scale.setScalar(0.7);
      m.userData.noMirror = true; this.world.add(m); flames.push(m);
    }
    const light = new THREE.PointLight('#ff9a4a', 1.6, 7, 1.6); light.position.set(x, y + 0.6, z); light.userData.noMirror = true; this.world.add(light);
    this.fires.push({ flames, light, x, y, z });
  }
  /** Fog meshes share one geometry per wave but own their materials. */
  private clearFog() {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.fog.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const ownMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of ownMaterials) materials.add(material);
    });
    this.fog.clear();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.fog.userData.level = 0;
  }

  private clearFans() {
    for (const fan of this.fans) {
      this.scene.remove(fan.mesh);
      fan.mesh.geometry.dispose();
      const materials = Array.isArray(fan.mesh.material) ? fan.mesh.material : [fan.mesh.material];
      for (const material of materials) material.dispose();
    }
    this.fans = [];
    for (const m of this.marks) { this.scene.remove(m.mesh); m.mesh.geometry.dispose(); (m.mesh.material as THREE.Material).dispose(); }
    this.marks = [];
    this.dazed.clear();
  }
  /** A boss's warning on the ground: faded in over `warn` seconds, held till `life`, then gone. */
  private mark(geo: THREE.BufferGeometry, x: number, z: number, warn: number, life: number, color = '#e0322a', peak = 0.6, follow?: Unit, facing = 0) {
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    mesh.renderOrder = 5;
    mesh.rotation.y = facing;
    mesh.position.set(x, groundAt(this.b!.island, x, z) + 0.08, z);
    this.scene.add(mesh);
    this.marks.push({ mesh, t: 0, warn, life: Math.max(warn, life), peak, follow, by: this.casting });
  }
  private ringAt(r: number) { return new THREE.RingGeometry(r * 0.72, r, 36).rotateX(-Math.PI / 2); }
  /** A lane from where it stands out along its facing: `w` wide, `len` long. */
  private laneGeo(w: number, len: number) { return new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2).translate(0, 0, len / 2); }
  /** 보스 입장 띠: one per boss; any other boss gets the common one. */
  private startShow(u: Unit) {
    this.shownBoss = true;
    const v = this.units.get(u.id)!;
    const el = document.createElement('div');
    el.className = 'boss-title';
    el.style.backgroundImage = `url("${import.meta.env.BASE_URL}assets/ui/boss/${BOSS_BANNERS.has(u.kind) ? u.kind : 'common'}.webp")`;
    const ep = document.createElement('small'); ep.textContent = BOSS_EPITHET[u.kind] ?? '';
    const nm = document.createElement('b'); nm.textContent = UNITS[u.kind].name;
    el.append(ep, nm);
    el.style.opacity = '0';
    this.overlay.append(el);
    // a few steps behind where it stands, short of the water, a wall or a cliff edge it could not have walked up
    const b = this.b!, here = tileAt(b, u.x, u.z);
    // it walks toward the camera, a little aslant (3/4 front), never away from it: its face is what is seen. Of the slants
    // that face the camera, the one with the longest clear walk; the view itself is not turned.
    const ok = (dir: number, d: number) => { for (let s = 0.4; s <= d; s += 0.4) { const t = tileAt(b, u.x - Math.sin(dir) * s, u.z - Math.cos(dir) * s); if (!t || t.wall || t.tree || (here && t.h !== here.h)) return false; } return true; };
    let dir = this.yaw - 0.45, back = 0;
    const fresh = v.unseen || b.t < 0.5; // one already standing in sight is shown where it stands: never set back to walk in again
    v.misty = v.unseen; v.unseen = false; v.root.visible = true;
    if (v.misty) v.fig.fadeOut(1, true);
    if (fresh) for (const a of [-0.45, 0.45, -0.2, 0.2, -0.75, 0.75, 0]) {
      let d = 3.2; while (d > 0.6 && !ok(this.yaw + a, d)) d -= 0.4;
      if (d > back + 0.01) { back = d; dir = this.yaw + a; }
      if (back >= 3.2) break;
    }
    const sx = u.x - Math.sin(dir) * back, sz = u.z - Math.cos(dir) * back;
    this.entry = { id: u.id, t: 0, sx, sz, fromFocus: this.focus.clone(), fromZoom: this.camera.zoom, toZoom: Math.min(4.6, Math.max(3, this.camera.zoom * 2.2)), el, struck: false };
    v.sx = sx; v.sz = sz;
    // everyone close about it is seen through, so its own guard does not hide it
    for (const o of this.units.values()) {
      if (o === v || !o.root.visible || Math.hypot(o.unit.x - u.x, o.unit.z - u.z) > 3.5) continue;
      o.root.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        this.veiled.push([m, m.material]);
        const see = (x: THREE.Material) => { const c = x.clone(); c.transparent = true; c.opacity = 0.25; c.depthWrite = false; return c; };
        m.material = Array.isArray(m.material) ? m.material.map(see) : see(m.material);
      });
    }
  }
  private unveil() {
    for (const [m, was] of this.veiled) { const now = m.material; (Array.isArray(now) ? now : [now]).forEach((x) => x.dispose()); m.material = was; }
    this.veiled = [];
  }
  /** 보스 입장의 흐름: in (0.7s) · walks in (to 2.15s) · its move · its name (2.3~4.4s) · back to the fight (to 5s). */
  private showFrame(real: number) {
    const sh = this.entry!, b = this.b!, u = b.units.find((x) => x.id === sh.id), v = u && this.units.get(u.id);
    sh.t += real;
    if (!u || !v || u.fallen) { sh.el.remove(); this.entry = null; this.unveil(); return; }
    const smooth = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1);
    const inK = smooth(sh.t / 0.7), outK = smooth((sh.t - 4.4) / 0.6);
    const aim = new THREE.Vector3(v.root.position.x, v.y + 1.7, v.root.position.z); // a little over its head: the boss sits low in the frame, under its name
    this.focus.copy(sh.fromFocus).lerp(aim, inK).lerp(sh.fromFocus, outK);
    this.camera.zoom = THREE.MathUtils.lerp(THREE.MathUtils.lerp(sh.fromZoom, sh.toZoom, inK), sh.fromZoom, outK);
    this.camera.updateProjectionMatrix();
    if (!sh.struck && sh.t >= 2.15) { // its own move: the swing in the air, the war cry, the horse up
      sh.struck = true;
      const move: Partial<Record<UnitKind, Parameters<Figure['play']>[0]>> = { varkan: 'sweep', roque: 'heavySpin', general: 'sweep', jarl: 'heavySpin', ironMarshal: 'chop', crownKing: 'chop', whiteCaptain: 'deepStab', sandLord: 'cheer', lionCommander: 'cheer', wolfKhan: 'cheer' };
      v.fig.play(move[u.kind] ?? 'cheer');
      this.shake = Math.max(this.shake, 0.3);
      this.burst(v.root.position.clone().setY(v.y + 0.1), '#cdbf9a', 18, 2.6, null, 0.1, 0.8, v.y);
    }
    sh.el.style.opacity = String(Math.min(smooth((sh.t - 2.3) / 0.35), 1 - smooth((sh.t - 4.0) / 0.4)));
    sh.el.style.transform = `translateX(-50%) scale(${1.08 - 0.08 * smooth((sh.t - 2.3) / 0.35)})`;
    if (sh.t >= 4.6 && this.veiled.length) this.unveil();
    if (sh.t >= 5) { sh.el.remove(); this.entry = null; this.focus.copy(sh.fromFocus); this.camera.zoom = sh.fromZoom; this.camera.updateProjectionMatrix(); }
  }
  private shoutText(v: UnitView, say?: string) {
    if (!say) return;
    for (const p of this.pops.filter((p) => p.v === v && p.hi)) { p.el.remove(); p.t = 99; }
    const el = document.createElement('div');
    el.className = 'boss-shout';
    el.textContent = say;
    this.overlay.append(el);
    this.pops.push({ el, v, t: 0, life: 2.1, hi: (UNITS[v.unit.kind].mounted ? 3.1 : 2.6) });
  }
  /** 보스의 외침: the move's name over its head, big, as it starts it. */
  private shout(v: UnitView, move: string) {
    this.shoutText(v, BOSS_SAY[v.unit.kind]?.[move]);
  }

  private buildIsland(b: Battle) {
    const at = (x: number, y: number, z: number, rotY = 0, s = 1, sy = s) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, sy, s));
    { // trees and rocks from the sculpted set: each tile's kind by its field and realm, fixed by the tile
      const cold = b.realm === 'north', field = b.island.field;
      const TREES = cold || b.realm==='white' ? ['treeFir', 'treeFir', 'treeFir', 'treePine'] : b.realm === 'wolf' ? ['treeBirch', 'treeBirch', 'treePair', 'treeBirch'] : field === 'pass' ? ['treePine', 'treePine', 'treeRound', 'treeOak']
        : field === 'forest' ? ['treeOak', 'treeRound', 'treePine', 'treeBirch', 'treePair', 'treeOak'] : ['treeRound', 'treeRound', 'treeOak', 'treeBirch', 'treePair'];
      const ROCKS = b.realm === 'wolf' ? ['rockBoulder', 'rockCluster', 'rockBoulder', 'rockStanding', 'rockCluster'] : cold ? ['rockSnow', 'rockSnow', 'rockBoulder', 'rockCluster', 'rockStanding'] : ['rockMoss', 'rockBoulder', 'rockCluster', 'rockStanding', 'rockBoulder'];
      const ROCK_H: Record<string, number> = { rockStanding: 0.9, rockCluster: 0.5 };
      const puts: { name: string; x: number; y: number; z: number; rot: number; h: number }[] = [];
      const rocks: typeof puts = [];
      for (const t of b.island.tiles.values()) {
        const hash = Math.abs((t.q * 73856093) ^ (t.r * 19349663) ^ (b.island.seed * 83492791)), u = (hash % 1000) / 1000;
        const p = propAt(t), y = groundAt(b.island, p.x, p.z);
        if (t.tree) {
          const name = TREES[hash % TREES.length];
          puts.push({ name, x: p.x, y, z: p.z, rot: u * Math.PI * 2, h: (name === 'treePair' ? 1.7 : 1.55) * (field === 'forest' ? 1.12 : 1) * (0.88 + 0.26 * ((hash >> 10) % 100) / 100) });
        }
        if (t.rock) { const name = ROCKS[hash % ROCKS.length]; rocks.push({ name, x: p.x, y, z: p.z, rot: u * Math.PI * 2, h: (ROCK_H[name] ?? 0.62) * (0.85 + 0.3 * u) }); }
      }
      const rm = lateModels.realms;
      if (rm && (b.realm === 'south' || b.realm === 'west' || b.realm === 'north' || b.realm === 'white' || b.realm === 'wolf' || b.realm === 'dead' || b.realm === 'bandits')) { // 1~3장 세력 소품 (0.244.5): the same spots, the realm's own look
        const own: typeof puts = [];
        if (b.realm === 'south') for (let i = puts.length - 1; i >= 0; i--) { // 붉은 모래: palms and cactus where the trees were
          const p = puts[i], k = Math.round(p.rot * 1000) % 5, name = ['palmTall', 'palmPair', 'cactus', 'palmTall', 'cactus'][k];
          own.push({ ...p, name, h: name === 'cactus' ? 1.05 * p.h / 1.55 : 1.95 * p.h / 1.55 }); puts.splice(i, 1);
        }
        if (b.realm === 'dead' || b.realm === 'bandits') for (let i = puts.length - 1; i >= 0; i--) { // 망자: bare twisted trees among the living; 도적단: a crow tree here and there
          const p = puts[i], k = Math.round(p.rot * 1000) % 6;
          if (b.realm === 'dead' && k < 2) { own.push({ ...p, name: k ? 'deadTree' : 'deadTree2', h: p.h * 0.95 }); puts.splice(i, 1); }
          if (b.realm === 'bandits' && k === 0) { own.push({ ...p, name: 'crowTree', h: p.h }); puts.splice(i, 1); }
        }
        for (let i = rocks.length - 1; i >= 0; i--) { // 붉은 모래: red sandstone; 잿빛 철왕국: now and then an iron-spiked barrier
          const p = rocks[i], k = Math.round(p.rot * 1000) % 5;
          if (b.realm === 'south' && p.name === 'rockMoss') p.name = 'rockBoulder'; // no moss in the sand
          if (b.realm === 'south' && k < 2) { own.push({ ...p, name: 'rockRed', h: 0.75 * p.h / 0.62 }); rocks.splice(i, 1); }
          if (b.realm === 'west' && k === 0) { own.push({ ...p, name: 'ironStakes', h: 0.6 }); rocks.splice(i, 1); }
          if (b.realm === 'north' && k === 0) { own.push({ ...p, name: 'runeStone', h: 0.95 }); rocks.splice(i, 1); } // 북방: a carved rune stone
          if (b.realm === 'white' && k === 0) { own.push({ ...p, name: 'crossShrine', h: 1.15 }); rocks.splice(i, 1); } // 백십자: a wayside cross
          if (b.realm === 'wolf' && k === 0) { own.push({ ...p, name: 'cairn', h: 1.2 }); rocks.splice(i, 1); } // 푸른늑대: an ovoo of stones
          if (b.realm === 'dead' && k === 0) { own.push({ ...p, name: 'ruinWall', h: 0.95 }); rocks.splice(i, 1); } // 망자: a fallen chapel wall
          if (b.realm === 'bandits' && k === 0) { own.push({ ...p, name: 'stumpAxe', h: 0.5 }); rocks.splice(i, 1); } // 도적단: a chopping stump
        }
        for (const m of swaying(rm, own, { palmTall: 0.1, palmPair: 0.1, deadTree: 0.03, deadTree2: 0.03, crowTree: 0.03 }, true)) this.world.add(m);
      }
      for (const m of swaying(this.assets.nature, puts, { treeBirch: 0.22, treeOak: 0.14, treeRound: 0.16, treePair: 0.16, treePine: 0.12, treeFir: 0.1 }, true)) this.world.add(m);
      for (const m of swaying(this.assets.nature, rocks, {}, true)) this.world.add(m);
    }
    const land = terrain(b.island, b.realm);
    this.ground = b.island.continental ? chunkTerrain(land) : land;
    const cold = b.realm === 'north';
    this.world.add(this.ground, mudPools(b.island), fieldWorks(b.island), ...buildings(b.island, this.assets.build, b.realm));
    { // 식물: where nothing else stands, off the cliffs and slopes and clear of the trees
      const isl = b.island;
      const spot = (x: number, z: number) => {
        // clear of cliff edges all round, so nothing hangs out over a drop
        for (const [ox, oz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (onCliff(isl, x + ox, z + oz) || rampAt(isl, x + ox, z + oz) !== null || !isl.tiles.has(key(fromWorld(x + ox, z + oz)))) return null;
        const t = isl.tiles.get(key(fromWorld(x, z)));
        if (!t || t.wall || t.rampart) return null;
        if (t.hall || t.stair || t.carpet || (isl.throne && (t.h ?? 0) > 0)) return null; // 왕궁: no weeds or loose stones on the hall's floor, the stairs or the terrace
        if (t.tree) { const p = propAt(t); if (Math.hypot(p.x - x, p.z - z) < 0.45) return null; }
        const y = groundAt(isl, x, z);
        return y < SEA_Y + 0.2 ? null : y;
      };
      this.flora = new Flora(this.assets.flora, isl, cold, spot, b.realm === 'south');
      this.world.add(this.flora.group);
      { // a few scatters of loose stones about the island
        let seed = isl.seed * 6151 + 17;
        const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const tiles = [...isl.tiles.values()].filter((t) => !t.wall && !t.mud);
        const stones: { name: string; x: number; y: number; z: number; rot: number; h: number }[] = [];
        for (let n = Math.round(tiles.length * 0.05); n > 0 && tiles.length; n--) {
          const t = tiles[Math.floor(rand() * tiles.length)], c = toWorld(t), a = rand() * Math.PI * 2, r = rand() * TILE * 0.9;
          const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = spot(x, z);
          if (y !== null) stones.push({ name: 'pebbles', x, y, z, rot: rand() * Math.PI * 2, h: 0.16 + rand() * 0.08 });
        }
        for (const m of swaying(this.assets.nature, stones, {}, false)) this.world.add(m);
      }
      // 지형물과 장식: walls, logs, the watchtower, a graveyard or a raiders' camp, the leavings of old fights
      this.world.add(buildDecor(this.assets.decor, this.assets.build, b, lateModels.realms, (x, z) => {
        if (onCliff(isl, x, z) || rampAt(isl, x, z) !== null) return null;
        const t = isl.tiles.get(key(fromWorld(x, z)));
        if (!t || t.wall || (t.tree && Math.hypot(propAt(t).x - x, propAt(t).z - z) < 0.6)) return null;
        if (t.hall || t.stair || t.carpet || (isl.throne && (t.h ?? 0) > 0)) return null; // 왕궁: nothing strewn indoors
        const y = groundAt(isl, x, z);
        return y < SEA_Y + 0.2 ? null : y;
      }, (x, z) => groundAt(isl, x, z)));
    }
    this.fires = (b.features ?? []).filter((f) => f.kind === 'bonfire').map((f) => { // decorative campfire: animated flames and warm light only
      const y = groundAt(b.island, f.x, f.z), flames: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(FLAME_GEO, new THREE.MeshBasicMaterial({ color: i ? '#ff8a2a' : '#ffd36a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
        const a = i * 2.1, r = i ? 0.13 : 0;
        m.position.set(f.x + Math.cos(a) * r, y + 0.12, f.z + Math.sin(a) * r);
        m.userData.noMirror = true;
        this.world.add(m); flames.push(m);
      }
      const light = new THREE.PointLight('#ff9a4a', 2.2, 8, 1.6);
      light.position.set(f.x, y + 0.8, f.z);
      light.userData.noMirror = true;
      this.world.add(light);
      return { flames, light, x: f.x, y, z: f.z };
    });
    if (b.shrine && b.cart) {
      this.cart = cart(b.island, b.shrine, this.assets.build); this.world.add(this.cart);
      if (b.island.convoy) { // 공성 자재 호위: the train behind the lead wagon, the ram's frame and then the ladders (the last lost first)
        const ram = ramModel(lateModels.siege); ram.scale.setScalar(0.62); ram.position.set(0, 0, -2.3); this.cart.add(ram);
        const ladders = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#7a5634' }), dark = new THREE.MeshLambertMaterial({ color: '#4a3220' });
        const bed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 1.9), dark); bed.position.y = 0.36; ladders.add(bed);
        for (const x of [-0.5, 0.5]) for (const z of [-0.65, 0.65]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.24, z); ladders.add(w); }
        for (const [y, x] of [[0.5, -0.18], [0.5, 0.18], [0.62, 0]]) {
          for (const side of [-0.17, 0.17]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.6), wood); rail.position.set(x + side, y, 0); ladders.add(rail); }
          for (let k = -4; k <= 4; k++) { const rung = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.04), wood); rung.position.set(x, y, k * 0.3); ladders.add(rung); }
        }
        ladders.position.z = -4.6; ladders.traverse((o) => { o.castShadow = true; }); this.cart.add(ladders);
        this.cart.userData.train = [ram, ladders];
        const convoy = convoyFor(b);
        if (lateModels.ch4 && convoy) {
          this.world.add(bakeStatic(gatherSolids(b, () => convoyDecor(b.island, convoy.map, b.units, lateModels.ch4!))));
          const creek = creekMesh(b.island, convoy.map.creek); this.world.add(creek.group); this.creekTex = creek.tex;
        }
      }
      this.cartRing = new THREE.Mesh(new THREE.RingGeometry(MODE.cartNear - 0.07, MODE.cartNear, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.45, depthWrite: false }));
      this.cartRing.userData.noMirror = true;
      this.world.add(this.cartRing);
      const way = b.cart.path.map((p) => new THREE.Vector3(p.x, groundAt(b.island, p.x, p.z) + .09, p.z));
      if (way.length > 1) {
        const road = new THREE.Line(new THREE.BufferGeometry().setFromPoints(way), new THREE.LineDashedMaterial({ color: '#ffe5a0', dashSize: .45, gapSize: .25, transparent: true, opacity: .85, depthWrite: false }));
        road.computeLineDistances(); road.userData.noMirror = true; this.world.add(road);
      }
      const goal = b.cart.path.at(-1);
      if (goal) {
        const y = groundAt(b.island, goal.x, goal.z);
        const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1.04, 40).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color: '#ffd66b', transparent: true, opacity: .85, depthWrite: false }));
        ring.position.set(goal.x, y + .07, goal.z); ring.userData.noMirror = true; this.world.add(ring);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.2,8), new THREE.MeshBasicMaterial({ color: '#d0af64' }));
        pole.position.set(goal.x,y+1.1,goal.z); this.world.add(pole);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(.85,.48), new THREE.MeshBasicMaterial({ color: '#ffd66b', side: THREE.DoubleSide }));
        flag.position.set(goal.x+.42,y+1.95,goal.z); this.world.add(flag);
      }
    }
    else if (b.shrine) this.world.add(chapel(b.island, b.shrine, this.assets.build));
    for (const o of b.props ?? []) if (o.kind !== 'post') this.world.add(fortProp(b.island, o, this.assets.build)); // 진지 돌파's camp, a held chapel's palisade
    if (b.flag) {
      const f = b.flag, y = groundAt(b.island, f.x, f.z) + 0.04;
      this.world.add(banner(b.island, f, b.realm));
      const rim = new THREE.Mesh(new THREE.RingGeometry(MODE.flagReach - 0.08, MODE.flagReach, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, depthWrite: false }));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(MODE.flagReach - 0.08, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.35, depthWrite: false }));
      rim.position.set(f.x, y, f.z); fill.position.set(f.x, y + 0.005, f.z); fill.scale.setScalar(0.001);
      if (b.island.coastAssault) rim.visible = fill.visible = false; // 해안: won by the 수비대장's fall, nothing to stand on
      rim.userData.noMirror = fill.userData.noMirror = true;
      this.world.add(rim, fill);
      this.flagRing = { rim, fill };
    }
    if (b.street) {
      const ring = (x: number, z: number, r: number, kind: 'district' | 'prison', i: number) => {
        const y = groundAt(b.island, x, z) + 0.05;
        const rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb747, transparent: true, opacity: 0.8, depthWrite: false }));
        const fill = new THREE.Mesh(new THREE.CircleGeometry(r - 0.12, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x69b8ff, transparent: true, opacity: 0.3, depthWrite: false }));
        rim.position.set(x, y, z); fill.position.set(x, y + 0.005, z); fill.scale.setScalar(0.001);
        rim.userData.noMirror = fill.userData.noMirror = true; rim.renderOrder = fill.renderOrder = 2;
        this.world.add(rim, fill); this.streetRings.push({ rim, fill, kind, i });
      };
      b.street.districts.forEach((d, i) => { if (i > 0) ring(d.x, d.z, STREET.flagR, 'district', i); });
      b.street.prisons.forEach((p, i) => ring(p.x, p.z, 1.8, 'prison', i));
    }
    this.huts = (b.huts ?? []).map((h) => { const g = hut(b.island, h, this.assets.build, b.realm); this.world.add(g); return g; });
    this.seals = (b.seals ?? []).map((_, i) => {
      const g = toWorld(b.island.graves[i]), y = groundAt(b.island, g.x, g.z) + 0.04;
      const rim = new THREE.Mesh(new THREE.RingGeometry(GOAL.sealReach - 0.08, GOAL.sealReach, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, depthWrite: false }));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(GOAL.sealReach - 0.08, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.35, depthWrite: false }));
      rim.position.set(g.x, y, g.z); fill.position.set(g.x, y + 0.005, g.z); fill.scale.setScalar(0.001);
      rim.userData.noMirror = fill.userData.noMirror = true;
      this.world.add(rim, fill);
      return { rim, fill, done: false };
    });
    this.ships = []; this.crewAt.clear(); this.crewN = [];
    this.panic = b.island.escape === 'gate' ? panicCrowd(b.island, this.world) : [];
    this.boarders = b.island.escape === 'harbor' ? harborCrowd(b.island, this.world) : []; this.boardAt = -1;
    this.prizes = [];
    if (b.island.escape) this.world.add(escapeScenery(b.island));
    this.sigView = b.sig ? buildSig(b, this.world) : null;
    if (b.goal === 'seal' && (b.realm === 'bandits' || b.realm === 'pirates')) for (const t of b.island.graves) { // what the seal is here: a cage of villagers, a pirates' chest
      const g = toWorld(t), home = toWorld(b.island.camp), p = b.realm === 'bandits' ? prisonCage(b.island, g) : treasureChest(b.island, g);
      p.g.rotation.y = Math.atan2(home.x - g.x, home.z - g.z);
      this.world.add(p.g); this.prizes.push({ lid: p.lid, open: false, t: 0, cage: b.realm === 'bandits', folk: p.folk });
    }
    if (b.island.continental) {
      // Soft banks of ground mist hide the outer entry ranks, while the battlefield remains dry land.
      if (b.mode !== 'breach' && b.realm !== 'white' && b.realm !== 'lion' && !b.island.coastAssault && !b.island.convoy && !b.island.street && !b.island.throne) { // 3장: 백십자 and 황금사자 march in in plain sight; the steppe comes out of its own dust
        const canvas = document.createElement('canvas'); canvas.width=canvas.height=128;
        const ctx=canvas.getContext('2d');
        if (ctx) {
          const g=ctx.createRadialGradient(64,64,5,64,64,64);
          const dust=b.realm==='south'?'210,183,142':b.realm==='wolf'?'190,168,124':'184,194,177';
          g.addColorStop(0,'rgba('+dust+',0.94)'); g.addColorStop(.44,'rgba('+dust+',0.65)'); g.addColorStop(1,'rgba('+dust+',0)');
          ctx.fillStyle=g; ctx.fillRect(0,0,128,128);
          this.entryMist=new THREE.CanvasTexture(canvas); this.entryMist.colorSpace=THREE.SRGBColorSpace;
          const home=toWorld(b.island.camp);
          for (const t of b.island.graves) {
            const p=toWorld(t), dx=p.x-home.x, dz=p.z-home.z, len=Math.hypot(dx,dz)||1;
            for (const [back, side] of [[0.3,0],[2,3],[3,-3],[6,0]]) {
              const x=p.x+dx/len*back+dz/len*side, z=p.z+dz/len*back-dx/len*side;
              for (const turn of [0,Math.PI/2]) {
                const mist=new THREE.Mesh(new THREE.PlaneGeometry(12,5.2),new THREE.MeshBasicMaterial({map:this.entryMist, transparent:true, depthWrite:false, side:THREE.DoubleSide, opacity:.42 + .12 * Math.sin(back + side + turn)}));
                mist.position.set(x,groundAt(b.island,x,z)+1.45,z); mist.rotation.y=Math.atan2(dx,dz)+turn; this.world.add(mist);
              }
            }
          }
        }
      }
      if (b.clash) this.world.add(bakeStatic(castleGate(b.island, b.clash.gate, b.clash.facing))); // 능선 대회전: the capital's gate at the ridge's top
      if (b.clash) this.world.add(bakeStatic(gatherSolids(b, () => siegeField(b.island, b.clash!.dir ?? { x: 1, z: 0 }, Math.round(Math.abs(b.clash!.gate.x * 131 + b.clash!.gate.z * 71)) + 7, lateModels.ch4, lateModels.siege)))); // the field before the wall: a fight already some days on
      if (b.clash) { const wf = b.island.wallFace, w = siegeWorks(b.island, wf ? { x: wf.ux, z: wf.uz } : b.clash.dir ?? { x: 1, z: 0 }, false, lateModels.siege); /* laid square to the wall, which runs a little aslant the ridge */ this.world.add(w.group); measureWalk(b.island, w.group); this.siege = { doors: w.doors, rubble: w.rubble, gate: w.gate }; this.rams.clear(); } // 공성: the curtain wall, its towers, gate and ladders
      if (b.island.street && b.island.gate && b.island.axis) { // 시가전: the town's houses (and the prison), the barricades across it, the palace gate at the end
        const ax = b.island.axis;
        const city = lateModels.city, sv = streetFor(b);
        if (city && sv) { // the old capital in its own models: its houses, the stores and wreckage of each district, the palace at the end
          const town = gatherSolids(b, () => cityWorks(b.island, sv.map, b.units, city, lateModels.ch4));
          this.world.add(bakeStatic(town.still));
          this.barricades = town.bars; for (const g of this.barricades) if (g) this.world.add(g);
          this.districtFlags = town.flags; for (const f of town.flags) { this.world.add(f.ours); this.world.add(f.theirs); }
          this.siege = { doors: [], rubble: new THREE.Group(), gate: null };
        } else {
          this.world.add(castleGate(b.island, b.island.gate, Math.atan2(-ax.x, -ax.z)));
          const w = siegeWorks(b.island, ax, true); this.world.add(w.group); measureWalk(b.island, w.group); this.siege = { doors: [], rubble: w.rubble, gate: null };
          this.barricades = barricadeWorks(b.island); for (const g of this.barricades) if (g) this.world.add(g);
          this.world.add(bakeStatic(townHouses(b.island)));
        }
      } else if (b.island.throne && lateModels.throne && throneFor(b)) { // 왕궁 결전: the courtyard, the stairs, the palace and its throne hall
        this.barricades = []; this.districtFlags = [];
        const w = throneWorks(b.island, throneFor(b)!.map, lateModels.throne, lateModels.city, lateModels.siege ? (n) => fitKit(lateModels.siege!, n) : undefined, lateModels.palace ? (n) => ownFit(lateModels.palace!, n) : undefined);
        this.world.add(bakeStatic(w.still)); this.world.add(w.doors); this.world.add(w.broken);
        for (const g of [...w.chandeliers, ...w.fallen]) { g.userData.noMirror = true; this.world.add(g); }
        this.throneW = w;
        for (const f of w.fires) this.addFlame(f.x, f.y, f.z);
        this.siege = { doors: [], rubble: new THREE.Group(), gate: null };
      } else { this.barricades = []; this.districtFlags = []; }
      this.campBanners = (b.clash?.outposts ?? []).map((o) => { const g = banner(b.island, o, b.realm); g.scale.setScalar(TILE * 1.3); g.visible = !o.taken; this.world.add(g); return g; }); // and the Crown's small camps short of it
      if (!b.island.coastAssault) return; // no ships, sea or water reflection on inland battlefields
    }
    if (b.realm !== 'dead' && !b.island.coastAssault) for (const t of b.island.graves) { // out at sea till a band comes in on it; the boats to burn are there from the start
      const g = longship(b.island, t, b.realm), at = shipSpot(b.island, t);
      g.visible = b.goal === 'seal';
      this.world.add(g);
      this.ships.push({ g, x: at.x, z: at.z, dx: at.dx, dz: at.dz, hx: at.hx, hz: at.hz, gx: at.gx, gz: at.gz, S: at.S, t: -1, sail: 0 });
    }
    if (b.island.coastAssault) this.world.add(castleGate(b.island)); // behind the keep: the way on, into the old capital
    if (b.island.coastAssault) { // 상륙: a boat for each 부대 run up on the beach below the landing, side by side
      // four to a boat, filled from 1부대 on (a boat may carry the end of one 부대 and the start of the next), up to five boats;
      // a host too big for five boats of four crowds each boat a little more
      const home = toWorld(b.island.camp), allies = b.units.filter((u) => u.side === 'ally').sort((x, y) => (x.squad ?? 1) - (y.squad ?? 1) || x.id - y.id);
      const boats = Math.min(5, Math.max(1, Math.ceil(allies.length / 4))), per = Math.max(4, Math.ceil(allies.length / boats));
      const crews = Array.from({ length: boats }, (_, i) => allies.slice(i * per, (i + 1) * per).map((u) => u.id)).filter((c, i) => c.length || i === 0);
      const shoreAt = (x: number) => { let z = home.z; while (z < home.z + 12 && groundAt(b.island, x, z) > SEA_Y) z += 0.25; return z; }; // the water's edge out from the landing
      const gap = lateModels.ch4 ? 5.0 : 2.7;
      crews.forEach((crew, i) => {
        const built = lateModels.ch4 ? landingBoat(lateModels.ch4, crew.length, b.oarsmen ?? 'conscript') : null;
        const S = 1.25, x = home.x + (i - (crews.length - 1) / 2) * gap, z = shoreAt(x) + (built ? BOAT_LEN * 0.42 : 1.15 * S) - 0.25;
        const g = built?.g ?? longship(b.island, b.island.camp, 'north');
        if (!built) g.scale.setScalar(S);
        g.position.set(x, SEA_Y, z); g.rotation.y = 0; // bow on to the beach
        this.world.add(g);
        // every boat under way from the first moment, each at its own pace: they come in strung out, not in step
        const own = Math.abs(Math.sin(b.island.seed * 12.9898 + i * 78.233) * 43758.5453) % 1;
        this.fleet.push({ g, crew, oars: built?.oars, seats: built?.seats, exit: built?.exit, x, z, bow: z - (built ? BOAT_LEN * 0.5 + 0.5 : 1.2 * S), from: 43 + own * 7, sail: 9.4 + ((i * 0.618 + own) % 1) * 2.4, leave: Infinity }); // farther out and longer under way (0.201.2): the camera waits for them over open water first
      });
      this.wake = makeWake(); this.world.add(this.wake.mesh);
      const coast = coastFor(b);
      if (coast) {
        const post = coast.map.beacon, w = toWorld(post), y = groundAt(b.island,w.x,w.z,post);
        const model = lateModels.ch4 ? piece(lateModels.ch4,'beacon',{h:2}) :
          new THREE.Mesh(new THREE.CylinderGeometry(.48,.25,1.8,6),new THREE.MeshStandardMaterial({color:0xb55b22}));
        model.position.set(w.x+1,y+(lateModels.ch4 ? 0 : .9),w.z-.5);
        this.world.add(model);
        this.coastSignal = {model,down:false};
      }
      if (lateModels.ch4 && coast) { // the men's ways up the sand from where they climb down, kept clear
        const lanes = this.fleet.flatMap((f) => f.crew.flatMap((id) => { const u = b.units.find((w) => w.id === id); if (!u) return [];
          const out = f.exit?.out ?? new THREE.Vector3(0, 0, -BOAT_LEN * 0.5); return [-1, 1].map((s) => ({ ax: f.x + s * out.x, az: f.z + out.z, bx: u.x, bz: u.z })); }));
        this.world.add(bakeStatic(gatherSolids(b, () => coastDecor(b.island, coast.map, b.units, this.fleet.map((f) => ({ x: f.x, z: f.z })), lanes, lateModels.ch4!))));
      }
      // the sea off the beach: rippled water drifting slowly, see-through enough to show the sand of the shallows
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const cx = cv.getContext('2d');
      if (cx) {
        cx.fillStyle = '#6f9ea3'; cx.fillRect(0, 0, 256, 256);
        let s = b.island.seed * 31 + 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 260; i++) { // soft light and dark patches, then thin ripple strokes, all wrapping at the edges
          const x = rnd() * 256, y = rnd() * 256, r = 6 + rnd() * 22, light = rnd() < 0.5;
          for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
            const g = cx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
            g.addColorStop(0, light ? 'rgba(170,205,200,.22)' : 'rgba(40,80,92,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            cx.fillStyle = g; cx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
          }
        }
        cx.lineCap = 'round';
        for (let i = 0; i < 140; i++) {
          const x = rnd() * 256, y = rnd() * 256, w = 6 + rnd() * 16;
          cx.strokeStyle = `rgba(225,240,235,${0.18 + rnd() * 0.3})`; cx.lineWidth = 0.8 + rnd() * 1.2;
          for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { cx.beginPath(); cx.moveTo(x + ox, y + oy); cx.quadraticCurveTo(x + ox + w / 2, y + oy - 2.5, x + ox + w, y + oy); cx.stroke(); }
        }
        const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(26, 26); tex.colorSpace = THREE.SRGBColorSpace;
        this.waterTex = tex;
        // the sea moves: long low swells roll the surface, and the picture on it wavers as light through moving water
        const swell = (m: THREE.Material, amp: number, warp: number, speed: number) => {
          m.onBeforeCompile = (sh) => {
            sh.uniforms.uTime = this.seaTime;
            sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.z += ${amp.toFixed(3)} * (0.6 * sin(position.x * 0.31 + position.y * 0.12 + uTime * 1.25) + 0.4 * sin(position.y * 0.27 - position.x * 0.09 - uTime * 0.95));`);
            sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
vec2 wuv = vMapUv + vec2(sin(vMapUv.y * 6.2832 + uTime * ${speed.toFixed(2)}), cos(vMapUv.x * 6.2832 + uTime * ${(speed * 0.8).toFixed(2)})) * ${warp.toFixed(3)};
diffuseColor *= texture2D(map, wuv);
#endif`);
          };
        };
        const seaMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.86, depthWrite: false });
        swell(seaMat, 0.07, 0.035, 0.9);
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 260, 96, 96), seaMat);
        sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; sea.receiveShadow = true; sea.renderOrder = 1;
        this.world.add(sea);
        // a second, finer layer of glints drifting the other way, so the ripples cross and never sit still
        const gv = document.createElement('canvas'); gv.width = gv.height = 256;
        const gx = gv.getContext('2d');
        if (gx) {
          gx.lineCap = 'round';
          for (let i = 0; i < 120; i++) {
            const x = rnd() * 256, y = rnd() * 256, w = 5 + rnd() * 12;
            gx.strokeStyle = `rgba(235,248,244,${0.25 + rnd() * 0.35})`; gx.lineWidth = 0.7 + rnd();
            for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { gx.beginPath(); gx.moveTo(x + ox, y + oy); gx.quadraticCurveTo(x + ox + w / 2, y + oy + 2, x + ox + w, y + oy); gx.stroke(); }
          }
          const glint = new THREE.CanvasTexture(gv); glint.wrapS = glint.wrapT = THREE.RepeatWrapping; glint.repeat.set(17, 17); glint.colorSpace = THREE.SRGBColorSpace;
          this.glintTex = glint;
          const gMat = new THREE.MeshBasicMaterial({ map: glint, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
          swell(gMat, 0.07, 0.05, 1.4);
          const glints = new THREE.Mesh(new THREE.PlaneGeometry(260, 260, 96, 96), gMat);
          glints.rotation.x = -Math.PI / 2; glints.position.y = SEA_Y + 0.01; glints.renderOrder = 2;
          this.world.add(glints);
        }
      }
      return; // the mainland's sea: no mirrored island under it
    }
    // the island mirrored in a still, hazy sea: a flipped copy of the land below the water line, seen through it
    const above = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEA_Y + 0.03)], below = [new THREE.Plane(new THREE.Vector3(0, -1, 0), SEA_Y - 0.03)];
    const mirror = new THREE.Group();
    for (const o of [...this.world.children]) {
      if (o.userData.noMirror) continue;
      const c = o.clone();
      c.traverse((x) => {
        const m = x as THREE.Mesh;
        if (!m.isMesh) return;
        const own = (mat: THREE.Material) => { mat.clippingPlanes = above; const k = mat.clone(); k.clippingPlanes = below; return k; };
        m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material);
        m.castShadow = false;
      });
      mirror.add(c);
    }
    mirror.scale.y = -1;
    mirror.position.y = 2 * SEA_Y;
    const still = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: SEA, transparent: true, opacity: 0.68 }));
    still.rotation.x = -Math.PI / 2;
    still.position.y = SEA_Y;
    still.receiveShadow = true;
    this.world.add(mirror, still);
  }

  private makeUnit(u: Unit): UnitView {
    const fig = new Figure(u.kind, u.tier, u.look);
    fig.setAttackPace(UNITS[u.kind].cooldown); // the blow fills the time between blows
    if (u.wounded) fig.bandage(u.woundAt ?? 'head'); // where the wound is (a hero's: the head)
    const root = fig.root;
    // Heroes use the older procedural figures while regular troops use normalized GLB models.
    // Bring hero silhouettes down to the same footing scale, while keeping a slightly larger base ring.
    root.scale.setScalar((u.captain ? FIG * 1.3 : FIG) * (u.hero ? 0.88 : u.giant ? TRAIT_FX.giantSize : 1));
    const ringMat = new THREE.MeshBasicMaterial({ color: u.merc ? '#e0b040' : u.side === 'ally' ? ALLY : '#c04a4a', transparent: true, opacity: u.hero ? 0.9 : 0.5 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(u.hero ? 0.34 : 0.3, u.hero ? 0.42 : 0.38, 16), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = u.side === 'ally' || !!u.marked; // a marked shaman (주술사 사냥) wears a gold ring
    if (u.marked) { ringMat.color.set(GOLD); ringMat.opacity = 0.95; }
    root.add(ring);
    // 선택 표시: 흰 코어 링(선택 시 1.3배) + 어두운 테두리 이중 링, 머리 위 ▼
    const rimOuter = (u.hero ? 0.42 : 0.38) * 1.3;
    const selRim = new THREE.Mesh(new THREE.RingGeometry(rimOuter, rimOuter + 0.07, 24),
      new THREE.MeshBasicMaterial({ color: SEL_RIM, transparent: true, opacity: 0.85, depthWrite: false }));
    selRim.rotation.x = -Math.PI / 2; selRim.position.y = 0.025; selRim.visible = false;
    root.add(selRim);
    const selMark = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 4).rotateY(Math.PI / 4).rotateX(Math.PI),
      new THREE.MeshBasicMaterial({ color: SEL_CORE, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }));
    selMark.renderOrder = 10;
    selMark.userData.baseY = 0.92 + (UNITS[u.kind].mounted ? 0.43 : 0) + (u.hero ? 0.14 : 0);
    selMark.position.y = selMark.userData.baseY; selMark.visible = false;
    root.add(selMark);
    this.scene.add(root);
    const v: UnitView = { unit: u, sx: u.x, sz: u.z, root, fig, ring, selRim, selMark, last: new THREE.Vector3(u.x, 0, u.z), gone: 0, y: groundAt(this.b!.island, u.x, u.z), speed: 0, running: false };
    this.shadeUnit(v);
    root.position.set(u.x, v.y, u.z); root.rotation.y = u.facing; // already turned the way it faces: no swing round as it is first drawn
    if (u.landAt !== undefined) root.visible = u.rising <= (u.wade ?? RAID.wade); // 상륙: still aboard its boat
    else if (u.rising > 0 && u.entryAt === undefined && !u.walkIn) { if (this.b!.realm !== 'dead' && u.side === 'enemy') fig.wade(); else fig.climb(); }
    return v;
  }

  /** Time scale used for the final enemy's finishing-blow cinematic. */
  /** Is the finishing-blow close-up still playing? */
  get finishing() { return !!this.finisher || this.bolts.some((x) => x.finisher); }
  get finisherScale() { return this.finisher && this.finisher.t < 2.5 ? 0.22 : 1; }

  /** A short, one-shot close-up on the killing blow that ends the battle. */
  /** An arrow, bolt, stone or javelin off a shooter toward a point (a unit, or the chapel's wall). */
  private loose(b: Battle, v: UnitView, to: THREE.Vector3, targetId: number, fire: boolean, finisherCandidate: boolean) {
    const kind = v.unit.kind, sling = kind === 'slinger' || kind === 'stoneSlinger' || kind === 'marshSling' || kind === 'marshVeteranSling' || kind === 'heroSling'; // 마그다's sling too
    // what flies: a stone from a sling, a turning axe, a long javelin, else an arrow or bolt
    const mesh = sling
      ? new THREE.Mesh(new THREE.DodecahedronGeometry((kind === 'stoneSlinger' || kind === 'marshVeteranSling') ? 0.085 : 0.065), new THREE.MeshLambertMaterial({ color: '#8f8676', flatShading: true }))
      : kind === 'axethrower'
        ? new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.16), new THREE.MeshLambertMaterial({ color: '#6e6a63', flatShading: true }))
        : new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, (kind === 'pirateHarpoon' || kind === 'javelineer' || kind === 'nomadJavelin' || kind === 'nomadVeteranJav' || kind === 'nomadEliteJav' || kind === 'heroThrow') ? 0.7 : 0.4, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: kind === 'shaman' ? '#7cf0b0' : fire ? '#ff8a2a' : '#3b2a1a' }));
    if (sling || kind === 'axethrower') mesh.userData.spin = sling ? 9 : 16;
    const from = v.root.position.clone().setY(v.y + 0.5);
    // a bolt or a throw flies nearly flat; an arrow is loosed high and drops in; either way it clears the ground between
    const d = Math.hypot(to.x - from.x, to.z - from.z), crossbow = CROSSBOW_SHOTS.has(kind), flat = crossbow || DIRECT_FIRE.has(v.unit.kind);
    let arc = crossbow ? 0 : flat ? 0.05 + 0.02 * d : Math.min(2.4, 0.3 + 0.2 * d);
    for (let i = 1; !crossbow && i < 12; i++) {
      const k = i / 12, gx = from.x + (to.x - from.x) * k, gz = from.z + (to.z - from.z) * k;
      const need = groundAt(b.island, gx, gz) + 0.2 - (from.y + (to.y - from.y) * k);
      if (need > 0) arc = Math.max(arc, need / (4 * k * (1 - k)));
    }
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.bolts.push({ mesh, from, to, t: 0, arc, dur: crossbow ? .10 + d*.012 : (flat ? 0.2 : 0.3) + d * (flat ? 0.015 : 0.03), shooterId: v.unit.id, targetId, finisherCandidate });
  }
  playFinisher(byId: number, targetId: number) {
    if (this.finisher) return;
    const by = this.units.get(byId), target = this.units.get(targetId);
    if (!by || !target) return;
    const el = document.createElement('div');
    el.className = 'finisher-banner';
    el.hidden = true; // the close-up speaks for itself: no word on screen
    this.overlay.append(el);
    const z = target.root.position;
    const shooter = this.b?.units.find((u) => u.id === byId);
    const ranged = shooter ? !!UNITS[shooter.kind].ranged : false;
    this.finisher = {
      t: 0,
      fromFocus: this.focus.clone(),
      toFocus: this.finisherAim(by, target, ranged),
      byId, targetId, ranged,
      fromZoom: this.camera.zoom,
      toZoom: Math.min(4.2, Math.max(2.8, this.camera.zoom * 1.8)),
      el,
    };
    this.shake = Math.max(this.shake, 0.38);
    this.hitstop(0.045);
    this.burst(z.clone().setY(target.y + 0.45), '#f4d18a', 18, 2.8, null, 0.06, 0.55, target.y);
  }

  /** Where the close-up looks: the falling foe itself, at the height it stands
   *  (a hill would otherwise push it off the frame), nudged a little toward a
   *  melee killer so both are seen. Follows the body as it is thrown. */
  private finisherAim(by: UnitView | undefined, target: UnitView, ranged: boolean) {
    const z = target.root.position;
    const aim = new THREE.Vector3(z.x, Math.max(0, z.y) + 0.35, z.z);
    if (!ranged && by && by.root.visible) {
      const a = by.root.position;
      aim.x += (a.x - z.x) * 0.2;
      aim.z += (a.z - z.z) * 0.2;
    }
    return aim;
  }

  /** Advance animations and sync everything to the simulation. */
  /** 히트스톱: is the fight holding still this frame? (Counts the hold down.) */
  stopping(real: number) {
    this.stopCool -= real;
    if (this.stop <= 0) return false;
    this.stop -= real;
    return true;
  }
  private hitstop(t: number) {
    if (this.stopCool > 0) return;
    this.stop = t;
    this.stopCool = t + HITSTOP.gap;
  }

  /** 4장 상륙 연출: the fleet sails in from the open sea with the camera following it, runs up on the beach, and each 부대
   *  climbs down from its own boat one man at a time and walks up to where it stands. Drawing only: the battle waits (the
   *  caller holds it paused) and every man ends where the battle already put him. Resolves when it is over or skipped. */
  playLanding(): Promise<void> {
    const b = this.b;
    if (!b || !this.fleet.length) return Promise.resolve();
    const units = new Map<number, { at: number; walk: number; x: number; z: number; boat: number; seat: number; start: number; deck: number }>();
    const STEP = 0.42, PACE = 1.9;
    let end = 0;
    this.fleet.forEach((boat, i) => {
      const crew = b.units.filter((u) => !u.fallen && boat.crew.includes(u.id))
        .sort((x, y) => Math.hypot(x.x - boat.x, x.z - boat.bow) - Math.hypot(y.x - boat.x, y.z - boat.bow)); // the nearest stand first: nobody walks through the line
      let last = 0;
      crew.forEach((u, j) => {
        const side = j % 2 ? 1 : -1, ex = boat.exit; // over the side by the bow, port and starboard by turns
        const x = ex ? boat.x + side * ex.out.x : boat.x + ((j % 3) - 1) * 0.25, z = ex ? boat.z + ex.out.z : boat.bow, walk = Math.hypot(u.x - x, u.z - z) / PACE;
        // a big boat: up the deck to the bow from his place (the nearest the bow first, so nobody walks through another),
        // over the rail, and down; in the old longship, straight off the bow
        const seat = boat.seats?.[j], deck = seat && ex ? deckPath(seat, ex, side).length / DECK_PACE : 0;
        const start = boat.sail + 0.3 + j * STEP * (boat.exit ? 1.6 : 1), at = start + deck + (boat.exit ? HOP : 0.2);
        units.set(u.id, { at, walk, x, z, boat: i, seat: j, start, deck });
        end = Math.max(end, at + walk); last = Math.max(last, at);
      });
      boat.leave = last + 1.6; // the last man off and clear: it turns for home
    });
    this.fleetT = 0;
    const zoom = this.camera.zoom;
    return new Promise((done) => { this.intro = { t: 0, sail: Math.max(...this.fleet.map((f) => f.sail)), units, end: end + 0.7, zoom, done }; });
  }
  /** Skip the landing: every boat beached, every man where he stands. */
  skipLanding() { if (this.intro) this.intro.t = this.intro.end; if (this.fleetT >= 0) this.fleetT = 1e4; }
  get landingPlaying() { return !!this.intro; }
  private warmed = false;
  /** Before an entrance (the landing, the march): every man is hidden till his turn, and each kind seen for the first time
   *  would stop the picture while its shaders are built. Build them all now, with everyone shown for the moment. */
  private warmUp() {
    const b = this.b!;
    for (const u of b.units) if (!this.units.has(u.id)) this.units.set(u.id, this.makeUnit(u));
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => { if (!o.visible) { o.visible = true; hidden.push(o); } });
    this.renderer.compile(this.scene, this.camera);
    for (const o of hidden) o.visible = false;
    this.warmed = true;
  }

  /** 4장 능선 대회전 진입: the camera starts at the gate and comes down the ridge over the fight already on, while the army
   *  marches up from below the field's south-west end two by two; by the time the camera reaches it, the last of the column
   *  is coming in to its place. Drawing only: the army stands (out of the fight) where the battle put it till this is over. */
  playMarch(): Promise<void> {
    const b = this.b;
    if (!b?.clash?.from || !b.clash.dir || !b.flag) return Promise.resolve();
    const A = b.clash.from, U = b.clash.dir, N = { x: -U.z, z: U.x }, S = { x: A.x - U.x * 15, z: A.z - U.z * 15 };
    const men = b.units.filter((u) => u.side === 'ally' && !u.legion && !u.fallen)
      .sort((p, q) => Math.hypot(q.x - S.x, q.z - S.z) - Math.hypot(p.x - S.x, p.z - S.z)); // the farthest places filled first: nobody walks through the line
    const STEP = 0.3, PACE = 2.1, HOLD = 2.2, CAM = 12.5; // seconds: on the gate, then down the ridge till the camera is over the army
    const plan = men.map((u, j) => {
      const lat = (j % 2 ? 1 : -1) * 0.5, x = S.x + N.x * lat, z = S.z + N.z * lat;
      return { u, at: Math.floor(j / 2) * STEP, walk: Math.hypot(u.x - x, u.z - z) / PACE, x, z };
    });
    const last = Math.max(0, ...plan.map((p) => p.at + p.walk)), shift = Math.max(0, CAM + 1.1 - last); // the column all but in as the camera arrives
    const units = new Map(plan.map((p) => [p.u.id, { at: p.at + shift, walk: p.walk, x: p.x, z: p.z }]));
    const camp = toWorld(b.island.camp), home = men.length ? { x: men.reduce((a, u) => a + u.x, 0) / men.length, z: men.reduce((a, u) => a + u.z, 0) / men.length } : camp;
    const boss = b.units.find((u) => u.id === b.clash!.commander) ?? b.flag!; // the camera opens on the knight-commander before his gate
    // he stands high on the ridge, and the camera looks at the ground's zero: aim at that point under him along the line of sight
    const h = groundAt(b.island, boss.x, boss.z), back = h / Math.tan(0.6), from = { x: boss.x - Math.sin(this.yawTarget) * back, z: boss.z - Math.cos(this.yawTarget) * back };
    return new Promise((done) => { this.march = { t: 0, hold: HOLD, cam: CAM, end: Math.max(CAM + 2, last + shift + 0.8), units, zoom: this.camera.zoom, from, home, done }; });
  }
  /** 공성: each ram where the battle has it, on the ground, turned up the road; a wreck sags and darkens, then is gone. */
  private doorKick = 0; // 공성: the gate's doors jolting from a ram's blow (1 at the blow, dying away)
  private ramFrame(b: Battle, real = 0.016) {
    const st = b.clash!, doors = this.siege?.doors ?? [];
    if (doors.length && !st.breached) {
      this.doorKick = Math.max(0, this.doorKick - real * 5);
      const hurt = 1 - (st.gateHp ?? 1) / (st.gateMax ?? 1), k = this.doorKick;
      for (const d of doors) {
        const base = (d.userData.base ??= { p: d.position.clone(), r: d.rotation.clone() }) as { p: THREE.Vector3; r: THREE.Euler };
        const ax = Math.sin(base.r.y), az = Math.cos(base.r.y); // the way the doors face (into the arch)
        const push = k * 0.18 + hurt * 0.06;
        d.position.set(base.p.x + ax * push, base.p.y, base.p.z + az * push);
        d.rotation.set(base.r.x - k * 0.05 - hurt * 0.04, base.r.y + Math.sin(this.clock * 40) * k * 0.02, base.r.z + hurt * 0.03);
        d.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (m && 'color' in m) { if (!o.userData.own) { (o as THREE.Mesh).material = m.clone(); o.userData.own = true; o.userData.c0 = m.color.clone(); }
          const mm = (o as THREE.Mesh).material as THREE.MeshLambertMaterial; mm.color.copy(o.userData.c0).multiplyScalar(1 - hurt * 0.4 + k * 0.5); } }); // darker as it splinters; a pale flash at each blow
      }
    }
    const live = new Set<number>();
    for (const r of b.clash!.rams!) {
      live.add(r.id);
      let g = this.rams.get(r.id);
      if (!g) { g = ramModel(lateModels.siege); this.rams.set(r.id, g); this.world.add(g); }
      const moved = Math.hypot(r.x - g.position.x, r.z - g.position.z);
      if (moved < 1 && g.userData.wheels) for (const w of g.userData.wheels as THREE.Object3D[]) w.rotation.z -= moved / 0.31; // rolled this far: the wheels turned with it
      g.position.set(r.x, groundAt(b.island, r.x, r.z), r.z); g.rotation.y = r.yaw;
      if (r.wreck !== undefined && !g.userData.wrecked) {
        g.userData.wrecked = true; g.rotation.z = 0.22;
        g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (m?.color) { const c = m.clone(); c.color.multiplyScalar(0.35); (o as THREE.Mesh).material = c; } });
      }
      if (r.wreck !== undefined) g.rotation.z = 0.22;
      else if (r.hitAt !== undefined && b.t - r.hitAt < 0.1) g.children[0].position.z = 0.25 * Math.sin(b.t * 9); // the log swung at the gate
    }
    for (const [id, g] of this.rams) if (!live.has(id)) { this.world.remove(g); this.rams.delete(id); }
  }
  /** How close an entrance starts before it draws back to the battle's view: closer on a phone, where the same step in reads small. */
  private introClose(desk: number, phone: number) { const el = this.renderer.domElement; return Math.min(el.clientWidth, el.clientHeight) < 600 ? phone : desk; }
  skipMarch() { if (this.march) this.march.t = this.march.end; }
  /** 왕궁 결전 진입: the camera on the king upon his throne (his line), then out over the hall, the doors, the stairs, down to the army. */
  playThroneIntro(): Promise<void> { return this.throneTour(true); }
  /** The doors down: the camera goes in through them, up the nave to the king rising from his throne, and back to the army. */
  playHallShot(): Promise<void> { return this.throneTour(false); }
  /** 숲길 호송·왕도 시가전 진입: the camera from the far end of the way (the road's end; the palace square), back along it over
   *  what waits there, to the army where it starts. */
  playRoadIntro(): Promise<void> {
    const b = this.b;
    if (!b) return Promise.resolve();
    const aim = (x: number, z: number) => { const h = groundAt(b.island, x, z), back = h / Math.tan(0.6); return { x: x - Math.sin(this.yawTarget) * back, z: z - Math.cos(this.yawTarget) * back }; };
    const own = b.units.filter((u) => u.side === 'ally' && !u.fallen);
    const home = own.length ? { x: own.reduce((a, u) => a + u.x, 0) / own.length, z: own.reduce((a, u) => a + u.z, 0) / own.length } : toWorld(b.island.camp);
    const z0 = this.camera.zoom;
    let way: { x: number; z: number }[] = [];
    const convoy = convoyFor(b);
    if (convoy && b.cart) { const am = convoy.map.ambushPoints; way = [convoy.map.line.at, am[3], am[1]].filter(Boolean); } // 호송: the line at the end, two of the ambushes on the way back
    else if (b.street) way = [...b.street.districts].reverse();
    if (!way.length) return Promise.resolve();
    const stops = [{ ...aim(way[0].x, way[0].z), zoom: z0 * 1.35, at: 0 }, { ...aim(way[0].x, way[0].z), zoom: z0 * 1.35, at: 1.4 }];
    way.slice(1).forEach((w, i) => stops.push({ ...aim(w.x, w.z), zoom: z0 * (1.2 - 0.06 * i), at: 1.4 + (convoy ? 1.1 : 2.1) * (i + 1) }));
    stops.push({ ...aim(home.x, home.z), zoom: z0, at: stops[stops.length - 1].at + 1.8 });
    return new Promise((done) => { this.tour = { t: 0, end: stops[stops.length - 1].at, stops, zoom: z0, said: true, done }; });
  }
  skipTour() { if (this.tour) { this.tour.t = this.tour.end; this.tour.said = true; } } // skipped: no line said after it
  private throneTour(intro: boolean): Promise<void> {
    const b = this.b, th = b?.throne;
    if (!b || !th) return Promise.resolve();
    const aim = (x: number, z: number) => { const h = groundAt(b.island, x, z), back = h / Math.tan(0.6); return { x: x - Math.sin(this.yawTarget) * back, z: z - Math.cos(this.yawTarget) * back }; };
    const own = b.units.filter((u) => u.side === 'ally' && !u.fallen && !u.sideshow);
    const home = own.length ? { x: own.reduce((a, u) => a + u.x, 0) / own.length, z: own.reduce((a, u) => a + u.z, 0) / own.length } : toWorld(b.island.camp);
    const z0 = this.camera.zoom, king = aim(th.seat.x, th.seat.z);
    const stops = intro
      ? [{ ...king, zoom: z0 * 1.5, at: 0 }, { ...king, zoom: z0 * 1.5, at: 3.2 }, { ...aim(0, -12), zoom: z0 * 1.05, at: 5.4 }, { ...aim(0, 4), zoom: z0 * 0.95, at: 7.6 }, { ...aim(home.x, home.z), zoom: z0, at: 9.6 }]
      : [{ ...aim(th.doors.x, th.doors.z), zoom: z0 * 1.1, at: 0 }, { ...aim(0, -18), zoom: z0 * 1.25, at: 1.6 }, { ...king, zoom: z0 * 1.45, at: 3.0 }, { ...king, zoom: z0 * 1.45, at: 4.4 }, { ...aim(home.x, home.z), zoom: z0, at: 6.2 }];
    return new Promise((done) => { this.tour = { t: 0, end: stops[stops.length - 1].at, stops, zoom: z0, said: !intro, done }; });
  }
  private tourFrame(real: number) {
    const m = this.tour!, b = this.b!;
    m.t += real;
    const s = m.stops; let i = 0;
    while (i < s.length - 2 && m.t > s[i + 1].at) i++;
    const a = s[i], c = s[i + 1], k0 = THREE.MathUtils.clamp((m.t - a.at) / Math.max(0.01, c.at - a.at), 0, 1), k = k0 * k0 * (3 - 2 * k0);
    this.focus.set(a.x + (c.x - a.x) * k, 0, a.z + (c.z - a.z) * k); this.glideTo = null;
    this.camera.zoom = a.zoom + (c.zoom - a.zoom) * k; this.camera.updateProjectionMatrix();
    if (!m.said && m.t > 0.6) { // the king, from his throne
      m.said = true;
      const kv = [...this.units.values()].find((v) => v.unit.kind === 'crownKing');
      if (kv) { this.shoutText(kv, '바다를 건너온 떠돌이들이 왕좌를 탐하는가.'); const p = this.pops[this.pops.length - 1]; if (p) p.life = 3.2; }
    }
    if (m.t >= m.end) { this.camera.zoom = m.zoom; this.camera.updateProjectionMatrix(); const done = m.done; this.tour = null; done(); }
    void b;
  }
  private marchFrame(real: number) {
    const m = this.march!, b = this.b!;
    m.t += real;
    const k = THREE.MathUtils.clamp((m.t - m.hold) / (m.cam - m.hold), 0, 1), s = k * k * (3 - 2 * k);
    this.focus.set(m.from.x + (m.home.x - m.from.x) * s, 0, m.from.z + (m.home.z - m.from.z) * s);
    this.glideTo = null;
    // close on the gate, drawn back over the fight midway down the ridge, close in on the army as it gathers, then out to the
    // battle's own view (the HUD comes back once that is done)
    const close = m.zoom * this.introClose(1.08, 1.35), out = THREE.MathUtils.clamp((m.t - m.cam) / Math.max(0.1, m.end - m.cam), 0, 1), o = out * out * (3 - 2 * out);
    this.camera.zoom = close + (m.zoom - close) * o; // close all the way down the ridge, then out once at the army
    this.camera.updateProjectionMatrix();
    if (m.t >= m.end) {
      for (const v of this.units.values()) if (m.units.has(v.unit.id)) {
        const u = v.unit; v.sx = u.x; v.sz = u.z; v.last.set(u.x, 0, u.z); v.root.visible = !u.fallen; v.ring.visible = true;
        v.y = groundAt(b.island, u.x, u.z); v.root.position.set(u.x, v.y, u.z); v.root.rotation.y = u.facing;
      }
      this.focus.set(m.home.x, 0, m.home.z);
      this.camera.zoom = m.zoom; this.camera.updateProjectionMatrix();
      const done = m.done; this.march = null; done();
    }
  }
  /** One man of the column: unseen till his turn, then up from below the field at a march, then standing in his place. */
  private marchUnit(v: UnitView, real: number) {
    const m = this.march!, u = v.unit, plan = m.units.get(u.id), b = this.b!;
    if (!plan) return false;
    const k = (m.t - plan.at) / Math.max(0.1, plan.walk);
    v.root.visible = k >= 0; v.ring.visible = k >= 1;
    v.fig.settle(); // out of the fight while it marches, it is no dead man rising (that pose would sink it to the helmet)
    if (k < 0) return true;
    const f = Math.min(1, k), x = plan.x + (u.x - plan.x) * f, z = plan.z + (u.z - plan.z) * f;
    v.sx = x; v.sz = z; v.last.set(x, 0, z);
    v.y = groundAt(b.island, x, z); v.root.position.set(x, v.y, z);
    if (k < 1) v.root.rotation.y = Math.atan2(u.x - plan.x, u.z - plan.z);
    else v.root.rotation.y += Math.atan2(Math.sin(u.facing - v.root.rotation.y), Math.cos(u.facing - v.root.rotation.y)) * Math.min(1, real * 4);
    v.fig.update(real, k < 1);
    return true;
  }

  /** The boats: in from the open sea, run up on the beach, and once their men are off, turned about and away until the haze
   *  takes them. Real time, so they keep going once the fight has begun. */
  private fleetFrame(real: number) {
    const t = (this.fleetT += real);
    let sailing = false;
    for (const boat of this.fleet) {
      // on the swell: a roll, a pitch and a little yaw from a few unrelated waves each, so no two boats (and no two moments) rock alike
      const c = this.clock, o = boat.x * 1.7 + boat.from;
      const roll = Math.sin(c * 1.3 + o) * 0.035 + Math.sin(c * 0.53 + o * 2.3) * 0.025 + Math.sin(c * 2.9 + o * 0.7) * 0.008;
      const pitch = Math.sin(c * 1.05 + o * 1.4) * 0.018 + Math.sin(c * 0.41 + o * 3.1) * 0.01;
      const yaw = Math.sin(c * 0.37 + o * 0.9) * 0.018 + Math.sin(c * 0.83 + o * 2.6) * 0.008;
      const g = boat.g, bob = Math.sin(c * 1.7 + o) * 0.04 + Math.sin(c * 0.71 + o * 1.9) * 0.025;
      if (t < boat.leave) {
        const k = Math.min(1, t / boat.sail);
        g.position.set(boat.x, SEA_Y + (k < 1 ? bob : 0), boat.z + seaOut(boat, k));
        const sea = k < 1 ? 1 - Math.max(0, (k - 0.85) / 0.15) : 0; // rocking, easing off as it runs up the sand
        g.rotation.set(pitch * sea, yaw * sea, roll * sea); // rolling on the swell till it grounds
        rowOars(boat.oars, c, sea);
        sailing = true;
        continue;
      }
      // pushed off stern first, swung round, bow to the sea, then rowing out faster and faster. The big boats each back off
      // their own distance (one more boat length each down the line), so no two swing round side by side and hit
      const rank = this.fleet.indexOf(boat) % 3, far = 1.15 + rank * 1.2, backT = 2.4 + rank * 1.6;
      const big = !!boat.oars, back = big ? Math.min(1, (t - boat.leave) / backT) : 0, d = t - boat.leave - (big ? backT - 0.2 : 0);
      const turn = Math.min(1, Math.max(0, d) / 2.2), ease = turn * turn * (3 - 2 * turn), away = Math.max(0, d - 1.4) ** 2 * 0.8;
      g.position.set(boat.x + Math.sin(ease * Math.PI) * 0.8, SEA_Y + bob * Math.max(ease, back), boat.z + back * back * (3 - 2 * back) * BOAT_LEN * (big ? far : 0) + 0.9 * ease + away);
      g.rotation.set(pitch * ease, Math.PI * ease + yaw * ease, roll * ease);
      // the big boats back water while they push off (the stroke run the other way), then pull through the turn and away: the
      // oars' clock runs backward till then, forward after, without a jump
      const off = t - boat.leave, tb = backT - 0.2;
      rowOars(boat.oars, big ? c - 2 * Math.min(off, tb) : c, big ? Math.min(1, off / 0.5) : ease);
      g.visible = away < 46;
      if (g.visible) sailing = true;
    }
    if (this.wake) wakeFrame(this.wake, this.fleet, real);
    if (this.wake?.flecks.length) sailing = true; // the last foam fades out before the sea is left alone
    if (!sailing) this.fleetT = -1;
  }

  /** Where the landing has got to: boats in from the sea, the camera on the fleet and then on the men coming ashore. */
  private landingFrame(real: number) {
    const it = this.intro!, b = this.b!;
    it.t += real;
    let cx = 0, cz = 0;
    for (const boat of this.fleet) { // where the fleet is coming in (the camera follows that, not the boats already going)
      cx += boat.x; cz += boat.z + seaOut(boat, this.fleetT < 0 ? 1 : Math.min(1, this.fleetT / boat.sail)); // the boats' own clock
    }
    cx /= this.fleet.length; cz /= this.fleet.length;
    // first the camera waits over open water where the boats will pass; they come into the picture, and as they go by it
    // takes up after them
    const LEAD = 3.6, at = this.fleet.reduce((a, boat) => a + boat.z + seaOut(boat, Math.min(1, LEAD / boat.sail)), 0) / this.fleet.length;
    const w = THREE.MathUtils.clamp((it.t - LEAD * 0.8) / (LEAD * 0.6), 0, 1), ws = w * w * (3 - 2 * w);
    cz = at + (cz - at) * ws;
    const home = toWorld(b.island.camp), ashore = Math.min(1, Math.max(0, (it.t - it.sail - 0.3) / Math.max(1, it.end - it.sail - 1)));
    const s = ashore * ashore * (3 - 2 * ashore); // from the fleet at sea to the men on the beach
    this.focus.set(cx + (home.x - cx) * s, 0, cz + (home.z - cz) * s); // on the fleet itself, so it sits mid-screen
    this.glideTo = null;
    // close in on the boats as they row, drawn back to take in the whole beach as the men come ashore, then the battle's own view
    const near = this.introClose(1.35, 1.75), zk = near + (1 - near) * s; // close on the fleet, then out once to the battle's own view as the men come ashore
    this.camera.zoom = THREE.MathUtils.clamp(it.zoom * zk, this.minZoom(), 5); this.camera.updateProjectionMatrix();
    if (it.t >= it.end) { // over: the battle takes the field as it stands
      for (const v of this.units.values()) if (it.units.has(v.unit.id)) {
        const u = v.unit; v.sx = u.x; v.sz = u.z; v.last.set(u.x, 0, u.z); v.root.visible = !u.fallen; v.ring.visible = true;
        v.y = groundAt(b.island, u.x, u.z); v.root.position.set(u.x, v.y, u.z); v.root.rotation.y = u.facing;
      }
      this.focus.set(home.x, 0, home.z);
      this.camera.zoom = it.zoom; this.camera.updateProjectionMatrix();
      const done = it.done; this.intro = null; done();
    }
  }
  /** One man in the landing: aboard, down off the prow and up the beach at a walk, then standing in his place. */
  private landingUnit(v: UnitView, real: number) {
    const it = this.intro!, u = v.unit, plan = it.units.get(u.id), b = this.b!;
    if (!plan) return false;
    const k = (it.t - plan.at) / Math.max(0.1, plan.walk);
    const boat = this.fleet[plan.boat], seat = boat?.seats?.[plan.seat];
    v.root.visible = k >= 0 || !!seat; v.ring.visible = k >= 1;
    if (k < 0) {
      if (seat && boat) {
        boat.g.updateMatrixWorld();
        const s = it.t - plan.start, ex = boat.exit, inside = ex ? ex.inside.clone().setX(plan.seat % 2 ? ex.inside.x : -ex.inside.x) : null;
        if (s <= 0 || !ex || !inside) { // standing in the boat as it comes in, facing the beach, riding its roll
          const w = boat.g.localToWorld(seat.clone());
          v.root.position.copy(w); v.sx = w.x; v.sz = w.z; v.y = w.y;
          v.root.rotation.y = boat.g.rotation.y + Math.PI;
          v.fig.update(real, false);
        } else if (s < plan.deck) { // walking up the deck to the bow, on the boards
          const path = deckPath(seat, ex, plan.seat % 2 ? 1 : -1), here = path.at(s / plan.deck), w = boat.g.localToWorld(here.p);
          v.root.position.copy(w); v.sx = w.x; v.sz = w.z; v.y = w.y;
          v.root.rotation.y = here.yaw + boat.g.rotation.y;
          v.fig.update(real, true);
        } else { // one hop over the rail, just clearing it, and down onto the sand past the tip
          const h = Math.min(1, (s - plan.deck) / HOP), from = boat.g.localToWorld(inside.clone());
          const to = new THREE.Vector3(plan.x, Math.max(groundAt(b.island, plan.x, plan.z), SEA_Y - 0.25), plan.z);
          const top = boat.g.localToWorld(new THREE.Vector3(0, ex.rail + 0.12, 0)).y; // the rail's height, a little over
          const lift = Math.max(0, top - (from.y + to.y) / 2) * 4; // a parabola whose peak clears it, no higher
          const x = from.x + (to.x - from.x) * h, z = from.z + (to.z - from.z) * h, y = from.y + (to.y - from.y) * h + lift * h * (1 - h);
          v.root.position.set(x, y, z); v.sx = x; v.sz = z; v.y = y;
          v.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
          v.fig.update(real, false);
        }
      }
      return true;
    }
    const f = Math.min(1, k), x = plan.x + (u.x - plan.x) * f, z = plan.z + (u.z - plan.z) * f;
    v.sx = x; v.sz = z; v.last.set(x, 0, z);
    v.y = Math.max(groundAt(b.island, x, z), SEA_Y - 0.25 + 0.25 * f); // down into the shallows off the bow, then up the sand
    v.root.position.set(x, v.y, z);
    if (k < 1) v.root.rotation.y = Math.atan2(u.x - plan.x, u.z - plan.z);
    else v.root.rotation.y += Math.atan2(Math.sin(u.facing - v.root.rotation.y), Math.cos(u.facing - v.root.rotation.y)) * Math.min(1, real * 4);
    v.fig.update(real, k < 1);
    return true;
  }

  frame(dt: number, real = dt) {
    for (const p of this.panic) runPanic(this.b?.island, p, real);
    if (this.sigView && this.b?.sig) tickSig(this.sigView, this.b, this.clock);
    for (const q of this.boarders) runBoarder(this.b?.island, q, real, this.b && this.boardAt >= 0 ? this.b.t - this.boardAt : -1);
    for (const p of this.prizes) if (p.open && p.t < 1) { p.t = Math.min(1, p.t + dt * 1.6); const a = 1 - (1 - p.t) ** 3; if (p.cage) p.lid.rotation.y = -1.9 * a; else p.lid.rotation.x = -1.95 * a; if (p.folk && p.t > 0.6) p.folk.visible = false; } // the freed go home // the freed cage's door swings, the chest's lid goes back
    this.clock += real;
    const b = this.b;
    if (!b) return;
    for (const e of b.events.splice(0)) this.onEvent(e);
    const entrant = this.showBoss && !this.shownBoss && (b.boss || b.throne?.phase === 2 || b.units.some(u => u.gen && isIsleBoss(u.kind)))
      ? b.units.find((u) => (u.gen || u.kind === 'crownKing') && !u.fallen && u.side === 'enemy') : undefined;
    if (entrant && !this.finisher && !this.intro && !this.march) {
      const v = this.units.get(entrant.id);
      if (v && entrant.rising <= 0 && (v.unseen || v.root.visible)) this.startShow(entrant);
    }
    if (this.entry) this.showFrame(real);
    if (this.coastSignal) {
      const s = coastFor(b)!.policy;
      this.coastSignal.model.visible = !s.beaconBroken;
      if (s.beaconBroken && !this.coastSignal.down) { // it falls: in pieces, iron, timber and stone flying off it, and no longer in the way
        const cs = this.coastSignal; cs.down = true;
        const at = cs.model.position.clone().add(new THREE.Vector3(0, 1.1, 0)), own = b.units.filter((u) => u.side === 'ally' && !u.fallen);
        const near = own.reduce<Unit | null>((m, u) => (!m || Math.hypot(u.x - at.x, u.z - at.z) < Math.hypot(m.x - at.x, m.z - at.z) ? u : m), null);
        const dir = near ? new THREE.Vector3(at.x - near.x, 0, at.z - near.z).normalize() : new THREE.Vector3(1, 0, 0);
        this.shatterBits(at, ['#2f3236', '#2f3236', '#6b4a2e', '#8a5a33', '#7d7a74', '#ff8a2a'], 16, 1.4, dir);
        this.burst(at, '#cdbf9a', 10, 1.6, null, 0.1, 0.8, at.y - 1.1);
      }
    }
    if (this.fleetT >= 0) this.fleetFrame(real);
    if (this.intro) this.landingFrame(real);
    if (this.march) this.marchFrame(real);
    if (this.tour) this.tourFrame(real);
    if (b.clash?.rams) this.ramFrame(b, real);
    if (b.throne && this.throneW) this.throneFrame(b, real);
    if ((this.intro || this.march) && !this.warmed) this.warmUp();
    this.seaTime.value = this.clock;
    if (this.waterTex) { this.waterTex.offset.x = this.clock * 0.012; this.waterTex.offset.y = Math.sin(this.clock * 0.15) * 0.02; }
    if (this.creekTex) this.creekTex.offset.y = -this.clock * 0.35;
    if (this.glintTex) { this.glintTex.offset.x = -this.clock * 0.02; this.glintTex.offset.y = this.clock * 0.011 }
    for (const sh of this.ships) if (sh.t >= 0) { // 상륙: in from beyond the screen, slowing as it runs up on the beach
      sh.t += dt;
      const k = Math.min(1, sh.t / sh.sail), out = RAID.sailFrom * (1 - k) ** 2; // distance still to go
      sh.g.position.set(sh.x + sh.dx * out, SEA_Y, sh.z + sh.dz * out);
      sh.g.rotation.y = shipYaw(sh, k); // bow on as it sails in, swinging alongside the shore at the end
      if (k >= 1) sh.t = -1;
    }
    if (this.cart && b.shrine && b.cart) { // the cart rolls on, facing the way it goes
      const sh = b.shrine, to = b.cart.path[Math.min(b.cart.i, b.cart.path.length - 1)], c = this.cart, ud = c.userData;
      const mx = ud.last ? sh.x - ud.last.x : 0, mz = ud.last ? sh.z - ud.last.z : 0, moved = Math.hypot(mx, mz);
      ud.last = { x: sh.x, z: sh.z };
      // face the way it actually rolls (the road's next point only until it first moves), turning over a short distance
      if (ud.heading === undefined && Math.hypot(to.x - sh.x, to.z - sh.z) > 0.05) ud.heading = Math.atan2(to.x - sh.x, to.z - sh.z);
      if (moved > 1e-4) {
        const want = Math.atan2(mx, mz);
        ud.heading ??= want;
        let d = want - ud.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 2.6) ud.heading += d * Math.min(1, moved * 5); // pushed back a little: it does not spin round
      }
      const h = ud.heading ?? c.rotation.y;
      // sit on the ground under both wheels and the shaft tips: tilt with the slope instead of hovering level
      const fx = Math.sin(h), fz = Math.cos(h), half = 0.75, track = 0.55;
      const g0 = groundAt(b.island, sh.x, sh.z);
      const front = groundAt(b.island, sh.x + fx * half, sh.z + fz * half), back = groundAt(b.island, sh.x - fx * half, sh.z - fz * half);
      const left = groundAt(b.island, sh.x + fz * track, sh.z - fx * track), right = groundAt(b.island, sh.x - fz * track, sh.z + fx * track);
      c.rotation.order = 'YXZ';
      c.rotation.set(-Math.atan2(front - back, half * 2), h, Math.atan2(left - right, track * 2));
      c.position.set(sh.x, Math.min(g0, (front + back) / 2, (left + right) / 2) + 0.01, sh.z);
      // the wheels turn as far as the cart has rolled
      if (ud.wheels && moved > 0) for (const w of ud.wheels.list) w.rotation.x += moved / ud.wheels.radius;
      this.cart.visible = sh.hp > 0;
      if (ud.train) { const left = Math.ceil((sh.hp / sh.max) * 3 - 1e-6); (ud.train as THREE.Object3D[]).forEach((o, i) => (o.visible = left >= i + 2)); } // 호위: a cart lost, the rearmost gone
      if (this.cartRing) {
        this.cartRing.position.set(sh.x, groundAt(b.island, sh.x, sh.z) + 0.05, sh.z);
        this.cartRing.visible = sh.hp > 0 && b.cart.i < b.cart.path.length && b.phase === 'fight';
        // bright while it rolls, dim while it waits for the living (or is stopped by the foe)
        const rolling = b.units.some((u) => !u.fallen && u.side === 'ally' && Math.hypot(u.x - sh.x, u.z - sh.z) <= MODE.cartNear)
          && !b.units.some((u) => !u.fallen && u.side === 'enemy' && u.rising <= 0 && Math.hypot(u.x - sh.x, u.z - sh.z) <= MODE.cartBlock);
        (this.cartRing.material as THREE.MeshBasicMaterial).opacity = rolling ? 0.75 : 0.3 + 0.15 * Math.sin(b.t * 4);
      }
    }
    for (const f of this.fires) { // flicker, and a spark now and then
      const t = performance.now() / 1000;
      f.flames.forEach((m, i) => {
        const k = 0.75 + 0.25 * Math.sin(t * (9 + i * 2.3) + i * 1.7) + 0.1 * Math.sin(t * 23 + i);
        m.scale.set(i ? 0.7 : 1, (i ? 0.8 : 1.15) * k, i ? 0.7 : 1);
      });
      f.light.intensity = 1.9 + 0.5 * Math.sin(t * 11) * Math.sin(t * 7.3);
      if (Math.random() < 0.04) this.burst(new THREE.Vector3(f.x, f.y + 0.5, f.z), '#ffb04a', 1, 0.9, new THREE.Vector3(0, 1, 0), 0.035, 0.7, f.y);
    }
    for (const r of this.streetRings) { // 시가전's rings: blue once ours, orange while the Crown's, filling as it is taken
      const st = b.street; if (!st) break;
      const rim = r.rim.material as THREE.MeshBasicMaterial;
      if (r.kind === 'district') {
        const d = st.districts[r.i], f = d.ours ? 1 : Math.min(1, d.held / STREET.capture);
        r.fill.scale.setScalar(Math.max(0.001, f)); rim.color.setHex(d.ours ? 0x69b8ff : 0xffb747); rim.opacity = d.ours ? 0.55 : 0.6 + 0.3 * Math.sin(b.t * 4);
      } else {
        const p = st.prisons[r.i]; r.rim.visible = r.fill.visible = !p.freed;
        r.fill.scale.setScalar(Math.max(0.001, Math.min(1, p.held / STREET.freeTime))); rim.opacity = 0.6 + 0.3 * Math.sin(b.t * 4);
      }
    }
    if (this.flagRing && b.flag) {
      const f = Math.min(1, b.flag.held / (b.island.coastAssault ? 3 : MODE.flagTime));
      this.flagRing.fill.scale.setScalar(Math.max(0.001, f));
      (this.flagRing.rim.material as THREE.MeshBasicMaterial).opacity = f >= 1 ? 1 : 0.45 + 0.3 * Math.sin(b.t * 4);
    }
    this.seals.forEach((s, i) => { // a grave's disc grows as it is stood on, and settles to a still gold when shut
      const f = Math.min(1, b.seals![i] / GOAL.sealTime);
      s.fill.scale.setScalar(Math.max(0.001, f));
      if (f >= 1 && !s.done) { s.done = true; (s.fill.material as THREE.MeshBasicMaterial).opacity = 0.6; (s.rim.material as THREE.MeshBasicMaterial).opacity = 1; }
      else if (!s.done) (s.rim.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.3 * Math.sin(b.t * 4);
    });
    for (const f of this.fans) {
      f.t += dt;
      const m = f.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = f.t < GENERAL.windup ? 0.3 + 0.35 * (f.t / GENERAL.windup) : Math.max(0, 0.65 - (f.t - GENERAL.windup) * 2.5);
      if (!f.at) f.mesh.position.set(f.u.x, f.mesh.position.y, f.u.z); // the jarl's axe mark stays where it was put
    }
    for (const f of this.fans.filter((f) => f.t > GENERAL.windup + 0.3 || f.u.fallen)) {
      this.scene.remove(f.mesh);
      f.mesh.geometry.dispose();
      const materials = Array.isArray(f.mesh.material) ? f.mesh.material : [f.mesh.material];
      for (const material of materials) material.dispose();
    }
    this.fans = this.fans.filter((f) => f.t <= GENERAL.windup + 0.3 && !f.u.fallen);
    this.marks = this.marks.filter((m) => {
      m.t += dt;
      const gone = m.t > m.life + 0.35 || !!m.follow?.fallen || !!m.by?.fallen || b.phase === 'over'; // a felled boss's warnings go with it
      if (gone) { this.scene.remove(m.mesh); m.mesh.geometry.dispose(); (m.mesh.material as THREE.Material).dispose(); return false; }
      const o = m.t < m.warn ? 0.2 + (m.peak - 0.2) * (m.t / m.warn) + 0.12 * Math.sin(m.t * 14) : m.t < m.life ? m.peak : m.peak * (1 - (m.t - m.life) / 0.35);
      (m.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, o);
      if (m.follow) m.mesh.position.set(m.follow.x, groundAt(this.b!.island, m.follow.x, m.follow.z) + 0.08, m.follow.z);
      return true;
    });

    // who stands where, for the waiting ones to watch the nearest foe
    const up = b.units.filter((o) => !o.fallen && o.rising <= 0);
    const waveSoon = b.wave < b.waves.length && b.t >= b.nextWave - BATTLE.waveWarning && !silentWave(b, b.wave);
    for (const u of b.units) {
      let v = this.units.get(u.id);
      if (!v) { v = this.makeUnit(u); this.units.set(u.id, v); }
      if (v.emerging && (u.rising <= 0 || !u.walkIn)) {
        v.fig.fadeOut(0,true); v.emerging=false;
      }
      if (this.intro && this.landingUnit(v, real)) continue;
      if (this.march && this.marchUnit(v, real)) continue;
      if (u.fallen) {
        if (!v.root.visible) continue; // gone from the field: nothing left to move or draw
        if (v.sea) { this.overboard(v, dt); continue; }
        if (u.fled) { // into the boat: gone below the gunwale
          v.ring.visible = false;
          v.root.position.y -= dt * 0.9;
          if (v.root.position.y < -1.5) { this.scene.remove(v.root); v.root.visible = false; }
          continue;
        }
        if (v.body) this.tumble(v, dt);
        v.fig.update(dt, false);
        v.ring.visible = false;
        const lying = v.body ? v.body.rest : (v.gone += dt); // a thrown body's clock starts once it comes to rest
        if (v.body && v.body.rest >= BODY.crumbleAt && !v.body.crumbled) v.body.crumbled = true; // a thrown body stays as it landed: no second fall, no flash
        // on the ground till its time, then down into it, fading as it goes
        const k = Math.min(1, Math.max(0, lying - BODY.sinkAt) / (BODY.goneAt - BODY.sinkAt));
        if (!v.body) { v.deadY ??= v.root.position.y; v.root.position.y = v.deadY - k * BODY.sinkDepth; }
        else if (v.body.rest >= 0) v.root.position.y = v.body.pos.y - k * BODY.sinkDepth;
        if (k > 0) v.fig.fadeOut(k);
        if (lying > BODY.goneAt || v.root.position.y < -3) { this.scene.remove(v.root); v.root.visible = false; }
        continue;
      }
      const ladder = u.tile && (u.scaling === u.tile || u.tile.stair) ? siegeLadder(b.island,u.tile,true) : null;
      const climb = ladder?.at(u.x,u.z);
      const cached = v.groundSample;
      const target = cached && cached.x === u.x && cached.z === u.z && cached.tile === u.tile
        ? cached.height : (u.tile ? standAt(b.island, u.x, u.z, u.tile) : groundAt(b.island, u.x, u.z));
      if (!cached || cached.x !== u.x || cached.z !== u.z || cached.tile !== u.tile)
        v.groundSample = { x: u.x, z: u.z, tile: u.tile, height: target };
      if (climb && climb.k > 0) {
        const top = u.tile.ramp >= 0 ? b.island.tiles.get(key({ q: u.tile.q + DIRS[u.tile.ramp].q, r: u.tile.r + DIRS[u.tile.ramp].r })) : undefined, walk = top && WALK_FLOOR.get(b.island)?.get(top);
        v.y = climb.y + (walk !== undefined && ladder ? (walk - ladder.y1) * climb.k : 0); v.fallV = 0; // up onto the walk's stone as drawn, not the hex's lower top
      } else if (target < v.y - 0.3 || (v.fallV ?? 0) > 0) { // a drop (off a cliff): it falls, it doesn't glide
        v.fallV = (v.fallV ?? 0) + BODY.g * dt;
        v.y = Math.max(target, v.y - v.fallV * dt);
        if (v.y <= target) v.fallV = 0;
      } else v.y += (target - v.y) * Math.min(1, dt * 12);
      const far = Math.hypot(u.x - v.sx, u.z - v.sz);
      if (far > 1.5 && (u.rising > 0 || u.fallen)) { v.sx = u.x; v.sz = u.z; v.dashing = false; } // set down somewhere new (coming in): no gliding across
      else if (far > 1.5 || (v.dashing && far > 0.05)) { // moved in a flash by a skill (a harpoon's pull, a hero's leap): it rushes there, fast but seen
        v.dashing = true;
        const go = Math.min(far, dt * (u.side === 'enemy' ? DASH.pulled : DASH.rush) * Math.max(1, far / 4));
        v.sx += ((u.x - v.sx) / far) * go; v.sz += ((u.z - v.sz) / far) * go;
      } else {
        v.dashing = false;
        const m = v.glide ??= { vx: 0, vz: 0, x: v.sx, z: v.sz };
        if (m.x !== v.sx || m.z !== v.sz) m.vx = m.vz = 0; // set down by something else since
        if (dt > 0) { // a start and a stop take a moment, and lean the body
          const e = Math.exp(-GLIDE.w * dt), px = v.sx - u.x, pz = v.sz - u.z, tx = (m.vx + GLIDE.w * px) * dt, tz = (m.vz + GLIDE.w * pz) * dt;
          const vx = (m.vx - GLIDE.w * tx) * e, vz = (m.vz - GLIDE.w * tz) * e;
          const lean = this.inFrame(v, (vx - m.vx) / dt, (vz - m.vz) / dt), l = Math.hypot(lean.x, lean.z) * GLIDE.lean, f = l > GLIDE.most ? GLIDE.most / l : 1;
          v.fig.drive.x = lean.x * GLIDE.lean * f; v.fig.drive.z = lean.z * GLIDE.lean * f;
          m.vx = vx; m.vz = vz; v.sx = u.x + (px + tx) * e; v.sz = u.z + (pz + tz) * e;
        }
        m.x = v.sx; m.z = v.sz;
      }
      const sh = this.entry?.id === u.id ? this.entry : null;
      if (sh) { // 보스 입장: it walks the last steps in while all else holds still
        const k = THREE.MathUtils.smoothstep((sh.t - 0.25) / 1.9, 0, 1);
        v.sx = sh.sx + (u.x - sh.sx) * k; v.sz = sh.sz + (u.z - sh.sz) * k;
        v.y = groundAt(b.island, v.sx, v.sz);
        v.running = sh.t > 0.25 && k < 0.98 && Math.hypot(u.x - sh.sx, u.z - sh.sz) > 0.3;
        v.root.rotation.y = Math.hypot(u.x - sh.sx, u.z - sh.sz) > 0.3 ? Math.atan2(u.x - sh.sx, u.z - sh.sz) : this.yaw - 0.45; // toward the camera
      }
      if (v.misty) { const haze = sh ? 1 - THREE.MathUtils.smoothstep(sh.t, 0.2, 1.3) : 0; v.fig.fadeOut(haze, true); v.misty = haze > 0; }
      v.root.position.set(v.sx, v.y, v.sz);
      // the nearest foe: near enough (or a wave about to rise) and it stands ready; standing still, it turns to watch it
      let near: Unit | null = null, nd = 12;
      for (const o of up) if (o.side !== u.side) {
        const dx = o.x - u.x, dz = o.z - u.z;
        if (dx * dx + dz * dz > nd * nd) continue;
        const d = Math.hypot(dx, dz);
        if (d < nd) { nd = d; near = o; }
      }
      v.fig.alert = nd < 9 || (waveSoon && u.side === 'ally') ? 1 : 0;
      const watching = !v.running && near && nd < 12 && !(u.foe && !u.foe.fallen) && !(u.atWork !== undefined && b.t - u.atWork < 0.6);
      let dyaw = (watching ? Math.atan2(near!.x - u.x, near!.z - u.z) : u.facing) - v.root.rotation.y;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      // a turn of more than a right angle held for only a moment (pushed back and forth while stuck) is not followed at full speed
      v.root.rotation.y += dyaw * Math.min(1, dt * (watching ? 3 : Math.abs(dyaw) > 1.8 ? 4 : 8));
      { // 무빙샷: a mounted archer with a mark in bow reach turns in the saddle toward it, whichever way the horse runs
        const st = UNITS[u.kind], f = u.foe;
        let turn = 0;
        if (st.mounted && st.ranged && f && !f.fallen && (st.quiver === undefined || (u.arrows ?? 0) > 0) && Math.hypot(f.x - u.x, f.z - u.z) <= st.range + 1.5) {
          turn = Math.atan2(f.x - u.x, f.z - u.z) - v.root.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        }
        if (u.hk === 'bayar' && u.rideMark !== undefined && b.t - (u.rideMarkAt ?? -9) < 1.8) { // 달리며 쏘기: on foot, eyes on the mark while it runs
          const m = b.units.find((o) => o.id === u.rideMark);
          if (m && !m.fallen && m.hp > 0) { turn = Math.atan2(m.x - u.x, m.z - u.z) - v.root.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); }
        }
        v.fig.riderTurn = turn;
      }
      { // 보스 고유 모션: the whole figure turned, reared or leant for the move under way
        const g = u.gen as General | undefined;
        let rx = 0, rz = 0;
        if (g?.pose && (g.poseUntil ?? 0) > b.t) {
          const left = (g.poseUntil ?? 0) - b.t, since = b.t - (g.poseFrom ?? b.t), env = Math.min(1, left * 3, since * 4);
          if (g.pose === 'spin') v.root.rotation.y += dt * 13 * Math.min(1, since * 1.5); // 회전베기: round and round, gathering speed
          else if (g.pose === 'rear') rx = -0.5 * env; // the horse up on its hind legs
          else if (g.pose === 'lance') rx = 0.14 * env; // lance down, leaning into it
          else if (g.pose === 'raise' && !v.fig.busy) v.fig.play('cheer'); // the arm held up
          else if (g.pose === 'hook') rx = 0.1 * env;
        }
        if (g && u.kind === 'wolfKhan' && g.aim !== undefined) { // 뒤돌아 쏘기: it turns in the saddle to its mark
          const f = b.units.find((o) => o.id === g.aim);
          if (f && !f.fallen) { let t = Math.atan2(f.x - u.x, f.z - u.z) - v.root.rotation.y; t = Math.atan2(Math.sin(t), Math.cos(t)); v.fig.riderTurn = t; }
        }
        if (((this.dazed.get(u.id) ?? 0) > this.clock || (u.openTill ?? 0) > b.t) && u.stun > 0) rz = 0.16 * Math.sin(this.clock * 9); // reeling
        if (sh && UNITS[u.kind].mounted && sh.t > 2.15 && sh.t < 3.2) rx = -0.55 * Math.sin(Math.PI * (sh.t - 2.15) / 1.05); // 입장: the horse rears
        let lift = 0;
        v.fig.couch = !!u.lanceDash; // 창끝 돌파: couched for the ride
        v.fig.planted = !!u.planted && u.hp > 0; // 은고개: the pavise down while it stands
        if (UNITS[u.kind].bigWall) { // 거목 방벽: the great shield driven into the ground after a second standing, a puff of earth as it bites
          const wall = u.hp > 0 && !u.fallen && !u.shattered && b.t - (u.movedAt ?? -99) >= 1;
          if (wall && !v.fig.wall) v.wallAt = this.clock;
          if (v.wallAt !== undefined && this.clock - v.wallAt >= 0.36) { const f = new THREE.Vector3(Math.sin(v.root.rotation.y), 0, Math.cos(v.root.rotation.y)); this.burst(v.root.position.clone().addScaledVector(f, 0.35).setY(v.y + 0.05), '#8a7a5a', 8, 1.1, null, 0.07, 0.5, v.y); v.wallAt = undefined; }
          v.fig.wall = wall;
        }
        if (u.lanceDash && Math.random() < dt * 14) this.burst(v.root.position.clone().setY(v.y + 0.05), '#cdbf9a', 5, 1.3, null, 0.08, 0.6, v.y); // dust kicked up behind the gallop
        if (u.leap) { // 피의 도약: up on an arc over the ground line the battle carries it along; the axes go up in time to come down at the landing
          const L = u.leap, k = Math.min(1, (b.t - L.t0) / L.dur), span = Math.hypot(L.tx - L.fx, L.tz - L.fz);
          lift = 4 * (1.1 + 0.22 * span) * k * (1 - k); // a high leap: well over head height at its top
          if (v.leapAt !== L.t0 && b.t - L.t0 >= L.dur - 0.36) { v.leapAt = L.t0; v.fig.leapChop(); }
          v.leapLanding = true;
        } else if (v.leapLanding) { v.leapLanding = false; this.burst(v.root.position.clone().setY(v.y + 0.08), '#cdbf9a', 16, 2.4, null, 0.1, 0.7, v.y); } // the dust of the landing
        if (v.drop) { // 굴러떨어짐: over and over down the slope, then flat on its back while stunned, then up again
          const d = v.drop, ROLL = 0.5, TURNS = Math.PI * 2.5; // one whole turn and a quarter: it lands on its back
          d.t += dt;
          v.root.rotation.order = 'YXZ'; // the pitch in its own frame, after the heading: head over heels along the fall
          v.root.rotation.y = d.yaw;
          let a: number;
          if (d.t < ROLL) { const k = d.t / ROLL; a = TURNS * (1 - (1 - k) * (1 - k)); } // fast at first, slowing as it lands
          else if (u.stun > 0.3 && d.up === 0) a = TURNS; // lying there
          else { d.up = Math.min(1, d.up + dt / 0.35); a = TURNS + (Math.PI * 2 - TURNS) * THREE.MathUtils.smoothstep(d.up, 0, 1); } // gets up
          rx = -a; rz = 0;
          lift = Math.max(0, -Math.cos(a)) * 0.75 + Math.abs(Math.sin(a)) * 0.12; // the pivot is the feet: keep the head out of the ground while it rolls
          if (d.up >= 1) { v.drop = undefined; rx = 0; lift = 0; v.root.rotation.order = 'XYZ'; }
        }
        if (lift) v.root.position.y = v.y + lift;
        if (g || v.root.rotation.x || v.root.rotation.z || rx || rz) { v.root.rotation.x = rx; v.root.rotation.z = rz; }
      }
      if (dt > 0) {
        v.speed += (Math.hypot(v.sx - v.last.x, v.sz - v.last.z) / dt - v.speed) * Math.min(1, dt * 5);
        v.running = v.speed > (v.running ? 0.35 : 0.8);
        if (v.running) v.fig.stepRate = THREE.MathUtils.clamp(v.speed / (UNITS[u.kind].mounted || UNITS[u.kind].charge ? 4 : 2.3), 0.55, 1.5); // 0.244: feet keep time with the ground covered
      }
      v.last.set(v.sx, 0, v.sz);
      // 상륙: aboard, out of sight; then off the prow and up the beach to where it stands
      let landing = false;
      if (u.landAt !== undefined && u.rising > 0) {
        const sh = this.ships[u.landAt];
        const wade = u.wade ?? RAID.wade;
        const deck = sh ? this.deckSpot(u, u.landAt, sh) : null; // 0.244.6: aboard, standing on the deck as the boat comes in
        if (u.rising > wade && deck && sh!.g.visible) {
          v.root.visible = true; v.deck = deck;
          v.sx = deck.x; v.sz = deck.z; v.last.set(deck.x, 0, deck.z); v.y = deck.y; v.speed = 0; v.running = false;
          v.root.position.set(deck.x, deck.y, deck.z); v.root.rotation.y = deck.face;
          landing = true;
        } else v.root.visible = u.rising <= wade;
        if (sh && u.rising <= wade) {
          const k = 1 - u.rising / wade, bx = v.deck?.x ?? sh.gx, bz = v.deck?.z ?? sh.gz; // over the side from where he stood (else off the rail nearest the landing), then up the beach
          if (b.realm === 'pirates' && v.deck) { // 0.244.7 해적단: a rope from the masthead, one swing over the water, down on the beach
            const fly = Math.min(1, k / 0.75), e = fly * fly * (3 - 2 * fly); // the swing takes most of the time, then a step or two
            sh.g.updateMatrixWorld();
            const top = new THREE.Vector3(0, 1.55, -0.05).applyMatrix4(sh.g.matrixWorld);
            const land = groundAt(b.island, u.x, u.z), lx = bx + (u.x - bx) * Math.min(1, e * 0.9 + k * 0.1), lz = bz + (u.z - bz) * Math.min(1, e * 0.9 + k * 0.1);
            const base = v.deck.y + (land - v.deck.y) * e, y = fly < 1 ? base + Math.sin(Math.PI * e) * 1.2 : Math.max(groundAt(b.island, lx, lz), SEA_Y);
            v.sx = lx; v.sz = lz; v.y = y; v.last.set(lx, 0, lz); v.speed = 0; v.running = fly >= 1;
            v.root.position.set(lx, y, lz); v.root.rotation.y = Math.atan2(u.x - bx, u.z - bz);
            if (!v.rope) { v.rope = new THREE.Mesh(ROPE_GEO, ROPE_MAT); v.rope.castShadow = true; this.world.add(v.rope); this.onRopeSwing(); }
            v.rope.visible = fly < 0.92;
            if (v.rope.visible) { const hand = new THREE.Vector3(lx, y + 1.0, lz); v.rope.position.copy(top); v.rope.lookAt(hand); v.rope.scale.set(1, 1, top.distanceTo(hand)); }
            if (fly >= 1 && !v.landed) { // 착지: a puff of sand under his feet
              v.landed = true;
              for (let n = 0; n < 4; n++) {
                const mesh = this.takeDust('#c9b48e', 0.3), a2 = n * 1.57 + Math.random();
                mesh.position.set(lx + Math.cos(a2) * 0.15, y + 0.05, lz + Math.sin(a2) * 0.15); mesh.scale.set(0.6, 0.35, 0.6); this.scene.add(mesh);
                this.dusts.push({ mesh, velocity: new THREE.Vector3(Math.cos(a2) * 0.5, 0.2, Math.sin(a2) * 0.5), life: 0, max: 0.5, floor: y });
              }
            }
            landing = true;
          } else {
          // 0.245.1: as in 4장's landing — one hop over the rail from where he stood, down knee-deep into the shallows off the bow,
          // then a wade up onto the sand (was: a glide from the deck straight over the water)
          const HOP_K = 0.32, side = (u.id % 2 ? 1 : -1) * 0.18;
          const ox = sh.gx + Math.cos(sh.g.rotation.y) * side, oz = sh.gz - Math.sin(sh.g.rotation.y) * side; // just past the rail, men going down either side
          const wet = (x: number, z: number) => Math.max(groundAt(b.island, x, z), SEA_Y - 0.25);
          if (k < HOP_K && v.deck) {
            const h = k / HOP_K, to = wet(ox, oz), rail = v.deck.y + 0.42;
            const lift = Math.max(0, rail - (v.deck.y + to) / 2) * 4; // a parabola whose peak just clears the rail
            const x = bx + (ox - bx) * h, z = bz + (oz - bz) * h, y = v.deck.y + (to - v.deck.y) * h + lift * h * (1 - h);
            v.sx = x; v.sz = z; v.y = y; v.last.set(x, 0, z); v.speed = 0; v.running = false;
            v.root.position.set(x, y, z); v.root.rotation.y = Math.atan2(ox - bx, oz - bz);
          } else {
            const sx0 = v.deck ? ox : bx, sz0 = v.deck ? oz : bz, f = v.deck ? (k - HOP_K) / (1 - HOP_K) : k;
            const x = sx0 + (u.x - sx0) * f, z = sz0 + (u.z - sz0) * f;
            v.sx = x; v.sz = z; v.y = Math.max(groundAt(b.island, x, z), SEA_Y - 0.25 + 0.25 * f); // knee-deep off the bow, then up the sand
            v.root.position.set(x, v.y, z);
            v.root.rotation.y = Math.atan2(u.x - sx0, u.z - sz0);
          }
          landing = true;
          }
        }
      } else if (u.landAt !== undefined && !v.root.visible) v.root.visible = true;
      if (v.rope && v.rope.visible && !(u.landAt !== undefined && u.rising > 0)) v.rope.visible = false; // ashore: the rope swings back to the ship
      if (u.entryWalk && u.rising > 0) landing=true; // walking animation follows simulated ground coordinates
      if (u.walkIn && u.rising > 0) { // 능선 대회전: in out of the mist, at a walk, to where it stands
        const w = u.walkIn, k = 1 - u.rising / w.t, x = w.x + (u.x - w.x) * k, z = w.z + (u.z - w.z) * k;
        v.sx = x; v.sz = z; v.last.set(x, 0, z); v.y = groundAt(b.island, x, z); v.root.position.set(x, v.y, z);
        v.root.rotation.y = Math.atan2(u.x - w.x, u.z - w.z); v.root.visible = true;
        if (b.island.convoy || isIsleBoss(u.kind) || u.kind === 'banditAssassin') {
          const haze = 1-THREE.MathUtils.smoothstep(k,0,0.8);
          if(haze>0 || v.emerging) v.fig.fadeOut(haze,true);
          v.emerging = haze>0;
        }
        landing = true;
      }

      const foe = u.foe && !u.foe.fallen ? u.foe : null;
      const fighting = !!foe && Math.hypot(foe.x - u.x, foe.z - u.z) < UNITS[u.kind].range + 1.2;
      if (u.ammo !== undefined) v.fig.setThrowAvailable(u.ammo>0);
      if (hasSwordSwap(u.kind)) v.fig.setCitadelWeapon(citadelWeaponBlend(u, b.t));
      const charging = mountedCharging(u);
      const anticipation = !v.running && !landing && !charging ? attackAnticipation(b, u, v.fig.anticipationWindow) : null;
      if (anticipation === null) v.fig.cancelPreparation();
      else v.fig.prepare(u.cd, anticipation);
      v.fig.update(sh ? real : dt, (v.running && u.rising <= 0) || landing, fighting && !sh, charging);

      if (ladder && climb && climb.k>0 && !v.drop && !u.leap) {
        // the battle holds a climber to the rails itself (battle.ts onLadder): drawn on the near side of the ladder as it stands
        // there (a wall's leans out from the battle's own line: he hung in the air behind it), up to the top, then in over it
        const r = LADDER_LINE.get(u.tile) ?? ladder, full = v.y - climb.y + ladder.y0 + (ladder.y1 - ladder.y0) * climb.k, up = Math.min(1, climb.k / 0.88);
        const topY = ladder.y1 + (climb.k > 0 ? (full - climb.y) / climb.k : 0), y = ladder.y0 + (topY - ladder.y0) * up;
        const at = (y - r.y0) / (r.y1 - r.y0), rx = r.head.x - r.foot.x, rz = r.head.z - r.foot.z, rl = Math.hypot(rx, rz) || 1;
        const on = THREE.MathUtils.smoothstep(climb.k, 0, 0.14) * (1 - THREE.MathUtils.smoothstep(climb.k, 0.88, 1));
        v.root.position.set(THREE.MathUtils.lerp(v.sx, r.foot.x + rx * at - rx / rl * LADDER_STAND, on), y + 0.2 * Math.sin(Math.PI * THREE.MathUtils.clamp((climb.k - 0.84) / 0.16, 0, 1)), THREE.MathUtils.lerp(v.sz, r.foot.z + rz * at - rz / rl * LADDER_STAND, on));
        v.root.rotation.set(0,ladder.yaw,0);
        v.ring.visible=false;
        if(!fighting) v.fig.onLadder(climb.k*ladder.rungs);
      } else v.ring.visible=u.side==='ally'||!!u.marked; // back on once off the rungs (망루 꼭대기에서도 발밑 원)
      if (u.side === 'ally') {
        const sel = this.selected.has(u.id) && !u.fallen;
        if (sel && !v.wasSel) v.selAt = this.clock; // 선택 순간에만 0.4초 맥동 (상시 맥동은 위험 표시와 겹친다)
        v.wasSel = sel;
        const pulse = sel && v.selAt !== undefined ? Math.sin(Math.PI * Math.min(1, (this.clock - v.selAt) / 0.4)) : 0;
        // gold: a hired man, or a soldier in line under the king's banner
        const gold = u.armyId === -1; // a hired man (계약 용병단)
        (v.ring.material as THREE.MeshBasicMaterial).color.copy(sel ? SEL_CORE : u.danger ? DANGER_RING : gold ? GOLD : u.legion ? LEGION : ALLY);
        // 선택이 있으면 비선택 아군 링을 흐리게 해 대비를 만든다 (위험 표시는 유지)
        const dim = this.selected.size > 0 && !sel;
        (v.ring.material as THREE.MeshBasicMaterial).opacity = sel ? 0.95 : u.danger ? 0.6 + 0.35 * Math.sin(this.clock * 9) : dim ? (u.hero ? 0.45 : 0.2) : u.hero ? 0.95 : u.legion ? 0.35 : 0.5; // 위험 병사: an orange ring that throbs
        const ringScale = sel ? 1.3 * (1 + 0.3 * pulse) : 1;
        v.ring.scale.set(ringScale, ringScale, 1);
        v.selRim.visible = sel && v.ring.visible;
        const rimScale = 1 + 0.3 * pulse;
        v.selRim.scale.set(rimScale, rimScale, 1);
        v.selMark.visible = sel;
        if (sel) {
          v.selMark.position.y = v.selMark.userData.baseY + 0.035 * Math.sin(this.clock * 3 + u.id);
          const markScale = 1 + 0.5 * pulse;
          v.selMark.scale.setScalar(markScale);
        }
      }
      if (u === entrant && !this.shownBoss && (u.rising > 0 || v.unseen)) { v.unseen = true; v.root.visible = false; if (v.rope) v.rope.visible = false; } // 보스 입장: not up out of the ground with its men and then in again; first seen as it walks in
      else if (v.unseen) { v.unseen = false; v.root.visible = true; }
    }

    // 돌격: a charging rider throws up a thick trail of earth behind it
    for (const v of this.units.values()) {
      const dashTrail = !!v.dashing; // dragged or rushing: a streak of dust behind it
      const gallopIn = v.unit.rising > 0 && v.unit.entryAt !== undefined && this.b?.realm === 'wolf' && !!UNITS[v.unit.kind].mounted; // 푸른늑대: riders gallop in under their own dust
      if (!(mountedCharging(v.unit) || gallopIn || dashTrail) || Math.random() > dt * 22 || this.dusts.length > 70) continue;
      const u = v.unit, back = new THREE.Vector3(-Math.sin(u.facing), 0, -Math.cos(u.facing));
      const mesh = this.takeDust('#b9a17b', 0.34);
      mesh.position.set(u.x, v.y + 0.06, u.z).addScaledVector(back, 0.45 + Math.random() * 0.2);
      mesh.scale.set(0.8, 0.45, 0.8);
      this.scene.add(mesh);
      const drift = back.clone().multiplyScalar(0.5 + Math.random() * 0.3); drift.y = 0.25;
      this.dusts.push({ mesh, velocity: drift, life: 0, max: 0.6 + Math.random() * 0.25, floor: v.y });
    }
    // Running ranks kick up a little earth. Stagger the puffs so a large army stays cheap on mobile.
    this.dustClock += dt;
    if (this.dustClock >= 0.14) {
      this.dustClock %= 0.14;
      const movers = [...this.units.values()].filter((v) => !v.unit.fallen && v.running && v.speed > 1.4);
      if (movers.length) {
        const count = Math.min(5, movers.length, Math.max(0, 42 - this.dusts.length));
        for (let i = 0; i < count; i++) {
          const v = movers[(this.dustCursor + i) % movers.length], u = v.unit;
          const back = new THREE.Vector3(-Math.sin(u.facing), 0, -Math.cos(u.facing));
          const at = new THREE.Vector3(u.x, v.y + 0.045, u.z).addScaledVector(back, 0.22);
          const mesh = this.takeDust('#bca889', 0.24);
          mesh.position.copy(at);
          mesh.scale.set(0.55, 0.32, 0.55);
          this.scene.add(mesh);
          const drift = back.clone().multiplyScalar(0.25 + Math.random() * 0.2);
          drift.x += (Math.random() - 0.5) * 0.25;
          drift.z += (Math.random() - 0.5) * 0.25;
          this.dusts.push({ mesh, velocity: drift, life: 0, max: 0.48 + Math.random() * 0.22, floor: v.y });
        }
        this.dustCursor = (this.dustCursor + count) % movers.length;
      }
    }
    for (const p of this.dusts) {
      p.life += dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.position.y = p.floor + 0.045 + Math.sin(p.life * 8) * 0.018;
      const k = Math.min(1, p.life / p.max);
      p.mesh.scale.set(0.55 + k * 0.85, 0.32 + k * 0.28, 0.55 + k * 0.85);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.24 * (1 - k);
      if (p.life >= p.max) this.releaseDust(p.mesh);
    }
    this.dusts = this.dusts.filter((p) => p.life < p.max);

    // fog drifts in and out
    const f = this.fog.userData.level ?? 0;
    const level = f + (this.fogTarget - f) * Math.min(1, dt * 1.5);
    this.fog.userData.level = level;
    this.fog.children.forEach((c, i) => {
      const m = c as THREE.Mesh;
      (m.material as THREE.MeshLambertMaterial).opacity = 0.6 * level;
      m.position.y = m.userData.y + Math.sin(b.t * 0.8 + i) * 0.15;
      m.rotation.y += dt * 0.1 * ((i % 2) - 0.5);
    });
    if (level < 0.01 && this.fogTarget === 0 && this.fog.children.length) this.clearFog();

    for (const bolt of this.bolts) {
      bolt.t = bolt.shellOwner?.fallen ? 1 : bolt.t + dt / bolt.dur;
      const at = (k: number) => new THREE.Vector3().lerpVectors(bolt.from, bolt.to, k).setY(bolt.from.y + (bolt.to.y - bolt.from.y) * k + bolt.arc * 4 * k * (1 - k));
      const k = Math.min(1, bolt.t);
      bolt.mesh.position.copy(at(k));
      if (bolt.mesh.userData.spin) bolt.mesh.rotation.x += bolt.mesh.userData.spin * dt; // a stone or an axe tumbles end over end
      else bolt.mesh.lookAt(at(Math.min(1.02, k + 0.02))); // nose along the flight
      // Keep the battle camera steady during the arrow flight. The finisher
      // camera starts only on impact and frames the actual defeated target.
      if (bolt.t >= 1) {
        const held = bolt.held; bolt.held = undefined; bolt.pending = 0;
        for (const e of held ?? []) this.onEvent(e); // the hit (and a fall) shows as the arrow lands, not as it leaves the string
        if (bolt.finisher) this.playFinisher(bolt.shooterId, bolt.targetId);
        this.scene.remove(bolt.mesh);
        bolt.mesh.geometry.dispose();
        const materials = Array.isArray(bolt.mesh.material) ? bolt.mesh.material : [bolt.mesh.material];
        for (const material of materials) material.dispose();
      }
    }
    this.bolts = this.bolts.filter((x) => x.t < 1);

    for (const p of this.trails) {
      p.life += dt;
      const material = p.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = Math.max(0, 1 - p.life / p.max) * (p.max > 0.18 ? 0.82 : 0.68);
      if (p.life >= p.max) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); material.dispose(); }
    }
    this.trails = this.trails.filter((p) => p.life < p.max);

    for (const p of this.bits) {
      p.life += dt;
      p.v.y -= 9 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < p.floor) { p.m.position.y = p.floor; p.v.set(p.v.x * 0.4, Math.abs(p.v.y) * 0.25, p.v.z * 0.4); p.spin.multiplyScalar(0.5); }
      p.m.rotation.x += p.spin.x * dt; p.m.rotation.z += p.spin.z * dt;
      p.m.scale.setScalar(p.size * Math.max(0.01, 1 - Math.max(0, p.life - p.max * 0.6) / (p.max * 0.4)));
      if (p.life >= p.max) this.releaseBit(p.m);
    }
    this.bits = this.bits.filter((p) => p.life < p.max);
    if (this.shards.length) this.moveShards(dt);

    if (this.routeLines) {
      this.routeTime -= real;
      (this.routeLines.material as THREE.LineBasicMaterial).opacity=Math.min(.95,Math.max(0,this.routeTime)*1.2);
      if (this.routeTime <= 0) { this.clearAidLine(this.routeLines); this.routeLines=null; }
    }
    if (!this.aiming) this.markerT -= real;
    this.marker.visible = this.markerT > 0;
    if (this.markerNote && this.notePos) { // the ground's word over the spot just ordered: stays a little longer than the ring
      const show = this.markerT > -0.9 && !!this.b;
      this.markerNote.hidden = !show;
      if (show) {
        const p = new THREE.Vector3(this.notePos.x, this.floorAt(this.notePos.x, this.notePos.z) + 0.9, this.notePos.z).project(this.camera);
        this.markerNote.style.transform = `translate(${((p.x + 1) / 2) * this.canvas.clientWidth}px, ${((1 - p.y) / 2) * this.canvas.clientHeight}px) translate(-50%, -100%)`;
        this.markerNote.style.opacity = String(Math.min(1, (this.markerT + 0.9) * 2));
      }
    }
    if (this.markerOn && this.marker.visible) this.marker.position.set(this.markerOn.x, (this.units.get(this.markerOn.id)?.y ?? this.floorAt(this.markerOn.x, this.markerOn.z, this.markerOn.tile)) + 0.06, this.markerOn.z);
    (this.marker.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.markerT * 1.5);
    this.marker.scale.setScalar(1 + Math.max(0, this.markerT - 0.6) * 2.5); // a small ring that tightens onto the spot

    this.updateFinisher(real);
    if (this.glideTo) {
      if (this.finisher) this.glideTo = null;
      else { this.focus.lerp(this.glideTo, Math.min(1, real * 9)); if (this.focus.distanceTo(this.glideTo) < 0.02) { this.focus.copy(this.glideTo); this.glideTo = null; } }
    }
    if (this.walled() && !this.intro && !this.march && this.camera.zoom < this.minZoom()) { this.camera.zoom = this.minZoom(); this.camera.updateProjectionMatrix(); }
    this.keepOnGround();
    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, real * 8);
    this.dist += (this.distTarget - this.dist) * Math.min(1, real * 1.5);
    const pitch = 0.6;
    const offset = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch)).multiplyScalar(this.dist);
    this.camera.position.copy(this.focus).add(offset);
    if (this.shake > 0.002) { // a heavy blow jolts the camera, briefly
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-real * 16);
    }
    if (this.flora) { // the wind runs on real time (it keeps blowing while the fight is paused); bodies push as they stand
      const bodies: { x: number; z: number; big: boolean }[] = [];
      for (const v of this.units.values()) if (v.root.visible && !v.unit.fallen) bodies.push({ x: v.root.position.x, z: v.root.position.z, big: !!UNITS[v.unit.kind].mounted });
      this.flora.update(real, this.clock, bodies);
    }
    this.camera.lookAt(this.focus);
    this.fitSun();
    this.spreadBodies();
    this.renderer.render(this.scene, this.camera);
    this.drawStars();
    this.drawTags(real);
  }

  private updateFinisher(real: number) {
    const f = this.finisher;
    if (!f) return;
    f.t += real;
    const smooth = (x: number) => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
    const target = this.units.get(f.targetId);
    if (target && target.root.visible && target.root.position.y > -2) {
      const aim = this.finisherAim(this.units.get(f.byId), target, f.ranged);
      f.toFocus.lerp(aim, Math.min(1, real * 6)); // keep the thrown body in frame
    }
    const approach = smooth(f.t / 0.22);
    const returnT = smooth((f.t - 2.85) / 0.5);
    this.focus.copy(f.fromFocus).lerp(f.toFocus, approach).lerp(f.fromFocus, returnT);
    this.camera.zoom = THREE.MathUtils.lerp(THREE.MathUtils.lerp(f.fromZoom, f.toZoom, approach), f.fromZoom, returnT);
    this.camera.updateProjectionMatrix();
    f.el.style.opacity = String(Math.min(1, f.t / 0.12, Math.max(0, (3.55 - f.t) / 0.25)));
    f.el.style.transform = 'translate(-50%, ' + (-8 * (1 - approach)) + 'px) scale(' + (0.92 + 0.08 * approach) + ')';
    if (f.t >= 3.35) { f.el.remove(); this.finisher = null; }
  }

  private drawStars() {
    const m = this.stars, b = this.b;
    if (m.parent !== this.scene) this.scene.add(m);
    let n = 0;
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.yaw, 0)); // each star turned to the camera
    for (const v of b ? this.units.values() : []) {
      const u = v.unit;
      if (u.fallen || u.stun <= 0 || !v.root.visible) { this.stunned.delete(u.id); continue; }
      if (!this.stunned.has(u.id) && u.stun < 0.5) continue;
      this.stunned.add(u.id);
      const lying = !!v.drop && v.drop.up < 1, head = lying ? 0.55 : UNITS[u.kind].mounted ? 2.15 : 1.45;
      for (let i = 0; i < 3 && n < m.instanceMatrix.count; i++) {
        const a = this.clock * 4.5 + (i * Math.PI * 2) / 3;
        pos.set(v.root.position.x + Math.cos(a) * 0.3, (lying ? v.y : v.root.position.y) + head + Math.sin(a * 2 + i) * 0.04, v.root.position.z + Math.sin(a) * 0.3);
        q.copy(face).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.clock * 6 + i));
        m.setMatrixAt(n++, mat.compose(pos, q, one));
      }
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    // 도발 and 둔화
    const tm = this.taunts, sm = this.slows;
    if (tm.parent !== this.scene) this.scene.add(tm);
    if (sm.parent !== this.scene) this.scene.add(sm);
    let nt = 0, ns = 0;
    const t = b?.t ?? 0, pulse = 1 + 0.15 * Math.sin(this.clock * 8);
    for (const v of b ? this.units.values() : []) {
      const u = v.unit;
      if (u.fallen || !v.root.visible) continue;
      if ((u.tauntUntil ?? 0) > t && nt < tm.instanceMatrix.count) {
        const head = UNITS[u.kind].mounted ? 2.5 : 1.85;
        pos.set(v.root.position.x, v.root.position.y + head + Math.sin(this.clock * 5) * 0.04, v.root.position.z);
        tm.setMatrixAt(nt++, mat.compose(pos, face, new THREE.Vector3(pulse * 1.6, pulse * 1.6, 1)));
      }
      if ((u.slowUntil ?? 0) > t && ns < sm.instanceMatrix.count) {
        const head = UNITS[u.kind].mounted ? 2.45 : 1.8, side = (u.tauntUntil ?? 0) > t ? 0.28 : 0; // beside the 도발 mark when both
        const drift = ((this.clock * 0.9) % 1) * 0.1; // sinking slowly, over and over
        pos.set(v.root.position.x + Math.cos(this.yaw) * side, v.root.position.y + head - drift, v.root.position.z - Math.sin(this.yaw) * side);
        sm.setMatrixAt(ns++, mat.compose(pos, face, new THREE.Vector3(1.3, 1.3, 1)));
      }
    }
    tm.count = nt; tm.instanceMatrix.needsUpdate = true;
    sm.count = ns; sm.instanceMatrix.needsUpdate = true;
  }
  /** Health bars: with numbers over hurt allies, a thin red line over hurt enemies. Bars that would overlap are stacked upward. */
  private drawTags(real: number) {
    // The overlay belongs to the HUD; don't project/lay out invisible labels behind menus.
    if (this.overlay.parentElement?.hidden) {
      for (const t of this.tags.values()) t.el.remove();
      this.tags.clear();
      for (const p of this.pops) p.el.remove();
      this.pops = [];
      return;
    }
    const b = this.b!;
    const r = this.canvas.getBoundingClientRect();
    this.pops = this.pops.filter((p) => {
      p.t += real;
      const life = p.life ?? 1.4;
      if (p.t > life) { p.el.remove(); return false; }
      const q = new THREE.Vector3(p.v.root.position.x, p.v.y + (p.hi ?? 1.5) + (p.hi ? Math.min(p.t, 0.2) : p.t) * 0.5, p.v.root.position.z).project(this.camera);
      let px = ((q.x + 1) / 2) * r.width, py = ((1 - q.y) / 2) * r.height;
      if (p.el.className === 'boss-shout') { // 보스의 외침: kept wholly on screen, however near the edge the boss stands
        const hw = p.el.offsetWidth / 2 + 6;
        const bar = document.getElementById('boss-bar'), under = bar && !bar.hidden ? Math.max(0, bar.getBoundingClientRect().bottom - r.top) : 0; // below the boss's health bar
        px = Math.min(Math.max(px, hw), r.width - hw); py = Math.min(Math.max(py, under + p.el.offsetHeight + 6), r.height - 6);
      }
      p.el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
      p.el.style.opacity = String(Math.min(1, (life - p.t) * 2));
      return true;
    });
    const seen = new Set<string>();
    const placed: { id: string; t: { el: HTMLElement }; x: number; y: number; w: number; h: number }[] = [];
    const tag = (id: string, cls: string, x: number, y: number, z: number, hp: number, max: number, name?: string) => {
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
      const className = `hb ${cls}${name ? ' named' : ''}`;
      if (t.el.className !== className) t.el.className = className;
      if (name && t.el.dataset.name !== name) t.el.dataset.name = name; // 지킬 것: its name above the bar
      const now = `${Math.ceil(hp)}/${max}`;
      if (now !== t.shown) {
        t.shown = now;
        const f = hp / max;
        t.fill.style.width = `${f * 100}%`;
        t.fill.style.background = cls === 'foe' ? '#ff5a4a' : cls === 'legion' ? '#8cc6ff' : f > 0.5 ? '#5fd35f' : f > 0.25 ? '#e8c440' : '#e8503a';
        if (cls !== 'foe' && cls !== 'legion') t.text.textContent = now;
      }
      const big = BIG_BARS.matches; // PC: the bars are wider to hold bigger numbers (style.css)
      const w = cls === 'foe' || cls === 'legion' ? 32 : cls.includes('hero') ? (big ? 76 : 56) : big ? 66 : 46, h = cls === 'foe' || cls === 'legion' ? 7 : big ? 18 : 14;
      placed.push({ id, t, x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height, w, h });
    };
    const cst = coastFor(b); // 봉화대: its strength over it, while breaking it still tells
    if (cst && cst.beacon.hp > 0 && !cst.policy.breached) tag('beacon', 'hero shrine', cst.beacon.x, groundAt(b.island, cst.beacon.x, cst.beacon.z, cst.map.beacon) + 2.5, cst.beacon.z, cst.beacon.hp, cst.beacon.max, '봉화대');
    const sh = b.shrine;
    if (sh) tag('shrine', 'hero shrine', sh.x, groundAt(b.island, sh.x, sh.z) + 2.1, sh.z, sh.hp, sh.max, b.mode === 'escort' ? '수레' : REALMS[b.realm].goals?.hold?.count ?? '성당');
    // 오두막: the homes to keep, always marked with a name and their health while they stand
    b.huts?.forEach((h, i) => { if (h.hp > 0) tag(`hut${i}`, 'hut', h.x, groundAt(b.island, h.x, h.z) + 1.75, h.z, h.hp, h.max, '민가'); });
    // 부술 것·되찾을 것: always marked while they stand; 서서 차지하는 곳: only while it is being taken (seconds of it)
    const thing = (id: string, p: { x: number; z: number }, up: number, hp: number, max: number, name: string) => tag(id, 'hut', p.x, groundAt(b.island, p.x, p.z) + up, p.z, hp, max, name);
    b.sig?.stones?.forEach((t, i) => { if (!t.broken) thing(`stone${i}`, t, 2, t.hp, t.max, '비석'); });
    b.sig?.carts?.forEach((c, i) => { if (!c.taken && !c.lost) thing(`loot${i}`, c, 1.7, c.hp, c.max, '약탈 수레'); });
    const bat = b.sig?.battery; if (bat && !bat.silenced && bat.hold > 0) thing('battery', bat, 2, bat.hold, SIG.holdTime, '포대 점령');
    b.seals?.forEach((n, i) => { if (n > 0 && n < GOAL.sealTime) thing(`seal${i}`, toWorld(b.island.graves[i]), 2, n, GOAL.sealTime, '봉인'); });
    if (b.flag && !b.island.coastAssault && b.flag.held > 0 && b.flag.held < MODE.flagTime) thing('flag', b.flag, 2.6, b.flag.held, MODE.flagTime, '깃발 점령');
    if (b.street) { // 시가전: the barricade in the way, and the prison door till it is opened
      b.street.districts.forEach((d, i) => { const f = this.districtFlags[i]; if (f) { f.ours.visible = d.ours; f.theirs.visible = !d.ours; } });
      const ds = b.street.districts; let front = 0; while (front + 1 < ds.length && ds[front + 1].ours) front++;
      b.street.bars.forEach((x, k) => { if (x.k === front && !x.broken) tag(`bar${k}`, 'hero shrine', x.x, groundAt(b.island, x.x, x.z) + 2.4, x.z, x.hp, x.max, x.lane ? '골목 바리케이드' : '큰길 바리케이드'); });
      const next = ds[front + 1], here = ds[front];
      if (next) tag(`district${front + 1}`, 'hut', next.x, groundAt(b.island, next.x, next.z) + 2.8, next.z, next.held, front + 1 === ds.length - 1 ? STREET.finalCapture : STREET.capture, `${STREET.districts[front + 1].name} 점령`);
      if (front > 0 && here.retake > 0) tag(`district${front}`, 'hut', here.x, groundAt(b.island, here.x, here.z) + 2.8, here.z, STREET.retake - here.retake, STREET.retake, `${STREET.districts[front].name} 탈환 위기`);
      const ct = b.street.counter; if (ct) tag('counter', 'hut', ct.x, groundAt(b.island, ct.x, ct.z) + 1.8, ct.z, Math.max(0, ct.at - b.t), STREET.counterWarn, '반격 예고');
      b.street.stores.forEach((sp, n) => { if (!sp.taken) tag(`store${n}`, 'hut', sp.x, groundAt(b.island, sp.x, sp.z) + 2.4, sp.z, 0, 1, '보급'); });
      b.street.prisons.forEach((pr, n) => { if (!pr.freed) tag(`prison${n}`, 'hut', pr.x, groundAt(b.island, pr.x, pr.z) + 2.6, pr.z, pr.held, STREET.freeTime, '감옥'); });
    }
    if (b.throne && !b.throne.doors.broken) { const d = b.throne.doors; tag('throneDoor', 'hero shrine', d.x, groundAt(b.island, d.x, d.z + 3) + 6.2, d.z + 0.6, d.hp, d.max, '대문'); } // 왕궁: the great doors' strength
    if (b.clash && !b.clash.breached && this.siege?.gate) { const g = this.siege.gate; tag('siegeGate', 'hero shrine', g.x, g.y + 3.1, g.z, b.clash.gateHp ?? 0, b.clash.gateMax ?? 1, '성문'); } // 공성: the gate's strength
    for (const r of b.clash?.rams ?? []) if (r.wreck === undefined) { const n = b.units.filter((u) => u.crew === r.id && !u.fallen).length; tag(`ram${r.id}`, 'hut', r.x, groundAt(b.island, r.x, r.z) + 1.9, r.z, n, Math.max(n, r.crewMax ?? CLASH.ramCrew), '충차 인원'); }
    for (const v of this.units.values()) {
      const u = v.unit;
      const air = this.inFlight(u.id), hp = Math.min(u.maxHp, Math.max(0, u.hp) + air); // an arrow on its way has not struck yet
      if ((u.fallen && !air) || u.rising > 0 || hp >= u.maxHp) continue; // a full bar says nothing: hide it
      if (u.side === 'enemy') tag(`u${u.id}`, 'foe', u.x, v.y + (u.kind === 'general' || isIsleBoss(u.kind) ? 1.35 : 0.9), u.z, hp, Math.round(u.maxHp));
      else if (u.legion) tag(`u${u.id}`, 'legion', u.x, v.y + 0.9, u.z, hp, Math.round(u.maxHp));
      else tag(`u${u.id}`, u.hero ? 'hero' : `${this.selected.has(u.id) ? 'sel' : ''}${u.danger ? ' danger' : ''}`.trim(), u.x, v.y + (u.hero ? 1.15 : 0.95) + (UNITS[u.kind].mounted ? 0.6 : 0), u.z, hp, Math.round(u.maxHp));
    }
    // Equipment identities stay visible even before a soldier takes damage.
    for (const v of this.units.values()) {
      const u = v.unit;
      if (!GEAR_TAG.on || u.side !== 'ally' || u.fallen || u.rising > 0 || !u.equipment) continue;
      const p = new THREE.Vector3(u.x, v.y + 1.52 + (UNITS[u.kind].mounted ? .6 : 0), u.z).project(this.camera);
      if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) continue;
      const id = `gear${u.id}`; seen.add(id);
      let t = this.tags.get(id);
      if (!t) {
        const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
        el.className = `battle-gear gear-tier-${EQUIPMENT[u.equipment].tier}`;
        el.style.backgroundImage = `url("${import.meta.env.BASE_URL}assets/equipment/${equipmentArtId(u.equipment)}.webp")`;
        el.setAttribute('aria-label', EQUIPMENT[u.equipment].name);
        this.overlay.append(el); t = { el, fill, text, shown: '' }; this.tags.set(id, t);
      }
      placed.push({ id, t, x: (p.x+1)/2*r.width, y: (1-p.y)/2*r.height, w: 22, h: 22 });
    }
    // 총대장: a small flag over whoever commands, while he stands
    const chief = b.cmd && !b.cmd.down ? this.units.get(b.cmd.id) : undefined;
    if (chief && !chief.unit.fallen) {
      const p = new THREE.Vector3(chief.unit.x, chief.y + 1.95 + (UNITS[chief.unit.kind].mounted ? .6 : 0), chief.unit.z).project(this.camera);
      if (p.z <= 1 && Math.abs(p.x) <= 1.1 && Math.abs(p.y) <= 1.1) {
        seen.add('chief');
        let t = this.tags.get('chief');
        if (!t) {
          const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
          el.className = 'battle-chief'; el.innerHTML = icon('flag'); el.setAttribute('aria-label', '총대장');
          this.overlay.append(el); t = { el, fill, text, shown: '' }; this.tags.set('chief', t);
        }
        placed.push({ id: 'chief', t, x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, w: 20, h: 20 });
      }
    }
    const convoy = convoyFor(b);
    if (convoy) {
      const mark = (spot:{x:number;z:number}, i:number, raid:boolean) => {
        const q = new THREE.Vector3(spot.x,groundAt(b.island,spot.x,spot.z)+.4,spot.z).project(this.camera);
        if(q.z>1 || Math.abs(q.x)>.96 || Math.abs(q.y)>.96) return;
        const id = (raid?'raid':'ambush')+i;
        seen.add(id);
        let t=this.tags.get(id);
        if(!t){
          const el=document.createElement('div'), fill=document.createElement('i'), text=document.createElement('span');
          el.className='convoy-warning'+(raid?' raid':'');
          el.textContent=raid?'후방 기습':'매복 지점 '+(i+1);
          this.overlay.append(el);
          t={el,fill,text,shown:''}; this.tags.set(id,t);
        }
        placed.push({id,t,x:(q.x+1)/2*r.width,y:(1-q.y)/2*r.height-23,w:86,h:28});
      };
      void mark; // 매복·후방 기습 지점 표지는 끔: 어디서 나올지 모르게
    }
    if (b.cart && b.cart.i < b.cart.path.length) {
      const target = b.cart.path.at(-1)!;
      const p = new THREE.Vector3(target.x, groundAt(b.island,target.x,target.z)+2.3,target.z).project(this.camera);
      if (p.z <= 1 && Math.abs(p.x) <= 1.1 && Math.abs(p.y) <= 1.1) {
        const id = 'escort-goal'; seen.add(id);
        let t = this.tags.get(id);
        if (!t) {
          const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
          el.className = 'escort-goal-tag'; el.textContent = '⚑ 호송 목적지'; this.overlay.append(el);
          t = { el, fill, text, shown: '' }; this.tags.set(id,t);
        }
        placed.push({ id, t, x:(p.x+1)/2*r.width, y:(1-p.y)/2*r.height, w: 100, h: 24 });
      }
    }
    // a wave's 우두머리 (붕괴): a gold skull over its head
    for (const v of this.units.values()) {
      const u = v.unit;
      if (!u.leader || u.fallen || u.rising > 0) continue;
      const p = new THREE.Vector3(u.x, v.y + 1.3, u.z).project(this.camera);
      if (p.z > 1) continue;
      const id = `l${u.id}`;
      seen.add(id);
      let t = this.tags.get(id);
      if (!t) {
        const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
        el.className = 'hb lead'; text.textContent = '☠'; el.append(text);
        this.overlay.append(el);
        t = { el, fill, text, shown: '' };
        this.tags.set(id, t);
      }
      t.el.style.transform = `translate(${((p.x + 1) / 2) * r.width}px, ${((1 - p.y) / 2) * r.height}px)`;
    }
    // declutter: from the bottom of the screen up, lift each bar above any already placed bar it would cover
    // (rows are coarse and ties go by id, so two bars at about the same height don't trade places every frame)
    // In a jostling crowd the order is kept from the last frame (where each bar stood), so two men trading places a
    // hair do not swap their bars up and down; and a bar's lift eases to its new height instead of jumping.
    const tagOf = (p: (typeof placed)[number]) => this.tags.get(p.id);
    const key = (p: (typeof placed)[number]) => tagOf(p)?.ly ?? p.y;
    placed.sort((p, q) => Math.round(key(q) / 10) - Math.round(key(p) / 10) || (p.id < q.id ? -1 : 1));
    const done: typeof placed = [];
    for (const p of placed) {
      const base = p.y;
      for (let moved = true, n = 0; moved && n < 12; n++) {
        moved = false;
        for (const q of done) {
          if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < (p.h + q.h) / 2) { p.y = q.y - (p.h + q.h) / 2 - 1; moved = true; }
        }
      }
      done.push(p);
      const tag = tagOf(p), want = p.y - base;
      const lift = tag ? (tag.lift === undefined ? want : tag.lift + (want - tag.lift) * Math.min(1, real * 10)) : want;
      if (tag) { tag.lift = lift; tag.ly = p.y; }
      p.t.el.style.transform = `translate(${p.x}px, ${base + lift}px)`;
    }
    const warned = this.waveWarn(b, r, seen);
    this.spawnMarks(b, r, seen, warned);
    this.waveCue(b, r, warned, real);
    this.drawMinimap(b, warned, real);
    for (const [id, t] of this.tags) if (!seen.has(id)) { t.el.remove(); this.tags.delete(id); }
  }

  /** The next wave, well before its mist: which grave, how many, how long. Held to the screen's edge (with an arrow) when the grave is out of view. */
  private waveWarn(b: Battle, r: DOMRect, seen: Set<string>): number {
    if (b.phase !== 'fight' || b.hunt || b.wave >= b.waves.length || silentWave(b, b.wave)) return -1; // a hunted grave gone still sends nothing: no warning of it
    const left = b.nextWave - b.t;
    if (left > BATTLE.waveNotice || left < 0) return -1;
    const gi = wavePoints(b, b.wave)[0], g = toWorld(b.island.graves[gi]);
    const p = new THREE.Vector3(g.x, groundAt(b.island, g.x, g.z) + 1.6, g.z).project(this.camera);
    let x = ((p.x + 1) / 2) * r.width, y = ((1 - p.y) / 2) * r.height;
    if (p.z > 1) { x = r.width - x; y = r.height - y; } // behind the camera: the other way
    const mx = Math.min(r.width/2-4, Math.max(90, (this.tags.get('wave')?.el.offsetWidth ?? 0) / 2 + 10)), fb = document.getElementById('form-bar'), fbr = fb && fb.offsetParent ? fb.getBoundingClientRect() : null, top = Math.max(78, fbr && fbr.height ? fbr.bottom - r.top + 22 : 0), bottom = r.height - 120; // the whole label stays on screen
    const cx = Math.min(r.width - mx, Math.max(mx, x)), cy = Math.min(bottom, Math.max(top, y)), off = cx !== x || cy !== y || p.z > 1;
    seen.add('wave');
    let t = this.tags.get('wave');
    if (!t) {
      const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
      el.className = 'wave-warn'; el.append(fill, text);
      this.overlay.append(el);
      t = { el, fill, text, shown: '' };
      this.tags.set('wave', t);
    }
    const now = `${foeName(b)} ${b.waves[b.wave].length} · ${Math.ceil(left)}초`;
    if (now !== t.shown) { t.shown = now; t.text.textContent = now; }
    t.fill.textContent = off ? '➤' : '▼';
    t.fill.style.transform = off ? `rotate(${Math.atan2(y - cy, x - cx)}rad)` : '';
    t.el.classList.toggle('soon', left <= BATTLE.waveWarning);
    t.el.classList.toggle('off', off);
    t.el.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    return gi;
  }

  // 0.197: the next wave told louder — a filling ring on the ground, a glow at the screen's edge, a countdown bar
  private cueRing: THREE.Group | null = null;
  private cueFill: THREE.Mesh | null = null;
  private cueEdge: HTMLElement | null = null;
  private cueBar: { el: HTMLElement; fill: HTMLElement; text: HTMLElement; shown: string } | null = null;
  private cueClock = 0;
  private cueMeasure = 0;
  private waveCue(b: Battle, r: DOMRect, gi: number, real: number) {
    this.cueClock += real;
    const on = gi >= 0;
    const left = on ? b.nextWave - b.t : 0, k = on ? 1 - Math.max(0, Math.min(1, left / BATTLE.waveNotice)) : 0, soon = on && left <= BATTLE.waveWarning;
    // 1. on the ground: a red ring on the spot, filling in as the moment comes
    if (on && !this.cueRing) {
      const g = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.8, 48).rotateX(-Math.PI / 2), ringMat);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1.55, 48).rotateX(-Math.PI / 2), fillMat);
      ring.renderOrder = fill.renderOrder = 3;
      g.add(ring, fill);
      this.cueRing = g; this.cueFill = fill;
    }
    if (this.cueRing) {
      if (on && !this.cueRing.parent) this.scene.add(this.cueRing);
      this.cueRing.visible = on;
      if (on) {
        const p = toWorld(b.island.graves[gi]);
        this.cueRing.position.set(p.x, groundAt(b.island, p.x, p.z) + 0.06, p.z);
        const pulse = soon ? 1 + 0.08 * Math.sin(this.cueClock * 14) : 1;
        this.cueRing.scale.setScalar(pulse);
        this.cueFill!.scale.setScalar(Math.max(0.02, k));
        (this.cueFill!.material as THREE.MeshBasicMaterial).opacity = soon ? 0.45 + 0.2 * Math.sin(this.cueClock * 14) : 0.32;
      }
    }
    // 2. off screen: the edge it lies past glows red
    const tag = this.tags.get('wave');
    const off = on && !!tag?.el.classList.contains('off');
    if (!this.cueEdge?.isConnected) { this.cueEdge = document.createElement('div'); this.cueEdge.className = 'wave-edge'; this.overlay.append(this.cueEdge); }
    this.cueEdge.hidden = !off;
    if (off && tag) {
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(tag.el.style.transform);
      if (m) this.cueEdge.style.transform = `translate(${m[1]}px, ${m[2]}px) translate(-50%, -50%)`;
      this.cueEdge.classList.toggle('soon', soon);
    }
    // 3. a countdown bar under the top bar
    if (!this.cueBar?.el.isConnected) { // never a box the overlay no longer holds
      const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
      el.className = 'wave-countdown'; el.append(fill, text); this.overlay.append(el);
      this.cueBar = { el, fill, text, shown: '' }; this.cueMeasure = 0; // placed under the banners at once, not at its CSS spot for a moment
    }
    this.cueBar.el.hidden = !on;
    if (on) {
      const now = `다음 적 · ${foeName(b)} ${b.waves[b.wave].length}명 · ${Math.ceil(left)}초`;
      if (now !== this.cueBar.shown) { this.cueBar.shown = now; this.cueBar.text.textContent = now; }
      this.cueBar.fill.style.width = `${(1 - k) * 100}%`;
      this.cueBar.el.classList.toggle('soon', soon);
      // always just under the battle's banner (its place kept even while it is faded out, so the two never meet) and the boss's bar,
      // however the screen lays those out (measured a few times a second, not every frame). 0.224.1: it no longer hides while the
      // banner is announcing itself — a banner whose animation never ended (a paused start) left the countdown hidden all fight.
      if ((this.cueMeasure -= real) > 0) return;
      this.cueMeasure = 0.25;
      let low = 0;
      for (const id of ['isle', 'boss-bar', 'battle-headline', 'form-bar']) { // the PC 진형 bar along the top too: never under it
        const e = document.getElementById(id);
        if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).display !== 'contents') continue;
        for (const r of [e.getBoundingClientRect(), ...[...e.children].map((c) => (c as HTMLElement).hidden ? null : c.getBoundingClientRect())]) if (r && r.height > 0) low = Math.max(low, r.bottom);
        if (id === 'isle') { const r = e.getBoundingClientRect(); if (r.height > 0) low = Math.max(low, r.bottom + r.height * 0.75); } // its painted band hangs below the words (::after reaches 100% lower, the tails' cloth about 3/4)
      }
      if (low > 0) {
        const top = `${Math.round(low - this.overlay.getBoundingClientRect().top + 8)}px`;
        if (this.cueBar.el.style.top !== top) this.cueBar.el.style.top = top;
      }
    }
  }

  // 0.197: 전투 미니맵 — the field from above, turned with the camera; who stands where, where the foes come from, what the camera sees. Click or drag to look there.
  private mini: { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; base: HTMLCanvasElement | null; cx: number; cz: number; s: number; t: number; drag: boolean } | null = null;
  private static readonly MINI = 176;
  private bakeMini(b: Battle) {
    const m = this.mini!, n = View.MINI, isl = b.island;
    const pts = [...isl.tiles.values()].map((t) => toWorld(t));
    const extra = [...(isl.water ?? []), ...(isl.massif ?? [])].map((k) => { const [q, r] = k.split(',').map(Number); return toWorld({ q, r }); });
    const all = isl.clash ? pts : [...pts, ...extra]; // 능선 대회전: the field alone (the castle hill past the gate would pull it off centre)
    const cx = all.reduce((a, p) => a + p.x, 0) / all.length, cz = all.reduce((a, p) => a + p.z, 0) / all.length;
    const R = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.z - cz))) + TILE * 1.6;
    m.cx = cx; m.cz = cz; m.s = (n / 2 - 4) / R;
    const base = document.createElement('canvas'); base.width = base.height = n * 2; // drawn at twice the size: crisp when turned
    const c = base.getContext('2d')!, S = m.s * 2, hexR = (2 * TILE / Math.sqrt(3)) * S * 1.04;
    const hex = (x: number, z: number, col: string) => {
      const px = n + (x - cx) * S, py = n + (z - cz) * S;
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; c.lineTo(px + hexR * Math.cos(a), py + hexR * Math.sin(a)); }
      c.fillStyle = col; c.fill();
    };
    const keyOf = (k: string) => { const [q, r] = k.split(',').map(Number); return toWorld({ q, r }); };
    for (const k of isl.water ?? []) { const p = keyOf(k); hex(p.x, p.z, '#3c6f8e'); }
    for (const k of isl.massif ?? []) { const p = keyOf(k); if (!isl.clash || Math.hypot(p.x - cx, p.z - cz) < R) hex(p.x, p.z, '#77726a'); }
    if (isl.clash) for (const k of isl.seabed?.keys() ?? []) { const p = keyOf(k); if (Math.hypot(p.x - cx, p.z - cz) < R) hex(p.x, p.z, '#8f8a74'); } // the forecourt before the gate
    const cold = b.realm === 'north' || b.realm === 'white';
    const levels = b.realm === 'south' ? ['#b39466', '#c7a978', '#dcc08e', '#ead3a4'] : cold ? ['#8f9a8a', '#a8b2a2', '#c2cabd', '#dde2d8'] : ['#5f7a45', '#7a9355', '#98ac6a', '#b6c385'];
    for (const t of isl.tiles.values()) {
      const p = toWorld(t);
      hex(p.x, p.z, t.wall || t.rampart ? (t.gate ? '#8a5a2e' : t.tower ? '#6a625a' : '#4a4038') : t.road || t.trail ? '#a38c62' : t.mud ? '#5b583c' : levels[Math.max(0, Math.min(3, t.h))]);
    }
    m.base = base;
  }
  private drawMinimap(b: Battle, warned: number, real: number) {
    if (!this.mini) {
      const el = document.createElement('canvas'), n = View.MINI, dpr = Math.min(2, window.devicePixelRatio || 1);
      el.className = 'battle-minimap'; el.width = el.height = Math.round(n * dpr);
      el.title = '미니맵 · 누르거나 끌어서 그곳을 봅니다';
      const ctx = el.getContext('2d')!; ctx.scale(dpr, dpr);
      this.mini = { el, ctx, base: null, cx: 0, cz: 0, s: 1, t: 0, drag: false };
      const look = (e: PointerEvent) => {
        const m = this.mini!, rc = el.getBoundingClientRect(), k = n / rc.width;
        const px = (e.clientX - rc.left) * k - n / 2, py = (e.clientY - rc.top) * k - n / 2, c = Math.cos(-this.yaw), sn = Math.sin(-this.yaw);
        this.lookAt(m.cx + (c * px - sn * py) / m.s, m.cz + (sn * px + c * py) / m.s);
      };
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.mini!.drag = true; el.setPointerCapture(e.pointerId); look(e); });
      el.addEventListener('pointermove', (e) => { if (this.mini!.drag) look(e); });
      const up = () => { this.mini!.drag = false; };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.addEventListener('wheel', (e) => e.stopPropagation());
      this.overlay.append(el);
    }
    const m = this.mini;
    if (!m.el.isConnected) this.overlay.append(m.el); // show() clears the overlay for each new battle: put the map back
    m.t += real;
    if (m.t < 1 / 15 && !m.drag) return; // fifteen times a second is plenty
    const clock = this.cueClock; m.t = 0;
    if (!m.base || (m.base as HTMLCanvasElement & { for?: Island }).for !== b.island) { this.bakeMini(b); (m.base as HTMLCanvasElement & { for?: Island }).for = b.island; }
    const c = m.ctx, n = View.MINI, s = m.s;
    c.clearRect(0, 0, n, n);
    c.save();
    c.beginPath(); c.arc(n / 2, n / 2, n / 2 - 1, 0, Math.PI * 2); c.clip();
    const cont = !!b.island.continental;
    c.fillStyle = cont ? '#2b2a22' : '#2d536b'; c.fillRect(0, 0, n, n);
    c.translate(n / 2, n / 2); c.rotate(this.yaw);
    c.drawImage(m.base!, -n / 2, -n / 2, n, n);
    const at = (x: number, z: number) => [(x - m.cx) * s, (z - m.cz) * s] as const;
    // where the foes still to come rise: a small red ring; the next one a pulsing red disc
    if (!b.island.coastAssault && b.phase === 'fight' && !b.hunt && b.wave < b.waves.length) {
      const pts = new Set<number>();
      for (let w = b.wave; w < b.waves.length; w++) if (!silentWave(b, w)) for (const i of wavePoints(b, w)) pts.add(i);
      for (const i of pts) {
        const g = toWorld(b.island.graves[i]), [x, y] = at(g.x, g.z);
        if (i === warned) {
          const r = 6 + 2.5 * Math.sin(clock * 10);
          c.fillStyle = 'rgba(255,60,40,.55)'; c.beginPath(); c.arc(x, y, r + 3, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill();
        } else { c.strokeStyle = '#ff6a54'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 3.5, 0, Math.PI * 2); c.stroke(); }
      }
    }
    // the camp
    { const g = toWorld(b.island.camp), [x, y] = at(g.x, g.z); c.fillStyle = '#f0c560'; c.fillRect(x - 3, y - 3, 6, 6); }
    if (b.clash) { // 능선 대회전: the gate, a dark block with the banner before it
      const [x, y] = at(b.clash.gate.x, b.clash.gate.z);
      c.save(); c.translate(x, y); c.rotate(-b.clash.facing); c.fillStyle = '#3a3633'; c.fillRect(-9, -2.5, 18, 5); c.fillStyle = '#15110d'; c.fillRect(-2, -1, 4, 3.5); c.restore();
      for (const o of b.clash.outposts ?? []) { // the Crown's small camps: red while they stand, grey once taken
        const [ox, oy] = at(o.x, o.z); c.strokeStyle = o.taken ? '#8a8378' : '#ff5844'; c.lineWidth = 1.6;
        c.beginPath(); c.arc(ox, oy, 5, 0, Math.PI * 2); c.stroke();
        c.fillStyle = o.taken ? '#8a8378' : '#ff5844'; c.fillRect(ox - 0.6, oy - 6, 1.2, 5); c.fillRect(ox + 0.6, oy - 6, 3, 2);
      }
      if (b.flag) { const [fx, fy] = at(b.flag.x, b.flag.z); c.strokeStyle = '#ffd66b'; c.lineWidth = 1.5; c.beginPath(); c.arc(fx, fy, 4, 0, Math.PI * 2); c.stroke(); }
    }
    // the soldiers: blue ours, red theirs; heroes and captains larger
    for (const u of b.units) {
      if (u.fallen || u.rising > 0) continue;
      const [x, y] = at(u.x, u.z), big = u.hero || u.gen || u.captain;
      c.fillStyle = u.legion ? '#bfe0ff' : u.side === 'ally' ? '#6fb6ff' : '#ff5844'; // the coalition paler than the army
      c.beginPath(); c.arc(x, y, big ? 3.4 : u.legion ? 1.6 : 2, 0, Math.PI * 2); c.fill();
      if (big) { c.strokeStyle = '#fff6d8'; c.lineWidth = 1; c.stroke(); }
    }
    // what the camera sees: the screen's corners laid on the ground
    const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    c.strokeStyle = 'rgba(255,248,225,.9)'; c.lineWidth = 1.3; c.beginPath();
    let any = false;
    for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      const [x, y] = at(hit.x, hit.z);
      if (any) c.lineTo(x, y); else { c.moveTo(x, y); any = true; }
    }
    if (any) { c.closePath(); c.stroke(); }
    c.restore();
    c.strokeStyle = '#c9a15e'; c.lineWidth = 2; c.beginPath(); c.arc(n / 2, n / 2, n / 2 - 1, 0, Math.PI * 2); c.stroke();
  }

  /** Where the foes still to come will rise or land: a small red mark on each spot, held to the screen's edge (pointing) when it is out of view. */
  private spawnMarks(b: Battle, r: DOMRect, seen: Set<string>, warned: number) {
    if (b.phase !== 'fight' || b.hunt || b.wave >= b.waves.length || b.island.coastAssault || longField(b.island)) return; // 4장's fields bring their foes their own way
    const left = new Set<number>();
    for (let w = b.wave; w < b.waves.length; w++) if (!silentWave(b, w)) for (const i of wavePoints(b, w)) left.add(i);
    for (const i of left) {
      if (i === warned) continue;
      const g = toWorld(b.island.graves[i]);
      const p = new THREE.Vector3(g.x, groundAt(b.island, g.x, g.z) + 1.2, g.z).project(this.camera);
      let x = ((p.x + 1) / 2) * r.width, y = ((1 - p.y) / 2) * r.height;
      if (p.z > 1) { x = r.width - x; y = r.height - y; }
      const mx = 30, top = 70, bottom = r.height - 110;
      const cx = Math.min(r.width - mx, Math.max(mx, x)), cy = Math.min(bottom, Math.max(top, y)), off = cx !== x || cy !== y || p.z > 1;
      const id = `spawn${i}`;
      seen.add(id);
      let t = this.tags.get(id);
      if (!t) {
        const el = document.createElement('div'), fill = document.createElement('i'), text = document.createElement('span');
        el.className = 'spawn-mark'; el.append(fill, text);
        this.overlay.append(el);
        t = { el, fill, text, shown: '' };
        this.tags.set(id, t);
      }
      const label = off ? '' : b.island.escape ? '약탈병 접근로' : `${REALMS[b.realm].foe} 출현지`;
      if (label !== t.shown) { t.shown = label; t.text.textContent = label; }
      t.fill.textContent = off ? '➤' : '▼';
      t.fill.style.transform = off ? `rotate(${Math.atan2(y - cy, x - cx)}rad)` : '';
      t.el.classList.toggle('off', off);
      t.el.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    }
  }


  /** A direction on the ground as the figure itself has it (z ahead). */
  private inFrame(v: UnitView, x: number, z: number) { const c = Math.cos(v.root.rotation.y), s = Math.sin(v.root.rotation.y); return { x: x * c - z * s, z: x * s + z * c }; }
  /** Throw a fallen body away from where its killer stood: a random share of `fly` in the air, the rest rolling, a random spin. */
  private throwBody(v: UnitView, fly: number, homer: boolean) {
    const u = v.unit, R = Math.random;
    const dir = new THREE.Vector3(u.x - v.root.position.x, 0, u.z - v.root.position.z); // the battle has already moved it to where it lands
    if (dir.lengthSq() < 0.0025) dir.set(-Math.sin(u.facing), 0, -Math.cos(u.facing)); // straight back from its foe
    dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), (R() - 0.5) * (homer ? 0.6 : 0.25));
    const dist = fly * (0.6 + 0.8 * R());
    const vy = homer ? 6.5 + 2 * R() : 0.7 + 0.5 * Math.min(fly, 2); // an ordinary blow barely lifts it: knocked off its feet and along the ground
    const air = (2 * vy) / BODY.g, vh = homer ? (dist * 0.7) / air : Math.min(6, dist / (air + 1 / BODY.slide));
    const ang = homer ? new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(10 + 6 * R()) : new THREE.Vector3(0, (R() - 0.5) * 3, 0); // the figure itself topples; the throw only slews it round
    // its corners, upright, about its feet: whichever way it turns, the lowest of them is what meets the ground
    const q = v.root.quaternion.clone(), at = v.root.position.clone();
    v.root.quaternion.identity(); v.root.position.set(0, 0, 0); v.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(v.fig.root); v.root.quaternion.copy(q); v.root.position.copy(at); v.root.updateMatrixWorld(true);
    const corners: THREE.Vector3[] = [];
    if (!box.isEmpty()) for (const x of [box.min.x, box.max.x]) for (const y of [Math.max(0, box.min.y), box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x * 0.7, y * 0.9, z * 0.7));
    v.body = { pos: v.root.position.clone(), vel: dir.multiplyScalar(vh).setY(vy), ang, rest: -1, homer, crumbled: false, corners };
  }

  /** One step of a thrown body: fly, hit a cliff face and drop, bounce, roll to a stop, then settle flat on its back. */
  private tumble(v: UnitView, dt: number) {
    const b = this.b!, p = v.body!, island = b.island;
    const tmp = new THREE.Vector3(), low = () => { let m = 0; for (const c of p.corners) m = Math.min(m, tmp.copy(c).applyQuaternion(v.root.quaternion).y); return m; };
    if (p.rest >= 0) { // at rest: ease upright (the figure itself lies down), keeping its heading, never into the ground
      p.rest += dt;
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(v.root.quaternion);
      const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fwd.x, fwd.z));
      v.root.quaternion.slerp(flat, Math.min(1, dt * 8));
      if (p.pos.y > -3) p.pos.y = groundAt(island, p.pos.x, p.pos.z) - low();
      return;
    }
    for (let left = dt; left > 1e-4; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      p.vel.y -= BODY.g * h;
      const nx = p.pos.x + p.vel.x * h, nz = p.pos.z + p.vel.z * h;
      const gNow = groundAt(island, p.pos.x, p.pos.z), gNext = groundAt(island, nx, nz);
      if (gNext > gNow + 0.3 && gNext > p.pos.y) { p.vel.x *= -0.3; p.vel.z *= -0.3; } // a cliff face: it bounces off
      else { p.pos.x = nx; p.pos.z = nz; }
      p.pos.y += p.vel.y * h;
      const g = groundAt(island, p.pos.x, p.pos.z) - low(); // where its lowest corner touches
      let ground = false;
      if (p.pos.y <= g) {
        p.pos.y = g;
        if (p.vel.y < -1.5) { // a bounce: it loses most of its height and some of its run and spin
          if (p.vel.y < -4) this.burst(p.pos.clone().setY(g + 0.1), p.homer ? '#ede6d6' : '#cdbf9a', p.homer ? 8 : 4, 1.4, null, 0.08, 0.8, g);
          p.vel.y = -p.vel.y * (p.homer ? BODY.bounce : 0.12); p.vel.x *= 0.7; p.vel.z *= 0.7; p.ang.multiplyScalar(0.6);
        } else { p.vel.y = 0; ground = true; }
      }
      if (ground) { // rolling: the run dies away, and the spin follows the roll
        const k = Math.exp(-(p.homer ? BODY.roll : BODY.slide) * h);
        p.vel.x *= k; p.vel.z *= k;
        const roll = new THREE.Vector3(p.vel.z, 0, -p.vel.x).multiplyScalar(1 / 0.25);
        if (p.homer) p.ang.lerp(roll, 1 - Math.exp(-6 * h)); else p.ang.multiplyScalar(k); // a man slides to a stop; only one sent sailing goes head over heels
        if (Math.hypot(p.vel.x, p.vel.z) < 0.12) { p.rest = 0; break; }
      }
      const w = p.ang.length();
      if (w > 1e-3) v.root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(p.ang.clone().divideScalar(w), w * h));
      if (p.pos.y < -3) break; // gone over the edge into the sea
    }
    v.root.position.copy(p.pos);
  }

  /** A short, weapon-shaped streak: a thrust for polearms and a curved cut for hand weapons. */
  private weaponTrail(by: Unit, target: Unit) {
    const stats = UNITS[by.kind];
    if (stats.ranged && !by.citadelSword) return;
    const source = this.units.get(by.id), victim = this.units.get(target.id);
    const from = new THREE.Vector3(by.x, (source?.y ?? groundAt(this.b!.island, by.x, by.z)) + 0.48, by.z);
    const to = new THREE.Vector3(target.x, (victim?.y ?? groundAt(this.b!.island, target.x, target.z)) + 0.48, target.z);
    const direction = to.clone().sub(from); direction.y *= 0.15;
    const length = direction.length();
    if (length < 0.05) return;
    const mounted = !!stats.charge || !!stats.mounted || by.kind === 'lancer' || by.kind === 'knight';
    const spear = by.kind.toLowerCase().includes('spear') || by.kind.toLowerCase().includes('pike') || by.kind === 'lancer' || by.kind === 'heroSpear';
    const style = source?.fig.attackStyle;
    const thrust = style ? ['stab', 'deepStab', 'lanceDrive', 'fencerLunge', 'fencerFlick'].includes(style) : mounted || spear;
    const heavy = style === 'heavySpin';
    const color = mounted ? '#e7d0a0' : spear ? '#d9e5d2' : '#f3dfae';
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: mounted ? 0.82 : 0.68, depthWrite: false });
    let geometry: THREE.BufferGeometry;
    if (thrust) {
      const reach = Math.min(length, mounted ? 1.05 : 0.78);
      geometry = new THREE.CylinderGeometry(mounted ? 0.045 : 0.026, 0.008, reach, 5);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(from).addScaledVector(direction.normalize(), reach * 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      this.scene.add(mesh);
      this.trails.push({ mesh, life: 0, max: mounted ? 0.2 : 0.14 });
      return;
    }
    const forward = direction.normalize(), side = new THREE.Vector3(forward.z, 0, -forward.x);
    const mid = from.clone().lerp(to, 0.52);
    const spread = heavy ? 0.34 : style === 'lanceSweep' ? 0.3 : 0.22;
    const points = [
      from.clone().lerp(mid, 0.25).addScaledVector(side, -spread),
      mid.clone().addScaledVector(side, -spread * 0.55).add(new THREE.Vector3(0, heavy ? 0.28 : 0.18, 0)),
      mid.clone().addScaledVector(side, spread * 0.9).add(new THREE.Vector3(0, heavy ? 0.3 : 0.22, 0)),
      to.clone().addScaledVector(side, spread * 0.55)
    ];
    geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 9, heavy ? 0.045 : stats.shieldBreak ? 0.042 : 0.026, 4, false);
    const mesh = new THREE.Mesh(geometry, material);
    this.scene.add(mesh);
    this.trails.push({ mesh, life: 0, max: 0.17 });
  }

  /** Small synthesized sounds keep the battlefield audible without loading large audio files. */
  private combatSound(by?: Unit, target?: Unit, ranged = false, heavy = false, impact = false) {
    try {
      const bus = this.audioOut();
      if (!bus) return;
      const ctx = bus.ctx;
      const now = ctx.currentTime;
      // a low thump under the Sound module's own blow, only: the swing and the shot are Sound's alone, and a melee of forty
      // (up to nine blows in a tenth of a second) is a few thumps a second, not a pile of them
      if (!impact || now - this.clashAt < CLASH_GAP) return;
      this.clashAt = now;
      const mounted = !!by && (!!UNITS[by.kind].charge || !!UNITS[by.kind].mounted || by.kind === 'lancer');
      const shield = !!target && !!UNITS[target.kind].shield && !ranged;
      const blunt = !!by && (by.kind.toLowerCase().includes('great') || by.kind.toLowerCase().includes('axe') || by.kind.toLowerCase().includes('mace') || by.kind === 'general');
      const base = mounted ? 82 : shield ? 720 : blunt ? 115 : ranged ? 260 : 390;
      const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      osc.type = shield ? 'triangle' : blunt || mounted ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(impact ? base : base * 1.7, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(38, base * (impact ? 0.48 : 0.62)), now + (impact ? 0.12 : 0.075));
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(shield ? 2600 : 1400, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(impact ? (mounted ? 0.055 : heavy ? 0.035 : 0.018) : 0.006, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (impact ? (mounted ? 0.24 : 0.15) : 0.09));
      osc.connect(filter); filter.connect(gain); gain.connect(bus.out);
      osc.start(now); osc.stop(now + (impact ? 0.26 : 0.1));
    } catch { /* Audio is optional; combat visuals must work when sound is unavailable. */ }
  }

  /** An arrow still in the air at this target: keep the event (and the damage it shows) till it lands. */
  private holdForBolt(e: Battle['events'][number], by: number | undefined, target: number, dmg: number) {
    const bolt = boltFor(this.bolts, by, target); // the oldest arrow not yet carrying a blow (see boltQueue.ts)
    if (!bolt) return false;
    if (by !== undefined) bolt.carries = true;
    (bolt.held ??= []).push(e); bolt.pending = (bolt.pending ?? 0) + dmg;
    return true;
  }
  /** Damage still flying at a unit: its bar keeps the health it has till the arrow lands. */
  private inFlight(id: number) { let n = 0; for (const x of this.bolts) if (x.targetId === id && x.t < 1) n += x.pending ?? 0; return n; }
  private onEvent(e: Battle['events'][number]) {
    const b = this.b!;
    const v = 'id' in e && e.id !== undefined ? this.units.get(e.id) : undefined;
    switch (e.type) {
      case 'attack': {
        if (v?.unit.citadelSword) v.fig.setCitadelWeapon(1);
        if (e.brace) v?.fig.brace(); else v?.fig.attack(true, !!e.charge);
        const target = b.units.find((u) => u.id === e.target);
        if (v && target) { this.weaponTrail(v.unit, target); this.combatSound(v.unit, target, false, false, false); }
        break;
      }
      case 'finisherAim': {
        break; // Kept for old saved/replayed event streams; never move the camera at shot launch.
      }
      case 'finisher': {
        if (e.ranged) {
          const bolt = [...this.bolts].reverse().find((x) => x.shooterId === e.by && x.targetId === e.id);
          if (bolt) bolt.finisher = true;
          else this.playFinisher(e.by, e.id);
        } else this.playFinisher(e.by, e.id);
        break;
      }
      case 'shoot': {
        if (v && hasSwordSwap(v.unit.kind)) v.fig.setCitadelWeapon(0);
        v?.fig.shoot(true);
        this.combatSound(v?.unit, b.units.find((u) => u.id === e.target), true, false, false);
        const t = b.units.find((u) => u.id === e.target);
        if (v && t) this.loose(b, v, new THREE.Vector3(t.x, (this.units.get(t.id)?.y ?? groundAt(b.island, t.x, t.z)) + 0.4, t.z), e.target, !!e.fire, !!e.finisherCandidate);
        break;
      }
      case 'hit': {
        if (!v) break;
        if (e.ranged && e.dmg > 0 && this.holdForBolt(e, e.by, e.id, e.dmg)) break;
        const by = b.units.find((u) => u.id === e.by);
        if (e.dmg <= 0) break; // blocked/negated blows do not play a hit reaction
        const attacker = by ? UNITS[by.kind] : undefined;
        const defender = UNITS[v.unit.kind];
        const mounted = !!attacker && (!!attacker.charge || !!attacker.mounted || by?.kind === 'lancer');
        const heavy = !e.ranged && (e.dmg >= BATTLE.heavyHit || mounted);
        const shieldClash = !!defender.shield && !e.ranged;
        const wx = by ? v.unit.x - by.x : -Math.sin(v.root.rotation.y), wz = by ? v.unit.z - by.z : -Math.cos(v.root.rotation.y);
        const charge = mounted && !e.ranged;
        v.fig.hurt(heavy, e.ranged, this.inFrame(v, wx, wz), (MASS[v.unit.kind] ?? 1) * (charge ? 0.6 : 1)); // 기병 충돌: a horse's weight behind it
        v.blow = { x: wx, z: wz, force: charge ? 2.4 : heavy ? 1.6 : e.ranged ? 0.5 : 0.9 };
        const striker = by && !e.ranged ? this.units.get(by.id) : undefined;
        if (charge) striker?.fig.jolt(); else striker?.fig.bite(heavy ? 0.09 : 0.05);
        const at = v.root.position.clone().setY(v.y + (e.ranged ? 0.52 : 0.45));
        const away = by ? new THREE.Vector3(v.unit.x - by.x, 0, v.unit.z - by.z).normalize() : new THREE.Vector3();
        if (by) at.addScaledVector(away, -0.15);
        const sparkColor = e.ranged ? '#d9e5d2' : shieldClash ? '#f2d18a' : '#fff2b0';
        this.burst(at, sparkColor, mounted ? 12 : heavy ? 9 : shieldClash ? 7 : 4, mounted ? 3.1 : 2.2, away, 0.05, mounted ? 0.42 : 0.3, v.y); // impact sparks
        this.combatSound(by, v.unit, e.ranged, heavy, true);
        if (heavy) {
          const dustColor = mounted ? '#b9a17b' : '#cdbf9a';
          this.burst(v.root.position.clone().setY(v.y + 0.05), dustColor, mounted ? 12 : 7, mounted ? 2.0 : 1.2, away, 0.08, mounted ? 0.7 : 0.5, v.y);
          if (by && (mounted || e.dmg >= 24)) {
            // Ordinary hero/general hits still get their impact animation, but do not halt the whole field.
            this.shake = Math.max(this.shake, mounted ? 0.18 : 0.1);
            this.hitstop(mounted ? HITSTOP.heavy * 1.5 : HITSTOP.heavy);
          }
          // The shock travels into the nearby rank as a brief visual rattle, not extra damage.
          if (mounted) for (const nearby of this.units.values()) {
            if (nearby.unit.id !== v.unit.id && nearby.unit.id !== by?.id && !nearby.unit.fallen &&
                Math.hypot(nearby.unit.x - v.unit.x, nearby.unit.z - v.unit.z) < 1.45) nearby.fig.jolt();
          }
        } else if (shieldClash) {
          this.burst(at, '#d7dce0', 3, 1.2, away, 0.035, 0.2, v.y);
        }
        break;
      }
      case 'fall': {
        if (!v) break;
        if (this.holdForBolt(e, undefined, v.unit.id, 0)) break;
        const enemy = v.unit.side === 'enemy';
        const fly = e.fly ?? 0;
        const d = v.blow ? this.inFrame(v, v.blow.x, v.blow.z) : undefined, force = v.blow?.force;
        if (v.sea) { v.fig.fall(false, d, force); break; } // into the sea: limp, no heap of bones
        if (fly > 0.05) { // thrown: it goes down limp now and falls apart only once it has come to rest
          v.fig.fall(false, d, 1 + Math.min(2, fly));
          this.throwBody(v, fly, !!e.homer);
        } else v.fig.fall(BONES.has(v.unit.kind), d, force);
        if (e.homer) { this.hitstop(HITSTOP.homer); this.shake = Math.max(this.shake, 0.16); }
        else if (enemy && fly >= HITSTOP.killFly) { this.hitstop(HITSTOP.kill); this.shake = Math.max(this.shake, 0.08); }
        const at = v.root.position.clone().setY(v.y + 0.4);
        if (BONES.has(v.unit.kind)) this.burst(at, '#ede6d6', 10, 2.0, null, 0.09, 1.6, v.y); // the skeleton falls apart into bones
        else this.burst(at.setY(v.y + 0.05), '#cdbf9a', 6, 1.0, null, 0.08, 0.6, v.y);
        break;
      }
      case 'sea': { // off the shore: out over the water, a splash; a soldier swims for the camp
        if (!v) break;
        const p = v.root.position, dx = v.unit.x - p.x, dz = v.unit.z - p.z, l = Math.hypot(dx, dz) || 1;
        v.body = undefined;
        v.sea = { vel: new THREE.Vector3((dx / l) * 2.2, 3.2, (dz / l) * 2.2), wet: false };
        v.fig.hurt(true);
        if (v.unit.side === 'ally') {
          const el = document.createElement('div');
          el.className = 'perk-pop miss-pop';
          el.textContent = '헤엄쳐 귀환';
          this.overlay.append(el);
          this.pops.push({ el, v, t: 0 });
        } else this.shake = Math.max(this.shake, 0.08);
        break;
      }
      case 'drop': { // shoved off a cliff: it drops (the body eases down to the lower ground), lands with a thump of dust
        if (!v) break;
        v.fig.hurt(true);
        { const kv = v.unit.kv, dx = kv?.x ?? Math.sin(v.unit.facing), dz = kv?.z ?? Math.cos(v.unit.facing); // tumbles head over heels the way it was thrown
          v.drop = { t: 0, yaw: Math.atan2(-dx, -dz), up: 0 }; }
        const g = groundAt(b.island, v.unit.x, v.unit.z);
        this.burst(new THREE.Vector3(v.unit.x, g + 0.05, v.unit.z), '#cdbf9a', 6 + 3 * e.levels, 1.4, null, 0.09, 0.7, g);
        this.shake = Math.max(this.shake, 0.06 * e.levels);
        break;
      }
      case 'skill': {
        v?.fig.play('cheer');
        break;
      }
      case 'shrine': { // a blow on the chapel: dust off its wall
        const by = b.units.find((u) => u.id === e.by), sh = b.shrine;
        const bv = by ? this.units.get(by.id) : undefined;
        if (bv && e.ranged) { // a bow or crossbow shoots at the chapel; only a blade walks up and strikes it
          if (hasSwordSwap(bv.unit.kind)) bv.fig.setCitadelWeapon(0);
          bv.fig.shoot(true);
          if (sh) this.loose(b, bv, new THREE.Vector3(sh.x, groundAt(b.island, sh.x, sh.z) + 0.5, sh.z), -1, false, false);
          break;
        }
        bv?.fig.attack(false); // a building gets no wind-up from a foe in reach: the whole swing, from the top
        if (sh && by) {
          const y = groundAt(b.island, sh.x, sh.z), d = new THREE.Vector3(by.x - sh.x, 0, by.z - sh.z).normalize();
          this.burst(new THREE.Vector3(sh.x, y + 0.5, sh.z).addScaledVector(d, 0.45), '#cdbf9a', 4, 1.4, d, 0.07, 0.4, y);
        }
        break;
      }
      case 'bar': { // 시가전: a blow on a barricade, splinters off it; a bow or crossbow looses at it
        const bv = this.units.get(e.by); if (!bv) break;
        const y = groundAt(b.island, e.x, e.z), at = new THREE.Vector3(e.x, y + 0.5, e.z);
        if (e.ranged) { if (hasSwordSwap(bv.unit.kind)) bv.fig.setCitadelWeapon(0); bv.fig.shoot(true); this.loose(b, bv, at, -1, false, false); break; }
        bv.fig.attack(false);
        const d = new THREE.Vector3(bv.unit.x - e.x, 0, bv.unit.z - e.z).normalize();
        this.burst(at.addScaledVector(d, 0.6), '#a8835a', 4, 1.3, d, 0.07, 0.4, y);
        break;
      }
      case 'sig': { // 세력 고유 전투
        const sv = this.sigView, s = b.sig; if (!sv || !s) break;
        const y = groundAt(b.island, e.x, e.z), at = new THREE.Vector3(e.x, y + 0.5, e.z);
        if (e.what === 'hack') {
          const bv = e.by !== undefined ? this.units.get(e.by) : undefined;
          if (bv) { if (UNITS[bv.unit.kind].ranged) { bv.fig.shoot(true); this.loose(b, bv, at, -1, false, false); } else bv.fig.attack(false); }
          const dv = bv ? new THREE.Vector3(bv.unit.x - e.x, 0, bv.unit.z - e.z).normalize() : null;
          this.burst(at, s.kind === 'purge' ? '#8a8580' : '#a8835a', 4, 1.3, dv, 0.07, 0.4, y);
        } else if (e.what === 'stone' && e.i !== undefined) {
          const g = sv.stones[e.i]; if (g) { g.userData.fell = this.clock; }
          this.burst(at, '#8a8580', 18, 2.2, new THREE.Vector3(0, 1, 0), 0.1, 1.1, y);
          this.burst(at, '#b89cff', 12, 1.6, new THREE.Vector3(0, 1, 0), 0.06, 0.9, y);
          this.shake = Math.max(this.shake, 0.12);
        } else if (e.what === 'cart' && e.i !== undefined) {
          this.burst(at, '#a8835a', 14, 2, new THREE.Vector3(0, 1, 0), 0.08, 0.9, y);
          this.burst(at, '#fff2b0', 10, 1.6, new THREE.Vector3(0, 1, 0), 0.05, 0.8, y);
        } else if (e.what === 'lost' && e.i !== undefined) { const g = sv.carts[e.i]; if (g) g.visible = false; }
        else if (e.what === 'blast') {
          this.burst(at, '#ff8a3a', 16, 3, new THREE.Vector3(0, 1, 0), 0.09, 0.6, y);
          this.burst(at, '#3a3330', 18, 2.2, new THREE.Vector3(0, 1, 0), 0.14, 1.4, y);
          this.burst(at, '#7a6a52', 14, 2.6, new THREE.Vector3(0, 1, 0), 0.08, 1, y);
          this.shake = Math.max(this.shake, 0.3);
          if (sv.ship) this.burst(sv.ship.position.clone().add(new THREE.Vector3(0, 1.4, 0)), '#cfc8bc', 8, 0.8, new THREE.Vector3(0, 1, 0), 0.16, 1.6, SEA_Y);
        } else if (e.what === 'silenced') this.burst(at, '#cfc8bc', 16, 1.4, new THREE.Vector3(0, 1, 0), 0.15, 1.6, y);
        else if (e.what === 'dread') for (const g of sv.stones) if (g.visible && !g.userData.fell) this.burst(g.position.clone().add(new THREE.Vector3(0, 1, 0)), '#b89cff', 10, 1.2, new THREE.Vector3(0, 1, 0), 0.06, 1.2, g.position.y);
        break;
      }
      case 'hut': { // a blow on a hut: splinters; burnt, it falls in, smoking
        const by = b.units.find((u) => u.id === e.by), h = b.huts?.[e.hut], g = this.huts[e.hut];
        if (by) this.units.get(by.id)?.fig.attack(false); // the whole swing, from the top (no wind-up as with a foe)
        if (!h) break;
        const y = groundAt(b.island, h.x, h.z);
        if (by) { const d = new THREE.Vector3(by.x - h.x, 0, by.z - h.z).normalize(); this.burst(new THREE.Vector3(h.x, y + 0.4, h.z).addScaledVector(d, 0.4), '#a8835a', 4, 1.3, d, 0.07, 0.4, y); }
        if (e.burnt && g) {
          g.children[0].visible = false; g.children[1].visible = true; // the home falls in, burnt
          this.burst(new THREE.Vector3(h.x, y + 0.6, h.z), '#3a3330', 14, 1.6, new THREE.Vector3(0, 1, 0), 0.12, 1.4, y);
          this.burst(new THREE.Vector3(h.x, y + 0.5, h.z), '#ff8a3a', 8, 1.8, new THREE.Vector3(0, 1, 0), 0.07, 0.6, y);
          this.shake = Math.max(this.shake, 0.06);
        }
        break;
      }
      case 'gate': { // 공성: a ram's blow on the gate; or the gate gives way
        const y = groundAt(b.island, e.x, e.z);
        if (e.broken) {
          if (b.street) b.street.bars.forEach((x, i) => { if (x.broken && this.barricades[i]) this.barricades[i].visible = false; }); // 시가전: a barricade down
          for (const d of this.siege?.doors ?? []) { // the doors burst apart: planks and iron flying in, the wreck left lying
            if (d.visible && b.clash) { const at = (d.userData.base?.p ?? d.position).clone(), into = new THREE.Vector3(Math.sin(d.rotation.y), 0.6, Math.cos(d.rotation.y));
              for (const h of [0.7, 1.6, 2.4]) this.shatterBits(at.clone().add(new THREE.Vector3(0, h, 0)), ['#6b4a2e', '#8a5a33', '#5b3e27', '#7a5636', '#3a3a3a'], 14, 1.6, into); }
            d.visible = false;
          }
          if (this.siege) this.siege.rubble.visible = true;
          this.burst(new THREE.Vector3(e.x, y + 1, e.z), '#8a7e6a', 34, 3.2, null, 0.12, 1.4, y);
          this.burst(new THREE.Vector3(e.x, y + 0.8, e.z), '#5b3e27', 18, 2.6, new THREE.Vector3(0, 1, 0), 0.09, 1.1, y);
          this.shake = Math.max(this.shake, 0.35);
        } else {
          const d = this.siege?.doors[0], at = d ? (d.userData.base?.p ?? d.position).clone() : new THREE.Vector3(e.x, y, e.z), dy = d ? at.y : y;
          this.doorKick = 1; // the doors jolt in, flash pale, and darken as they give
          const out = d ? new THREE.Vector3(-Math.sin(d.rotation.y), 0.5, -Math.cos(d.rotation.y)) : new THREE.Vector3(0, 1, 0);
          this.shatterBits(at.clone().add(new THREE.Vector3(0, 1.1, 0)).addScaledVector(out, 0.3), ['#6b4a2e', '#8a5a33', '#5b3e27', '#3a3a3a'], 6, 0.7, out);
          this.burst(new THREE.Vector3(at.x, dy + 1, at.z), '#a8987a', 10, 1.4, null, 0.07, 0.6, dy);
          this.shake = Math.max(this.shake, 0.09);
        }
        break;
      }
      case 'ramDown': { // 공성: a ram left without its crew: wrecked
        const y = groundAt(b.island, e.x, e.z);
        this.burst(new THREE.Vector3(e.x, y + 0.6, e.z), '#4a443c', 16, 1.6, new THREE.Vector3(0, 1, 0), 0.1, 1.4, y);
        break;
      }
      case 'outpost': { // 능선 대회전: a small camp of the Crown's taken: its banner comes down
        const i = b.clash?.outposts?.findIndex((o) => o.x === e.x && o.z === e.z) ?? -1;
        if (this.campBanners[i]) this.campBanners[i].visible = false;
        const y = groundAt(b.island, e.x, e.z);
        this.burst(new THREE.Vector3(e.x, y + 0.3, e.z), '#ffcf4a', 22, 2.8, null, 0.08, 1.1, y);
        break;
      }
      case 'sealed': {
        const g = toWorld(b.island.graves[e.grave]), y = groundAt(b.island, g.x, g.z);
        const prize = this.prizes[e.grave]; if (prize) prize.open = true;
        this.burst(new THREE.Vector3(g.x, y + 0.3, g.z), '#ffcf4a', 16, 2.4, null, 0.08, 1.0, y);
        break;
      }
      case 'relic': {
        if (!v) break;
        const text = { goldQuiver: '두 발!', ballista: '관통!', contract: '용병' }[e.relic as string];
        if (!text) break;
        const el = document.createElement('div');
        el.className = 'perk-pop relic-pop';
        el.textContent = text;
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0 });
        break;
      }
      case 'land': { // 상륙: a boat for this landing comes in from far out (or, already beached, just lets its men off)
        const sh = this.ships[e.grave];
        if (!sh) break;
        sh.g.visible = true;
        if (e.sail > 0) { sh.t = 0; sh.sail = e.sail; sh.g.position.set(sh.x + sh.dx * RAID.sailFrom, SEA_Y, sh.z + sh.dz * RAID.sailFrom); sh.g.rotation.y = shipYaw(sh, 0); }
        break;
      }
      case 'warcry': { // 북방: a square breaks into a charge, its leader crying it
        if (!v) break;
        const el = document.createElement('div');
        el.className = 'perk-pop counter-pop charge-pop foe';
        el.textContent = '돌격!';
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0.1 });
        break;
      }
      case 'charging': { // 돌격: a rider at full gallop on a foe close ahead: called out over the rider, a trail of dust behind it
        if (!v) break;
        // riders charging together are one charge: one callout for the band, every rider still trails its dust
        if (this.clock - this.chargeCalled < 1.2) break;
        this.chargeCalled = this.clock;
        const el = document.createElement('div');
        el.className = `perk-pop counter-pop charge-pop${v.unit.side === 'enemy' ? ' foe' : ''}`;
        el.textContent = '돌격!';
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0.1 });
        break;
      }
      case 'shieldCrack': { // 방패 체력: half of it gone: splinters off its face
        if (!v) break;
        const ry = v.root.rotation.y;
        this.burst(v.root.position.clone().add(new THREE.Vector3(Math.sin(ry) * 0.3, 0.55, Math.cos(ry) * 0.3)), '#a0784a', 5, 1.5, null, 0.045, 0.35, v.y);
        break;
      }
      case 'shatter': { // 방패 체력: the shield bursts into its pieces
        if (!v) break;
        const p = v.fig.breakShield();
        if (!p) break;
        const by = this.units.get(e.by)?.unit, dir = new THREE.Vector3(by ? v.unit.x - by.x : 0, 0, by ? v.unit.z - by.z : 0);
        if (dir.lengthSq() < 1e-4) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        dir.normalize();
        this.shatterShield(p, dir);
        this.burst(p.at, p.face, 6, 2.2, dir, 0.05, 0.5, v.y); // splinters
        this.shake = Math.max(this.shake, 0.1);
        break;
      }
      case 'counter': { // 상성: called out, but not every blow of it
        if (e.word === '응수!' && v) { // 응수: the big beat-and-riposte, and the clash of steel at the blade
          v.fig.parry();
          const at = v.root.position.clone().add(new THREE.Vector3(Math.sin(v.root.rotation.y) * 0.45, 0.75, Math.cos(v.root.rotation.y) * 0.45));
          this.burst(at, '#fff3c4', 16, 3.0, null, 0.05, 0.4, v.y);
        }
        if (v && (e.word === '방패 쳐내기!' || e.word === '회전 휩쓸기!')) { // the hero's own skill: its motion and the dust of it (the skill's name is told by its heroSkill pop)
          const ry = v.root.rotation.y;
          if (e.word === '방패 쳐내기!') {
            v.fig.bucklerBash();
            this.burst(v.root.position.clone().add(new THREE.Vector3(Math.sin(ry) * 0.55, 0.7, Math.cos(ry) * 0.55)), '#fff3c4', 18, 3.2, null, 0.06, 0.4, v.y);
          } else {
            v.fig.staffSpin();
            for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; this.burst(v.root.position.clone().add(new THREE.Vector3(Math.sin(a) * 1.3, 0.08, Math.cos(a) * 1.3)).setY(v.y + 0.08), '#cdbf9a', 4, 1.6, null, 0.09, 0.6, v.y); }
          }
          break;
        }
        if (v && e.word === '쳐냄!') { v.fig.staffBlock(); this.burst(v.root.position.clone().add(new THREE.Vector3(Math.sin(v.root.rotation.y) * 0.4, 0.95, Math.cos(v.root.rotation.y) * 0.4)), '#e8d8b0', 8, 2.2, null, 0.05, 0.35, v.y); }
        const must = e.word === '저지!' || e.word === '응수!' || e.word === '배후 공격!' || e.word === '지휘관 전사!'; // 돌격 저지: always told, however busy the fight (the crowd of numbers once hid it)
        if (!v || (this.pops.length > 12 && !must)) break;
        if (must && this.pops.length > 12) { const old = this.pops.find((p) => !p.hi); if (old) { old.el.remove(); old.t = 99; } }
        const k = `${e.id}${e.word}`, last = this.called.get(k) ?? -9;
        if (this.clock - last < 3) break;
        this.called.set(k, this.clock);
        const el = document.createElement('div');
        el.className = must ? 'perk-pop counter-pop charge-pop' : 'perk-pop counter-pop'; // 저지: as big as the charge's own call
        el.textContent = e.word;
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0.1 });
        break;
      }
      case 'miss': {
        if (!v) break;
        const mby = b.units.find((u) => u.id === e.by), meleeBlow = !!mby && !UNITS[mby.kind].ranged && Math.hypot(mby.x - v.unit.x, mby.z - v.unit.z) < 2.6;
        const blocked = meleeBlow && !!UNITS[v.unit.kind].shield && v.fig.block(mby && this.inFrame(v, v.unit.x - mby.x, v.unit.z - mby.z)); // 0.244 방패 방어: caught on the shield, with a jolt, sparks and a clang
        if (blocked && mby) {
          const away = new THREE.Vector3(v.unit.x - mby.x, 0, v.unit.z - mby.z).normalize();
          const at = v.root.position.clone().setY(v.y + 0.45).addScaledVector(away, -0.22);
          this.burst(at, '#ffd98a', 6, 2.4, away.clone().negate(), 0.04, 0.22, v.y);
          this.combatSound(mby, v.unit, false, false, true);
        } else v.fig.evade();
        if (this.pops.length > 10) break;
        const el = document.createElement('div');
        el.className = 'perk-pop miss-pop';
        el.textContent = blocked ? '막음' : '빗나감';
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0.5 });
        break;
      }
      case 'heroSkill':
      case 'perk': {
        if (!v) break;
        const el = document.createElement('div');
        el.className = e.type === 'heroSkill' && e.passive ? 'perk-pop perk-pop-passive' : 'perk-pop';
        el.textContent = e.type === 'heroSkill' ? e.name : PERKS[e.perk].name;
        this.overlay.append(el);
        this.pops.push({ el, v, t: 0 });
        break;
      }
      case 'fog': {
        this.clearFog();
        const geo = new THREE.IcosahedronGeometry(1, 0);
        for (const k of e.tiles) {
          const [q, r] = k.split(',').map(Number);
          const { x, z } = toWorld({ q, r });
          for (let i = 0; i < 4; i++) {
            const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: this.b?.realm==='south'?'#d2b78e':'#c9d4cc', transparent: true, opacity: 0, flatShading: true, depthWrite: false }));
            const s = 0.35 + Math.random() * 0.35;
            m.scale.set(s * 1.3, s * 0.7, s);
            m.position.set(x + (Math.random() - 0.5) * 1.8 * TILE, 0, z + (Math.random() - 0.5) * 1.8 * TILE);
            m.userData.y = groundAt(this.b!.island, m.position.x, m.position.z) + 0.15 + Math.random() * 0.3;
            this.fog.add(m);
          }
        }
        this.fogTarget = 1;
        break;
      }
      case 'fogLift': this.fogTarget = 0; break;
      case 'boss': {
        if (!v) break;
        this.casting = v.unit;
        if (e.move === 'interrupted') {
          for (const m of this.marks) if (m.by === v.unit) m.t = m.life + 1;
          v.fig.play('hit');
        } else if (e.move === 'boltAim' || e.move === 'grappleAim') {
          const p = e.move === 'boltAim' ? ISLE_MOVES.bolt : ISLE_MOVES.hook;
          this.mark(this.laneGeo(2*p.width, p.reach), v.unit.x, v.unit.z, p.wind, p.wind, '#ed4928', .65, v.unit, e.facing);
          v.fig.play('cheer');
        } else if (e.move === 'boltFire') {
          v.fig.play('shoot');
          this.loose(this.b!,v,new THREE.Vector3(e.x!, groundAt(this.b!.island,e.x!,e.z!) + .55,e.z!),e.target ?? -1,false,false);
        } else if (e.move === 'grapple') {
          v.fig.play('deepStab');
          this.mark(this.laneGeo(.085,e.len!),v.unit.x,v.unit.z,.08,.18,'#ffd683',1,undefined,e.facing);
        } else if (e.move === 'bladesAim') {
          const p = ISLE_MOVES.blades, half = Math.acos(p.arc);
          const fan = new THREE.CircleGeometry(p.reach,32,Math.PI/2-half,half*2).rotateX(-Math.PI/2);
          this.mark(fan,v.unit.x,v.unit.z,p.wind,p.wind+p.gap,'#dc352d',.55,v.unit,e.facing!+Math.PI);
          v.fig.play('cheer');
        } else if (e.move === 'bladeHit' || e.move === 'whirlHit') {
          v.fig.play(e.move === 'bladeHit' ? 'sweep' : 'heavySpin');
          this.shake = Math.max(this.shake,.18);
          this.burst(v.root.position.clone().setY(v.y+.12),'#edc47e',14,2.8,null,.08,.55,v.y);
        } else if (e.move === 'whirlAim') {
          const p = ISLE_MOVES.whirl;
          this.mark(new THREE.CircleGeometry(p.reach,40).rotateX(-Math.PI/2),v.unit.x,v.unit.z,p.wind,p.wind,'#db3429',.55,v.unit);
          v.fig.play('cheer');
        } else if (e.move === 'ravens' || e.move === 'broadside') {
          v.fig.play('cheer');
        } else if (e.move === 'shellAim') {
          const r = ISLE_MOVES.barrage.radius, t = e.delay!, x = e.x!, z = e.z!;
          this.mark(this.ringAt(r),x,z,t,t,'#ff892e',.9);
          this.mark(new THREE.CircleGeometry(r,36).rotateX(-Math.PI/2),x,z,t,t,'#f54c18',.35);
          const to = new THREE.Vector3(x,groundAt(this.b!.island,x,z)+.08,z);
          const from = to.clone().add(new THREE.Vector3(-9,9,4));
          const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.2,1),new THREE.MeshStandardMaterial({color:'#372d26',emissive:'#7f2f0a'}));
          mesh.position.copy(from);
          this.scene.add(mesh);
          this.bolts.push({mesh,from,to,dur:t,arc:3,t:0,shooterId:v.unit.id,targetId:-1,shellOwner:v.unit});
        } else if (e.move === 'shellHit') {
          const y = groundAt(this.b!.island,e.x!,e.z!);
          this.burst(new THREE.Vector3(e.x!,y+.25,e.z!),'#ffab49',24,4,null,.15,.7,y);
          this.shake = Math.max(this.shake,.3);
        } else if (e.move === 'windup') {
          const r = GENERAL.sweepRadius + BATTLE.unitRadius, half = Math.acos(GENERAL.sweepArc);
          const geo = new THREE.CircleGeometry(r, 20, Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2); // a fan pointing -z
          const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e0322a', transparent: true, opacity: 0, depthWrite: false }));
          mesh.rotation.y = (e.facing ?? 0) + Math.PI;
          mesh.position.set(v.unit.x, v.y + 0.06, v.unit.z);
          this.scene.add(mesh);
          this.fans.push({ mesh, u: v.unit, t: 0 });
          v.fig.play('cheer'); // the axe goes up
        } else if (e.move === 'sweep') {
          for (const f of this.fans.filter((f) => f.u === v.unit)) f.t = GENERAL.windup; // fade out now
          v.fig.play('sweep');
          this.shake = Math.max(this.shake, 0.2);
          this.burst(v.root.position.clone().setY(v.y + 0.05), '#cdbf9a', 12, 2.4, null, 0.08, 0.6, v.y);
        } else if (e.move === 'charge') {
          this.burst(v.root.position.clone().setY(v.y + 0.05), '#cdbf9a', 8, 1.4, null, 0.08, 0.6, v.y);
        } else if (e.move === 'stopped') {
          this.shake = Math.max(this.shake, 0.2);
          this.burst(v.root.position.clone().setY(v.y + 0.6), '#fff2b0', 10, 2.6, null, 0.05, 0.4, v.y);
        } else if (e.move === 'rage') {
          v.fig.dropShield();
          this.burst(v.root.position.clone().setY(v.y + 0.5), '#5a3a20', 8, 2.0, null, 0.1, 1.2, v.y); // the shield in pieces
        } else if (e.move === 'throw' && e.x !== undefined) { // 도끼 투척: a red ring where the axe will land (the fan's own fade, a beat longer)
          const r = bossKit(v.unit.kind).throwRadius;
          const mesh = new THREE.Mesh(new THREE.RingGeometry(r * 0.55, r, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e0322a', transparent: true, opacity: 0, depthWrite: false }));
          mesh.position.set(e.x, groundAt(this.b!.island, e.x, e.z!) + 0.06, e.z!);
          this.scene.add(mesh);
          this.fans.push({ mesh, u: v.unit, t: GENERAL.windup - bossKit(v.unit.kind).throwWind, at: true });
          v.fig.play('cheer');
        } else if (e.move === 'axe' && e.x !== undefined) {
          for (const f of this.fans.filter((f) => f.u === v.unit && f.at)) f.t = GENERAL.windup;
          v.fig.play('sweep');
          this.shake = Math.max(this.shake, 0.15);
          const y = groundAt(this.b!.island, e.x, e.z!);
          this.burst(new THREE.Vector3(e.x, y + 0.1, e.z!), '#cdbf9a', 12, 2.2, null, 0.08, 0.6, y);
        } else if (e.move === 'shieldwall') {
          v.fig.play('cheer');
          this.burst(v.root.position.clone().setY(v.y + 0.8), '#c9a45c', 14, 3.2, null, 0.06, 0.7, v.y); // shields up all round
        } else if (e.move === 'horn' || e.move === 'ships') v.fig.play('cheer');
        else if (e.move === 'spinUp') { // 도끼 회전베기: the reach of the axe ringed round it while it winds up and turns
          const P = BOSS_OWN.jarl;
          this.mark(this.ringAt(e.r ?? 2), v.unit.x, v.unit.z, P.spinWind, P.spinWind + P.spinTime, '#e0322a', 0.6, v.unit);
          v.fig.play('heavySpin');
        } else if (e.move === 'daze') {
          this.dazed.set(v.unit.id, this.clock + BOSS_OWN.jarl.spinDaze);
          this.burst(v.root.position.clone().setY(v.y + 2.2), '#fff2b0', 10, 1.6, null, 0.05, 0.5, v.y);
        } else if (e.move === 'frenzy') {
          v.fig.play('cheer');
          this.shake = Math.max(this.shake, 0.25);
          this.burst(v.root.position.clone().setY(v.y + 1.2), '#c0281e', 22, 3.6, null, 0.07, 0.8, v.y);
        } else if (e.move === 'rear' || e.move === 'wheel') { // 선회 돌격: the horse rears; the run it will make marked on the ground
          const P = BOSS_OWN.sandLord, w = e.move === 'rear' ? P.wheelRear : P.wheelTurn;
          this.mark(this.laneGeo(2, e.len ?? 6), v.unit.x, v.unit.z, w, w + 0.4, '#e0322a', 0.5, undefined, e.facing ?? 0);
          v.fig.play('cheer');
          this.burst(v.root.position.clone().setY(v.y + 0.1), '#cdbf9a', 14, 2.4, null, 0.1, 0.7, v.y);
        } else if (e.move === 'dust' && e.x !== undefined) {
          this.mark(new THREE.CircleGeometry(e.r ?? 1.7, 24).rotateX(-Math.PI / 2), e.x, e.z!, 0.3, BOSS_OWN.sandLord.dustTime, '#b89a64', 0.32);
          const y = groundAt(this.b!.island, e.x, e.z!);
          this.burst(new THREE.Vector3(e.x, y + 0.3, e.z!), '#cdb688', 8, 1.8, null, 0.12, 1.2, y);
        } else if (e.move === 'execPick' && e.target !== undefined) { // 처형: who it is walking up to
          const o = this.b!.units.find((x) => x.id === e.target);
          if (o) this.mark(this.ringAt(0.8), o.x, o.z, 0.4, BOSS_OWN.ironMarshal.execWalk, '#ffb020', 0.5, o);
        } else if (e.move === 'execWind' && e.target !== undefined) {
          const o = this.b!.units.find((x) => x.id === e.target);
          if (o) this.mark(this.ringAt(e.r ?? 1.1), o.x, o.z, BOSS_OWN.ironMarshal.execWind, BOSS_OWN.ironMarshal.execWind, '#e0322a', 0.75, o);
          v.fig.play('cheer');
        } else if (e.move === 'exec') {
          v.fig.play('chop');
          this.shake = Math.max(this.shake, 0.35);
          this.burst(v.root.position.clone().setY(v.y + 0.2), '#8a1a14', 18, 3, null, 0.08, 0.7, v.y);
        } else if (e.move === 'volleyMark' && e.target !== undefined) { // 일제사격 명령: the one every crossbow will loose at
          const o = this.b!.units.find((x) => x.id === e.target);
          if (o) this.mark(this.ringAt(BOSS_OWN.ironMarshal.volleyRadius), o.x, o.z, BOSS_OWN.ironMarshal.volleyWind, BOSS_OWN.ironMarshal.volleyWind, '#e0322a', 0.75); // the ground it lands on: step out of it
          v.fig.play('cheer');
        } else if (e.move === 'volley') this.shake = Math.max(this.shake, 0.15);
        else if (e.move === 'rest') { // 말 고르기: a gold ring under the khan while it stands: close in now
          const T = BOSS_OWN.wolfKhan.restTime; // a wide bright double ring, seen from across the field
          this.mark(this.ringAt(2.3), v.unit.x, v.unit.z, 0.25, T, '#ffd84a', 0.95, v.unit);
          this.mark(this.ringAt(1.5), v.unit.x, v.unit.z, 0.25, T, '#fff3b0', 0.8, v.unit);
          this.burst(v.root.position.clone().setY(v.y + 1.2), '#ffd84a', 16, 2.4, null, 0.07, 0.8, v.y);
          this.burst(v.root.position.clone().setY(v.y + 0.2), '#cdbf9a', 10, 1.6, null, 0.08, 0.6, v.y);
        }
        else if (e.move === 'square' || e.move === 'swords') {
          v.fig.play('cheer');
          this.burst(v.root.position.clone().setY(v.y + 1), '#e8dcc4', 14, 3, null, 0.06, 0.6, v.y);
        } else if ((e.move === 'hookAim' || e.move === 'lassoAim') && e.target !== undefined) { // 갈고리·올가미: the one it reaches for
          const o = this.b!.units.find((x) => x.id === e.target), hook = e.move === 'hookAim', w = hook ? BOSS_OWN.whiteCaptain.hookWind : BOSS_OWN.wolfKhan.lassoWind;
          if (o) this.mark(this.ringAt(hook ? BOSS_OWN.whiteCaptain.hookRing : BOSS_OWN.wolfKhan.lassoRing), o.x, o.z, w, w, '#e0322a', 0.75); // the ground it is thrown at: step out of it
          v.fig.play(e.move === 'hookAim' ? 'deepStab' : 'cheer');
        } else if (e.move === 'hook') v.fig.play('spearSweep');
        else if (e.move === 'lanes' && e.x !== undefined) { // 기사 횡대 돌격: the whole front they will ride over, marked while they dress the line
          const P = BOSS_OWN.lionCommander;
          this.mark(this.laneGeo((e.r ?? 2) * 2, e.len ?? P.lineLen), e.x, e.z!, P.lineWind, P.lineWind + 0.5, '#e0322a', 0.5, undefined, e.facing ?? 0);
          v.fig.play('cheer');
        } else if (e.move === 'duel' && e.target !== undefined) { // 결투 지목: a gold ring under the hero it hunts
          const o = this.b!.units.find((x) => x.id === e.target);
          if (o) this.mark(this.ringAt(1.0), o.x, o.z, 0.6, BOSS_OWN.lionCommander.duelTime, '#ffc23a', 0.55, o);
          v.fig.play('cheer');
        } else if (e.move === 'feign' || e.move === 'phase2') {
          v.fig.play('cheer');
          if (e.move === 'phase2') { this.shake = Math.max(this.shake, 0.25); this.burst(v.root.position.clone().setY(v.y + 1), '#c0281e', 20, 3.4, null, 0.07, 0.8, v.y); }
        } else if (e.move === 'ambush' && e.x !== undefined) {
          const y = groundAt(this.b!.island, e.x, e.z!);
          this.burst(new THREE.Vector3(e.x, y + 0.3, e.z!), '#cdb688', 16, 2.6, null, 0.1, 1, y);
        } else if (e.move === 'cry') {
          v.fig.play('cheer');
          this.burst(v.root.position.clone().setY(v.y + 1.2), '#e8dcc4', 12, 3.0, null, 0.05, 0.6, v.y); // breath in the cold
        } else if (e.move === 'edictAim' && e.x !== undefined) { // 검은 칙령: the line he will run down, orange on the floor
          const len = e.len ?? 6, mx = (v.unit.x + e.x) / 2, mz = (v.unit.z + e.z!) / 2;
          this.mark(new THREE.PlaneGeometry(THRONE.edictWidth * 2, len + 1).rotateX(-Math.PI / 2), mx, mz, THRONE.edictWind, THRONE.edictWind + 0.25, ORANGE, 0.55, undefined, e.facing ?? 0);
          v.fig.play('cheer');
        } else if (e.move === 'edict') {
          this.shake = Math.max(this.shake, 0.25);
          this.burst(v.root.position.clone().setY(v.y + 0.1), '#cdbf9a', 14, 2.4, null, 0.09, 0.7, v.y);
        } else if (e.move === 'chandAim' && e.x !== undefined) { // a chandelier about to come down: an orange ring under it
          this.mark(new THREE.CircleGeometry(e.r ?? 2, 36).rotateX(-Math.PI / 2), e.x, e.z!, THRONE.chandWind, THRONE.chandWind + 0.2, ORANGE, 0.5);
        } else if (e.move === 'awe' && e.x !== undefined) { // 왕관의 위압: a dark blast all round him
          this.shake = Math.max(this.shake, 0.5);
          this.mark(this.ringAt(e.r ?? 6), e.x, e.z!, 0.15, 0.7, '#8a5ad0', 0.6);
          this.burst(v.root.position.clone().setY(v.y + 0.8), '#3a2a4a', 34, 5.2, null, 0.12, 0.9, v.y);
          v.fig.play('cheer');
        } else if (e.move === 'throne' || e.move === 'shieldBreak') { // 최후의 왕좌: back on the throne in a purple flare; the shield breaking in white
          this.shake = Math.max(this.shake, 0.4);
          this.burst(v.root.position.clone().setY(v.y + 1), e.move === 'throne' ? '#9a5ae0' : '#f4ecff', 30, 3.6, null, 0.1, 1, v.y);
        }
        this.shout(v, e.move);
        break;
      }
    }
  }

  /** Little flying chips: sparks, dust, bones. Thrown outward (and along `dir` if given), they fall, bounce and shrink away. */
  /** A body over the shore's edge: it arcs out, splashes on the water and goes under. */
  private overboard(v: UnitView, dt: number) {
    const s = v.sea!, p = v.root.position;
    p.addScaledVector(s.vel, dt);
    s.vel.y -= BODY.g * dt;
    v.root.rotation.x += dt * 2.5;
    if (!s.wet && p.y < SEA_Y) {
      s.wet = true;
      s.vel.set(0, -0.7, 0);
      this.burst(new THREE.Vector3(p.x, SEA_Y + 0.02, p.z), '#eef6f4', 14, 2.2, new THREE.Vector3(0, 1, 0), 0.08, 0.6, SEA_Y);
    }
    if (p.y < SEA_Y - 1.6) { this.scene.remove(v.root); v.root.visible = false; }
  }

  private shatterShield(p: { at: THREE.Vector3; face: string; rim: string; boss: string; size: number }, dir: THREE.Vector3) {
    const mat = (c: string) => { let m = SHARD_MATS.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }); SHARD_MATS.set(c, m); } return m; };
    const thick = Math.max(0.045, p.size * 0.08), pieces: [string, number, number, number][] = [];
    for (let i = 0; i < 5; i++) pieces.push([p.face, p.size * (0.3 + Math.random() * 0.18), p.size * (0.26 + Math.random() * 0.16), thick]);
    for (let i = 0; i < 2; i++) pieces.push([p.rim, p.size * (0.4 + Math.random() * 0.2), 0.05, 0.06]);
    pieces.push([p.boss, 0.11, 0.11, 0.08]);
    const side = new THREE.Vector3(-dir.z, 0, dir.x), up = new THREE.Vector3(0, 1, 0), lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
    while (this.shards.length + pieces.length > SHARD_MAX) this.scene.remove(this.shards.shift()!.m); // the oldest go first
    for (const [c, w, h, d] of pieces) {
      const m = new THREE.Mesh(BIT, mat(c));
      m.scale.set(w, h, d); m.castShadow = true;
      m.position.copy(p.at).add(new THREE.Vector3((Math.random() - 0.5) * p.size * 0.5, (Math.random() - 0.5) * p.size * 0.5, (Math.random() - 0.5) * p.size * 0.5));
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const v = dir.clone().multiplyScalar(0.7 + Math.random() * 1.1).addScaledVector(side, (Math.random() - 0.5) * 1.6).setY(1.8 + Math.random() * 1.6); // up and a step or two away
      const flat = new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2).multiply(lie);
      this.scene.add(m);
      this.shards.push({ m, v, spin: new THREE.Vector3(Math.random() * 20 - 10, Math.random() * 8 - 4, Math.random() * 20 - 10), half: d / 2, t: 0, rest: false, k: 0, from: new THREE.Quaternion(), flat });
    }
  }
  /** A prop bursting into chunky bits of its own colours (the shields' pieces, bigger and more of them). */
  private shatterBits(at: THREE.Vector3, colours: string[], n: number, size: number, dir: THREE.Vector3) {
    const mat = (c: string) => { let m = SHARD_MATS.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }); SHARD_MATS.set(c, m); } return m; };
    const side = new THREE.Vector3(-dir.z, 0, dir.x), up = new THREE.Vector3(0, 1, 0), lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
    while (this.shards.length + n > SHARD_MAX) this.scene.remove(this.shards.shift()!.m);
    for (let i = 0; i < n; i++) {
      const c = colours[i % colours.length], w = size * (0.15 + Math.random() * 0.2), h = size * (0.1 + Math.random() * 0.25), d = size * (0.06 + Math.random() * 0.08);
      const m = new THREE.Mesh(BIT, mat(c)); m.scale.set(w, h, d); m.castShadow = true;
      m.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * size * 0.6, (Math.random() - 0.3) * size, (Math.random() - 0.5) * size * 0.6));
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const v = dir.clone().multiplyScalar(0.4 + Math.random() * 1.6).addScaledVector(side, (Math.random() - 0.5) * 2.6).setY(2 + Math.random() * 2.4);
      const flat = new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2).multiply(lie);
      this.scene.add(m);
      this.shards.push({ m, v, spin: new THREE.Vector3(Math.random() * 16 - 8, Math.random() * 8 - 4, Math.random() * 16 - 8), half: d / 2, t: 0, rest: false, k: 0, from: new THREE.Quaternion(), flat });
    }
  }
  private moveShards(dt: number) {
    const isl = this.b?.island;
    for (const p of this.shards) {
      p.t += dt;
      const pos = p.m.position, floor = (isl ? groundAt(isl, pos.x, pos.z) : 0) + p.half;
      if (!p.rest) {
        p.v.y -= 9 * dt;
        pos.addScaledVector(p.v, dt);
        p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; p.m.rotation.z += p.spin.z * dt;
        if (pos.y < floor) {
          pos.y = floor;
          if (Math.abs(p.v.y) < 1.4) { p.rest = true; p.from.copy(p.m.quaternion); }
          else { p.v.set(p.v.x * 0.45, Math.abs(p.v.y) * 0.32, p.v.z * 0.45); p.spin.multiplyScalar(0.5); }
        }
      } else {
        if (p.k < 1) { p.k = Math.min(1, p.k + dt * 7); p.m.quaternion.slerpQuaternions(p.from, p.flat, p.k); } // it falls over flat
        pos.y = floor - Math.min(1, Math.max(0, p.t - BODY.sinkAt) / (BODY.goneAt - BODY.sinkAt)) * (p.half * 2 + 0.03); // down into the ground with the dead
      }
    }
    const left = this.shards.filter((p) => p.t < BODY.goneAt);
    if (left.length < this.shards.length) for (const p of this.shards) if (p.t >= BODY.goneAt) this.scene.remove(p.m);
    this.shards = left;
  }

  private burst(at: THREE.Vector3, color: string, n: number, speed: number, dir: THREE.Vector3 | null, size: number, life: number, floor: number) {
    let mat = BIT_MATS.get(color);
    if (!mat) { mat = new THREE.MeshLambertMaterial({ color, emissive: color === '#fff2b0' ? '#ffb030' : '#000000' }); BIT_MATS.set(color, mat); }
    for (let i = 0; i < n; i++) {
      const m = this.bitPool.pop() ?? new THREE.Mesh(BIT, mat);
      m.material = mat; m.rotation.set(0, 0, 0); m.scale.setScalar(1);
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
    // The heightfield itself, marched analytically: raycasting the terrain mesh tested ~12,800
    // triangles a pick on continental ground (성문 튜토리얼), and a line order pulled in from
    // the sea picks up to 82 times at once — the frame drops 제보받은 2027-01-02.
    const isl = this.b!.island, o = ray.ray.origin, d = ray.ray.direction, R = TILE * 2 / Math.sqrt(3) * 0.98;
    const hit = this.ground ? rayGround(isl, o, d) : null;
    // 망루: its platform stands high over its hex, so a click on it would fall through to the ground behind; take the platform first
    for (const t of isl.tiles.values()) if (t.watch && d.y < 0) {
      const c = toWorld(t), top = watchTop(isl, t), k = (top - o.y) / d.y, x = o.x + d.x * k, z = o.z + d.z * k;
      if (k > 0 && Math.hypot(x - c.x, z - c.z) < R && (!hit || k < hit.t + 0.01)) return { tile: t, ...c }; // keep even the rim on the platform hex
    }
    const tile = hit && isl.tiles.get(key(fromWorld(hit.x, hit.z)));
    return hit && tile ? { tile, x: hit.x, z: hit.z } : null;
  }

  /** Where a point on the ground appears on screen, in client pixels. */
  groundOnScreen(p: { x: number; z: number }): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect(), q = new THREE.Vector3(p.x, groundAt(this.b!.island, p.x, p.z), p.z).project(this.camera);
    return { x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height };
  }
  /** Where a unit appears on screen, in client pixels. */
  /** The screen line from a figure's feet to the top of its head, for picking it by any part of the body. */
  spanOf(u: Unit, tall: number): { fx: number; fy: number; hx: number; hy: number } {
    const r = this.canvas.getBoundingClientRect(), g = this.feetOf(u);
    const f = new THREE.Vector3(u.x, g, u.z).project(this.camera), h = new THREE.Vector3(u.x, g + tall, u.z).project(this.camera);
    return { fx: r.left + ((f.x + 1) / 2) * r.width, fy: r.top + ((1 - f.y) / 2) * r.height, hx: r.left + ((h.x + 1) / 2) * r.width, hy: r.top + ((1 - h.y) / 2) * r.height };
  }

  /** Where a figure's feet are drawn: on the watchtower's top, up a ladder, or the ground (0.246.2: a box drawn round the men
   *  up the tower took them for standing at its foot). */
  private feetOf(u: Pick<Unit, 'x' | 'z'> & { tile?: Tile }) { return u.tile ? standAt(this.b!.island, u.x, u.z, u.tile) : groundAt(this.b!.island, u.x, u.z); }

  screenOf(u: Pick<Unit, 'x' | 'z'> & { tile?: Tile }): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector3(u.x, this.feetOf(u) + 0.4, u.z).project(this.camera);
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  /** While a card is dragged: the ring sits where it would land (on a foe: red, on it), steady until let go. */
  aim(p: { x: number; z: number; foe?: Unit } | null) {
    this.aiming = !!p;
    if (p) { this.showMarker(p.x, p.z, p.foe); this.markerT = 0.6; } else this.markerT = 0;
  }

  /** A small ring where a move was ordered: orange for 어택 땅, white for a plain move, red and riding on the foe for an attack. */
  private markerNote: HTMLElement | null = null;
  private notePos: { x: number; z: number } | null = null;
  showMarker(x: number, z: number, foe?: Unit, force = false, note = '') {
    if (!this.markerNote) { this.markerNote = document.createElement('div'); this.markerNote.className = 'marker-note'; this.overlay.append(this.markerNote); }
    this.markerNote.textContent = note; this.notePos = note ? { x, z } : null; this.markerNote.hidden = !note;
    this.markerOn = foe ?? null;
    (this.marker.material as THREE.MeshBasicMaterial).color.set(foe ? '#ff5a4a' : force ? '#ffffff' : '#ffa53a');
    this.marker.position.set(x, this.floorAt(x, z) + 0.06, z);
    this.markerT = 1.2;
  }
  /** 망루·다리·성벽 위: the floor a man would stand on at a spot (its platform, not the ground under it). */
  private floorAt(x: number, z: number, on?: Tile) {
    const isl = this.b!.island, t = on ?? isl.tiles.get(key(fromWorld(x, z)));
    return t && (t.watch || t.bridge || t.rampart) ? standAt(isl, x, z, t) : groundAt(isl, x, z);
  }
}

export type PreviewMotion = 'skill' | 'idle' | 'run' | 'attack' | 'shoot' | 'guard' | 'hit' | 'fall' | 'cheer' | 'charge' | 'draw' | 'sheathe' | 'sword' | 'plant';
/** The existing roster preview also hosts the codex animation viewer; never allocate another WebGL context. */
export class Preview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private model: Figure | null = null;
  private kind: UnitKind | null = null;
  private look = 0;
  private turn = 0.6;
  private detail: { kind: UnitKind; tier: number; look: number; motion: PreviewMotion; elapsed: number; next: number; parent: HTMLElement | null; oldKind: UnitKind | null; oldLook: number } | null = null;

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

  // Reparenting the shared preview canvas between screens can leave a stale WebGL drawing buffer.
  // Invalidate its size so the next animation frame rebuilds the buffer for the new slot.
  refresh() {
    this.renderer.setSize(1, 1, false);
    this.fit();
  }

  show(kind: UnitKind, look = 0) {
    if (kind === this.kind && look === this.look) return;
    this.rebuild(kind, 0, look);
  }

  private rebuild(kind: UnitKind, tier: number, look: number) {
    if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); }
    this.kind = kind;
    this.look = look;
    this.model = new Figure(kind, tier, look);
    // Normalize every preview figure to the same visible standing height. Different meshes
    // (especially mounted and polearm units) otherwise appear at noticeably different scales.
    // Reset procedural/sculpted joints before measuring so every preview starts from its neutral pose.
    this.model.root.scale.setScalar(1);
    this.model.root.position.set(0, 0, 0);
    this.model.update(0, false);
    this.model.root.updateMatrixWorld(true);
    // Measure the figure itself, not its weapon: spear tips and banners must not affect scale.
    const bounds = this.model.previewBounds();
    const height = Math.max(0.01, bounds.max.y - bounds.min.y);
    this.model.root.scale.setScalar(2.05 / height);
    this.model.update(0, false);
    this.model.root.updateMatrixWorld(true);
    // Align actual boot/hoof geometry to the pedestal. Do not use the lowest point of the whole model.
    this.model.root.position.y = -this.model.previewFootY();
    this.model.root.rotation.y = this.turn;
    this.scene.add(this.model.root);
    this.fit();
  }

  beginDetail(host: HTMLElement, kind: UnitKind, tier = 0, look = 0) {
    this.endDetail();
    this.detail = { kind, tier, look, motion: 'idle', elapsed: 0, next: 0, parent: this.canvas.parentElement, oldKind: this.kind, oldLook: this.look };
    host.append(this.canvas);
    this.turn = .6;
    this.rebuild(kind, tier, look);
    this.refresh();
  }

  endDetail() {
    const d = this.detail;
    if (!d) return;
    this.detail = null;
    d.parent?.append(this.canvas);
    if (d.oldKind) this.rebuild(d.oldKind, 0, d.oldLook);
    else {
      if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); }
      this.model = null; this.kind = null;
    }
    this.refresh();
  }

  rotateDetail(dx: number) {
    if (this.detail) this.turn += dx * .012;
  }

  motion(motion: PreviewMotion) {
    const d = this.detail;
    if (!d) return;
    d.motion = motion; d.elapsed = 0; d.next = 0;
    this.rebuild(d.kind, d.tier, d.look);
    if (motion === 'sword' || motion === 'sheathe' || (motion === 'skill' && d.kind === 'heroBuckler')) this.model?.setCitadelWeapon(1);
  }

  private animateDetail(dt: number) {
    const d = this.detail!, model = this.model!;
    const m = d.motion, st = UNITS[d.kind];
    d.elapsed += dt;
    const period = m === 'skill' ? 2.4 : m === 'fall' ? 2.3 : m === 'charge' ? 1.7 : m === 'draw' || m === 'sheathe' ? 2 : Math.max(1.2, m === 'sword' ? st.melee?.cooldown ?? 1.6 : st.cooldown);
    if (m === 'plant') { // 파비스: planted, a bolt loosed over its rim, taken up again, round and round
      const ph = d.elapsed % 4.2;
      model.planted = model.wall = ph < 3.2; // 은고개's pavise, or 거목 방벽's great shield
      if (ph >= 1.2 && d.next <= d.elapsed) { d.next = d.elapsed + 4.2; if (st.ranged) model.shoot(); }
    } else if (m === 'draw' || m === 'sheathe') {
      // Same blend and duration as the battle weapon swap.
      const duration = (m === 'draw' ? CITADEL_SWAP.draw : CITADEL_SWAP.sheath) * (d.kind === 'heroBuckler' ? 0.5 : 1); // 재빠른 손
      const blend = Math.min(1, (d.elapsed % period) / duration);
      model.setCitadelWeapon(m === 'draw' ? blend : 1 - blend);
    } else if (m !== 'idle' && m !== 'run' && d.elapsed >= d.next) {
      d.next = d.elapsed + period;
      if (m === 'fall') {
        this.rebuild(d.kind, d.tier, d.look);
        this.model!.fall(!st.origin && !d.kind.startsWith('hero'));
      } else if (m === 'attack' || m === 'sword') this.model!.attack();
      else if (m === 'shoot') this.model!.shoot();
      else if (m === 'guard') this.model!.play('guard');
      else if (m === 'hit') this.model!.hurt(true);
      else if (m === 'cheer') this.model!.play('cheer');
      else if (m === 'skill') { if (d.kind === 'heroBuckler') this.model!.bucklerBash(); else if (d.kind === 'heroStaff') this.model!.staffSpin(); }
    }
    // A charge uses the same gallop/trot and strike as in battle, then repeats.
    const chargeTime = d.elapsed % period;
    const charging = m === 'charge' && chargeTime < 1.05;
    if (m === 'charge' && !charging && this.model!.busy <= 0 && chargeTime < 1.05 + dt * 2) this.model!.attack(false, true);
    if (m === 'idle') this.turn += dt * .35;
    this.model!.root.rotation.y = this.turn;
    this.model!.update(dt, m === 'run' || charging, m !== 'idle' && m !== 'fall', charging);
  }

  private fit() {
    // Keep one camera distance for every unit. Per-model auto-fitting made wide/tall meshes
    // appear at different apparent sizes even after normalizing their world-space height.
    this.camera.aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    if (this.detail && this.model) {
      // Full weapon/horse silhouette as well as the body, with room for swings and falls.
      const bounds = new THREE.Box3().setFromObject(this.model.root);
      const size = bounds.getSize(new THREE.Vector3());
      const half = Math.max(1.55, size.y * .63, Math.max(size.x, size.z) * .71 / Math.max(.15, this.camera.aspect));
      const dist = half / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) + Math.max(size.x, size.z) * .35;
      this.camera.position.set(0, 1.55, dist);
      this.camera.lookAt(0, 1.1, 0);
    } else {
      this.camera.position.set(0, 1.2, 6.2 * Math.max(1, .72 / Math.max(.1, this.camera.aspect)));
      this.camera.lookAt(0, 1.0, 0);
    }
    this.camera.updateProjectionMatrix();
  }

  frame(dt: number) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || !this.model) return;
    const px = this.renderer.getPixelRatio();
    if (this.canvas.width !== Math.floor(w * px) || this.canvas.height !== Math.floor(h * px)) {
      this.renderer.setSize(w, h, false);
      this.fit();
    }
    if (this.detail) this.animateDetail(dt);
    else {
      this.turn += dt * 0.7;
      this.model.root.rotation.y = this.turn;
      this.model.update(dt, false);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

// ---------- natural ground ----------
// The battle still thinks in hex tiles (where you may walk, who stands higher). The ground we draw is one smooth
// mesh over the same heights: blurred so coasts round off and cliffs become steep slopes, wobbled so nothing looks
// hexagonal. Units stand on exactly the height the mesh shows, so they never sink into it.
/** 순간 이동 so it can be seen: world units a second a body pulled by a harpoon / a hero rushing in is drawn moving at. */
const DASH = { pulled: 13, rush: 26 };
const SEA = new THREE.Color('#9fb3b0'); // still water; ground under it takes the same colour
const MESH = { half: 17 * TILE, cell: (34 * TILE) / Math.round(170 * TILE) }; // the ground mesh's grid (terrain())
/** Where a unit's feet go: on the drawn ground itself, read between the mesh's grid points so it never steps up or
 * down in jumps as it walks; a grid point across a cliff from the unit's own tile counts at the unit's own height,
 * so at the lip of a drop it neither sinks down the face nor is lifted toward the plateau above. */
export function standAt(island: Island, x: number, z: number, on: Tile) {
  const walk = on.rampart ? WALK_FLOOR.get(island)?.get(on) : undefined;
  if (walk !== undefined) return walk;
  if (on.stair && on.ramp >= 0) { // stairs inside the city
    const c = toWorld(on), d = toWorld(DIRS[on.ramp]), top = island.tiles.get(key({ q: on.q + DIRS[on.ramp].q, r: on.r + DIRS[on.ramp].r }));
    const k = Math.min(1, Math.max(0, (((x - c.x) * d.x + (z - c.z) * d.z) / (2 * TILE * TILE) + 0.6) / 1.6)), foot = groundAt(island, x, z, on);
    if (top) { const t = toWorld(top); return foot + (groundAt(island, t.x, t.z, top) - foot) * k * k * (3 - 2 * k); }
  }
  if (on.watch) return watchTop(island, on); // 망루: on its platform
  if (on.bridge) return deckAt(island, on); // 개울: on the bridge's deck
  if (island.continental) return groundAt(island,x,z,on);
  const gx = (x + MESH.half) / MESH.cell, gz = (z + MESH.half) / MESH.cell;
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
  let own: number | null = null;
  const h = (i: number, j: number) => {
    const cx = -MESH.half + i * MESH.cell, cz = -MESH.half + j * MESH.cell;
    const [wx, wz] = wobble(island, cx, cz);
    const t = island.tiles.get(key(fromWorld(wx, wz)));
    if (t !== on && (!t || (t.h !== on.h && !linked(t, on)))) return (own ??= groundAt(island, x, z, on));
    return groundAt(island, cx, cz);
  };
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

/** Is this point on the face of a cliff, i.e. between two land tiles you cannot walk between? */
function onCliff(island: Island, x: number, z: number) {
  const [wx, wz] = wobble(island, x, z);
  const here = island.tiles.get(key(fromWorld(wx, wz)));
  if (!here) return false;
  for (const [dx, dz] of BLUR) {
    const o = island.tiles.get(key(fromWorld(wx + dx * 0.45, wz + dz * 0.45)));
    if (o && o !== here && groundH(o) !== groundH(here) && (!linked(here, o) || here.ladder || o.ladder)) return true;
  }
  return false;
}
/** A tile's ground level, as its ground is drawn (망루: the ground under its legs, not its platform). */
const groundH = (t: Tile) => (t.watch ? t.watchBase ?? t.h : t.h);

/** How far up a ramp a point is (-1 low edge .. 1 high edge), or null off ramps. */
function rampAt(island: Island, x: number, z: number) {
  const [wx, wz] = wobble(island, x, z);
  const t = island.tiles.get(key(fromWorld(wx, wz)));
  if (!t || t.ramp < 0) return null;
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  return ((wx - c.x) * d.x + (wz - c.z) * d.z) / (2 * TILE * TILE);
}

/** Town houses on the wall tiles: a plastered box under a pitched roof, in a few colours, turned to the hex. */
/** 거점 사수: a small stone chapel with a bell tower, on the tile it stands on. */
/** 오두막: a small thatched home, the island's people */
/** 상륙선 갑판의 자리 (배 좌표, 뱃머리 -z): two files either side of the mast, the bow and stern in the middle. */
const ROPE_MAT = new THREE.MeshLambertMaterial({ color: '#7a5c3a' }), ROPE_GEO = new THREE.CylinderGeometry(0.022, 0.022, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5); // 해적단의 밧줄: one long, from its top along +z
const DECK: [number, number][] = [[0, -0.76], [-0.13, -0.5], [0.13, -0.5], [-0.16, -0.24], [0.16, -0.24], [-0.16, 0.12], [0.16, 0.12], [0, 0.2], [-0.15, 0.42], [0.15, 0.42], [0, 0.66], [0, 0.86]];
/** 북방: a longship's heading as it sails in (k 0..1): bow on to the shore, turning to lie as it will at the end. */
function shipYaw(sh: { dx: number; dz: number; hx: number; hz: number }, k: number) {
  const a = Math.atan2(sh.dx, sh.dz), b = Math.atan2(sh.hx, sh.hz), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), e = Math.max(0, (k - 0.55) / 0.45);
  return a + d * e * e * (3 - 2 * e);
}

/** 북방: a longship run in at a landing, its striped sail still up, riding clear of the shore. */
const HOP = 0.55;
type Oar = { pivot: THREE.Object3D; side: number; phase: number; rower: THREE.Object3D; fig: Figure };
/** 상륙선 (public/models/ch4.glb's landingBoatBare, the oars it was made with cut off): about the old longship's size, bow
 *  (the banner) toward -z, sitting in the water to its waterline; three oars a side at the rowlocks that row while it is
 *  under way, and a place on its floor for each of its men. */
function landingBoat(model: GLTF, crew: number, oarsman: UnitKind) {
  const {g, at, seats, exit} = landingDeck(model, crew), L = BOAT_LEN;
  const wood = new THREE.MeshLambertMaterial({ color: '#6b4a2c' }), blade = new THREE.MeshLambertMaterial({ color: '#7a5634' });
  // the loom runs inboard past the rowlock to a handle in the rower's hands; short enough outboard that no blade reaches
  // over the next boat
  const shaft = new THREE.CylinderGeometry(0.025, 0.025, 1.85, 5); shaft.rotateZ(Math.PI / 2); shaft.translate(0.175, 0, 0);
  const paddle = new THREE.BoxGeometry(0.3, 0.02, 0.13); paddle.translate(1.0, 0, 0);
  const oars: Oar[] = [], rowsZ = [-0.2, 0.0, 0.2].map((f) => f * L);
  for (const side of [-1, 1]) for (const [i, z] of rowsZ.entries()) {
    const h = at(z), lock = h.half - 0.07; // on the rail, just in from its outer face
    const pivot = new THREE.Group(); pivot.position.set(side * lock, h.rail + 0.04, z); // the rowlock, between its two thole pins
    const arm = new THREE.Group(); pivot.add(arm);
    const o = new THREE.Mesh(shaft, wood), p = new THREE.Mesh(paddle, blade); o.castShadow = p.castShadow = true; arm.add(o, p);
    // the thole pins: two short pegs standing up out of the rail either side of the loom, which turns between them
    for (const dz of [-0.06, 0.06]) { const pin = new THREE.Mesh(THOLE, wood); pin.position.set(side * lock, h.rail + 0.06, z + dz); pin.castShadow = true; g.add(pin); }
    // its rower: one of the coalition's levies, unarmed, sat on a thwart well in from the side (his shoulders clear of the
    // planking) facing the stern, legs out of sight under him, both hands on the loom a little above the rail
    const fig = new Figure(oarsman, 1); fig.update(0, false); fig.rower();
    const seatZ = z + 0.3, hs = at(seatZ), seatY = Math.max(hs.deck + 0.06, hs.rail - 0.3);
    const rower = new THREE.Group(); rower.position.set(side * (Math.min(hs.half, h.half) - 0.52), seatY, seatZ); rower.rotation.order = 'YXZ'; rower.rotation.y = Math.PI;
    rower.add(fig.root); fig.root.scale.setScalar(FIG);
    const thwart = new THREE.Mesh(THWART, wood); thwart.position.set(side * (hs.half - 0.5), seatY - 0.03, seatZ); thwart.castShadow = true; g.add(thwart);
    g.add(pivot, rower); oars.push({ pivot: arm, side, phase: i * 0.12, rower, fig });
  }
  return { g, oars, seats, exit };
}
/** The oars' stroke: swept fore and aft, dipped in for the pull and lifted for the return; `amount` 0 ships them: swung
 *  aft to lie along the gunwale, just clear of the water and the sand. */
const THOLE = new THREE.CylinderGeometry(0.025, 0.03, 0.16, 5), THWART = new THREE.BoxGeometry(0.75, 0.06, 0.3);
const OAR_OUT = new THREE.Vector3(1, 0, 0), OAR_REST = new THREE.Quaternion(), OAR_HELD = new THREE.Quaternion();
const GRIP_R = new THREE.Vector3(), GRIP_L = new THREE.Vector3(), OAR_TMP = new THREE.Vector3();
/** The stroke, led by the rower: his hands go round their loop (forward and up to catch, back to the chest on the pull, down
 *  for the return) and the oar is laid through them from its rowlock, so the blade sweeps and dips on the other side of the
 *  pivot and the loom never leaves the hands. `amount` 0 ships the oars, swung aft along the gunwale, hands on the knees. */
function rowOars(oars: Oar[] | undefined, clock: number, amount: number) {
  if (!oars) return;
  for (const o of oars) {
    const a = clock * 2.6 + o.phase, rest = 1 - amount;
    o.rower.rotation.x = Math.sin(a) * 0.3 * amount; // leaning in to the catch, back on the pull
    const y = 0.62 + Math.cos(a) * 0.05, z = 0.17 + Math.sin(a) * 0.06; // the hands' loop, in the body's units
    o.rower.updateWorldMatrix(true, true);
    const [r, l] = o.fig.reachHands(GRIP_R.set(0.17, y, z), GRIP_L.set(-0.17, y, z), Math.min(1, amount * 1.5));
    const pivot = o.pivot.parent!; // the rowlock; the oar turns on it
    OAR_REST.setFromEuler(new THREE.Euler(0, (o.side > 0 ? 0 : Math.PI) - 1.4 * o.side, -0.04));
    pivot.updateWorldMatrix(true, false);
    // the loom out through the middle of the two hands: its outboard end points away from them
    const mid = pivot.worldToLocal(OAR_TMP.copy(r).add(l).multiplyScalar(0.5));
    OAR_HELD.setFromUnitVectors(OAR_OUT, mid.negate().normalize());
    o.pivot.quaternion.copy(OAR_REST).slerp(OAR_HELD, Math.min(1, amount * 1.5));
  }
}
function longship(island: Island, t: Tile, realm: Realm = 'north') {
  const { x, z, hx, hz, S } = shipSpot(island, t);
  const g = new THREE.Group();
  // each fleet its own: the north's red-and-white, the south's red with ochre, the west's ash grey with a red bar on a tarred hull
  const LOOK = { north: { hull: '#5a3e28', dark: '#3a281a', shields: ['#e8dcc4', '#b8322a'], sail: ['#b8322a', '#e8dcc4', '#b8322a', '#e8dcc4', '#b8322a'] },
    south: { hull: '#8a6038', dark: '#5a3a1e', shields: ['#c8a060', '#8a4a24'], sail: ['#b0442a', '#d8a040', '#b0442a', '#b0442a', '#d8a040'] },
    west: { hull: '#2e2a28', dark: '#1a1816', shields: ['#3a3c42', '#2a2b30'], sail: ['#55575e', '#55575e', '#8a1e1a', '#55575e', '#55575e'] },
    pirates: { hull: '#3e2a1c', dark: '#24180f', shields: ['#223657', '#a8231c'], sail: ['#a8231c', '#a8231c', '#a8231c', '#a8231c', '#a8231c'] } }[realm === 'south' || realm === 'west' || realm === 'pirates' ? realm : 'north'];
  const wood = new THREE.MeshLambertMaterial({ color: LOOK.hull, flatShading: true }), dark = new THREE.MeshLambertMaterial({ color: LOOK.dark, flatShading: true });
  // a box pinched to a point at both ends and narrowed at the keel
  const hullGeo = new THREE.BoxGeometry(0.7, 0.3, 2.3, 1, 2, 6), pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i) / 1.15, y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1 - z * z * 0.9) * (y < 0 ? 0.55 : 1));
    pos.setY(i, y + z * z * 0.12);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, wood); hull.position.y = 0.12;
  const built = lateModels.realms?.scene.getObjectByName('raidHull') ? piece(lateModels.realms, 'raidHull', { len: 2.45 }) : null; // 0.244.6: the Blender longship, its deck open
  if (built) built.position.y = -0.12 * 2.45 / 2.52; // its keel under the water line
  // the crew's shields hung along the rail
  [-1, 1].forEach((side) => [-0.6, -0.2, 0.2, 0.6].forEach((z, i) => {
    const sh = new THREE.Mesh(realm === 'west' ? new THREE.PlaneGeometry(0.16, 0.22) : new THREE.CircleGeometry(realm === 'south' ? 0.075 : 0.1, 8), new THREE.MeshLambertMaterial({ color: LOOK.shields[(i + (side > 0 ? 1 : 0)) % 2], side: THREE.DoubleSide }));
    sh.position.set(side * (built ? 0.375 * (1 - (z / 1.15) ** 2 * 0.92) : 0.37 * (1 - (z / 1.15) ** 2 * 0.9)), built ? 0.17 : 0.24, z); sh.rotation.y = side * Math.PI / 2; g.add(sh);
  }));
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 5).translate(0, 0.3, 0), dark); prow.position.set(0, 0.32, -1.12); prow.rotation.x = -0.5;
  const stern = prow.clone(); stern.position.z = 1.15; stern.rotation.x = 0.5;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 5).translate(0, 0.8, 0), dark); mast.position.y = 0.15;
  const sail = new THREE.Group();
  const stripes = LOOK.sail;
  stripes.forEach((col, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.8), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); m.position.set(-0.36 + i * 0.18, 1.15, 0); sail.add(m); });
  sail.rotation.y = Math.PI / 2;
  if (built) { g.add(built); sail.position.y = -0.1; } else for (const m of [hull, prow, stern, mast]) { m.castShadow = true; g.add(m); }
  g.add(sail);
  // the prow points at the beach, the stern out to sea
  g.position.set(x, SEA_Y, z);
  g.rotation.y = Math.atan2(hx, hz);
  g.scale.setScalar(S);
  g.userData.noMirror = true;
  return g;
}

function hut(island: Island, at: { x: number; z: number }, model: GLTF, realm: Realm) {
  const g = new THREE.Group(), y = groundAt(island, at.x, at.z), k = Math.abs(Math.round(at.x * 7 + at.z * 13));
  const own = lateModels.realms && (realm === 'south' || realm === 'west' || realm === 'north' || realm === 'white' || realm === 'lion' || realm === 'wolf') ? lateModels.realms : null; // 0.244.5: 흙벽돌 집 / 돌집, 0.244.6: 북방 장옥
  const home = own ? (realm === 'north' ? 'longhouse' : realm === 'white' ? 'chalet' : realm === 'lion' ? 'timberHouse' : realm === 'wolf' ? 'yurt' : realm === 'south' ? (k % 2 ? 'mudHouse' : 'mudHouse2') : k % 3 ? 'stoneHouse' : 'forgeHouse') : realm === 'dead' ? (k % 2 ? 'cottageThatch' : 'cottageShingle') : 'fisherHut';
  const burnt = own ? (realm === 'north' ? 'longhouseBurnt' : realm === 'white' ? 'chaletBurnt' : realm === 'lion' ? 'timberHouseBurnt' : realm === 'wolf' ? 'yurtBurnt' : realm === 'south' ? 'mudHouseBurnt' : 'stoneHouseBurnt') : realm === 'dead' ? 'cottageBurnt' : 'fisherBurnt';
  g.add(piece(own ?? model, home, { len: 1.65 }), piece(own ?? model, burnt, { len: 1.65 })); // standing, and what is left once burnt
  g.children[1].visible = false;
  g.position.set(at.x, y, at.z);
  g.rotation.y = (at.x * 7.3 + at.z * 3.1) % (Math.PI * 2);
  g.userData.noMirror = true;
  return g;
}

/** 호송: a two-wheeled supply cart under a canvas cover, drawn along the road.
 *  The model is one mesh: its two wheels are found by shape (a thin round disc on each side of the axle) and split off
 *  so they turn as it rolls, and the body is turned so its shafts lead the way it rolls. */
function cart(island: Island, at: { x: number; z: number }, model: GLTF) {
  const g = new THREE.Group(), body = piece(model, 'cart', { len: 1.9 });
  body.rotation.y = -Math.PI / 2; // as drawn before: the model's shafts along x
  g.add(body);
  const found = splitWheels(body);
  if (found) {
    body.rotation.y = found.turn;
    g.updateMatrixWorld(true);
    const s = found.mesh.getWorldScale(new THREE.Vector3()).x, radius = found.r * s;
    const wheels = found.hubs.map((h) => { const w = cartWheel(radius, Math.max(0.05, found.thick * s)); w.position.copy(found.mesh.localToWorld(h.clone())); g.add(w); return w; });
    g.userData.wheels = { list: wheels, radius };
  }
  g.position.set(at.x, groundAt(island, at.x, at.z), at.z);
  g.userData.noMirror = true;
  return g;
}

/** 호송: a spoked cart wheel drawn in code, its axle along x: rim, hub and spokes all one piece that turns together. */
function cartWheel(r: number, thick: number) {
  const wood = new THREE.MeshLambertMaterial({ color: '#6b4a2b', flatShading: true }), iron = new THREE.MeshLambertMaterial({ color: '#3c3a38', flatShading: true });
  const w = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, r * 0.1, 5, 14).rotateY(Math.PI / 2), wood);
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, r * 0.035, 4, 14).rotateY(Math.PI / 2), iron);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, thick * 1.4, 7).rotateZ(Math.PI / 2), wood);
  w.add(rim, tyre, hub);
  for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(thick * 0.45, r * 1.7, r * 0.09), wood); sp.rotation.x = (i * Math.PI) / 8; w.add(sp); }
  w.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return w;
}

/** Find the wheels in the cart mesh and lift them into a pivot at their hub. For each way the axle might run (model x or z)
 *  the triangles wholly in the outer band across it are taken; they count as wheels only if they make two thin, round,
 *  matching discs, one each side. Null (the model left whole) when no clean pair is found. */
function splitWheels(body: THREE.Group): { mesh: THREE.Mesh; hubs: THREE.Vector3[]; r: number; thick: number; turn: number } | null {
  const found = body.children[0] as THREE.Mesh | undefined;
  if (!found?.isMesh) return null;
  const mesh: THREE.Mesh = found;
  const geo = mesh.geometry, pos = geo.getAttribute('position');
  if (!pos) return null;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const index = geo.getIndex(), tri = index ? index.count / 3 : pos.count / 3;
  const at = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  const get = (v: number, ax: 'x' | 'y' | 'z') => (ax === 'x' ? pos.getX(v) : ax === 'y' ? pos.getY(v) : pos.getZ(v));
  type Box = { lo: number[]; hi: number[] };
  const grow = (bx: Box, v: number) => (['x', 'y', 'z'] as const).forEach((ax, i) => { bx.lo[i] = Math.min(bx.lo[i], get(v, ax)); bx.hi[i] = Math.max(bx.hi[i], get(v, ax)); });
  const box = (): Box => ({ lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
  for (const axle of ['z', 'x'] as const) {
    const ai = axle === 'x' ? 0 : 2, fwd = axle === 'x' ? 'z' : 'x', fi = 2 - ai;
    const c = (bb.min[axle] + bb.max[axle]) / 2, half = (bb.max[axle] - bb.min[axle]) / 2;
    if (half <= 0) continue;
    const outer = (v: number) => Math.abs(get(v, axle) - c) > half * 0.62;
    const keep: number[] = [], wheel: number[] = [], sides = [box(), box()];
    for (let t = 0; t < tri; t++) {
      if (outer(at(t, 0)) && outer(at(t, 1)) && outer(at(t, 2))) {
        wheel.push(t);
        const side = get(at(t, 0), axle) > c ? 1 : 0;
        for (let k = 0; k < 3; k++) grow(sides[side], at(t, k));
      } else keep.push(t);
    }
    if (wheel.length < 8 || wheel.length > tri * 0.45 || sides.some((s) => !isFinite(s.lo[0]))) continue;
    const size = (s: Box, i: number) => s.hi[i] - s.lo[i];
    const disc = (s: Box) => {
      const thick = size(s, ai), tall = size(s, 1), long = size(s, fi);
      return thick < Math.min(tall, long) * 0.6 && Math.abs(tall - long) < Math.max(tall, long) * 0.35; // thin and round
    };
    const [L, R] = sides;
    if (!disc(L) || !disc(R) || Math.abs(size(L, 1) - size(R, 1)) > size(L, 1) * 0.25) continue; // two matching discs
    return lift(wheel, keep, axle, L, R);
  }
  // ...else a wheel modelled as its own piece (the other may be welded to the bed): find that one, and take the
  // triangles in its mirror image across the cart for the other
  const keyOf = (v: number) => `${pos.getX(v).toFixed(4)},${pos.getY(v).toFixed(4)},${pos.getZ(v).toFixed(4)}`;
  const root = new Map<string, string>();
  const find = (k: string): string => { let r = k; while (root.get(r) !== r) r = root.get(r)!; root.set(k, r); return r; };
  for (let t = 0; t < tri; t++) {
    const ks = [0, 1, 2].map((k) => keyOf(at(t, k)));
    for (const k of ks) if (!root.has(k)) root.set(k, k);
    root.set(find(ks[1]), find(ks[0])); root.set(find(ks[2]), find(ks[0]));
  }
  const parts = new Map<string, number[]>();
  for (let t = 0; t < tri; t++) { const r = find(keyOf(at(t, 0))); if (!parts.has(r)) parts.set(r, []); parts.get(r)!.push(t); }
  for (const part of parts.values()) {
    if (part.length < 8 || part.length > tri * 0.4) continue;
    const bx = box(); for (const t of part) for (let k = 0; k < 3; k++) grow(bx, at(t, k));
    const ext = [0, 1, 2].map((i) => bx.hi[i] - bx.lo[i]);
    for (const axle of ['x', 'z'] as const) {
      const ai = axle === 'x' ? 0 : 2, fi = 2 - ai, c = (bb.min[axle] + bb.max[axle]) / 2, half = (bb.max[axle] - bb.min[axle]) / 2;
      const mid = (bx.lo[ai] + bx.hi[ai]) / 2;
      if (ext[ai] > Math.min(ext[1], ext[fi]) * 0.6 || Math.abs(ext[1] - ext[fi]) > Math.max(ext[1], ext[fi]) * 0.35 || Math.abs(mid - c) < half * 0.4) continue;
      // the other wheel: not always the mirror image (a model can stand a little askew, its axle not square to it), so
      // look for it by its rim on the far side: the hub as high off the ground as this one, where most of the mesh's
      // corners lie one radius out from it
      const rad = (ext[1] + ext[fi]) / 4, hubY = (bx.lo[1] + bx.hi[1]) / 2, far = mid < c ? 1 : -1;
      let best = { n: 0, f: 0, a: 0 };
      for (let a = c + far * half * 0.25; Math.abs(a - c) <= half * 1.01; a += far * half * 0.05)
        for (let f = bb.min[fwd(axle)]; f <= bb.max[fwd(axle)]; f += rad * 0.05) {
          let n = 0;
          for (let v = 0; v < pos.count; v++) {
            if (Math.abs(get(v, axle) - a) > ext[ai] * 0.6) continue;
            const d = Math.hypot(pos.getY(v) - hubY, get(v, fwd(axle)) - f);
            if (d >= rad * 0.8 && d <= rad * 1.04) n++;
          }
          if (n > best.n) best = { n, f, a };
        }
      if (best.n < 8) continue;
      const ob: Box = { lo: [0, hubY - ext[1] / 2, 0], hi: [0, hubY + ext[1] / 2, 0] };
      ob.lo[ai] = best.a - ext[ai] / 2; ob.hi[ai] = best.a + ext[ai] / 2; ob.lo[fi] = best.f - ext[fi] / 2; ob.hi[fi] = best.f + ext[fi] / 2;
      return mid < c ? lift(part, [], axle, bx, ob) : lift(part, [], axle, ob, bx);
    }
  }
  return null;

  function fwd(axle: 'x' | 'z'): 'x' | 'z' { return axle === 'x' ? 'z' : 'x'; }
  function lift(_wheel: number[], _keep: number[], axle: 'x' | 'z', L: Box, R: Box) {
    // the model's wheels come off whole (every triangle in either wheel's disc, rim and spokes alike) and are drawn
    // again in code, so nothing of a wheel is left on the bed to stand still while the rest turns
    const ai = axle === 'x' ? 0 : 2, fwd = axle === 'x' ? 'z' : 'x', fi = 2 - ai;
    const size = (s: Box, i: number) => s.hi[i] - s.lo[i];
    const r = (size(L, 1) + size(R, 1) + size(L, fi) + size(R, fi)) / 8;
    const hubOf = (s: Box) => { const h = new THREE.Vector3(); h.setComponent(ai, (s.lo[ai] + s.hi[ai]) / 2); h.y = (s.lo[1] + s.hi[1]) / 2; h.setComponent(fi, (s.lo[fi] + s.hi[fi]) / 2); return h; };
    const hubs = [hubOf(L), hubOf(R)], thick = Math.max(size(L, ai), size(R, ai));
    // the axle as it runs from hub to hub (askew in some models): a wheel is what lies across it near a hub, within its radius
    const along = hubs[1].clone().sub(hubs[0]).setY(0).normalize();
    const inWheel = (t: number) => {
      const p = new THREE.Vector3();
      for (let k = 0; k < 3; k++) p.add(new THREE.Vector3(pos.getX(at(t, k)), pos.getY(at(t, k)), pos.getZ(at(t, k))));
      p.divideScalar(3);
      return hubs.some((h) => { const d = p.clone().sub(h), on = d.dot(along); return Math.abs(on) <= thick * 0.75 + r * 0.08 && d.sub(along.clone().multiplyScalar(on)).length() <= r * 1.12; });
    };
    const keep: number[] = [];
    for (let t = 0; t < tri; t++) if (!inWheel(t)) keep.push(t);
    const g2 = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) g2.setAttribute(name, geo.getAttribute(name));
    const idx: number[] = [];
    for (const t of keep) idx.push(at(t, 0), at(t, 1), at(t, 2));
    g2.setIndex(idx);
    mesh.geometry = g2;
    // the shafts reach farther from the hubs than the back of the bed: that end leads
    const mid = (hubs[0].getComponent(fi) + hubs[1].getComponent(fi)) / 2, ahead = bb.max[fwd] - mid, behind = mid - bb.min[fwd];
    const lead = ahead >= behind ? 1 : -1;
    // ...and squared up: an askew axle is turned back across the way it rolls, so the wheels drawn in code sit on it
    const skew = axle === 'x' ? Math.atan2(along.z, along.x) : -Math.atan2(along.x, along.z);
    const square = Math.atan(Math.tan(skew)); // whichever way the hubs were taken, never more than a quarter turn
    const turn = (fwd === 'x' ? -lead * Math.PI / 2 : lead > 0 ? 0 : Math.PI) + square; // the leading end to the group's +z
    return { mesh, hubs, r, thick, turn };
  }
}

/** 진지 돌파: a palisade section (sharpened logs leaning out, lashed to two rails), or a crate or barrel of stores. */
function fortProp(island: Island, o: { x: number; z: number; kind: 'stakes' | 'corner' | 'gate' | 'post' | 'crate' | 'barrel'; turn: number }, model: GLTF) {
  const k = Math.abs(Math.round(o.x * 11 + o.z * 17));
  let g: THREE.Group;
  if (o.kind === 'stakes' || o.kind === 'corner' || o.kind === 'gate') {
    g = piece(model, o.kind === 'gate' ? 'gate' : o.kind === 'corner' ? 'palCorner' : k % 3 ? 'palisade' : 'palBroken', { len: 1.5 });
    g.rotation.y = o.turn - Math.PI / 2;
  } else {
    g = o.kind === 'barrel' ? piece(model, 'barrels', { len: 0.85 }) : k % 2 ? piece(model, 'crates', { h: 0.8 }) : piece(model, 'sacks', { len: 0.8 });
    g.rotation.y = o.turn;
  }
  g.position.set(o.x, groundAt(island, o.x, o.z), o.z);
  g.userData.noMirror = true;
  return g;
}

/** 진지 돌파: the defenders' banner on a tall pole at the heart of their position. */
/** 4장 상륙지: the curtain wall across the forecourt behind the keep, and its great gate standing open, the road on into the city. */
/** 4장 공성: the curtain wall across the ridge as the battle has it in its tiles: a stone course under every tile of the wall's
 *  walk (its towers paler) with a parapet of merlons along its open edges, the gate shut between two piers, and a scaling ladder
 *  up each tower from outside. `dir` is the ridge's direction (the wall runs across it). */
/** 공성: the ground short of the wall dressed as a siege some days old: the coalition's tents and fires at its own end,
 *  arrows stuck all over the slope under the wall, scorched patches, broken ladders, wrecked carts and shields, banners on
 *  poles, smoke going up. Drawing only: nothing here stands in anyone's way. */
/** A burnt patch seen from above: soot thickest at its heart, ragged and fading out at the edge, flecks of ash on it. Made once. */
let soot: THREE.CanvasTexture | null = null;
function sootTexture() {
  if (soot) return soot;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!; let r = 7;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) { // overlapping soft blobs make a ragged outline, never a circle
    const a = rand() * Math.PI * 2, d = rand() * S * 0.22, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = S * (0.12 + rand() * 0.16);
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(24,18,12,0.32)'); grad.addColorStop(0.6, 'rgba(34,26,16,0.16)'); grad.addColorStop(1, 'rgba(40,30,18,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 70; i++) { // ash and cinders
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * S * 0.3;
    g.fillStyle = rand() < 0.7 ? 'rgba(150,140,128,0.5)' : 'rgba(20,14,10,0.6)';
    g.fillRect(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 1 + rand() * 2, 1 + rand() * 2);
  }
  soot = new THREE.CanvasTexture(c); soot.colorSpace = THREE.SRGBColorSpace;
  return soot;
}

function siegeField(island: Island, dir: { x: number; z: number }, seed: number, props?: GLTF, kit?: GLTF) {
  const group = new THREE.Group(); group.userData.noMirror = true;
  let r = (seed * 9301 + 49297) % 233280; const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const l = Math.hypot(dir.x, dir.z) || 1, U = { x: dir.x / l, z: dir.z / l }, N = { x: -U.z, z: U.x };
  const tiles = [...island.tiles.values()];
  const wallTiles = tiles.filter((t) => t.rampart || t.gate || t.tower);
  if (!wallTiles.length) return group;
  const along = (p: { x: number; z: number }) => p.x * U.x + p.z * U.z, across = (p: { x: number; z: number }) => p.x * N.x + p.z * N.z;
  const wallAt = Math.min(...wallTiles.map((t) => along(toWorld(t))));
  const open = tiles.filter((t) => !t.wall && !t.rampart && !t.ladder && !t.tower && !t.gate).map((t) => ({ t, p: toWorld(t) })).filter(({ p }) => along(p) < wallAt - 1.2);
  if (!open.length) return group;
  const back = Math.min(...open.map(({ p }) => along(p)));
  const y = (x: number, z: number) => groundAt(island, x, z);
  const mat = (c: string, o?: Partial<THREE.MeshLambertMaterialParameters>) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const canvas = mat('#cdbb94'), canvas2 = mat('#b49a6c'), wood = mat('#5b3e24'), dark = mat('#2d2419'), iron = mat('#6c6a66'), cloth = mat('#2f5d8c'), red = mat('#8a2f24');
  const scorch = new THREE.MeshBasicMaterial({ map: sootTexture(), transparent: true, opacity: 0.55, depthWrite: false });
  const smoke = new THREE.MeshBasicMaterial({ color: '#8d8a84', transparent: true, opacity: 0.22, depthWrite: false });
  const add = (m: THREE.Object3D, x: number, z: number, lift = 0, yaw = rand() * Math.PI * 2) => { m.position.set(x, y(x, z) + lift, z); m.rotation.y = yaw; group.add(m); return m; };
  const jit = (p: { x: number; z: number }, d = TILE * 0.6) => ({ x: p.x + (rand() - 0.5) * d * 2, z: p.z + (rand() - 0.5) * d * 2 });
  // arrows: one instanced mesh of shafts, thickest on the slope under the wall
  const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.7, 4); shaft.translate(0, 0.25, 0);
  const arrows: THREE.Matrix4[] = [];
  for (const { p } of open) {
    const near = 1 - Math.min(1, (wallAt - along(p)) / 16), n = Math.floor(near * near * 9 * rand());
    for (let i = 0; i < n; i++) {
      const q = jit(p), e = new THREE.Euler((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
      arrows.push(new THREE.Matrix4().compose(new THREE.Vector3(q.x, y(q.x, q.z) - 0.05, q.z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1)));
    }
  }
  if (arrows.length) { const im = new THREE.InstancedMesh(shaft, mat('#4a3a26'), arrows.length); arrows.forEach((m4, i) => im.setMatrixAt(i, m4)); group.add(im); }
  // scorched ground and the things the fight has left
  const disc = new THREE.PlaneGeometry(2.4, 2.4); disc.rotateX(-Math.PI / 2);
  // the way to the gate and the foot of each ladder are left clear of the bigger leavings (a mantlet stood in the gateway)
  const keepClear = [...island.tiles.values()].filter((t) => t.gate || t.ladder).map((t) => ({ ...toWorld(t), r: t.gate ? 3.6 : 1.8 }));
  const clearWay = (p: { x: number; z: number }) => keepClear.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.r);
  for (const { t, p } of open) {
    const d = wallAt - along(p), k = rand();
    if (d < 14 && k < 0.16) { const m = add(new THREE.Mesh(disc, scorch), jit(p).x, jit(p).z, 0.03); const s = 0.7 + rand() * 1.2; m.scale.set(s * (0.8 + rand() * 0.6), 1, s); }
    else if (props && k >= 0.16 && k < 0.217 && !t.road && !t.tree && clearWay(p)) { // the sculpted leavings: ladders, a shield-cart, carts, fascines, a wrecked catapult
      const q = jit(p, TILE * 0.4), pick = d < 12 ? (k >= 0.18 && k < 0.195 ? 'mantlet' : null) : (k < 0.195 ? 'fascines' : k < 0.205 ? 'brokenCart' : k < 0.209 ? 'catapultWreck' : null);
      const size: Record<string, { h?: number; len?: number }> = { brokenLadder: { len: 2.4 }, mantlet: { h: 1.0 }, fascines: { len: 1.3 }, brokenCart: { len: 1.5 }, catapultWreck: { len: 2.2 } };
      if (pick) add(piece(props, pick, size[pick]), q.x, q.z);
    } else if (d < 12 && k >= 0.16 && k < 0.18) { // a broken ladder down on the ground (each kind its own slice of k: 2%)
      const g = new THREE.Group();
      for (const side of [-0.28, 0.28]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2 + rand()), wood); rail.position.x = side; g.add(rail); }
      for (let i = 0; i < 5; i++) { const rung = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), wood); rung.position.z = -0.9 + i * 0.42; g.add(rung); }
      g.rotation.z = (rand() - 0.5) * 0.3; const q = jit(p); add(g, q.x, q.z, 0.05);
    } else if (d < 12 && k >= 0.18 && k < 0.195) { // a round shield lying where it fell, near the wall: weathered wood with an iron boss, half in the mud (not a bright disc on the grass)
      const g = new THREE.Group(), face = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10), rand() < 0.5 ? wood : dark), boss = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 8), iron);
      boss.position.y = 0.04; g.add(face, boss); g.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI, (rand() - 0.5) * 0.5); const q = jit(p); add(g, q.x, q.z, 0.02);
    } else if (d > 10 && k >= 0.195 && k < 0.205) { // a wrecked cart (1%): its bed tipped on the broken axle, plank sides, one wheel still on, one flat on the ground
      const g = new THREE.Group(), tip = new THREE.Group(); tip.rotation.z = 0.32; tip.position.y = 0.22; g.add(tip);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.78), wood); tip.add(bed);
      for (const s of [-0.37, 0.37]) { const side = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.05), dark); side.position.set(0, 0.14, s); tip.add(side); }
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.06), wood); shaft.position.set(-1.05, -0.12, 0.2); shaft.rotation.set(0, 0.25, -0.3); g.add(shaft);
      const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.07, 10); wheel.rotateX(Math.PI / 2);
      const on = new THREE.Mesh(wheel, dark); on.position.set(0.35, 0.34, 0.45); g.add(on);
      const off = new THREE.Mesh(wheel, dark); off.rotation.x = Math.PI / 2; off.position.set(-0.2, 0.04, -0.9); g.add(off);
      const q = jit(p); add(g, q.x, q.z);
    } else if (d > 6 && k >= 0.205 && k < 0.217) { // a stack of fascines and stakes for the next push
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 6), wood); b.rotation.z = Math.PI / 2; b.position.set(0, 0.14 + (i % 2) * 0.24, -0.3 + i * 0.2 - (i % 2) * 0.1); g.add(b); }
      const q = jit(p); add(g, q.x, q.z);
    }
  }
  // the coalition's siege towers that never reached the wall: burnt out short of it, leaning, still smoking (one either side of the road)
  const char = mat('#241c15');
  for (const side of [-1, 1]) {
    const spot = open.find(({ t, p }) => !t.road && !t.tree && !t.ladder && wallAt - along(p) > 5.5 && wallAt - along(p) < 9 && across(p) * side > 5 && across(p) * side < 12);
    if (!spot) continue;
    if (props) { // the sculpted tower, burnt and leaning, its smoke over it
      const m = add(piece(props, 'siegeTower', { h: 4.4 }), spot.p.x, spot.p.z, 0, Math.atan2(-U.x, -U.z) + (rand() - 0.5) * 0.4);
      m.rotation.order = 'YXZ'; m.rotation.x = -0.12;
      for (let i = 0; i < 4; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.5 + i * 0.3, 7, 5), smoke); puff.position.set(i * 0.3, 4.6 + i * 1.2, i * 0.2); m.add(puff); }
      continue;
    }
    const g = new THREE.Group(), H = 4.2, w = 0.8;
    for (const [x, z] of [[-w, -w], [w, -w], [-w, w], [w, w]]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, H * (0.75 + rand() * 0.25), 0.16), char); post.position.set(x, post.geometry.parameters.height / 2, z); g.add(post); }
    for (let lv = 1; lv <= 3; lv++) for (const [x, z, ry] of [[0, -w, 0], [0, w, 0], [-w, 0, Math.PI / 2], [w, 0, Math.PI / 2]]) {
      if (rand() < 0.25) continue; // burnt through
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.12), lv === 3 ? char : dark); beam.position.set(x, lv * H / 3.4, z); beam.rotation.y = ry; g.add(beam);
    }
    for (let i = 0; i < 5; i++) { const plank = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6 + rand(), 0.06), rand() < 0.5 ? wood : char); plank.position.set(-0.6 + i * 0.3, 1.0, w + 0.06); plank.rotation.z = (rand() - 0.5) * 0.2; g.add(plank); } // the hide-and-plank face toward the wall, half gone
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 10), char); wheel.rotation.z = Math.PI / 2; wheel.position.set(x * 1.1, 0.3, z); g.add(wheel); }
    for (let i = 0; i < 4; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.5 + i * 0.3, 7, 5), smoke); puff.position.set(i * 0.3, H + 0.3 + i * 1.2, i * 0.2); g.add(puff); }
    g.rotation.order = 'YXZ'; g.rotation.x = -0.22; // leaning back from the wall
    const m = add(g, spot.p.x, spot.p.z, 0, Math.atan2(U.x, U.z));
    m.rotation.z = (rand() - 0.5) * 0.2;
  }
  // the coalition's camp at its own end: tents in rough rows, a fire before each few, banners, smoke
  const camp = open.filter(({ p }) => along(p) < back + 9 && Math.abs(across(p)) > 2.4);
  const tent = new THREE.ConeGeometry(0.9, 1.3, 4); tent.translate(0, 0.65, 0);
  const ridgeTent = new THREE.CylinderGeometry(0.75, 0.75, 1.8, 3, 1); ridgeTent.rotateZ(Math.PI / 2); ridgeTent.translate(0, 0.38, 0);
  let fires = 0;
  const kTents = kit?.scene.getObjectByName('ridgeTent') ? ['ridgeTent', 'bellTent'].map((n) => fitKit(kit, n)!) : null;
  const kFire = kit ? fitKit(kit, 'campfire') : null, kStores = kit ? fitKit(kit, 'supplies') : null;
  for (const { p } of camp) {
    const k = rand();
    if (kTents && k < 0.42) { // 0.230.5: the camp's tents, fire and stores from public/models/siege.glb
      const t = kTents[rand() < 0.6 ? 0 : 1], sz = 2.1 + rand() * 0.3, q = jit(p, TILE * 0.3);
      add(t.mesh(sz, t.h * sz / t.w, t.d * sz / t.w), q.x, q.z, 0, Math.atan2(U.x, U.z) + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.3);
    } else if (kFire && k < 0.5 && fires < 8) {
      fires++;
      const q = jit(p, TILE * 0.3), g = new THREE.Group(), f = kFire.mesh(1.1, kFire.h * 1.1 / kFire.w, kFire.d * 1.1 / kFire.w); g.add(f);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff8a2a' })); ember.position.y = 0.12; g.add(ember);
      for (let i = 0; i < 4; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.4 + i * 0.25, 7, 5), smoke); puff.position.set(i * 0.25, 1.3 + i * 1.1, i * 0.18); g.add(puff); }
      add(g, q.x, q.z, 0, rand() * 6.28);
    } else if (kStores && k >= 0.56 && k < 0.62) {
      const q = jit(p); add(kStores.mesh(1.4, kStores.h * 1.4 / kStores.w, kStores.d * 1.4 / kStores.w), q.x, q.z, 0, rand() * 6.28);
    } else if (k < 0.42) { const q = jit(p, TILE * 0.35); const m = new THREE.Mesh(rand() < 0.5 ? tent : ridgeTent, rand() < 0.5 ? canvas : canvas2); add(m, q.x, q.z, 0, Math.atan2(U.x, U.z) + (rand() - 0.5) * 0.4); }
    else if (k < 0.5 && fires < 8) {
      fires++;
      const q = jit(p, TILE * 0.3), g = new THREE.Group();
      for (let i = 0; i < 5; i++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5), dark); log.rotation.set(Math.PI / 2 - 0.5, i * 1.26, 0); log.position.y = 0.12; g.add(log); }
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff8a2a' })); ember.position.y = 0.12; g.add(ember);
      for (let i = 0; i < 4; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.4 + i * 0.25, 7, 5), smoke); puff.position.set(i * 0.25, 0.8 + i * 1.1, i * 0.18); g.add(puff); }
      add(g, q.x, q.z);
    } else if (k < 0.56) {
      const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 5), wood); pole.position.y = 1.3; g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshLambertMaterial({ color: rand() < 0.5 ? '#2f5d8c' : '#c9a45a', side: THREE.DoubleSide })); flag.position.set(0.36, 2.1, 0); g.add(flag);
      const q = jit(p); add(g, q.x, q.z);
    } else if (k < 0.62) { // crates and barrels of the camp's stores
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) { const c = rand() < 0.5 ? new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), wood) : new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 8), iron); c.position.set((i - 1) * 0.55, 0.26, (rand() - 0.5) * 0.3); g.add(c); }
      const q = jit(p); add(g, q.x, q.z);
    }
  }
  if (props) crownYard(group, island, U, N, along, across, wallTiles, props, rand);
  // smoke rising from the burnt ground under the wall
  for (let i = 0; i < 5; i++) {
    const { p } = open[Math.floor(rand() * open.length)]; if (wallAt - along(p) > 12) continue;
    const g = new THREE.Group(); for (let j = 0; j < 5; j++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(0.5 + j * 0.35, 7, 5), smoke); puff.position.set(j * 0.4, 0.6 + j * 1.4, j * 0.2); g.add(puff); }
    add(g, p.x, p.z);
  }
  return group;
}
/** The yard behind the siege wall, the Crown's camp (public/models/ch4.glb): a ballista and racks of spears behind the wall,
 *  rows of black tents either side of the road with braziers and banners down it, stores at the rows' ends, a stable with its
 *  trough, training dummies, the commander's pavilion at the far end. The road and the foot of each stair are left clear for
 *  the men coming up to the wall; nothing stands on a wall, stair, tree or off the land. */
function crownYard(group: THREE.Group, island: Island, U: { x: number; z: number }, N: { x: number; z: number },
  along: (p: { x: number; z: number }) => number, across: (p: { x: number; z: number }) => number, wallTiles: Tile[], props: GLTF, rand: () => number) {
  const tiles = [...island.tiles.values()];
  const wallEnd = Math.max(...wallTiles.map((t) => along(toWorld(t))));
  const beyond = tiles.filter((t) => along(toWorld(t)) > wallEnd);
  if (!beyond.length) return;
  const yardEnd = Math.max(...beyond.map((t) => along(toWorld(t))));
  const stairs = tiles.filter((t) => t.stair).map(toWorld);
  const roads = tiles.filter((t) => t.road || t.gate).map(toWorld);
  const roadAt = (s: number) => { // the road's line across, this far along (the nearest road tiles)
    const near = roads.filter((p) => Math.abs(along(p) - s) < 2.2);
    return near.length ? near.reduce((a, p) => a + across(p), 0) / near.length : 0;
  };
  const spot = (s: number, x: number) => { const c = roadAt(s) + x; return { x: U.x * s + N.x * c, z: U.z * s + N.z * c }; };
  const used: { x: number; z: number; r: number }[] = [];
  /** May a thing of this radius stand here: on open yard ground, clear of the road, the stairs and whatever is already put. */
  const free = (p: { x: number; z: number }, r: number) => {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, d = k ? r : 0, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      const t = island.tiles.get(key(fromWorld(x, z)));
      if (!t || t.wall || t.rampart || t.tower || t.gate || t.stair || t.ladder || t.tree || t.road || t.coast) return false;
      if (along({ x, z }) < wallEnd + 0.9) return false;
    }
    return stairs.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > r + 1.6) && roads.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > r + 0.7)
      && used.every((u) => Math.hypot(u.x - p.x, u.z - p.z) > r + u.r);
  };
  const face = (toward: { x: number; z: number }) => Math.atan2(toward.x, toward.z);
  const put = (name: string, size: { h?: number; len?: number }, p: { x: number; z: number }, r: number, yaw: number) => {
    if (!free(p, r)) return false;
    const m = piece(props, name, size);
    m.position.set(p.x, groundAt(island, p.x, p.z), p.z); m.rotation.y = yaw;
    group.add(m); used.push({ ...p, r }); solid(p, r);
    return true;
  };
  const toWall = face({ x: -U.x, z: -U.z }), toRoad = (x: number) => face({ x: -N.x * Math.sign(x), z: -N.z * Math.sign(x) });
  // behind the wall: a ballista each side, its bolt over the wall; spear racks and a brazier by each stair foot
  for (const x of [-6.5, 6.5]) put('ballista', { len: 1.5 }, spot(wallEnd + 2.6, x), 0.9, toWall);
  for (const st of stairs) {
    const s = along(st), x = across(st) - roadAt(s), side = Math.sign(x) || 1;
    put('spearRack', { h: 0.95 }, spot(s + 1.2, x + side * 2.1), 0.6, toWall);
    put('brazier', { h: 0.6 }, spot(s + 0.2, x - side * 2.0), 0.35, 0);
  }
  // the camp: rows of tents either side of the road, each facing it
  let row = 0;
  for (let s = wallEnd + 5.5; s < yardEnd - 7; s += 5.2, row++) {
    // one big tent each side by the road, a second farther out on alternate rows (staggered side to side)
    for (const side of [-1, 1]) {
      put('crownTent', { h: 1.5 }, spot(s + (rand() - 0.5) * 0.5, side * (4 + (rand() - 0.5) * 0.4)), 1.5, toRoad(side) + (rand() - 0.5) * 0.15);
      if ((row + (side > 0 ? 1 : 0)) % 2 === 0) put('crownTent', { h: 1.5 }, spot(s + 1.4 + (rand() - 0.5) * 0.6, side * (7.8 + (rand() - 0.5) * 0.6)), 1.5, toRoad(side) + (rand() - 0.5) * 0.25);
    }
    if (row % 2 === 0) for (const side of [-1, 1]) put('brazier', { h: 0.6 }, spot(s + 1.6, side * 1.7), 0.35, 0);
    else for (const side of [-1, 1]) put('crownBanner', { h: 2.4 }, spot(s + 1.8, side * 1.6), 0.4, toRoad(side));
    const side = row % 2 ? 1 : -1; // stores at a row's outer end, on alternate sides
    put(rand() < 0.5 ? 'crates' : 'barrels', { h: 0.6 }, spot(s - 0.6, side * 7.4), 0.6, rand() * Math.PI * 2);
  }
  // a stable with its trough and the training ground, about the middle; the commander's pavilion at the far end
  const mid = (wallEnd + yardEnd) / 2;
  for (const s of [mid, mid + 3, mid - 3]) if (put('stable', { h: 1.6 }, spot(s, -11), 2.0, toRoad(-11))) { put('trough', { len: 0.9 }, spot(s + 2.2, -9.4), 0.5, toRoad(-11)); break; }
  for (const [ds, x] of [[0, 10.5], [1.1, 11.4], [-1.1, 11.6]]) put('dummy', { h: 0.8 }, spot(mid + ds, x), 0.4, toRoad(-1));
  for (const x of [5.5, -5.5, 8]) if (put('commandTent', { h: 2.3 }, spot(yardEnd - 4.5, x), 2.0, toWall)) break;
}
/** 4장's props are solid: what a field's dressing puts down (not the small things, nor what stands in the sea) is gathered
 *  here while it is built and handed to the battle as things to walk round (Battle.props, kind 'post': not drawn again). */
let solids: { x: number; z: number; r: number }[] | null = null;
const solid = (p: { x: number; z: number }, r: number) => { if (solids && r >= 0.45) solids.push({ x: p.x, z: p.z, r: Math.min(1, r * 0.8) }); };
const solidAlways = (p: { x: number; z: number }, r: number) => { if (solids) solids.push({ x: p.x, z: p.z, r }); };
function gatherSolids<T>(b: Battle, build: () => T): T {
  solids = [];
  try { return build(); } finally {
    b.props ??= [];
    for (const o of solids) b.props.push({ ...o, kind: 'post', turn: 0 });
    solids = null;
  }
}
/** 4장 상륙지의 꾸밈 (public/models/ch4.glb): what the Crown has put in the way of a landing and what the shore had before.
 *  The sand: rows of stake hedgehogs out on the flanks, a wreck half in the water at one end with oars and rocks washed up
 *  round it, a fishermen's net rack and stores at the other. Each ridge has a breastwork. Behind
 *  the palisade and the stone wall: stores, spear racks, braziers, the Crown's banners by the gate; a watchtower in an upper
 *  corner. Nothing stands on a road, a ramp, a defence, a goat path, a tree or a rock, where a man starts the battle, or where
 *  a boat runs in and its men walk up. */
function coastDecor(island: Island, map: Chapter4Coast, units: Unit[], boats: { x: number; z: number }[], lanes: { ax: number; az: number; bx: number; bz: number }[], props: GLTF) {
  const group = new THREE.Group(), rand = rng(island.seed * 7 + 41);
  const used: { x: number; z: number; r: number }[] = [];
  const path = new Set([...map.flankPaths.flat(), ...map.firingLedge].map(key)), starts = units.filter((u) => !u.fallen).map((u) => ({ x: u.x, z: u.z }));
  const col = (t: Hex) => t.q + t.r / 2;
  const toLane = (p: { x: number; z: number }, l: { ax: number; az: number; bx: number; bz: number }) => {
    const dx = l.bx - l.ax, dz = l.bz - l.az, k = Math.max(0, Math.min(1, ((p.x - l.ax) * dx + (p.z - l.az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - l.ax - dx * k, p.z - l.az - dz * k);
  };
  type Opt = { sea?: boolean; rocky?: boolean; near?: number; onPath?: boolean };
  const free = (p: { x: number; z: number }, r: number, o: Opt = {}) => {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, d = k ? r : 0, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      const t = island.tiles.get(key(fromWorld(x, z)));
      if (!t) { if (o.sea) continue; return false; }
      if (t.wall || t.coastDefense || t.road || t.ramp >= 0 || t.tree || (t.rock && !o.rocky) || (path.has(key(t)) && !o.onPath)) return false;
    }
    return starts.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > r + (o.near ?? 0.9))
      && boats.every((b) => Math.abs(b.x - p.x) > r + 1.5 || p.z < b.z - BOAT_LEN * 0.5 - 1.2) // where a boat lies beached
      && lanes.every((l) => toLane(p, l) > r + 0.45)
      && used.every((u) => Math.hypot(u.x - p.x, u.z - p.z) > r + u.r);
  };
  const put = (name: string, size: { h?: number; len?: number }, p: { x: number; z: number }, r: number, yaw: number, o: Opt = {}) => {
    if (!free(p, r, o)) return false;
    const sea = !!o.sea;
    const m = piece(props, name, size);
    m.position.set(p.x, Math.max(groundAt(island, p.x, p.z), sea ? SEA_Y - 0.3 : -9), p.z); m.rotation.y = yaw;
    group.add(m); used.push({ ...p, r }); if (!sea) solid(p, r);
    return true;
  };
  const tiles = [...island.tiles.values()], spot = (t: Tile, jx = 0.4) => { const w = toWorld(t); return { x: w.x + (rand() - 0.5) * jx, z: w.z + (rand() - 0.5) * jx }; };
  const toSea = 0, toLand = Math.PI; // facing down the beach (+z) / up it
  // the sand: hedgehogs in two staggered rows out on each flank, turned every which way
  const sand = tiles.filter((t) => t.beach || (t.h === 0 && t.r >= 5 && Math.abs(col(t)) <= 8)).sort((a, b) => col(a) - col(b));
  for (const t of sand) if (Math.abs(col(t)) >= 1.5 && rand() < 0.75) put('hedgehog', { h: 1.0 }, spot(t, 0.8), 0.6, rand() * Math.PI);
  // a wreck at one end, half in the water, with the sea's leavings round it; the fishers' racks at the other
  const end = rand() < 0.5 ? -1 : 1, shore = sand.filter((t) => t.coast && Math.sign(col(t)) === end).sort((a, b) => Math.abs(col(b)) - Math.abs(col(a)));
  for (const t of shore) { const w = toWorld(t), yaw = end * 0.9 + (rand() - 0.5) * 0.3; if (put('shipwreck', { len: 4.2 }, { x: w.x + end * 0.6, z: w.z + 1.2 }, 1.9, yaw, { sea: true })) {
    // the hull is solid where it lies (half on the sand): a row of rounds along its length (the model runs along its own z)
    for (const k of [-1.5, -0.75, 0, 0.75, 1.5]) solidAlways({ x: w.x + end * 0.6 + Math.sin(yaw) * k, z: w.z + 1.2 + Math.cos(yaw) * k }, 0.75);
    for (const [dx, dz] of [[-1.6, -0.6], [-2.2, 0.4], [0.4, -1.8], [-1.2, -1.8]]) if (put('oars', { len: 1.6 }, { x: w.x + end * dx, z: w.z + dz }, 0.6, rand() * Math.PI)) break;
    for (let i = 0; i < 4; i++) put(i % 2 ? 'rock' : 'boulder', { h: i % 2 ? 0.45 : 0.7 }, { x: w.x + (rand() - 0.5) * 5, z: w.z + (rand() - 0.2) * 2.5 }, 0.5, rand() * Math.PI * 2, { sea: true, rocky: true });
    break;
  } }
  // rocks along the water's edge out on the flanks, some half in the sea
  for (const t of sand) if (t.coast && Math.abs(col(t)) >= 3.5 && rand() < 0.4) { const w = toWorld(t); put(rand() < 0.5 ? 'rock' : 'boulder', { h: 0.4 + rand() * 0.4 }, { x: w.x + (rand() - 0.5) * 1.2, z: w.z + 0.6 + rand() * 0.8 }, 0.45, rand() * Math.PI * 2, { sea: true, rocky: true }); }
  const other = sand.filter((t) => Math.sign(col(t)) === -end && Math.abs(col(t)) >= 4 && t.r >= 6).sort((a, b) => a.r - b.r);
  for (const t of other) if (put('netRack', { len: 1.6 }, spot(t), 0.9, toSea + (rand() - 0.5) * 0.5)) { const w = toWorld(t); put('crates', { h: 0.55 }, { x: w.x - end * 1.3, z: w.z + 0.4 }, 0.55, rand() * 3); put('barrels', { h: 0.55 }, { x: w.x - end * 0.4, z: w.z + 1.3 }, 0.5, rand() * 3); break; }
  // each goat path's watch: a breastwork facing down to the beach
  for (const post of map.flankPosts) {
    const w = toWorld(post), side = Math.sign(col(post)) || 1;
    if (Math.hypot(w.x - toWorld(map.beacon).x, w.z - toWorld(map.beacon).z) < 4) continue; // the beacon stands here, and men fight all round it
    const watch = { rocky: true, near: 0.15, onPath: true, sea: true };
    for (const [dx, dz] of [[0.95, 1.1], [1.0, 1.7], [0.9, -1.9]]) if (put('breastwork', { len: 1.5 }, { x: w.x + side * dx, z: w.z + dz }, 0.35, side * Math.PI / 2, watch)) { for (const k of [-0.45, 0, 0.45]) solidAlways({ x: w.x + side * dx, z: w.z + dz + k }, 0.28); break; } // solid along its length
  }
  // behind each line: stores, spear racks, braziers; banners either side of the stone wall's gap
  const behind = (r: number) => tiles.filter((t) => t.r === r && Math.abs(col(t)) >= 2.5 && Math.abs(col(t)) <= 5);
  for (const t of [...behind(0), ...behind(1)]) { const k = rand(); if (k < 0.25) put('crates', { h: 0.6 }, spot(t, 0.8), 0.6, rand() * 3); else if (k < 0.45) put('barrels', { h: 0.6 }, spot(t, 0.8), 0.55, rand() * 3); else if (k < 0.55) put('spearRack', { h: 0.95 }, spot(t, 0.6), 0.6, toSea); }
  for (const t of [...behind(-7), ...behind(-8)]) { const k = rand(); if (k < 0.22) put('crates', { h: 0.6 }, spot(t, 0.8), 0.6, rand() * 3); else if (k < 0.4) put('barrels', { h: 0.6 }, spot(t, 0.8), 0.55, rand() * 3); else if (k < 0.5) put('brazier', { h: 0.6 }, spot(t, 0.6), 0.35, 0); }
  const gap = toWorld(map.finalGate);
  // the gap is the road (|col| <= 1.5) with one open spot either side before the wall: the banners stand there, just behind it
  for (const side of [-1, 1]) for (const [dx, dz] of [[5.0, -1.4], [5.2, -0.6], [4.6, -2.2], [5.6, -2.6]]) if (put('crownBanner', { h: 2.4 }, { x: gap.x + side * dx, z: gap.z + dz }, 0.35, toSea, { near: 0.5 })) break;
  for (const side of [-1, 1]) for (const [dx, dz] of [[4.4, -3.2], [5.4, -3.6], [3.8, -4.2]]) if (put('brazier', { h: 0.6 }, { x: gap.x + side * dx, z: gap.z + dz }, 0.35, 0, { near: 0.5 })) break;
  // a watchtower in an upper corner, looking out to sea
  const corner = tiles.filter((t) => t.h === 2 && t.r <= -7 && Math.abs(col(t)) >= 3).sort((a, b) => Math.abs(col(b)) - Math.abs(col(a)) || a.r - b.r);
  for (const t of corner) if (put('watchtower', { h: 3.6 }, spot(t, 0.2), 1.3, toSea)) break;
  return group;
}
/** 4장 호송의 골짜기 (public/models/ch4.glb): the way the train goes tells what has gone before it. A signpost where it
 *  sets out and one near the wall; a cart wrecked by the road early on, its stores strewn; two farms burnt out on the valley
 *  floor; a creek across the floor halfway with the road's bridge over it; trees felled along the slopes, rocks. Nothing on
 *  the road, near the train's way, on the woods' edge where ambushers break out, or where a man starts. */
function convoyDecor(island: Island, map: Chapter4Convoy, units: Unit[], props: GLTF) {
  const group = new THREE.Group(), rand = rng(island.seed * 11 + 3);
  const used: { x: number; z: number; r: number }[] = [];
  const edge = new Set(map.edges.flat().map(key)), starts = units.filter((u) => !u.fallen).map((u) => ({ x: u.x, z: u.z }));
  const U = island.axis ?? { x: 1, z: 0 }, roadYaw = Math.atan2(U.x, U.z);
  const free = (p: { x: number; z: number }, r: number, onRoad = false) => {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, d = k ? r : 0, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      const t = island.tiles.get(key(fromWorld(x, z)));
      if (!t || t.wall || t.tree || t.rock || edge.has(key(t)) || (t.road && !onRoad)) return false;
    }
    return starts.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > r + 1.0)
      && (onRoad || map.path.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > r + 1.5))
      && used.every((u) => Math.hypot(u.x - p.x, u.z - p.z) > r + u.r);
  };
  const put = (name: string, size: { h?: number; len?: number }, p: { x: number; z: number }, r: number, yaw: number, onRoad = false) => {
    if (!free(p, r, onRoad)) return false;
    const m = piece(props, name, size);
    m.position.set(p.x, groundAt(island, p.x, p.z), p.z); m.rotation.y = yaw;
    group.add(m); used.push({ ...p, r }); solid(p, r);
    return true;
  };
  /** The first of these spots (along, across) that is free. */
  const first = (name: string, size: { h?: number; len?: number }, r: number, tries: [number, number][], yaw: (s: number, d: number) => number) => {
    for (const [s, d] of tries) if (put(name, size, map.at(s, d), r, yaw(s, d))) return map.at(s, d);
    return null;
  };
  const L = map.length, facing = (d: number) => roadYaw + (d > 0 ? -Math.PI / 2 : Math.PI / 2); // turned to face the road
  // signposts: where the train sets out, and short of the wall
  first('signpost', { h: 1.5 }, 0.4, [[9, 2.0], [10, -2.0], [11, 2.2]], (_, d) => facing(d));
  first('signpost', { h: 1.5 }, 0.4, [[L - 10, -2.0], [L - 11, 2.0], [L - 9, 2.2]], (_, d) => facing(d));
  // a cart caught early on: on its side by the road, its load strewn round it
  const wreck = first('brokenCart', { len: 1.6 }, 0.9, [[19, -2.6], [21, 2.6], [17, 2.8], [23, -2.8]], () => roadYaw + 0.4 + rand() * 0.6);
  if (wreck) for (let i = 0; i < 4; i++) { const a = rand() * Math.PI * 2, d = 1.2 + rand() * 0.8; put(i % 2 ? 'barrels' : 'crates', { h: 0.5 }, { x: wreck.x + Math.cos(a) * d, z: wreck.z + Math.sin(a) * d }, 0.5, rand() * 3); }
  // two farms burnt out, one on each side of the floor, a little apart
  for (const [s0, side] of [[30, -1], [62, 1]] as const) {
    const farm = first('burntFarm', { h: 1.7 }, 2.0, [[s0, side * 3.8], [s0 + 3, side * 3.9], [s0 - 3, side * 3.7], [s0 + 6, side * 4.0], [s0, -side * 3.8]], (_, d) => facing(d) + (rand() - 0.5) * 0.4);
    if (farm) for (let i = 0; i < 3; i++) { const a = rand() * Math.PI * 2, d = 2.6 + rand() * 0.8; put(['barrels', 'crates', 'fascines'][i], i === 2 ? { len: 1.1 } : { h: 0.5 }, { x: farm.x + Math.cos(a) * d, z: farm.z + Math.sin(a) * d }, 0.55, rand() * 3); }
  }
  // the creek and the road's bridge over it: a winding ribbon of water on a muddy bed, stones and reeds along its banks
  const cs = map.length * 0.52;
  put('bridge', { len: 2.8 }, map.at(cs, 0), 0.6, roadYaw, true);
  for (const [i, c] of map.creek.entries()) {
    if (i % 12 || rand() < 0.35) continue;
    const k = i + 1 < map.creek.length ? map.creek[i + 1].p : c.p, dx = k.x - c.p.x, dz = k.z - c.p.z, n = Math.hypot(dx, dz) || 1, side = rand() < 0.5 ? -1 : 1;
    const p = { x: c.p.x - (dz / n) * side * (c.w * 0.55 + 0.25), z: c.p.z + (dx / n) * side * (c.w * 0.55 + 0.25) };
    put(rand() < 0.5 ? 'rock' : 'boulder', { h: 0.25 + rand() * 0.25 }, p, 0.25, rand() * 6);
  }
  // trees felled along the slopes by the road, lying roughly along it
  for (let s = 14; s < L - 8; s += 9 + rand() * 6) { const side = rand() < 0.5 ? -1 : 1; first('fallenTree', { len: 2.6 }, 1.0, [[s, side * (3.2 + rand())], [s + 2, side * 3.6], [s, -side * 3.4]], () => roadYaw + (rand() - 0.5) * 0.8); }
  // rocks on the floor's edges
  for (let s = 12; s < L - 6; s += 5 + rand() * 5) { const d = (rand() < 0.5 ? -1 : 1) * (2.4 + rand() * 2); put(rand() < 0.5 ? 'rock' : 'boulder', { h: 0.4 + rand() * 0.4 }, map.at(s, d), 0.45, rand() * 6); }
  return group;
}
/** The convoy's creek in painted pictures: a band of wet mud and moss fading out into the grass, and over it the water with
 *  its pale current strokes drifting downstream; the water's edges fade too, so it lies in the ground rather than on it. */
function creekMesh(island: Island, line: { p: { x: number; z: number }; w: number }[]) {
  const group = new THREE.Group(), COLS = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
  // the ground plateaus to sharp cliffs, and a cliff's line crosses the stream aslant: each row across the stream takes the
  // highest ground under it, so the water lies level across and drops over a cliff as a little fall, never torn along its edge
  const rawY = line.map((c, i) => {
    const a = line[Math.max(0, i - 1)].p, b = line[Math.min(line.length - 1, i + 1)].p, n = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / n, nz = (b.x - a.x) / n, half = c.w * 0.5 + 0.35;
    return Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => groundAt(island, c.p.x + nx * half * k, c.p.z + nz * half * k)));
  });
  // where it runs along a cliff's line it would hop up and down it row by row: the highest of the rows round each, so it
  // keeps to the upper side there and drops once
  const highY = rawY.map((_, i) => Math.max(...rawY.slice(Math.max(0, i - 5), i + 6)));
  // and the ground climbs in small steps: averaged over the same rows the water runs down a slope smoothly (every row it
  // averages is at least as high as the ground under this one, so it never sinks below it)
  const rowY = highY.map((_, i) => { const w = highY.slice(Math.max(0, i - 5), i + 6); return w.reduce((a, b) => a + b, 0) / w.length; });
  const ribbon = (extra: number, lift: number, shade: (k: number) => [number, number, number, number], mat: THREE.Material) => {
    const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
    let run = 0;
    for (const [i, c] of line.entries()) {
      const a = line[Math.max(0, i - 1)].p, b = line[Math.min(line.length - 1, i + 1)].p, dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1;
      if (i) run += Math.hypot(c.p.x - line[i - 1].p.x, c.p.z - line[i - 1].p.z);
      const nx = -dz / n, nz = dx / n, taper = Math.min(1, i / 12, (line.length - 1 - i) / 12), half = (c.w * 0.5 + extra) * (0.4 + 0.6 * taper);
      for (const k of COLS) {
        const x = c.p.x + nx * half * k, z = c.p.z + nz * half * k;
        pos.push(x, rowY[i] + lift, z); col.push(...shade(k)); uv.push((k * half + 2) / 2.4, run / 2.4);
      }
      const w = COLS.length; if (i) for (let j = 0; j < w - 1; j++) { const o = (i - 1) * w + j, q = i * w + j; idx.push(o, q, o + 1, o + 1, q, q + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = lift > 0.05 ? 3 : 2; return m; // the water over its bed
  };
  const pic = (name: string) => { const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/terrain/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  group.add(ribbon(0.45, 0.03, (k) => [1, 1, 1, 0.9 * (1 - Math.abs(k) ** 3)],
    new THREE.MeshLambertMaterial({ map: pic('creek-bank'), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  // painted pictures (public/assets/terrain/creek-*.webp, tiling): the water's strokes run along the stream
  const tex = pic('creek-water');
  group.add(ribbon(0, 0.08, (k) => { const e = Math.abs(k); return [0.86 - e * 0.16, 0.88 - e * 0.13, 0.88 - e * 0.1, e > 0.9 ? 0.4 : 0.95]; },
    new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
  return { group, tex };
}
/** Scenery that never moves, drawn as one mesh per material (and shadow setting) rather than one per stake, shield and
 *  stone: hundreds of draws become a few. `keep`: the parts that do move or change (gate doors, rubble), left as they are. */
export function bakeStatic<T extends THREE.Object3D>(group: T, keep: Iterable<THREE.Object3D> = []): T {
  const held = new Set(keep);
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const buckets = new Map<string, THREE.Mesh[]>();
  const visit = (o: THREE.Object3D) => {
    if (held.has(o) || !o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !Array.isArray(m.material) && !m.morphTargetInfluences && !m.geometry.morphAttributes?.position) {
      const k = `${m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${m.renderOrder}`;
      (buckets.get(k) ?? buckets.set(k, []).get(k)!).push(m);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of group.children) visit(c);
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const mat = list[0].material as THREE.Material & { map?: unknown; vertexColors?: boolean };
    const names = ['position', 'normal', ...(mat.map ? ['uv'] : []), ...(mat.vertexColors ? ['color'] : [])];
    const geos = list.map((m) => {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
      g.clearGroups();
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    });
    const merged = geos.every((g) => names.every((n) => g.attributes[n])) ? mergeGeometries(geos) : null;
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const one = new THREE.Mesh(merged, mat);
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.renderOrder = list[0].renderOrder;
    for (const m of list) m.removeFromParent();
    group.add(one);
  }
  return group;
}

/** A piece of a kit (siege.glb) with its own size, to be stretched to any box: w along its x, h up, d along its z. */
function fitKit(kit: GLTF, name: string, cut = 1, frontOnly = false) {
  const node = kit.scene.getObjectByName(name);
  const src = (node as THREE.Mesh)?.isMesh ? (node as THREE.Mesh) : (node?.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
  if (!src) return null;
  // the file's positions are packed small (meshopt): unpacked to plain floats once, so the pieces can be baked into one mesh
  let geo = KIT_GEOS.get(src.geometry);
  if (!geo) {
    geo = new THREE.BufferGeometry();
    for (const n of ['position', 'uv'] as const) { const a = src.geometry.getAttribute(n); if (!a) continue; const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      geo.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize)); }
    if (src.geometry.index) geo.setIndex(src.geometry.index.clone());
    geo.computeVertexNormals(); KIT_GEOS.set(src.geometry, geo);
  }
  let G = geo;
  if (cut < 1) { // its body alone: every face reaching above that share of its height taken away (the battlements)
    const ck = `${geo.uuid}|${cut}|${frontOnly}`; let t = KIT_CUTS.get(ck);
    if (!t) {
      const flat = geo.index ? geo.toNonIndexed() : geo.clone(); flat.computeBoundingBox();
      const b0 = flat.boundingBox!, lim = b0.min.y + (b0.max.y - b0.min.y) * cut, zMid = (b0.min.z + b0.max.z) / 2, pos = flat.getAttribute('position'), uv = flat.getAttribute('uv');
      const P: number[] = [], T: number[] = [];
      for (let i = 0; i < pos.count; i += 3) {
        // frontOnly: only what stands above it on the back half goes (the battlements toward the yard), the front's kept
        if (Math.max(pos.getY(i), pos.getY(i + 1), pos.getY(i + 2)) > lim && (!frontOnly || (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 < zMid)) continue;
        for (let j = i; j < i + 3; j++) { P.push(pos.getX(j), pos.getY(j), pos.getZ(j)); if (uv) T.push(uv.getX(j), uv.getY(j)); }
      }
      t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (uv) t.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
      t.computeVertexNormals(); KIT_CUTS.set(ck, t);
    }
    G = t;
  }
  G.computeBoundingBox();
  const bb = G.boundingBox!, w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, d = bb.max.z - bb.min.z;
  const base = src.material as THREE.MeshStandardMaterial;
  let mat = KIT_MATS.get(base); if (!mat) { mat = new THREE.MeshLambertMaterial({ map: base.map ?? null, flatShading: true }); mat.color.setScalar(1.12); KIT_MATS.set(base, mat); }
  const m = mat;
  return { w, h, d, mesh: (W: number, H: number, D: number) => {
    const g = new THREE.Group(), mesh = new THREE.Mesh(G, m);
    mesh.scale.set(W / w, H / h, D / d); mesh.position.set(-(bb.min.x + bb.max.x) / 2 * W / w, -bb.min.y * H / h, -(bb.min.z + bb.max.z) / 2 * D / d);
    mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return g; } };
}
/** One module of the barricade set, its own colours kept: W across, D deep (its stakes toward +z), H high, standing at its middle. */
function barModule(set: GLTF, name: string, W: number, D: number, H: number) {
  const g = new THREE.Group(), node = set.scene.getObjectByName(name);
  if (!node) return g;
  const src = node.clone(true); src.position.set(0, 0, 0); src.updateMatrixWorld(true); // where it stood in its file is nothing to here
  const box = new THREE.Box3().setFromObject(src), sz = box.getSize(new THREE.Vector3());
  src.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const c = (m.material as THREE.MeshStandardMaterial).color;
    let mat = BAR_MATS.get(c.getHexString() + !!m.geometry.getAttribute('color')); if (!mat) { mat = new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(1.05), flatShading: true, vertexColors: !!m.geometry.getAttribute('color') }); BAR_MATS.set(c.getHexString() + !!m.geometry.getAttribute('color'), mat); }
    m.geometry = floatGeo(m.geometry); m.material = mat; m.castShadow = m.receiveShadow = true; });
  src.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  const holder = new THREE.Group(); holder.add(src); holder.scale.set(W / sz.x, H / sz.y, D / sz.z); g.add(holder);
  return g;
}
const BAR_MATS = new Map<string, THREE.MeshLambertMaterial>();
/** A packed file's geometry (quantized: whole numbers read as fractions) as plain floats, once each: merged with others and moved
 *  (bakeStatic), a packed attribute would be clipped to its own range. */
const FLOAT_GEOS = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function floatGeo(g: THREE.BufferGeometry) {
  if (!Object.values(g.attributes).some((a) => a.normalized || !(a.array instanceof Float32Array))) return g;
  let f = FLOAT_GEOS.get(g);
  if (!f) {
    f = g.clone();
    for (const [n, a] of Object.entries(g.attributes)) {
      if (!a.normalized && a.array instanceof Float32Array) continue;
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      f.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize));
    }
    FLOAT_GEOS.set(g, f);
  }
  return f;
}
/** A piece of one of the game's own sets (its colours kept) measured as fitKit measures the bought ones: its size, and a mesh at any size. */
function ownFit(set: GLTF, name: string, tall?: number) { // tall: the height it stands for (its top past its own, e.g. a parapet made low), its mesh drawn to scale under that
  const node = set.scene.getObjectByName(name); if (!node) return null;
  const src = node.clone(true); src.position.set(0, 0, 0); src.updateMatrixWorld(true); // measured as barModule lays it (a packed file's own scale on the node counts)
  const sz = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  const h = tall ?? sz.y;
  return { w: sz.x, h, d: sz.z, mesh: (W: number, H: number, D: number) => barModule(set, name, W, D, H * sz.y / h) };
}
const KIT_MATS = new Map<THREE.Material, THREE.MeshLambertMaterial>(), KIT_GEOS = new Map<THREE.BufferGeometry, THREE.BufferGeometry>(), KIT_CUTS = new Map<string, THREE.BufferGeometry>();

/** The curtain's pieces: the game's own stone set (public/models/walls.glb) when it is in, else the bought siege set's. */
// the stone set's walk lies 0.8 of the way up as the bought set's (its parapet only lower): measured to that height, all the gate's and gaps' fractions hold
const WALL_TALL: Record<string, number> = { wWall: 1.0816, wGate: 1.0096 };
const wallKit = (kit: GLTF, name: string) => (lateModels.walls ? ownFit(lateModels.walls, name, WALL_TALL[name]) : null) ?? fitKit(kit, name);
/** 공성·시가전: the height of the wall's walk (and its towers' tops) as drawn over each rampart hex, so a man up there stands
 *  on the stone and not on the hex's lower top, half sunk in it (0.239.0: 0.35 under the walk, 1.5 under a tower's top). */
const WALK_FLOOR = new WeakMap<Island, Map<Tile, number>>();
/** Each scaling ladder as drawn, by its tile · how far out from its rails a climber's middle is. */
const LADDER_LINE = new WeakMap<Tile, { foot: { x: number; z: number }; head: { x: number; z: number }; y0: number; y1: number }>();
const LADDER_STAND = 0.34;
function measureWalk(island: Island, group: THREE.Object3D) {
  group.updateMatrixWorld(true);
  const solid: THREE.Object3D[] = []; group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) solid.push(o); });
  const rc = new THREE.Raycaster(), m = new Map<Tile, number>(), down = new THREE.Vector3(0, -1, 0);
  for (const t of island.tiles.values()) {
    if (!t.rampart) continue;
    const c = toWorld(t), ground = groundAt(island, c.x, c.z, t);
    rc.set(group.parent ? group.parent.localToWorld(new THREE.Vector3(c.x, ground + 6, c.z)) : new THREE.Vector3(c.x, ground + 6, c.z), down);
    const hit = rc.intersectObjects(solid, false).map((h) => (group.parent ? group.parent.worldToLocal(h.point.clone()) : h.point).y).find((y) => y > ground - 0.2 && y < ground + 2.5);
    if (hit !== undefined) m.set(t, Math.max(ground, hit));
  }
  WALK_FLOOR.set(island, m);
}
/** Where along a wWall piece (fractions of its length) its battlements leave gaps: measured off the model, the same on both edges. */
const WALL_GAPS = [0.145, 0.325, 0.505, 0.68, 0.855];
function siegeWorks(island: Island, dir: { x: number; z: number }, town = false, kit?: GLTF) {
  const group = new THREE.Group(); group.userData.noMirror = true;
  const stone = new THREE.MeshLambertMaterial({ color: town ? '#b9a78a' : '#7f7a70' }), tower = new THREE.MeshLambertMaterial({ color: town ? '#5f5a55' : '#958f83' }), wood = new THREE.MeshLambertMaterial({ color: '#5b3e27' }), iron = new THREE.MeshLambertMaterial({ color: '#2b2a29' });
  const nb = DIRS.map((d) => toWorld(d)), corner = Math.atan2(nb[0].x, nb[0].z) + Math.PI / 6;
  const at = (t: { q: number; r: number }) => island.tiles.get(key(t));
  const walk = [...island.tiles.values()].filter((t) => t.rampart);
  const prism = new THREE.CylinderGeometry(TILE * 1.02, TILE * 1.02, 1, 6); prism.translate(0, 0.5, 0);
  const merlon = new THREE.BoxGeometry(0.46, 1, 0.3); merlon.translate(0, 0.5, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const course = (list: Tile[], mat: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(prism, mat, list.length);
    list.forEach((t, i) => {
      const c = toWorld(t), top = groundAt(island, c.x, c.z) + 0.03;
      const low = Math.min(...nb.map((d) => groundAt(island, c.x + d.x * 0.62, c.z + d.z * 0.62))) - 0.4;
      const wide = town ? 1.34 : 1; // 시가전: a house a little wider than its spot, over the slope the ground makes down to the street
      m4.compose(new THREE.Vector3(c.x, low, c.z), q.setFromAxisAngle(up, corner), new THREE.Vector3(wide, Math.max(0.1, top - low), wide)); mesh.setMatrixAt(i, m4);
    });
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    if (town) { // its flat roof of red tiles, and a dark timber band under the eaves
      const roof = new THREE.InstancedMesh(prism, new THREE.MeshLambertMaterial({ color: mat === tower ? '#3f3b38' : '#a4583c' }), list.length);
      const band = new THREE.InstancedMesh(prism, new THREE.MeshLambertMaterial({ color: '#5a3f2a' }), list.length);
      list.forEach((t, i) => {
        const c = toWorld(t), top = groundAt(island, c.x, c.z) + 0.03;
        m4.compose(new THREE.Vector3(c.x, top - 0.02, c.z), q.setFromAxisAngle(up, corner), new THREE.Vector3(1.36, 0.06, 1.36)); roof.setMatrixAt(i, m4);
        m4.compose(new THREE.Vector3(c.x, top - 0.42, c.z), q.setFromAxisAngle(up, corner), new THREE.Vector3(1.35, 0.12, 1.35)); band.setMatrixAt(i, m4);
      });
      roof.receiveShadow = true; band.castShadow = true; group.add(roof, band);
    }
  };
  if (!(kit && !town && island.wallFace && kit.scene.getObjectByName('wWall'))) { course(walk.filter((t) => !t.tower), stone); course(walk.filter((t) => t.tower), tower); }
  // the parapet: two merlons on every edge of the walk that gives onto open ground; a tower's taller
  const spots: { x: number; y: number; z: number; yaw: number; h: number }[] = [];
  for (const t of walk) {
    const c = toWorld(t), top = groundAt(island, c.x, c.z);
    if (town && !t.tower) continue; // 시가전: no battlements on houses (the prison keeps its own)
    nb.forEach((d, k) => {
      const o = at({ q: t.q + DIRS[k].q, r: t.r + DIRS[k].r });
      if (o?.rampart || o?.gate) return;
      const l = Math.hypot(d.x, d.z), ux = d.x / l, uz = d.z / l, ex = c.x + d.x * 0.44, ez = c.z + d.z * 0.44;
      for (const side of [-0.42, 0.42]) spots.push({ x: ex - uz * side, y: top, z: ez + ux * side, yaw: Math.atan2(ux, uz), h: t.tower ? 0.85 : 0.55 });
    });
  }
  // 0.230.5: with the kit (public/models/siege.glb) the whole curtain is built of its models, one unbroken run along the wall's
  // line from edge to edge, deep enough to take in the whole band of raised ground (no cliff of the ground shows between pieces);
  // a tower model over each tower, the gatehouse over the gate
  let built = false, lines: { sOut: number; sIn: number; top: number; K: number; HS: number; gateA: number; lip: number } | null = null;
  if (kit && !town && island.wallFace && kit.scene.getObjectByName('wWall')) {
    // 0.230.6: the curtain is one row of the thick wall model (public/models/siege.glb: wWall, wGate, wEnd), each piece the whole wall
    // front to back (battlements on both edges, one brick walk between), all at one scale, set by the wall's thickness; the gate piece
    // over the gateway; an end piece at each end; under them their footings down to the ground
    const ul = Math.hypot(dir.x, dir.z) || 1, U = { x: dir.x / ul, z: dir.z / ul }, N = { x: -U.z, z: U.x };
    const A = (p: { x: number; z: number }) => p.x * N.x + p.z * N.z;
    if (walk.length) {
      built = true;
      const wf = island.wallFace, wall = wallKit(kit, 'wWall')!, gp = wallKit(kit, 'wGate')!, foot = wallKit(kit, 'kFooting')!;
      const sOut = wf.out, sIn = wf.in, T = sIn - sOut, K = T / wall.d, HS = 1, WALK = 0.8; // HS: the wall's height to its own scale (1: as modelled, nothing stretched)
      const wl = wall.w * K, fh = foot.h * K * HS, mid = (sOut + sIn) / 2;
      const all = walk.map(toWorld), aMin = Math.min(...all.map(A)) - TILE * 1.1, aMax = Math.max(...all.map(A)) + TILE * 1.1;
      const top = Math.max(...walk.map((t) => { const c = toWorld(t); return groundAt(island, c.x, c.z); })) + 0.04;
      const gateTiles = [...island.tiles.values()].filter((t) => t.gate).map(toWorld);
      const gateA = gateTiles.length ? gateTiles.reduce((m, p) => m + A(p), 0) / gateTiles.length : Infinity;
      lines = { sOut, sIn, top, K, HS, gateA, lip: 0.14 + (lateModels.walls ? 0.025 : 0.1) * wall.h * K * HS }; // up to the gaps' sill: the stone set's parapet is low
      island.wallFace!.walk = top + 0.14; // the walk's stone floor as drawn: what stands on it (a banner) stands there, not on the hexes' lower top // lip: from the ground the walk stands on up to the sill of a gap between the battlements
      const gaps: number[] = (wf.gaps = []);
      const pt = (s0: number, a0: number) => ({ x: U.x * s0 + N.x * a0, z: U.z * s0 + N.z * a0 });
      const yawN = Math.atan2(-N.z, N.x);
      const lowAt = (c: { x: number; z: number }, r: number) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, T / 2], [0, -T / 2], [r, T / 2], [-r, -T / 2]].map(([i, j]) => groundAt(island, c.x + N.x * i + U.x * j, c.z + N.z * i + U.z * j))) - 0.3;
      const footings = (c: { x: number; z: number }, len: number, from: number) => {
        const low = lowAt(c, len / 2);
        for (let y = from - fh * 0.97; y + fh > low; y -= fh * 0.97) { const f = foot.mesh(len * 0.99, fh, T * 1.04); f.position.set(c.x, y, c.z); f.rotation.y = yawN; group.add(f); }
      };
      const put = (k: NonNullable<ReturnType<typeof fitKit>>, c: { x: number; z: number }, len: number, y: number, deep = T, turn = 0) => {
        const h = k.h * K * HS, p = k.mesh(len, h, deep); p.position.set(c.x, y - WALK * h + 0.14, c.z); p.rotation.y = yawN + turn; group.add(p);
        footings(c, len, y - WALK * h + 0.14);
      };
      const GW = gp.w * K, gateHalf = GW / 2;
      const runs: [number, number][] = Number.isFinite(gateA) ? [[aMin, gateA - gateHalf], [gateA + gateHalf, aMax]] : [[aMin, aMax]];
      // the wall runs on unbroken to the edges of the field: no end pieces, nothing across the walk
      for (const [a0, a1] of runs) {
        if (a1 - a0 < 0.3) continue;
        const n = Math.max(1, Math.round((a1 - a0) / wl)), len = (a1 - a0) / n;
        for (let i = 0; i < n; i++) put(wall, pt(mid, a0 + (i + 0.5) * len), len * 1.005, top);
        for (let i = 0; i < n; i++) for (const g of WALL_GAPS) gaps.push(a0 + (i + g) * len);
      }
    }
  }
  const faces: unknown[] = built ? [0] : [];
  if (faces.length) spots.length = 0;
  const mer = new THREE.InstancedMesh(merlon, stone, spots.length);
  spots.forEach((p, i) => { m4.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), new THREE.Vector3(1, p.h, 1)); mer.setMatrixAt(i, m4); });
  mer.castShadow = true; group.add(mer);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, yaw: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh;
  };
  // the gate: two piers on the wall's line, a lintel over, the doors shut (gone, and their wreck lying in the gateway, once broken)
  const gates = [...island.tiles.values()].filter((t) => t.gate), doors: THREE.Object3D[] = [], rubble = new THREE.Group(); rubble.visible = false; group.add(rubble);
  let gate: { x: number; z: number; y: number } | null = null;
  if (gates.length && kit && !town && lines && kit.scene.getObjectByName('wGate')) { // 0.230.6: the thick gate piece, its arch through the wall's whole depth, the doors shut in its outer mouth
    const c = gates.map(toWorld).reduce((a, p) => ({ x: a.x + p.x / gates.length, z: a.z + p.z / gates.length }), { x: 0, z: 0 });
    const ground = groundAt(island, c.x, c.z), yaw = Math.atan2(dir.x, dir.z), side = { x: -dir.z, z: dir.x };
    const foot = Math.min(ground, ...[-2.6, -1.6, 1.6, 2.6].map((k) => groundAt(island, c.x + dir.x * k, c.z + dir.z * k))) - 0.1;
    const gp = wallKit(kit, 'wGate')!, dr = wallKit(kit, 'kDoors')!, K = lines.K, T = lines.sIn - lines.sOut;
    const GW = gp.w * K, nat = gp.h * K * lines.HS, GH = Math.max(nat * 0.85, (lines.top + 0.14 - foot) / 0.8); // its walk level with the wall's
    const sc = c.x * dir.x + c.z * dir.z, at = (s0: number) => ({ x: c.x + dir.x * (s0 - sc), z: c.z + dir.z * (s0 - sc) });
    const dl = Math.hypot(dir.x, dir.z) || 1, Ux = dir.x / dl, Uz = dir.z / dl, Nx = -Uz, Nz = Ux; // the wall's own frame (unit), as its pieces were laid in
    const P = (s0: number) => ({ x: Ux * s0 + Nx * lines.gateA, z: Uz * s0 + Nz * lines.gateA }), mid = (lines.sOut + lines.sIn) / 2;
    const place = P(mid);
    const p = gp.mesh(GW, GH, T * gp.d / wallKit(kit, 'wWall')!.d); p.position.set(place.x, foot, place.z); p.rotation.y = Math.atan2(-Nz, Nx); group.add(p); // its length along the wall, as the wall's pieces
    for (const g of WALL_GAPS) island.wallFace?.gaps?.push(lines.gateA + (g - 0.5) * GW); // its battlements' gaps, spaced as the wall's
    // the doors fill the arch's mouth (wGate: arch 0.39 of its length, 0.58 of its height)
    const archW = GW * 0.35, dh = GH * 0.53, d = dr.mesh(archW, dh, dr.d * archW / dr.w), q = P(lines.sOut + CLASH.door); // set back in the arch where the battle's gate stands solid (chapter4Clash's posts)
    d.position.set(q.x, foot, q.z); d.rotation.y = Math.atan2(Ux, Uz); group.add(d); doors.push(d);
    const wreck = wallKit(kit, 'doorSmashed');
    if (wreck) { const m = wreck.mesh(archW * 1.1, wreck.h * archW * 1.1 / wreck.w, wreck.d * archW * 1.1 / wreck.w); m.position.set(q.x + dir.x * 0.4, ground - wreck.h * archW * 1.1 / wreck.w * 0.3, q.z + dir.z * 0.4); m.rotation.y = yaw + 0.3; rubble.add(m); }
    { const m = P(lines.sOut); gate = { x: m.x, z: m.z, y: foot + GH * 0.62 - 3.1 + 0.8 }; } // its bar just over the arch's crown, over the middle of the gate as it stands
  } else if (gates.length) {
    const c = gates.map(toWorld).reduce((a, p) => ({ x: a.x + p.x / gates.length, z: a.z + p.z / gates.length }), { x: 0, z: 0 });
    const ground = groundAt(island, c.x, c.z), side = { x: -dir.z, z: dir.x }, yaw = Math.atan2(dir.x, dir.z);
    const pier = (k: number) => { const top = groundAt(island, c.x + side.x * k * 2.4, c.z + side.z * k * 2.4); box(1.1, top - ground + 2.1, 2.2, c.x + side.x * k * 1.75, ground + (top - ground + 2.1) / 2 - 0.3, c.z + side.z * k * 1.75, yaw, tower); };
    pier(-1); pier(1);
    // over the doorway, masonry up to the wall's top (공성's wall stands three men high), battlements on it
    const wallTop = Math.max(groundAt(island, c.x + side.x * 2.4, c.z + side.z * 2.4), groundAt(island, c.x - side.x * 2.4, c.z - side.z * 2.4));
    const lo = ground + 2.2, hi = Math.max(ground + 2.9, wallTop + (wallTop - ground > 3 ? 1.1 : 0.35)); // a tall wall's gatehouse stands over it
    box(4.6, hi - lo, 2.3, c.x, (lo + hi) / 2, c.z, yaw, tower);
    for (let i = 0; i < 5; i++) box(0.4, 0.5, 0.3, c.x + side.x * (i - 2) * 1.0, hi + 0.25, c.z + side.z * (i - 2) * 1.0 - dir.z * 0, yaw, stone);
    for (const k of [-1, 1]) {
      const d = box(1.18, 2.2, 0.22, c.x + side.x * k * 0.6, ground + 1.1, c.z + side.z * k * 0.6, yaw + Math.PI / 2, wood); doors.push(d);
      for (const y of [0.5, 1.7]) doors.push(box(1.2, 0.1, 0.26, c.x + side.x * k * 0.6, ground + y, c.z + side.z * k * 0.6, yaw + Math.PI / 2, iron));
    }
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.22), wood); m.position.set(c.x + side.x * (i - 2) * 0.45 + dir.x * (0.6 + (i % 2) * 0.4), ground + 0.08, c.z + side.z * (i - 2) * 0.45 + dir.z * (0.6 + (i % 2) * 0.4)); m.rotation.y = yaw + i * 0.7; rubble.add(m); }
    gate = { x: c.x, z: c.z, y: ground };
  }
  // the ladders: from the ground a little out from each tower's foot up to the top of its wall
  // and the Crown's own ladders up the wall's back from the yard, the same kind (stone steps stood out from the wall like a ramp)
  for (const t of island.tiles.values()) if (t.ladder && t.ramp >= 0) {
    const l = siegeLadder(island, t, true); if (!l) continue;
    let {foot,head,y0,y1,run}=l, yaw = l.yaw;
    const wf = island.wallFace;
    if (lines && wf) { // 공성: stood against the wall's face as drawn (not the hexes'), its foot well out on the ground, its top over the lip into a gap
      const nx = -wf.uz, nz = wf.ux, fu = foot.x * wf.ux + foot.z * wf.uz, a = foot.x * nx + foot.z * nz;
      const inner = fu > (lines.sOut + lines.sIn) / 2, face = inner ? lines.sIn : lines.sOut, out = inner ? 1 : -1;
      const at = (k: number) => ({ x: wf.ux * (face + out * k) + nx * a, z: wf.uz * (face + out * k) + nz * a });
      y1 = lines.top + lines.lip + 0.9;
      foot = at(1.65); head = at(0.45); y0 = groundAt(island, foot.x, foot.z); // near where the battle's climbers step on
      run = Math.hypot(head.x - foot.x, head.z - foot.z); yaw = Math.atan2(head.x - foot.x, head.z - foot.z);
    }
    LADDER_LINE.set(t, { foot, head, y0, y1 });
    const len = Math.hypot(run, y1 - y0), rungs = Math.max(6, Math.round(len / 0.4));
    const g = new THREE.Group();
    g.position.set((foot.x + head.x) / 2, (y0 + y1) / 2, (foot.z + head.z) / 2);
    g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = Math.atan2(run,y1-y0);
    for (const s of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, len, 0.08), wood); r.position.x = s; r.castShadow = true; g.add(r); }
    for (let k = 0; k < rungs; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), wood); r.position.y = -len / 2 + (k + 0.5) * len / rungs; g.add(r); }
    group.add(g);
  }
  bakeStatic(group, [...doors, rubble]);
  return { group, doors, rubble, gate };
}

/** 4장 시가전: the town's big houses, each standing apart: pale walls, a steep roof of its own colour, a door and windows. */
function townHouses(island: Island) {
  const group = new THREE.Group(); group.userData.noMirror = true;
  const ax = island.axis ?? { x: 1, z: 0 }, yaw = Math.atan2(ax.x, ax.z);
  const roofs = ['#c4513b', '#3d6aa8', '#4c8746', '#b98a2c', '#7b4f98', '#a33d4f'].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const wall = new THREE.MeshLambertMaterial({ color: '#eee4cf', side: THREE.DoubleSide }), trim = new THREE.MeshLambertMaterial({ color: '#7a5636' }), glass = new THREE.MeshLambertMaterial({ color: '#2f3f55' }), base = new THREE.MeshLambertMaterial({ color: '#8d8579' });
  // the roof: a long three-sided prism, its ridge along the house
  for (const h of island.houses ?? []) {
    const spots = [...island.tiles.values()].filter((t) => t.house === h.id);
    if (!spots.length) continue;
    const c = spots.map(toWorld).reduce((a, p) => ({ x: a.x + p.x / spots.length, z: a.z + p.z / spots.length }), { x: 0, z: 0 });
    const y = groundAt(island, c.x, c.z), g = new THREE.Group(); g.position.set(c.x, y, c.z);
    const row = h.len !== undefined; // a row house: its ridge along the lane, as long and deep as its spots
    const turn = row ? Math.PI / 2 : (h.id % 2) * Math.PI / 2; g.rotation.y = yaw + turn; // every other big house side-on, so the town does not look stamped out
    const L = row ? Math.min(7.4, h.len! - 0.5) : 5.0, D = row ? Math.min(4.6, h.dep! - 0.4) : 4.2, Hh = 2.2 + (h.id % 3) * 0.35;
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, yy: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(L + 0.3, 0.3, D + 0.3), base, 0, 0.15, 0);
    add(new THREE.BoxGeometry(L, Hh, D), wall, 0, Hh / 2 + 0.1, 0);
    const pitch = 0.62, half = (D / 2 + 0.35) / Math.cos(pitch), rise = Math.tan(pitch) * (D / 2 + 0.35);
    for (const side of [-1, 1]) { const r0 = add(new THREE.BoxGeometry(L + 0.6, 0.16, half), roofs[h.id % roofs.length], 0, Hh + 0.1 + rise / 2, side * (D / 2 + 0.35) / 2); r0.rotation.x = side * pitch; }
    const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise * 0.92)]);
    for (const end of [-1, 1]) { const gg = add(new THREE.ShapeGeometry(gable), wall, end * (L / 2 - 0.01), Hh + 0.1, 0); gg.rotation.y = Math.PI / 2; (gg.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide; }
    add(new THREE.BoxGeometry(L + 0.04, 0.14, D + 0.04), trim, 0, Hh + 0.08, 0);
    // the door on the long side toward the middle of the town, windows either side, on both long sides
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.9, 1.35, 0.08), side === 1 ? trim : glass, 0, side === 1 ? 0.78 : 1.3, side * (D / 2 + 0.02)).scale.y = side === 1 ? 1 : 0.5;
      for (const x of [-L * 0.32, L * 0.32]) add(new THREE.BoxGeometry(0.7, 0.62, 0.08), glass, x, 1.35, side * (D / 2 + 0.02));
    }
    if (h.id % 3 === 0) add(new THREE.BoxGeometry(0.5, 1.2, 0.5), base, L * 0.28, Hh + 1.2, -D * 0.18); // a chimney now and then
    group.add(g);
  }
  return group;
}

/** 4장 왕도 (public/models/city.glb): the old capital built of its own models, all its houses to one scale.
 *  Each house row of the map filled along its length with the six town houses side by side, fronts to its street (none on a
 *  banner's square). Each district dressed for what it is, in its yards behind the rows and round its banner's square: the square
 *  inside the gate fought over already (rubble, burnt timber, a tipped cart), the market (stalls standing and fallen, sacks,
 *  carts, a well), the nobles' quarter (a fountain, lanterns, a scaffold), the palace square (the fallen king's statue, lanterns,
 *  the palace across its north side). Lanterns at the street corners. Barricades of tipped carts, crate heaps and rubble across
 *  their streets; the prisons over their raised blocks; a store (crates, sacks and a blue banner) in its back street. Each
 *  district's banner in red and in blue, one shown at a time. */
/** 시가전 is walked through among its houses, not looked down on from over the town: the view goes out no further than this. */
const STREET_MIN_ZOOM = 0.85;
const HOUSE_SCALE = 19; // world units per model unit, for every house alike (0.230: 12; 0.230.3: the town walked through close up, its houses big round the men)
function cityWorks(island: Island, map: Chapter4Street, units: Unit[], city: GLTF, props?: GLTF) {
  const still = new THREE.Group(), rand = rng(island.seed * 13 + 5);
  const facing = (fx: number, fz: number) => Math.atan2(fx, fz);
  const flagsAt = map.flags.map(toWorld), starts = units.filter((u) => !u.fallen).map((u) => ({ x: u.x, z: u.z }));
  const size = (name: string) => { const n = city.scene.getObjectByName(name); if (!n) return null; const bb = new THREE.Box3().setFromObject(n); return { w: bb.max.x - bb.min.x, d: bb.max.z - bb.min.z, h: bb.max.y - bb.min.y }; }; // with the node's own scale (the meshes are quantized)
  const put0 = (model: GLTF, name: string, sz: { h?: number; len?: number }, p: { x: number; z: number }, yaw: number, y?: number) => {
    const m = piece(model, name, sz); m.position.set(p.x, (y ?? groundAt(island, p.x, p.z)) - 0.03, p.z); m.rotation.y = yaw; still.add(m); return m;
  };
  // houses: on each house spot by a street, one or two side by side along it, each at its own slight angle, fronts to the street
  const HOUSES: [string, number][] = [['townHouse', 1], ['shopHouse', 0.8], ['cornerHouse', 1], ['rowHouse', 0.7], ['burntHouse', 0.3], ['ruinHouse', 0.3]];
  const dims = new Map(HOUSES.map(([n]) => [n, size(n)] as const));
  const pick = (room: number) => {
    const fit = HOUSES.filter(([n]) => { const d = dims.get(n); return d && d.w * HOUSE_SCALE <= room; });
    if (!fit.length) return null;
    let r = rand() * fit.reduce((a, [, w]) => a + w, 0);
    for (const [n, w] of fit) { r -= w; if (r <= 0) return n; }
    return fit[0][0];
  };
  // the houses where the battle stands them (chapter4Street: big, none over a street or another house), a lantern by a few
  for (const h of map.houses) if (dims.get(h.name)) put0(city, h.name, { len: Math.max(h.w, h.d) }, h, h.yaw);
  for (const lot of map.lots) if (rand() < 0.06) { const p = { x: lot.x + lot.face.x * 1.55 + lot.along.x * 1.2, z: lot.z + lot.face.z * 1.55 + lot.along.z * 1.2 }; const t = island.tiles.get(key(fromWorld(p.x, p.z))); if (t?.road) put0(city, 'lantern', { h: 1.5 }, p, 0); }
  // the prisons over their raised spots, the palace at the back of its square
  for (const pr of map.prisons) { const door = toWorld(pr.door); put0(city, 'prison', { len: pr.size }, pr.at, facing(door.x - pr.at.x, door.z - pr.at.z), groundAt(island, door.x, door.z)); }
  { const pl = map.palace; put0(city, 'palace', { len: pl.len }, pl, pl.yaw, groundAt(island, pl.x + Math.sin(pl.yaw) * 6, pl.z + Math.cos(pl.yaw) * 6)); }
  // decor: in the gardens behind the houses (house spots with no house or tree) and round each banner's square
  const lotAt = new Set(map.lots.map((l) => key(fromWorld(l.x, l.z))));
  const yards = [...island.tiles.values()].filter((t) => t.yard).map(toWorld);
  const used: { x: number; z: number; r: number }[] = [];
  const free = (p: { x: number; z: number }, r: number, open: boolean) => {
    const t = island.tiles.get(key(fromWorld(p.x, p.z)));
    if (!t || t.barricade !== undefined || t.rampart || (open && t.wall) || (!open && (t.house === undefined || t.tree))) return false;
    if (map.houses.some((h) => { const dx = p.x - h.x, dz = p.z - h.z; return Math.abs(dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw)) < h.w / 2 + r && Math.abs(dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw)) < h.d / 2 + r; })) return false; // not into a house
    return flagsAt.every((f) => Math.hypot(f.x - p.x, f.z - p.z) > STREET.flagR + r + 0.4) && starts.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > r + 1)
      && used.every((u) => Math.hypot(u.x - p.x, u.z - p.z) > r + u.r);
  };
  type Deco = [string, { h?: number; len?: number }, number, number]; // name, size, radius, how many
  const dress = (i: number, yard: Deco[], plaza: Deco[], model = city) => {
    const mine = yards.filter((p) => map.district(p) === i), f = flagsAt[i];
    for (const [name, sz, r, many] of yard) for (let n = 0, tries = 0; n < many && tries < 30 && mine.length; tries++) {
      const b = mine[Math.floor(rand() * mine.length)], p = { x: b.x + (rand() - 0.5) * 1.2, z: b.z + (rand() - 0.5) * 1.2 };
      if (free(p, r, false)) { put0(model, name, sz, p, rand() * Math.PI * 2); used.push({ ...p, r }); solid(p, r); n++; }
    }
    for (const [name, sz, r, many] of plaza) for (let n = 0, tries = 0; n < many && tries < 40; tries++) {
      const a = rand() * Math.PI * 2, d = STREET.flagR + r + 0.4 + rand() * 1.4, p = { x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d };
      if (free(p, r, true)) { put0(model, name, sz, p, a + Math.PI); used.push({ ...p, r }); solid(p, r); n++; }
    }
  };
  dress(0, [['rubble', { len: 1.2 }, 0.6, 4], ['burntHeap', { len: 1.3 }, 0.6, 3], ['brokenWall', { len: 1.6 }, 0.7, 3], ['cartTipped', { len: 1.3 }, 0.6, 2]], [['noticeBoard', { h: 1.2 }, 0.4, 1], ['rubble', { len: 1.1 }, 0.5, 2]]);
  dress(1, [['sacks', { len: 1.0 }, 0.5, 4], ['handCart', { len: 1.3 }, 0.6, 3], ['crateHeap', { len: 1.2 }, 0.6, 3], ['well', { h: 1.3 }, 0.6, 2]],
    [['stall', { len: 1.5 }, 0.7, 4], ['stallFallen', { len: 1.5 }, 0.7, 1], ['sacks', { len: 0.9 }, 0.45, 2], ['handCart', { len: 1.3 }, 0.6, 1]]);
  dress(2, [['scaffold', { len: 1.8 }, 0.8, 1], ['well', { h: 1.3 }, 0.6, 1], ['crateHeap', { len: 1.1 }, 0.5, 2]], [['fountain', { len: 2.0 }, 1.0, 1], ['lantern', { h: 1.6 }, 0.3, 4], ['noticeBoard', { h: 1.2 }, 0.4, 1]]);
  dress(3, [['rubble', { len: 1.2 }, 0.6, 2]], [['fallenStatue', { len: 2.6 }, 1.2, 1], ['lantern', { h: 1.7 }, 0.3, 8], ['rubble', { len: 1.1 }, 0.5, 3]]);
  if (props) for (const i of [0, 1, 2]) dress(i, [['barrels', { h: 0.5 }, 0.4, 3], ['crates', { h: 0.5 }, 0.4, 3]], [], props);
  // the stores: crates, sacks and a blue banner, in their back streets
  for (const st of map.stores) {
    put0(city, 'crateHeap', { len: 1.2 }, { x: st.at.x + 0.7, z: st.at.z + 0.4 }, rand() * 6);
    put0(city, 'sacks', { len: 0.9 }, { x: st.at.x - 0.6, z: st.at.z - 0.3 }, rand() * 6);
    put0(city, 'bannerBlue', { h: 1.9 }, { x: st.at.x, z: st.at.z - 0.9 }, 0);
  }
  // barricades: across each one's spots, a tipped cart, a crate heap and rubble turned across the street, by turns
  const bars: THREE.Group[] = [], BAR = ['cartTipped', 'crateHeap', 'rubble'];
  if (lateModels.bars) { // the barricade set (made for these streets): modules side by side across each barricade's spots, stakes toward the gate side
    const spots = new Map<number, { x: number; z: number }[]>();
    for (const t of island.tiles.values()) if (t.barricade !== undefined) { const l = spots.get(t.barricade) ?? []; l.push(toWorld(t)); spots.set(t.barricade, l); }
    for (const [i, ps] of spots) {
      const st = map.bars[i], dir = st.dir, sd = { x: -dir.z, z: dir.x }, seed = i * 7 + 3;
      const al = ps.map((p) => (p.x - st.at.x) * dir.x + (p.z - st.at.z) * dir.z), side = ps.map((p) => (p.x - st.at.x) * sd.x + (p.z - st.at.z) * sd.z);
      const a0 = Math.min(...al), a1 = Math.max(...al), s0 = Math.min(...side) - 1.35, s1 = Math.max(...side) + 1.35;
      const L = s1 - s0, n = Math.max(1, Math.round(L / 3)), wEach = L / n, depth = Math.max(2.8, a1 - a0 + 2.4), am = (a0 + a1) / 2;
      const g = Object.assign(new THREE.Group(), { userData: { noMirror: true } });
      for (let k = 0; k < n; k++) {
        const sm = s0 + wEach * (k + 0.5), c = { x: st.at.x + dir.x * am + sd.x * sm, z: st.at.z + dir.z * am + sd.z * sm };
        const m = barModule(lateModels.bars, 'bar' + 'ABC'[(seed + k) % 3], wEach + 0.15, depth, 1.75);
        m.position.set(c.x, groundAt(island, c.x, c.z) - 0.03, c.z); m.rotation.y = Math.atan2(-dir.x, -dir.z) + ((seed + k) % 3 - 1) * 0.04; g.add(m);
      }
      bars[i] = g;
    }
  }
  for (const t of island.tiles.values()) {
    if (lateModels.bars) break;
    if (t.barricade === undefined) continue;
    const g = (bars[t.barricade] ??= Object.assign(new THREE.Group(), { userData: { noMirror: true } }));
    const c = toWorld(t), seed = Math.abs(t.q * 31 + t.r * 17), name = BAR[seed % 3], dir = map.bars[t.barricade].dir;
    // big enough to fill its spot (a spot is the whole hex, 2.6 across, and blocks all of it), and a smaller heap beside it
    const m = piece(city, name, { len: name === 'rubble' ? 2.3 : 2.5 }); m.position.set(c.x, groundAt(island, c.x, c.z) - 0.02, c.z); m.rotation.y = facing(dir.x, dir.z) + ((seed % 5) - 2) * 0.12;
    g.add(m);
    const sd = { x: -dir.z, z: dir.x }, s = seed % 2 ? 1 : -1, fill = BAR[(seed + 1) % 3], f = { x: c.x + sd.x * s * 0.95 + dir.x * 0.35, z: c.z + sd.z * s * 0.95 + dir.z * 0.35 };
    const n = piece(city, fill, { len: 1.4 }); n.position.set(f.x, groundAt(island, f.x, f.z) - 0.02, f.z); n.rotation.y = facing(dir.x, dir.z) + Math.PI / 2 + ((seed % 3) - 1) * 0.3;
    g.add(n);
  }
  // each district's banner, by its ring: blue for the army, red for the Crown
  const flags = flagsAt.map((f, i) => {
    const p = { x: f.x + 1.3, z: f.z + 1.3 }, y = groundAt(island, p.x, p.z) - 0.02;
    const mk = (name: string) => { const m = piece(city, name, { h: 2.4 }); m.position.set(p.x, y, p.z); m.rotation.y = Math.PI / 4; m.userData.noMirror = true; return m; };
    const ours = mk('bannerBlue'), theirs = mk('bannerRed'); ours.visible = i === 0; theirs.visible = i !== 0; return { ours, theirs };
  });
  // the Crown's posts in the yards: a brazier, its banner, a rack of spears and its stores
  if (props) for (const cp of map.camps) {
    const at = cp.at, k = Math.atan2(at.x, at.z);
    put0(props, 'brazier', { h: 1.2 }, at, 0); used.push({ ...at, r: 0.7 }); solid(at, 0.6);
    const bits: [string, { h?: number; len?: number }, number, number, number][] = [['crownBanner', { h: 2.4 }, 1.9, 0.6, 0.3], ['spearRack', { len: 1.4 }, 1.9, 2.4, 0.6], ['crates', { len: 1.1 }, 1.8, 4.2, 0.6]];
    for (const [name, sz, r, a, rr] of bits) { const p = { x: at.x + Math.cos(k + a) * r, z: at.z + Math.sin(k + a) * r };
      if (free(p, rr, false)) { put0(props, name, sz, p, k + a + Math.PI); used.push({ ...p, r: rr }); solid(p, rr); } }
  }
  // every yard something in it: a yard no clutter came to gets a heap, a cart, a well or a bit of old wall (it is walled ground)
  const FILL: Deco[] = [['crateHeap', { len: 1.3 }, 0.7, 1], ['sacks', { len: 1.0 }, 0.55, 1], ['handCart', { len: 1.5 }, 0.8, 1], ['well', { h: 1.3 }, 0.8, 1], ['brokenWall', { len: 2.0 }, 0.9, 1], ['burntHeap', { len: 1.4 }, 0.75, 1], ['stallFallen', { len: 1.6 }, 0.85, 1]];
  for (const y of yards) {
    if (used.some((u) => Math.hypot(u.x - y.x, u.z - y.z) < 1.4)) continue;
    for (let k = 0; k < 4; k++) { const [name, sz, r] = FILL[Math.floor(rand() * FILL.length)];
      const p = { x: y.x + (rand() - 0.5) * 0.6, z: y.z + (rand() - 0.5) * 0.6 };
      if (free(p, r, false)) { put0(city, name, sz, p, rand() * Math.PI * 2); used.push({ ...p, r }); solid(p, r); break; } }
  }
  return { still, bars, flags };
}

/** 4장 시가전: each barricade drawn on its spots: crates, an overturned cart's planks and sharpened stakes leaning toward the gate end. */
function barricadeWorks(island: Island): THREE.Group[] {
  const groups: THREE.Group[] = [], wood = new THREE.MeshLambertMaterial({ color: '#6e4b2c' }), dark = new THREE.MeshLambertMaterial({ color: '#4a3220' }), pale = new THREE.MeshLambertMaterial({ color: '#8b6a44' });
  const ax = island.axis ?? { x: 1, z: 0 }, yaw = Math.atan2(ax.x, ax.z);
  for (const t of island.tiles.values()) {
    if (t.barricade === undefined) continue;
    const g = (groups[t.barricade] ??= Object.assign(new THREE.Group(), { userData: { noMirror: true } }));
    const c = toWorld(t), y = groundAt(island, c.x, c.z), seed = Math.abs(t.q * 31 + t.r * 17);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, yy: number, z: number, ry: number, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(c.x + x, y + yy, c.z + z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; g.add(o); };
    // a log across the way, crossed stakes along it (their points out toward the gate end), now and then a crate or barrel behind
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 2.7, 7), dark); log.rotation.set(0, yaw, Math.PI / 2); log.position.set(c.x, y + 0.55, c.z); log.castShadow = true; g.add(log);
    const side = { x: Math.cos(yaw), z: -Math.sin(yaw) }; // across the way (the log's line)
    for (const k of [-0.9, 0, 0.9]) for (const lean of [-0.75, 0.75]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, 1.6, 5), seed % 2 ? pale : wood);
      st.position.set(c.x + side.x * k, y + 0.6, c.z + side.z * k); st.rotation.order = 'YXZ'; st.rotation.set(lean, yaw, 0); st.castShadow = true; g.add(st);
    }
    if (seed % 3 === 0) add(new THREE.BoxGeometry(0.62, 0.55, 0.62), wood, ax.x * 0.75, 0.28, ax.z * 0.75, yaw + seed * 0.3);
    else if (seed % 3 === 1) add(new THREE.CylinderGeometry(0.26, 0.26, 0.62, 8), pale, ax.x * 0.75 + side.x * 0.4, 0.31, ax.z * 0.75 + side.z * 0.4, 0);
  }
  return groups; // by barricade index (a gap where one has no spots)
}

/** 4장 공성: the coalition's ram: a roofed timber frame on four wheels, the iron-headed log slung under it (child 0, swung at the gate). */
function ramModel(kit?: GLTF) {
  const own = lateModels.ram, fit = (n: string) => (own ? ownFit(own, n) : kit ? fitKit(kit, n) : null);
  if (own?.scene.getObjectByName('ramShed') || kit?.scene.getObjectByName('ramShed')) { // the shed (public/models/ram.glb, made for it; else the siege set's), its log slung inside to swing, four wheels that turn as it rolls
    const g = new THREE.Group(), shed = fit('ramShed')!, log = fit('ramLog')!, wheel = fit('wheel')!;
    const swing = new THREE.Group(); g.add(swing); // children[0]: the log, swung at the gate
    const l = log.mesh(3.0, 0.42, 0.56); l.rotation.y = Math.PI / 2; l.position.set(0, 0.42, 0.45); swing.add(l);
    const s = shed.mesh(1.55, 1.55, 2.3); s.position.y = 0.16; g.add(s);
    const wheels: THREE.Object3D[] = [];
    for (const x of [-0.84, 0.84]) for (const z of [-0.72, 0.72]) {
      const hold = new THREE.Group(); hold.position.set(x, 0.31, z); hold.rotation.y = Math.PI / 2;
      const spin = new THREE.Group(); hold.add(spin); const w = wheel.mesh(0.62, 0.62, 0.13); w.position.y = -0.31; spin.add(w);
      g.add(hold); wheels.push(spin);
    }
    g.userData.wheels = wheels; g.userData.noMirror = true;
    return g;
  }
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#6b4a2e' }), dark = new THREE.MeshLambertMaterial({ color: '#4a3220' }), hide = new THREE.MeshLambertMaterial({ color: '#7a6248' }), iron = new THREE.MeshLambertMaterial({ color: '#2f2e2c' });
  const log = new THREE.Group(); g.add(log);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 2.9, 8), dark); trunk.rotation.x = Math.PI / 2; trunk.position.set(0, 0.62, 0.35); log.add(trunk);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.42, 8), iron); head.rotation.x = Math.PI / 2; head.position.set(0, 0.62, 1.9); log.add(head);
  for (const x of [-0.5, 0.5]) for (const z of [-0.8, 0.8]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(x * 1.12, 0.26, z); g.add(w);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), wood); post.position.set(x * 0.9, 0.75, z); g.add(post);
  }
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 2.0), wood); bed.position.y = 0.32; g.add(bed);
  for (const s of [-1, 1]) { const roof = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 2.2), hide); roof.position.set(s * 0.3, 1.33, 0); roof.rotation.z = -s * 0.62; g.add(roof); }
  g.traverse((o) => { o.castShadow = true; });
  g.userData.noMirror = true;
  return g;
}

/** 훈련 성문: the city falling round the army — coast soldiers fleeing this way and that, stopping, turning, running on.
 *  Drawn only: no unit, nothing to click, nothing in the way. */
interface PanicMan { fig: Figure; x: number; z: number; to: { x: number; z: number }; wait: number; speed: number }
/** 훈련 성문의 피난민: 같은 인형이지만 색을 빼고 흙빛으로 물들여, 부대(파랑)로 보이지 않게. */
function refugeeTone(root: THREE.Object3D) {
  const done = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let c = done.get(m.material);
    if (!c) {
      c = m.material.clone();
      c.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(vec3(g), diffuseColor.rgb, .12) * vec3(1.08, .9, .7); }'); };
      c.customProgramCacheKey = () => 'refugee';
      done.set(m.material, c);
    }
    m.material = c;
  });
}
function panicCrowd(island: Island, world: THREE.Object3D): PanicMan[] {
  const r = rng(island.seed * 7 + 11), open = [...island.tiles.values()].filter((t) => !t.wall);
  const kinds: UnitKind[] = ['conscript', 'conscript', 'spearman', 'conscript', 'crossbow', 'conscript', 'spearman', 'conscript', 'conscript'];
  return kinds.map((kind, i) => {
    const at = toWorld(open[Math.floor(r() * open.length)]), fig = new Figure(kind, 1);
    fig.root.scale.setScalar(FIG * 0.95);
    refugeeTone(fig.root); // 0.245.3: 흙빛으로 색을 빼, 고를 수 있는 아군 병사와 헷갈리지 않게
    world.add(fig.root);
    const to = toWorld(open[Math.floor(r() * open.length)]);
    return { fig, x: at.x, z: at.z, to, wait: r() * 1.5 + i * 0.1, speed: 2.6 + r() * 1.2 };
  });
}
function runPanic(island: Island | undefined, p: PanicMan, dt: number) {
  if (!island) return;
  if (p.wait > 0) { p.wait -= dt; p.fig.update(dt, false); }
  else {
    const dx = p.to.x - p.x, dz = p.to.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.3) { // arrived: look about a moment, then off somewhere else
      const open = [...island.tiles.values()].filter((t) => !t.wall), seed = Math.abs(Math.sin(p.x * 12.9 + p.z * 78.2) * 43758.5);
      p.to = toWorld(open[Math.floor((seed % 1) * open.length)]);
      p.wait = 0.4 + (seed * 7 % 1) * 1.4;
    } else {
      const step = Math.min(d, p.speed * dt), nx = p.x + (dx / d) * step, nz = p.z + (dz / d) * step;
      const t = island.tiles.get(key(fromWorld(nx, nz)));
      if (t && !t.wall) { p.x = nx; p.z = nz; } else p.wait = 0.2, p.to = { x: p.x - dx, z: p.z - dz };
      p.fig.root.rotation.y = Math.atan2(dx, dz);
      p.fig.update(dt, true);
    }
  }
  p.fig.root.position.set(p.x, groundAt(island, p.x, p.z), p.z);
}

function escapeScenery(island: Island) {
  const group = new THREE.Group();
  const camp = toWorld(island.camp), entry = toWorld(island.graves[0]);
  const length = Math.hypot(entry.x - camp.x, entry.z - camp.z);
  const dx = (entry.x - camp.x) / length, dz = (entry.z - camp.z) / length;
  if (island.escape === 'gate') {
    const at = { x: camp.x - 4.5, z: camp.z - 6.5 };
    const backdrop = castleGate(island, at, Math.PI / 4);
    backdrop.scale.setScalar(.72);
    group.add(backdrop);
    const smoke = new THREE.MeshLambertMaterial({ color: '#51473f', transparent: true, opacity: .3, depthWrite: false });
    for (const side of [-1, 1]) { // smoke rising from behind the wall on either side of the gate (no flames drawn: cones only read as orange triangles)
      const x = at.x - dz * side * 5, z = at.z + dx * side * 5;
      const height = groundAt(island, x, z);
      for (let level = 0; level < 6; level++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(.7 + level * .3, 1), smoke);
        puff.position.set(x - dx * level * .7, height + 3.8 + level * .95, z - dz * level * .7);
        group.add(puff);
      }
    }
    return group;
  }

  const shore = harborShore(island);
  if (!shore) return group;
  { // 0.245.3: 지킬 곳 — the jetty's mouth: a gold ring on the ground and a broken stake line either side, where the move lesson points
    const n = .19, mx = camp.x + (entry.x - camp.x) * n, mz = camp.z + (entry.z - camp.z) * n;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.85, 44), new THREE.MeshBasicMaterial({ color: '#f0c560', transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(mx, groundAt(island, mx, mz) + .09, mz); ring.renderOrder = 2; group.add(ring);
    const wood = new THREE.MeshLambertMaterial({ color: '#6b4a2e' });
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const off = side * (2.3 + k * .42), x = mx - dz * off + dx * .5, z = mz + dx * off + dz * .5;
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .8 + (k % 2) * .2, 6), wood);
      stake.position.set(x, groundAt(island, x, z) + .38, z); stake.rotation.set(dx * .35, 0, -dz * .35); stake.castShadow = true; group.add(stake);
    }
  }
  group.add(longship(island, shore, 'north'));
  const boat = shipSpot(island, shore), land = toWorld(shore);
  const dock = new THREE.Group();
  dock.position.set((land.x + boat.x) / 2, WATER_LEVEL + .7, (land.z + boat.z) / 2);
  dock.rotation.y = Math.atan2(boat.x - land.x, boat.z - land.z);
  const span = Math.hypot(land.x - boat.x, land.z - boat.z) + 1;
  const wood = new THREE.MeshLambertMaterial({ color: '#765337' });
  for (let z = -span / 2; z <= span / 2; z += .26) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2, .15, .23), wood);
    plank.position.z = z;
    dock.add(plank);
  }
  for (const x of [-.88, .88]) for (const z of [-span / 2, 0, span / 2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.17, 1.65, .17), wood);
    post.position.set(x, -.33, z);
    dock.add(post);
  }
  group.add(dock);
  return group;
}

/** 훈련 부두: the coast tile nearest the camp, where the jetty and the escape ship are. */
function harborShore(island: Island): Tile | undefined {
  const camp = toWorld(island.camp);
  return [...island.tiles.values()].filter((tile) => tile.coast).sort((a, b) => {
    const distance = (tile: Tile) => { const p = toWorld(tile); return Math.hypot(p.x - camp.x, p.z - camp.z); };
    return distance(a) - distance(b);
  })[0];
}
interface Boarder { fig: Figure; path: { x: number; z: number }[]; leg: number; x: number; z: number; delay: number }
/** 훈련 부두: nine townsfolk huddled behind the line, who go down the jetty one by one and onto the ship while the line holds. */
function harborCrowd(island: Island, world: THREE.Object3D): Boarder[] {
  const shore = harborShore(island);
  if (!shore) return [];
  const camp = toWorld(island.camp), entry = toWorld(island.graves[0]), land = toWorld(shore), boat = shipSpot(island, shore);
  const len = Math.hypot(entry.x - camp.x, entry.z - camp.z) || 1, dx = (entry.x - camp.x) / len, dz = (entry.z - camp.z) / len;
  const r = rng(island.seed * 5 + 3), kinds: UnitKind[] = ['conscript', 'woodsman', 'conscript', 'highlander', 'conscript', 'woodsman', 'conscript', 'conscript', 'highlander'];
  return kinds.map((kind, i) => {
    const side = (r() - .5) * 3.2, back = 1.2 + r() * 1.6; // a knot just behind the camp, away from the raiders
    const x = camp.x - dx * back - dz * side, z = camp.z - dz * back + dx * side;
    const fig = new Figure(kind, 1);
    fig.root.scale.setScalar(FIG * .9);
    refugeeTone(fig.root);
    fig.root.rotation.y = Math.atan2(land.x - x, land.z - z);
    world.add(fig.root);
    return { fig, x, z, leg: 0, delay: i * 2.4, path: [{ x: land.x + (r() - .5) * .5, z: land.z + (r() - .5) * .5 }, { x: boat.x, z: boat.z }] };
  });
}
function runBoarder(island: Island | undefined, q: Boarder, dt: number, since: number) {
  if (!island || !q.fig.root.visible) return;
  const dockY = WATER_LEVEL + .78;
  if (since < q.delay) q.fig.update(dt, false);
  else {
    const to = q.path[q.leg], dx = to.x - q.x, dz = to.z - q.z, d = Math.hypot(dx, dz), step = Math.min(d, 2.1 * dt);
    if (d < .15) { q.leg++; if (q.leg >= q.path.length) { q.fig.root.visible = false; return; } }
    else { q.x += (dx / d) * step; q.z += (dz / d) * step; q.fig.root.rotation.y = Math.atan2(dx, dz); }
    q.fig.update(dt, true);
  }
  const ground = groundAt(island, q.x, q.z);
  q.fig.root.position.set(q.x, q.leg >= 1 ? Math.max(ground, dockY) : ground, q.z);
}
// ---------- 세력 고유 전투 (0.246.0): what each realm's own fight shows ----------
interface SigView { stones: THREE.Group[]; rune?: THREE.MeshBasicMaterial; carts: THREE.Group[]; cartRings: THREE.Mesh[]; aim?: THREE.Group; hold?: THREE.Group; holdFill?: THREE.Mesh; ship?: THREE.Group; gun?: THREE.Group }
const SIG_GOOD = '#4fa3ff', SIG_BAD = '#ff8a2a';
function flatRing(inner: number, outer: number, color: string, opacity: number) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.userData.noMirror = true; return m;
}
function buildSig(b: Battle, world: THREE.Object3D): SigView {
  const s = b.sig!, isl = b.island, camp = toWorld(isl.camp), v: SigView = { stones: [], carts: [], cartRings: [] };
  if (s.kind === 'purge') {
    const stone = new THREE.MeshLambertMaterial({ color: '#77736c' }), dark = new THREE.MeshLambertMaterial({ color: '#5a5751' });
    v.rune = new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    for (const p of s.stones ?? []) {
      const g = new THREE.Group(), y = groundAt(isl, p.x, p.z);
      g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(camp.x - p.x, camp.z - p.z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.2), stone); slab.position.y = 0.6; slab.castShadow = true; g.add(slab);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 14, 1, false, 0, Math.PI), stone); cap.rotation.set(Math.PI / 2, 0, Math.PI / 2); cap.position.y = 1.18; g.add(cap);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.36), dark); foot.position.y = 0.08; g.add(foot);
      const cross = new THREE.Group(); // the rune: a cross gone wrong, glowing as the dread deepens
      const a = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.5), v.rune), c = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.07), v.rune);
      c.position.y = -0.08; cross.add(a, c); cross.position.set(0, 0.68, 0.106); cross.rotation.z = Math.PI; g.add(cross);
      const back = cross.clone(); back.position.z = -0.106; back.rotation.y = Math.PI; g.add(back);
      const ring = flatRing(1.05, 1.22, '#b48cff', 0.35); ring.position.y = 0.06; g.add(ring);
      world.add(g); v.stones.push(g);
    }
  } else if (s.kind === 'loot') {
    const wood = new THREE.MeshLambertMaterial({ color: '#7a5636' }), sack = new THREE.MeshLambertMaterial({ color: '#b39a6a' }), gold = new THREE.MeshLambertMaterial({ color: '#d9a93a', emissive: '#5a3a00' });
    for (const _ of s.carts ?? []) {
      const g = new THREE.Group(), body = new THREE.Group();
      const model = lateModels.realms?.scene.getObjectByName('lootCart') ? piece(lateModels.realms, 'lootCart', { len: 1.5 }) : null;
      if (model) body.add(model);
      else {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 1.2), wood); bed.position.y = 0.5; body.add(bed);
        for (const [x, z] of [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.35], [0.45, -0.35]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), wood); w.rotation.z = Math.PI / 2; w.position.set(x, 0.28, z); body.add(w); }
        for (let k = 0; k < 3; k++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), sack); sk.position.set(-0.2 + k * 0.2, 0.78, -0.3 + k * 0.28); body.add(sk); }
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.24), gold); chest.position.set(0.18, 0.76, 0.1); body.add(chest);
      }
      body.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      g.add(body);
      const ring = flatRing(0.95, 1.12, SIG_BAD, 0.6); ring.position.y = 0.06; g.add(ring); v.cartRings.push(ring);
      world.add(g); v.carts.push(g);
    }
  } else if (s.battery) {
    const tile = isl.tiles.get(s.battery.tile);
    if (tile) { v.ship = longship(isl, tile, 'pirates'); world.add(v.ship); }
    const bat = s.battery, y = groundAt(isl, bat.x, bat.z), out = Math.atan2(bat.x, bat.z);
    const gun = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: '#2b2a29' }), wood = new THREE.MeshLambertMaterial({ color: '#6b4a2e' });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.8), wood); bed.position.y = 0.2; gun.add(bed);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.05, 12), iron); barrel.rotation.x = Math.PI / 2 - 0.18; barrel.position.set(0, 0.44, 0.12); gun.add(barrel);
    for (const x of [-0.3, 0.3]) for (const z of [-0.25, 0.25]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10), wood); w.rotation.z = Math.PI / 2; w.position.set(x, 0.13, z); gun.add(w); }
    gun.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    gun.position.set(bat.x, y, bat.z); gun.rotation.y = out; world.add(gun); v.gun = gun;
    const hold = new THREE.Group(); hold.position.set(bat.x, y + 0.07, bat.z);
    hold.add(flatRing(SIG.holdReach - 0.16, SIG.holdReach, '#f0c560', 0.7));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(SIG.holdReach - 0.18, 40), new THREE.MeshBasicMaterial({ color: SIG_GOOD, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    fill.rotation.x = -Math.PI / 2; fill.renderOrder = 3; fill.scale.setScalar(0.001); hold.add(fill); v.holdFill = fill;
    world.add(hold); v.hold = hold;
    const aim = new THREE.Group(); aim.visible = false;
    aim.add(flatRing(SIG.shotRadius - 0.16, SIG.shotRadius, '#ff3a1a', 0.95));
    const core = new THREE.Mesh(new THREE.CircleGeometry(SIG.shotRadius, 40), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    core.rotation.x = -Math.PI / 2; core.renderOrder = 3; aim.add(core); aim.userData.core = core;
    for (const r of [0, Math.PI / 2]) { // 조준선: a cross through it, so it reads as a gun's mark and not a landing's
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(SIG.shotRadius * 2.3, 0.1), new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      bar.rotation.set(-Math.PI / 2, 0, r); bar.position.y = 0.01; bar.renderOrder = 4; aim.add(bar);
    }
    world.add(aim); v.aim = aim;
  }
  return v;
}
function tickSig(v: SigView, b: Battle, clock: number) {
  const s = b.sig!, isl = b.island;
  if (v.rune) v.rune.opacity = Math.min(0.95, 0.35 + (s.dread ?? 0) * 0.15 + Math.sin(clock * (2 + (s.dread ?? 0))) * 0.08);
  for (const g of v.stones) if (g.userData.fell !== undefined) { // a broken stone tips over and sinks a little
    const k = Math.min(1, (clock - g.userData.fell) / 0.6);
    g.children[0].rotation.x = -1.35 * k * k; g.children[0].position.set(0, 0.6 - 0.4 * k, -0.45 * k);
    for (const c of g.children.slice(1)) if (c !== g.children[2]) c.visible = k < 0.2 && c.visible;
  }
  (s.carts ?? []).forEach((c, i) => {
    const g = v.carts[i]; if (!g || !g.visible) return;
    g.position.set(c.x, groundAt(isl, c.x, c.z), c.z); g.rotation.y = c.facing;
    const ring = v.cartRings[i];
    if (c.taken) { ring.visible = false; g.children[0].rotation.z = 0.35; }
    else (ring.material as THREE.MeshBasicMaterial).color.set(c.stopped ? SIG_GOOD : SIG_BAD);
  });
  if (v.holdFill && s.battery) {
    v.holdFill.scale.setScalar(Math.max(0.001, s.battery.silenced ? 1 : s.battery.hold / SIG.holdTime));
    if (s.battery.silenced && v.hold) { v.hold.visible = false; if (v.gun) v.gun.rotation.z = 0.5; }
  }
  if (v.aim) {
    v.aim.visible = !!s.shot;
    if (s.shot) {
      const k = Math.min(1, (b.t - s.shot.from) / (s.shot.at - s.shot.from));
      v.aim.position.set(s.shot.x, groundAt(isl, s.shot.x, s.shot.z) + 0.08, s.shot.z);
      (v.aim.userData.core as THREE.Mesh).scale.setScalar(Math.max(0.05, k));
      ((v.aim.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.abs(Math.sin(clock * 9));
    }
  }
}
function castleGate(island: Island, at = { x: 0, z: -31.2 }, yaw = 0) {
  const g = new THREE.Group(), z = 0; // built facing +z about its own centre, then set down at `at`, turned by `yaw`
  g.position.set(at.x, 0, at.z); g.rotation.y = yaw;
  const world = (lx: number, lz: number) => ({ x: at.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: at.z - lx * Math.sin(yaw) + lz * Math.cos(yaw) });
  const stone = new THREE.MeshLambertMaterial({ color: '#7d7a72' }), stone2 = new THREE.MeshLambertMaterial({ color: '#6c6961' });
  const dark = new THREE.MeshBasicMaterial({ color: '#15110d' }), wood = new THREE.MeshLambertMaterial({ color: '#5b3e27' }), iron = new THREE.MeshLambertMaterial({ color: '#2b2a29' });
  const cloth = new THREE.MeshLambertMaterial({ color: '#1c1b1f', side: THREE.DoubleSide }), white = new THREE.MeshBasicMaterial({ color: '#d9d5c8', side: THREE.DoubleSide });
  let base = Infinity;
  for (let x = -19; x <= 19; x += 1) for (const dz of [-1, 1]) { const p = world(x, z + dz); base = Math.min(base, groundAt(island, p.x, p.z)); }
  // set on the ground at the gate's mouth (the lowest ground along the wall would bury the gateway where the ground rises to it);
  // a footing of stone fills down to the lowest ground under the rest, so no gap shows where the ground rolls
  let mouth = -Infinity;
  for (let x = -2.2; x <= 2.2; x += 0.55) for (let dz = -1.6; dz <= 2.4; dz += 0.5) { const p = world(x, z + dz); mouth = Math.max(mouth, groundAt(island, p.x, p.z)); }
  const low = base - 0.4; base = mouth - 0.02;
  if (base - low > 0.05) { const f = new THREE.Mesh(new THREE.BoxGeometry(42.6, base - low, 4.8), stone2); f.position.set(0, low + (base - low) / 2, z); f.receiveShadow = true; g.add(f); }
  const box = (w: number, h: number, d: number, x: number, y: number, zz: number, m: THREE.Material = stone) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, base + y, zz); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
  };
  const wallH = 5.6, towerH = 8.6, gateW = 4.4, gateH = 4.6, tw = 4.2;
  if (lateModels.castle?.scene.getObjectByName('castleGate')) { // the castle set (made to these very measures): curtain, gatehouse, towers, the doors swung wide; the flags as before
    const m = barModule(lateModels.castle, 'castleGate', 42.9, 4.9, 11.3); m.position.set(0, base - 0.02, z); g.add(m);
    for (const side of [-1, 1]) {
      const x = side * (gateW / 2 + tw / 2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), iron); pole.position.set(x, base + towerH + 2.1, z + 0.3); g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), cloth); flag.position.set(x + 0.78, base + towerH + 2.85, z + 0.3); g.add(flag);
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), white); mark.position.set(x + 0.78, base + towerH + 2.85, z + 0.32); g.add(mark);
    }
    return g;
  }
  // the curtain on either side of the gatehouse, running into the rock at both ends
  for (const side of [-1, 1]) {
    const from = gateW / 2 + tw, to = 19, len = to - from, cx = side * (from + len / 2);
    box(len, wallH, 1.9, cx, wallH / 2, z);
    box(len, 0.35, 2.3, cx, wallH + 0.17, z, stone2); // the walk along the top
    for (let x = from + 0.5; x < to; x += 1.15) box(0.62, 0.7, 0.5, side * x, wallH + 0.7, z + 0.95); // merlons, toward the field
    const end = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, towerH - 1, 10), stone); end.position.set(side * 19, base + (towerH - 1) / 2, z); end.castShadow = true; g.add(end);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.5, 10), stone2); cap.position.set(side * 19, base + towerH - 0.75, z); g.add(cap);
  }
  // the gatehouse: two square towers and the arch between, its doors swung wide and the portcullis drawn up
  for (const side of [-1, 1]) {
    const x = side * (gateW / 2 + tw / 2);
    box(tw, towerH, 3.2, x, towerH / 2, z + 0.3);
    box(tw + 0.5, 0.45, 3.7, x, towerH + 0.22, z + 0.3, stone2);
    for (let i = 0; i < 4; i++) box(0.7, 0.75, 0.55, x + (i - 1.5) * 1.12, towerH + 0.82, z + 1.75);
    for (let i = 0; i < 2; i++) box(0.5, 1.1, 0.1, x + (i - 0.5) * 1.6, towerH * 0.62, z + 1.92, dark); // arrow slits
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), iron); pole.position.set(x, base + towerH + 1.9, z + 0.3); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), cloth); flag.position.set(x + 0.78, base + towerH + 2.65, z + 0.3); g.add(flag);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), white); mark.position.set(x + 0.78, base + towerH + 2.65, z + 0.32); g.add(mark);
  }
  box(gateW, towerH - gateH, 2.8, 0, gateH + (towerH - gateH) / 2, z + 0.2); // over the arch
  box(gateW + 0.2, 0.5, 3.0, 0, gateH + 0.25, z + 0.2, stone2); // the arch's lintel
  box(gateW - 0.1, gateH, 0.2, 0, gateH / 2, z - 1.6, dark); // the passage beyond, in shadow
  for (const side of [-1, 1]) { box(0.15, gateH, 2.6, side * (gateW / 2 - 0.08), gateH / 2, z - 0.3, dark); } // its walls
  const floor = box(gateW, 0.12, 3, 0, 0.42, z - 0.2, dark); floor.receiveShadow = false;
  for (const side of [-1, 1]) { // the doors, open inward against the passage walls
    const door = new THREE.Mesh(new THREE.BoxGeometry(gateW / 2 - 0.1, gateH - 0.2, 0.22), wood);
    door.geometry.translate(-side * (gateW / 4 - 0.05), 0, 0);
    door.position.set(side * (gateW / 2 - 0.15), base + (gateH - 0.2) / 2 + 0.1, z + 1.0); door.rotation.y = side * 1.35; door.castShadow = true; g.add(door);
  }
  for (let i = 0; i < 5; i++) box(0.12, 0.9, 0.12, (i - 2) * 0.95, gateH - 0.35, z + 0.9, iron); // the portcullis's teeth, drawn up
  box(gateW - 0.2, 0.14, 0.14, 0, gateH - 0.8, z + 0.9, iron);
  return g;
}

/** 포로 구출: a wooden cage of bars on a sledge, two villagers inside; its door swings open when they are freed. */
function prisonCage(island: Island, at: { x: number; z: number }) {
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#4e3826', flatShading: true }), iron = new THREE.MeshLambertMaterial({ color: '#6b6862', flatShading: true });
  const W = 0.9, D = 0.7, H = 0.85, bar = 0.04;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(W + 0.14, 0.08, D + 0.14, 0, 0.04, 0, wood);
  for (let i = 0; i < 4; i++) box(W + 0.1, 0.05, 0.12, 0, H + 0.08, -D / 2 + 0.06 + (i * (D - 0.12)) / 3, wood); // the roof: four planks, the sky between them
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.08, H, 0.08, (x * W) / 2, H / 2 + 0.06, (z * D) / 2, wood); // corner posts
  for (let i = 1; i < 5; i++) { const x = -W / 2 + (i * W) / 5; box(bar, H, bar, x, H / 2 + 0.06, -D / 2, iron); } // back bars
  for (const s of [-1, 1]) for (let i = 1; i < 4; i++) box(bar, H, bar, (s * W) / 2, H / 2 + 0.06, -D / 2 + (i * D) / 4, iron); // side bars
  const door = new THREE.Group(); door.position.set(-W / 2, 0, D / 2); g.add(door); // hinged on its left post
  for (let i = 1; i < 5; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(bar, H, bar), iron); o.position.set((i * W) / 5, H / 2 + 0.06, 0); o.castShadow = true; door.add(o); }
  for (const y of [0.2, H - 0.05]) { const o = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, 0.04), wood); o.position.set(W / 2, y, 0); door.add(o); }
  const folk = new THREE.Group(); g.add(folk);
  for (const [x, c] of [[-0.18, '#8a6a48'], [0.2, '#6a5a7a']] as const) { // two villagers, crouched
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.36, 7), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); body.position.set(x, 0.26, -0.05);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshLambertMaterial({ color: '#d8b48c' })); head.position.set(x, 0.5, -0.05);
    folk.add(body, head);
  }
  g.position.set(at.x, groundAt(island, at.x, at.z), at.z); g.scale.setScalar(TILE); g.userData.noMirror = true;
  return { g, lid: door, folk };
}
/** 보물 약탈: an iron-bound chest of the red sails, its lid thrown back and gold showing once it is taken. */
function treasureChest(island: Island, at: { x: number; z: number }) {
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#6a3a22', flatShading: true }), band = new THREE.MeshLambertMaterial({ color: '#2e2a26', flatShading: true }), gold = new THREE.MeshLambertMaterial({ color: GOLD, emissive: '#5a4210', flatShading: true });
  const W = 0.62, D = 0.4, H = 0.3;
  const add = (m: THREE.Mesh, to: THREE.Object3D = g) => { m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  add(new THREE.Mesh(new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), wood));
  for (const x of [-0.2, 0.2]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, H + 0.01, D + 0.02).translate(x, H / 2, 0), band));
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.06, D - 0.06).translate(0, H - 0.02, 0), gold)); // the hoard, under the lid
  for (let i = 0; i < 5; i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 8).translate(-0.18 + i * 0.09, H + 0.02 + (i % 2) * 0.012, (i % 3 - 1) * 0.06), gold));
  const lid = new THREE.Group(); lid.position.set(0, H, -D / 2); g.add(lid); // hinged at the back
  add(new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, W, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, D / 2), wood), lid);
  for (const x of [-0.2, 0.2]) add(new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.012, D / 2 + 0.012, 0.05, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(x, 0, D / 2), band), lid);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshLambertMaterial({ color: '#a8231c', side: THREE.DoubleSide })); flag.position.set(0.34, 0.62, -0.1); g.add(flag); // a red rag on a stake by it
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.75, 5).translate(0.2, 0.37, -0.1), band));
  g.position.set(at.x, groundAt(island, at.x, at.z), at.z); g.scale.setScalar(TILE * 1.4); g.userData.noMirror = true;
  return { g, lid, folk: undefined };
}

function banner(island: Island, at: { x: number; z: number }, realm: Realm) {
  const g = new THREE.Group(), wf = island.wallFace, su = wf ? at.x * wf.ux + at.z * wf.uz : 0;
  const y = wf?.walk !== undefined && su > wf.out - 0.2 && su < wf.in + 0.2 ? Math.max(groundAt(island, at.x, at.z), wf.walk) : groundAt(island, at.x, at.z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshLambertMaterial({ color: '#5a3c24', flatShading: true }));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42, 4, 1).translate(0.33, 1.32, 0), new THREE.MeshLambertMaterial({ color: realm === 'dead' ? '#3d4a3a' : realm === 'bandits' ? '#1b2226' : '#8a2420', side: THREE.DoubleSide, flatShading: true }));
  const pos = cloth.geometry.attributes.position; // a little ripple in the cloth
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * 0.03);
  cloth.geometry.computeVertexNormals();
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5).translate(0, 1.67, 0), new THREE.MeshLambertMaterial({ color: GOLD }));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 7).translate(0, 0.06, 0), new THREE.MeshLambertMaterial({ color: '#7d7468', flatShading: true }));
  for (const m of [pole, cloth, top, base]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.position.set(at.x, y, at.z);
  g.scale.setScalar(TILE);
  g.userData.noMirror = true;
  return g;
}

function chapel(island: Island, at: { x: number; z: number }, model: GLTF) {
  const g = piece(model, 'chapel', { h: 2.9 });
  g.position.set(at.x, groundAt(island, at.x, at.z), at.z);
  g.userData.noMirror = true;
  return g;
}

/** 마을: a house on every built-up tile. The north's town was raided: most of its homes stand burnt. */
function buildings(island: Island, model: GLTF, realm: Realm) {
  const out: THREE.Group[] = [];
  for (const t of island.tiles.values()) {
    if (island.throne) break; // 왕궁 결전: the palace's stone is drawn on its own (throneView)
    if (!t.wall || t.low || t.house !== undefined || t.barricade !== undefined) continue; // (돌담: fieldWorks) // 시가전: its houses and barricades are drawn on their own
    let { x, z } = toWorld(t);
    if (t.coastDefense === 'palisade' && lateModels.siege?.scene.getObjectByName('palisade')) { // 0.230.5: the palisade model, turned across the beach
      const g = piece(lateModels.siege, 'palisade', { len: 2.5 }); g.position.set(x, groundAt(island, x, z), z); const wf = island.wallFace, jit = (((t.q * 73856093) ^ (t.r * 19349663)) >>> 0) % 1000 / 1000 - 0.5; // 공성전: broadly across the way to the wall, each turned its own way
      g.rotation.y = wf ? Math.atan2(-wf.uz, wf.ux) + jit * 1.1 : ((t.q * 7 + t.r * 3) % 3 - 1) * 0.08; g.userData.noMirror = true; out.push(g); continue;
    }
    if (t.coastDefense) {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({color:t.coastDefense==='palisade'?'#70513a':'#777771'});
      const box=(w:number,h:number,d:number,x:number,y:number)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,0); m.castShadow=true; m.receiveShadow=true; g.add(m); };
      if(t.coastDefense==='palisade') {
        for(let i=0;i<8;i++){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.13,.19,1.55,6),mat); m.position.set((i-3.5)*.32,.77,0); m.castShadow=true; g.add(m); const tip=new THREE.Mesh(new THREE.ConeGeometry(.14,.28,6),mat); tip.position.set(m.position.x,1.68,0);g.add(tip); }
        box(2.68,.15,.38,0,.5);box(2.68,.15,.38,0,1.1);
      } else { const tower=t.coastDefense==='tower'; const h=tower?3:1.75; box(tower?2.1:2.8,h,tower?2.1:.62,0,h/2);for(let i=0;i<4;i++)box(.38,.4,tower?1.9:.62,(i-1.5)*(tower?.48:.7),h+.2); }
      g.position.set(x,groundAt(island,x,z),z);g.userData.noMirror=true;out.push(g);continue;
    }
    if (island.clash || island.convoy || island.coastAssault) continue; // 4장: its blocked spots are its own walls and works, never a village cottage (one stood in the siege's gateway)
    const h = ((t.q * 5 + t.r * 3) % 4 + 4) % 4;
    // a house on the shore steps back from the edge and shrinks, so it never hangs out over the sea wall
    const sea = DIRS.filter((d) => !island.tiles.has(key({ q: t.q + d.q, r: t.r + d.r })));
    for (const d of sea) { const w = toWorld(d); x -= w.x * 0.12; z -= w.z * 0.12; }
    const fit = sea.length ? 0.78 : 1;
    const name = realm === 'dead' || realm === 'white' || realm === 'south' || realm === 'west' || realm === 'lion' || realm === 'wolf' ? ['cottageThatch', 'cottageShingle', 'cottageThatch', 'cottageShingle'][h] : ['fisherBurnt', 'fisherHut', 'cottageBurnt', 'fisherBurnt'][h];
    const TOWN: Partial<Record<Realm, string[]>> = { south: ['mudHouse', 'mudHouse2', 'mudHouse', 'mudHouse2'], west: ['stoneHouse', 'stoneHouse', 'forgeHouse', 'stoneHouse'], white: ['chalet', 'chalet', 'chalet', 'chalet'], lion: ['timberHouse', 'timberHouse', 'timberHouse', 'timberHouse'], wolf: ['yurt', 'yurt', 'yurt', 'yurt'] };
    const own = !island.escape && lateModels.realms && TOWN[realm] ? TOWN[realm]![h] : null; // 0.244.5: 흙벽돌 집 / 돌집·대장간
    const g = own ? piece(lateModels.realms!, own, { len: 2.15 * fit }) : piece(model, island.escape ? ['cottageBurnt', 'cottageThatch', 'fisherBurnt', 'cottageShingle'][h] : name, { len: 2.15 * fit }); // 훈련 성문: the city burning, half its homes gutted
    g.position.set(x, groundAt(island, x, z), z);
    g.rotation.y = (h % 3) * (Math.PI / 3) + ((t.q * 3 + t.r) % 2) * 0.3;
    g.userData.noMirror = true; // houses stand back from the water; their reflections only read as floating boxes
    out.push(g);
  }
  return out;
}

/** 1~3장의 구조물 (0.240.0): the low stone walls, the watchtower and its ladder, the stream's water and its bridges.
 *  Each stands on its own hexes and fills them (the wall on its bank, the tower's platform the whole hex), so what stops a
 *  man is what is drawn. */
function fieldWorks(island: Island) {
  const g = new THREE.Group(); g.userData.noMirror = true;
  const tiles = [...island.tiles.values()];
  if (!tiles.some((t) => t.low || t.watch || t.stream)) return g;
  const stone = new THREE.MeshLambertMaterial({ color: '#8a8377' }), stone2 = new THREE.MeshLambertMaterial({ color: '#77716a' }), cap = new THREE.MeshLambertMaterial({ color: '#a19a8d' });
  const wood = new THREE.MeshLambertMaterial({ color: '#6b4c31' }), wood2 = new THREE.MeshLambertMaterial({ color: '#4f3823' });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, yaw = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = yaw; b.castShadow = b.receiveShadow = true; g.add(b); return b;
  };
  const jit = (t: { q: number; r: number }, k: number) => ((((t.q * 73856093) ^ (t.r * 19349663) ^ (k * 83492791)) >>> 0) % 1000) / 1000;
  // 돌담: a dry-stone wall from each hex's middle to its neighbours' along the run; at an end (or by the gap) it runs on out to the hex's edge
  const at = (q: number, r: number) => island.tiles.get(key({ q, r }));
  for (const t of tiles) if (t.low) {
    const c = toWorld(t), runs = DIRS.map((d, i) => ({ d, i, o: at(t.q + d.q, t.r + d.r) })).filter(({ o }) => o?.low);
    const legs = runs.filter(({ o }) => !o || key(o) > key(t)).map(({ d }) => ({ d, len: TILE * 2 })); // each joint drawn once
    if (runs.length < 2) { // an end: on out the other way to the edge (a lone one: across its hex, square to nothing in particular)
      const back = runs.length ? DIRS[(runs[0].i + 3) % 6] : DIRS[((t.q * 3 + t.r) % 3 + 3) % 3];
      legs.push({ d: back, len: TILE * 0.95 });
      if (!runs.length) legs.push({ d: DIRS[(DIRS.indexOf(back) + 3) % 6], len: TILE * 0.95 });
    }
    for (const [k, { d, len }] of legs.entries()) {
      const w = toWorld(d), ux = w.x / (TILE * 2), uz = w.z / (TILE * 2), yaw = Math.atan2(ux, uz);
      const mx = c.x + ux * len / 2, mz = c.z + uz * len / 2, y = Math.min(groundAt(island, c.x, c.z, t), groundAt(island, mx, mz, t), groundAt(island, c.x + ux * len, c.z + uz * len)) - 0.05;
      box(0.7, 0.82, len + 0.3, stone2, mx, y + 0.41, mz, yaw);
      const n = Math.max(2, Math.round(len / 0.5));
      for (let i = 0; i < n; i++) { // the coping: a row of rough stones, none quite like the next
        const f = (i + 0.5) / n - 0.5, j = jit(t, k * 31 + i);
        box(0.8 + j * 0.12, 0.17 + j * 0.06, len / n * (0.82 + j * 0.15), i % 3 ? cap : stone, mx + ux * f * len, y + 0.88 + j * 0.03, mz + uz * f * len, yaw + (j - 0.5) * 0.15);
      }
      for (let i = 0; i < 3; i++) { const j = jit(t, k * 7 + i + 50), side = i % 2 ? 1 : -1, f = j - 0.5; // stones fallen at its foot
        box(0.32 + j * 0.2, 0.22, 0.3 + j * 0.15, stone, mx + ux * f * len + uz * side * 0.48, y + 0.1, mz + uz * f * len - ux * side * 0.48, j * 3); }
    }
  }
  // 망루: legs at the hex's corners up past its platform, braced; a rail round the top but where its ladder comes up
  for (const t of tiles) if (t.watch) {
    const c = toWorld(t), y0 = groundAt(island, c.x, c.z, t) - 0.1, top = watchTop(island, t);
    const foot = tiles.find((o) => o.ladder && o.ramp >= 0 && o.q + DIRS[o.ramp].q === t.q && o.r + DIRS[o.ramp].r === t.r);
    const R = TILE * 2 / Math.sqrt(3), corner = (i: number) => ({ x: c.x + Math.cos(Math.PI / 6 + i * Math.PI / 3) * R * 0.92, z: c.z + Math.sin(Math.PI / 6 + i * Math.PI / 3) * R * 0.92 });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.92, 0.18, 6), wood); plat.position.set(c.x, top - 0.09, c.z); plat.castShadow = plat.receiveShadow = true; g.add(plat);
    for (let i = 0; i < 6; i++) {
      const p = corner(i), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, top + 1.05 - y0, 6), wood2);
      leg.position.set(p.x, (top + 1.05 + y0) / 2, p.z); leg.castShadow = true; g.add(leg);
      const q = corner(i + 1), mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, yaw = Math.atan2(q.x - p.x, q.z - p.z), span = Math.hypot(q.x - p.x, q.z - p.z);
      const toFoot = foot ? (() => { const f = toWorld(foot); return Math.hypot(mx - (c.x + f.x) / 2, mz - (c.z + f.z) / 2) < 0.6; })() : false;
      if (!toFoot) for (const hy of [0.5, 0.98]) box(0.07, 0.09, span, wood, mx, top + hy, mz, yaw); // the rail (open where the ladder comes up)
      for (const k of [0.33, 0.66]) { // its braces, crossed, between the legs below the platform
        const yA = y0 + (top - y0) * (k - 0.3), yB = y0 + (top - y0) * k, len = Math.hypot(span, yB - yA);
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), wood2); br.position.set(mx, (yA + yB) / 2, mz);
        br.rotation.order = 'YXZ'; br.rotation.y = yaw; br.rotation.x = -Math.atan2(yB - yA, span) * (k < 0.5 ? 1 : -1); g.add(br);
      }
    }
    if (foot) { const l = siegeLadder(island, foot, true); if (l) { // its ladder, the men's own line up it
      const len = Math.hypot(l.run, l.y1 - l.y0), rungs = Math.max(6, Math.round(len / 0.4)), lg = new THREE.Group();
      lg.position.set((l.foot.x + l.head.x) / 2, (l.y0 + l.y1) / 2, (l.foot.z + l.head.z) / 2);
      lg.rotation.order = 'YXZ'; lg.rotation.y = l.yaw; lg.rotation.x = Math.atan2(l.run, l.y1 - l.y0);
      for (const sx of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, len + 0.5, 0.08), wood2); r.position.set(sx, 0.25, 0); r.castShadow = true; lg.add(r); }
      for (let k = 0; k < rungs; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), wood); r.position.y = -len / 2 + (k + 0.5) * len / rungs; lg.add(r); }
      g.add(lg);
    } }
  }
  // 개울: water in its bed, and a plank bridge over it where its ways cross, from bank to bank
  const wet = tiles.filter((t) => t.stream);
  if (wet.length) {
    const water = new THREE.MeshLambertMaterial({ color: '#4d7d90', transparent: true, opacity: 0.82, depthWrite: false });
    const disc = new THREE.CylinderGeometry(TILE * 1.2, TILE * 1.2, 0.02, 6);
    const pools = new THREE.InstancedMesh(disc, water, wet.length), m = new THREE.Matrix4(), q0 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    wet.forEach((t, i) => { const c = toWorld(t); m.compose(new THREE.Vector3(c.x, groundAt(island, c.x, c.z, t) + 0.2, c.z), q0, one); pools.setMatrixAt(i, m); }); // each in its own bed (the ground falls away along it)
    pools.receiveShadow = true; pools.renderOrder = 1; g.add(pools);
    for (const t of wet) if (t.bridge) {
      const c = toWorld(t), y = deckAt(island, t);
      const pair = [0, 1, 2].map((i) => ({ i, n: [i, i + 3].filter((j) => { const o = at(t.q + DIRS[j].q, t.r + DIRS[j].r); return !!o && !o.stream && o.h === t.h && !o.watch; }).length })).sort((a, b) => b.n - a.n)[0];
      const w = toWorld(DIRS[pair.i]), ux = w.x / (TILE * 2), uz = w.z / (TILE * 2), yaw = Math.atan2(ux, uz), L = TILE * 3.1;
      for (const sx of [-0.8, 0.8]) box(0.16, 0.2, L, wood2, c.x + uz * sx, y - 0.2, c.z - ux * sx, yaw); // its beams
      const n = 12; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n - 0.5; box(1.9, 0.08, L / n * 0.9, i % 4 ? wood : wood2, c.x + ux * f * L, y - 0.04, c.z + uz * f * L, yaw + (jit(t, i) - 0.5) * 0.04); }
      for (const sx of [-0.92, 0.92]) { box(0.07, 0.07, L * 0.8, wood2, c.x + uz * sx, y + 0.62, c.z - ux * sx, yaw);
        for (const f of [-0.4, 0, 0.4]) box(0.1, 0.66, 0.1, wood2, c.x + uz * sx + ux * f * L, y + 0.3, c.z - ux * sx + uz * f * L); }
    }
  }
  return bakeStatic(g);
}

function mudPools(island: Island) {
  const wet = [...island.tiles.values()].filter((t) => t.mud);
  if (!wet.length) return new THREE.Group();
  const geo = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: '#71877c', transparent: true, opacity: island.field === 'marsh' ? 0.38 : 0.22, depthWrite: false, side: THREE.DoubleSide });
  const pools = new THREE.InstancedMesh(geo, mat, wet.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  wet.forEach((t, i) => {
    const p = toWorld(t), angle = ((t.q * 7 + t.r * 13) % 6) * Math.PI / 6;
    const scale = island.field === 'marsh' ? 0.48 : 0.34;
    m.compose(new THREE.Vector3(p.x, groundAt(island, p.x, p.z) + 0.025, p.z), q.setFromAxisAngle(up, angle), new THREE.Vector3(scale * TILE, 1, scale * TILE * 0.62));
    pools.setMatrixAt(i, m);
  });
  pools.receiveShadow = true;
  return pools;
}

/** World units one copy of the grass painting covers. */
// Painted ground: each picture holds only light, shade and a little tint (stored around mid-grey), laid over the
// plain vertex colours below. Each surface has its own picture and span (world units one picture covers).
const GROUND = { grass: 7, forest: 7, pass: 9, dirt: 6, sand: 6, mud: 7, cobble: 3.6, cliff: 4, snow: 7, pine: 7, frost: 6, shingle: 4, ice: 7, ash: 6, snowcliff: 4,
  'south-grass': 7, 'south-dirt': 6, 'south-sand': 6, 'south-mud': 7, 'south-cobble': 3.6, 'west-grass': 7, 'west-mud': 7, 'west-cobble': 3.6,
  'white-grass': 7, 'white-dirt': 6, 'white-shingle': 4, 'white-mud': 7, 'white-cobble': 3.6, 'white-cliff': 4, 'white-forest': 7,
  'lion-grass': 7, 'lion-dirt': 7, 'lion-sand': 6, 'lion-mud': 7, 'lion-cobble': 3.6, 'lion-cliff': 4, 'lion-forest': 6,
  'wolf-grass': 7, 'wolf-dirt': 6, 'wolf-sand': 6, 'wolf-mud': 7, 'wolf-cobble': 3.6, 'wolf-cliff': 4, 'wolf-forest': 6,
  shore: 6, 'south-shore': 6, 'wolf-shore': 6, 'lion-shore': 6, 'white-shore': 4, reeds: 4.5, 'south-cliff': 4, 'west-cliff': 4,
  'west-dirt': 6, 'west-sand': 5, 'west-forest': 6, 'bandits-grass': 7, 'bandits-dirt': 6, 'bandits-sand': 6, 'bandits-mud': 7, 'bandits-cobble': 3.6, 'bandits-cliff': 4, 'bandits-forest': 6, 'bandits-shore': 6, 'pirates-grass': 7, 'pirates-dirt': 6, 'pirates-sand': 6, 'pirates-mud': 7, 'pirates-cobble': 3.6, 'pirates-cliff': 4, 'pirates-forest': 6, 'pirates-shore': 6, canyon: 6, plateau: 7, 'city-plaza': 4.5, 'city-rubble': 7, 'palace-marble': 7 } as const;
/** 0.195: the ground along a lake or river bank, by realm */
const SHORE_PIC: Partial<Record<Realm, GroundPic>> = { bandits: 'bandits-shore', pirates: 'pirates-shore', south: 'south-shore', wolf: 'wolf-shore', lion: 'lion-shore', white: 'white-shore' };
/** 0.174: the 2장 south and west lay their own ground: base colours (the pictures' own average) and pictures; a missing one falls back to the first chapter's. */
const REALM_GROUND: Partial<Record<Realm, { grass: string; grass2: string; dark: string; high: string; sand: string; dirt: string; mud: string; cobble: string; rockTop: string; rockFoot: string; pics: GroundPic[] }>> = {
  south: { grass: '#ad9771', grass2: '#c2ab82', dark: '#8f7a57', high: '#e0c99c', sand: '#dfc394', dirt: '#c29f64', mud: '#794b35', cobble: '#d8ab7f', rockTop: '#d9a777', rockFoot: '#8a5a40',
    pics: ['south-grass', 'south-dirt', 'south-sand', 'south-mud', 'south-cobble', 'south-cliff'] },
  white: { grass: '#667d4d', grass2: '#83915f', dark: '#405239', high: '#a3b486', sand: '#b8aa91', dirt: '#887b64', mud: '#595a43', cobble: '#a19d8c', rockTop: '#babcb0', rockFoot: '#737a6b', pics: ['white-grass','white-dirt','white-shingle','white-mud','white-cobble','white-cliff'] },
  lion: { grass: '#76803e', grass2: '#8e9446', dark: '#58622e', high: '#a8a464', sand: '#c5b194', dirt: '#85674a', mud: '#463e2e', cobble: '#a48d6b', rockTop: '#cec3ac', rockFoot: '#857a66',
    pics: ['lion-grass', 'lion-dirt', 'lion-sand', 'lion-mud', 'lion-cobble', 'lion-cliff'] },
  wolf: { grass: '#928c56', grass2: '#a8995e', dark: '#6e6a3e', high: '#bcae78', sand: '#bfb9aa', dirt: '#b09470', mud: '#5e5646', cobble: '#a9977a', rockTop: '#c4bcac', rockFoot: '#7c7466',
    pics: ['wolf-grass', 'wolf-dirt', 'wolf-sand', 'wolf-mud', 'wolf-cobble', 'wolf-cliff'] }, // 푸른늑대 대초원: dry grass and sage, hoof-trodden earth, salt flats
  bandits: { grass: '#4a5128', grass2: '#535b2d', dark: '#3b4120', high: '#5c6532', sand: '#d8c8ae', dirt: '#67523e', mud: '#4e4438', cobble: '#8a8672', rockTop: '#707262', rockFoot: '#4b4c42',
    pics: ['bandits-grass', 'bandits-dirt', 'bandits-sand', 'bandits-mud', 'bandits-cobble', 'bandits-cliff'] },
  pirates: { grass: '#a28f56', grass2: '#b5a060', dark: '#827245', high: '#cab36c', sand: '#e4c38a', dirt: '#c0906d', mud: '#676255', cobble: '#ab9c83', rockTop: '#b69d7d', rockFoot: '#7a6953',
    pics: ['pirates-grass', 'pirates-dirt', 'pirates-sand', 'pirates-mud', 'pirates-cobble', 'pirates-cliff'] }, // 1장 까마귀 숲·붉은돛 항로
  west: { grass: '#5d6553', grass2: '#6c735f', dark: '#4a5143', high: '#80857a', sand: '#8f8d86', dirt: '#7d7365', mud: '#4a463e', cobble: '#8a8a80', rockTop: '#a2a29e', rockFoot: '#5c5e62',
    pics: ['west-grass', 'west-dirt', 'west-sand', 'west-mud', 'west-cobble', 'west-cliff'] },
};
type GroundPic = keyof typeof GROUND;
const GROUND_ON = { value: 0 }; // stays off (plain colours) until every picture has loaded
const groundTex = new Map<GroundPic, THREE.Texture>();
let groundWait = 0;
function groundPic(name: GroundPic) {
  const hit = groundTex.get(name);
  if (hit || typeof document === 'undefined') return hit ?? null;
  groundWait++;
  const done = () => { if (--groundWait === 0) GROUND_ON.value = 1; };
  const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/terrain/${name}.webp`, done, undefined, done);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace; // the numbers are a multiplier, not a colour
  tex.anisotropy = 4; // stays crisp on the slanted battle view
  groundTex.set(name, tex);
  GROUND_ON.value = 0;
  return tex;
}

/** 땅 메시의 촘촘함: 폰·저품질은 0.7 (삼각형 약 절반). The next battle's ground picks it up. */
let terrainDetail = 1;
export const setTerrainDetail = (d: number) => { terrainDetail = d; };

function terrain(island: Island, realm: Realm = 'dead', preview = false) {
  const detail = preview ? 1 : terrainDetail;
  const cold = realm === 'north';
  const size = longField(island) ? 168 : island.coastAssault ? 110 : island.continental ? 96 : 34 * TILE, seg = preview ? 96 : Math.round(detail * (longField(island) ? 540 : island.coastAssault ? 366 : island.continental ? 320 : Math.round(170 * TILE))); // 능선 대회전: a wider field, more ground round it
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundAt(island, x, z);
    pos.setY(i, y > SEA_Y ? y + 0.015 * Math.sin(x * 3.1 + z * 2.3) : y); // a little lumpiness on land
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3), surfA = new Float32Array(pos.count * 4), surfB = new Float32Array(pos.count * 2);
  const m = [1, 0, 0, 0, 0, 0]; // grass, dirt, sand, mud, cobble, cliff
  const toward = (k: number, a: number) => { for (let n = 0; n < m.length; n++) m[n] *= 1 - a; m[k] += a; };
  const grass = cold ? new THREE.Color(island.field === 'forest' ? '#8d8673' : island.field === 'pass' ? '#9a958c' : '#d3dadd') : new THREE.Color(island.field === 'forest' ? '#718354' : island.field === 'marsh' ? '#71836a' : island.field === 'pass' ? '#88886f' : island.field === 'meadow' ? '#9aa66d' : island.field === 'openfield' ? '#9aa66e' : '#899765'), grass2 = cold ? new THREE.Color(island.field === 'forest' ? '#a39b84' : island.field === 'pass' ? '#b1aca3' : '#c4ced5') : new THREE.Color(island.field === 'forest' ? '#8c9a62' : island.field === 'marsh' ? '#8b9872' : island.field === 'pass' ? '#a4a080' : island.field === 'meadow' ? '#b7b97b' : island.field === 'openfield' ? '#b8bd7e' : '#aab17a'), darkGrass = cold ? new THREE.Color(island.field === 'forest' ? '#5f6a55' : '#a6b0b4') : new THREE.Color(island.field === 'forest' ? '#4e6748' : island.field === 'marsh' ? '#526d58' : '#65794f'), high = new THREE.Color(cold ? '#eef2f4' : '#d0cba7'), sand = new THREE.Color(cold ? '#8f8d86' : '#d9c49a'), dirt = new THREE.Color(cold ? '#8a7f70' : '#9b805e'), mud = new THREE.Color(cold ? '#9fb0b8' : '#51483d'), foam = new THREE.Color('#eee8d9'),
    rockTop = new THREE.Color(cold ? '#cfd6da' : '#e0d2bd'), rockFoot = new THREE.Color(cold ? '#6d7378' : '#8e8990'), cobble = new THREE.Color(cold ? '#7a7266' : '#bdb29e'), c = new THREE.Color();
  const RG = REALM_GROUND[realm];
  if (RG) { grass.set(RG.grass); grass2.set(RG.grass2); darkGrass.set(RG.dark); high.set(RG.high); sand.set(RG.sand); dirt.set(RG.dirt); mud.set(RG.mud); cobble.set(RG.cobble); rockTop.set(RG.rockTop); rockFoot.set(RG.rockFoot); }
  if (realm === 'dead') { grass.set('#5c6650'); grass2.set('#69705a'); darkGrass.set('#3a4236'); } // 망자: the grass grey and sickly under the mist
  if (realm === 'white' && island.field === 'forest') { grass.set('#566345'); grass2.set('#697950'); darkGrass.set('#394632'); }
  if (realm === 'wolf' && island.field === 'forest') { grass.set('#5e5a30'); grass2.set('#6e6838'); darkGrass.set('#40401f'); } // 자작나무 숲: fallen birch leaves over moss
  if (realm === 'lion' && island.field === 'forest') { grass.set('#5e5a34'); grass2.set('#6e6236'); darkGrass.set('#3e3c24'); } // 왕실 사냥림: oak leaves over moss
  if (island.throne) { grass.set('#4a4440'); grass2.set('#524b45'); darkGrass.set('#3a3530'); dirt.set('#5a4c3c'); cobble.set('#8a867c'); sand.set('#a8a297'); }
  if (island.street) { grass.set('#504639'); grass2.set('#5a5042'); darkGrass.set('#3f372d'); dirt.set('#5a4c3c'); cobble.set('#7d7b71'); } // 4장 왕도: war-torn earth and rubble off the streets, old flagstones on them
  // 4장 상륙지: how far a point lies out from the island (in tiles, smoothed), for the shallows' colour; and whether a beach is close by
  const shallow = new THREE.Color('#b8d6b3'), deep = new THREE.Color('#3f7782'), pebble = new THREE.Color('#8c8578');
  const seaRing = new Map<string, number>();
  if (island.coastAssault) {
    let front = [...island.tiles.values()].filter((t) => t.coast).map((t) => key(t));
    for (const k of front) seaRing.set(k, 0);
    for (let d = 1; d <= 10; d++) {
      const next: string[] = [];
      for (const k of front) { const [q, r] = k.split(',').map(Number); for (const dd of DIRS) { const n = key({ q: q + dd.q, r: r + dd.r }); if (!seaRing.has(n) && !island.tiles.has(n)) { seaRing.set(n, d); next.push(n); } } }
      front = next;
    }
  }
  const seaDist = (x: number, z: number) => { let s = 0; for (const [dx, dz, k] of BLUR) s += (seaRing.get(key(fromWorld(x + dx * 2, z + dz * 2))) ?? 11) * k; return s / 8; };
  const beachNear = (x: number, z: number) => DIRS.some((d) => { const w = toWorld(d); return island.tiles.get(key(fromWorld(x + w.x * 0.45, z + w.z * 0.45)))?.beach; });
  const water = island.water, bankMemo = new Map<Tile, boolean>();
  const bank = (t: Tile | undefined) => { if (!t || !water?.size) return false; let b = bankMemo.get(t); if (b === undefined) { b = DIRS.some((d) => water.has(key({ q: t.q + d.q, r: t.r + d.r }))); bankMemo.set(t, b); } return b; };
  const rockAt = (y: number, x: number) => c.copy(rockFoot).lerp(rockTop, Math.min(1, (y - SEA_Y) / (LEVEL + SHORE))).multiplyScalar(0.96 + 0.04 * Math.sin(y * 30 + x * 2)); // pale at the lip, cool at the foot, faintly layered
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const tile = island.tiles.get(key(fromWorld(x, z)));
    const broad = 0.5 + 0.5 * Math.sin(x * 0.34 + Math.sin(z * 0.21) * 1.7 + island.seed * 0.07) * Math.cos(z * 0.29 - x * 0.13);
    c.copy(grass).lerp(grass2, 0.35 + 0.45 * broad);
    const scrub = 0.5 + 0.5 * Math.sin(x * 0.82 + Math.cos(z * 0.57) * 2.1) * Math.cos(z * 0.76 + island.seed * 0.11);
    c.lerp(darkGrass, THREE.MathUtils.smoothstep(scrub, 0.62, 0.96) * 0.52); // irregular darker scrub patches, not a repeating tile pattern
    const track = Math.abs(Math.sin(x * 0.23 + Math.sin(z * 0.16 + island.seed) * 1.8));
    c.lerp(dirt, (1 - THREE.MathUtils.smoothstep(track, 0.015, 0.12)) * 0.38); // faint worn paths through the grass
    // how much of each picture shows here; "toward(k, a)" moves a share a of every other picture over to k, as c.lerp does
    m.fill(0); m[0] = 1;
    toward(realm === 'white' && island.field === 'pass' ? 2 : 1, (1 - THREE.MathUtils.smoothstep(track, 0.015, 0.12)) * 0.38); // the worn paths
    if (tile?.mud) { c.lerp(mud, island.field === 'marsh' ? 0.86 : 0.72); toward(3, island.field === 'marsh' ? 0.86 : 0.72); } // the dark wet patch is the same tile that slows units
    if (tile?.rock) { c.lerp(realm === 'white' ? sand : dirt, island.field === 'pass' ? 0.62 : 0.35); toward(realm === 'white' ? 2 : 1, island.field === 'pass' ? 0.62 : 0.35); } // exposed stone around the boulder
    c.lerp(high, Math.min(1, Math.max(0, (y - SHORE) / LEVEL)) * 0.42); // higher ground a shade lighter, so levels read at a glance
    if (y < SEA_Y + 0.17) { c.copy(sand); toward(2, 1); }
    if (island.field === 'town' && (!island.continental || tile?.road) && y > SEA_Y + 0.17) { const k = 0.75 + 0.03 * Math.sin(x * 5) * Math.sin(z * 5); c.lerp(cobble, k); toward(4, k); } // paved streets
    if (tile?.trail && y > SEA_Y + 0.17) { const k = tile.trail === 'paved' ? 0.72 : 0.58; c.lerp(tile.trail === 'paved' ? cobble : dirt, k); toward(tile.trail === 'paved' ? 4 : 1, k); } // 3장의 진입로: the trail or road a host comes in by
    if (island.throne && tile?.hall && !tile.wall) { c.copy(sand); toward(2, 1); } // 왕궁 결전: the hall's marble
    if (onCliff(island, x, z) || (!island.continental && nrm.getY(i) < 0.75 && rampAt(island, x, z) === null)) { rockAt(y, x); toward(5, 1); } // cliffs and the shore wall; a ramp's slope stays grass
    if (island.massif && (island.massif.has(key(fromWorld(x, z))) || y > SHORE + 2.3 * (island.relief ?? INLAND_LEVEL))) { rockAt(y, x); toward(5, 1); } // 내륙 맵의 모양: the rock walls that bound the field
    if (bank(tile)) { c.lerp(sand, .55); toward(2, .8); } // 내륙 맵의 물가: a lake or river bank
    if (rampAt(island,x,z) !== null) { c.lerp(dirt,.42); toward(1,.4); } // climbable ramps have a worn-earth surface
    if (island.coastAssault && (tile?.beach || (!tile && y > SEA_Y - 0.3 && beachNear(x, z)))) { c.copy(sand).lerp(pebble, 0.35 + 0.3 * scrub); toward(2, 1); } // 상륙지: a shingle beach running down into the water, no rock wall
    else if (y > SEA_Y - 0.06 && y < SEA_Y + 0.08) c.lerp(foam, 0.75); // a pale line where rock meets water
    if (y <= SEA_Y - 0.06) {
      c.copy(SEA);
      if (island.coastAssault) { // 상륙지의 바다: shallows over sand by the shore, deeper blue-green further out, in broad uneven patches
        const near = seaDist(x, z), patch = 0.5 + 0.5 * Math.sin(x * 0.19 + Math.sin(z * 0.13) * 2.3) * Math.cos(z * 0.17 - x * 0.07);
        c.copy(shallow).lerp(deep, Math.min(1, near / 9) * (0.75 + 0.25 * patch)).lerp(SEA, 0.25 * (1 - patch));
      }
    }
    if (y < SEA_Y + 0.08) m.fill(0); // sea and the foam line stay plain
    colors.set([c.r, c.g, c.b], i * 3);
    surfA.set([m[0], m[1], m[2], m[3]], i * 4);
    surfB.set([m[4], m[5]], i * 2);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('surfA', new THREE.BufferAttribute(surfA, 4));
  geo.setAttribute('surfB', new THREE.BufferAttribute(surfB, 2));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const lawn: GroundPic = cold ? (island.field === 'forest' ? 'pine' : island.field === 'pass' ? 'frost' : 'snow') : island.field === 'forest' ? 'forest' : island.field === 'pass' ? 'pass' : 'grass';
  // 북방: snow for grass, frozen earth for paths, shingle on the beach, ice for the wet, ash in the burnt town, rime on the rock
  const pics = (RG ? [...RG.pics] : cold ? [lawn, 'frost', 'shingle', 'ice', 'ash', 'snowcliff'] : [lawn, 'dirt', 'sand', 'mud', 'cobble', 'cliff']) as GroundPic[];
  if (realm === 'white' && island.field === 'forest') pics[0] = 'white-forest';
  if (realm === 'lion' && island.field === 'forest') pics[0] = 'lion-forest';
  if (realm === 'wolf' && island.field === 'forest') pics[0] = 'wolf-forest';
  if (realm === 'west' && island.field === 'forest') pics[0] = 'west-forest';
  if ((realm === 'bandits' || realm === 'pirates') && island.field === 'forest') pics[0] = `${realm}-forest`;
  if (island.street) { pics[0] = 'city-rubble'; pics[4] = 'city-plaza'; }
  if (island.throne) { pics[0] = 'city-rubble'; pics[4] = 'city-plaza'; pics[2] = 'palace-marble'; }
  const lay = island.inlandLayout;
  if (!cold && island.continental) {
    if (island.water?.size) pics[2] = SHORE_PIC[realm] ?? 'shore'; // lake and river banks
    if (island.field === 'marsh' || lay === 'wetland') pics[3] = 'reeds';
    if (lay === 'gorge' || lay === 'valley' || lay === 'mesa' || (realm === 'south' && island.field === 'pass')) pics[1] = 'canyon';
    if (lay === 'highland' || lay === 'summit' || (island.field === 'pass' && realm !== 'south')) pics[0] = 'plateau';
  }
  if (!preview && pics.every((n) => groundPic(n))) {
    // Flat ground takes the picture from above (x, z); the cliff picture is stood up on the faces (along, height)
    // so its layers lie level, choosing x or z as "along" by which way the face looks.
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.groundOn = GROUND_ON;
      pics.forEach((n, k) => { sh.uniforms[`g${k}`] = { value: groundPic(n) }; });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surfA;\nattribute vec2 surfB;\nvarying vec4 vSurfA;\nvarying vec2 vSurfB;\nvarying vec3 vSpot;\nvarying vec3 vFace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfA = surfA;\nvSurfB = surfB;\nvSpot = position;\nvFace = normal;');
      const span = pics.map((n) => GROUND[n].toFixed(2));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSurfA;
varying vec2 vSurfB;
varying vec3 vSpot;
varying vec3 vFace;
uniform float groundOn;
uniform sampler2D g0, g1, g2, g3, g4, g5;`)
        .replace('#include <map_fragment>', `vec2 flat2 = vSpot.xz;
vec2 side = abs(vFace.x) > abs(vFace.z) ? vec2(vSpot.z, vSpot.y) : vec2(vSpot.x, vSpot.y);
float rest = 1.0 - min(1.0, dot(vSurfA, vec4(1.0)) + vSurfB.x + vSurfB.y);
vec3 painted = vec3(rest)
  + vSurfA.x * texture2D(g0, flat2 / ${span[0]}).rgb * 2.0
  + vSurfA.y * texture2D(g1, flat2 / ${span[1]}).rgb * 2.0
  + vSurfA.z * texture2D(g2, flat2 / ${span[2]}).rgb * 2.0
  + vSurfA.w * texture2D(g3, flat2 / ${span[3]}).rgb * 2.0
  + vSurfB.x * texture2D(g4, flat2 / ${span[4]}).rgb * 2.0
  + vSurfB.y * texture2D(g5, side / ${span[5]}).rgb * 2.0;
diffuseColor.rgb *= mix(vec3(1.0), painted, groundOn);`);
    };
  }
  if (island.continental && !preview) {
    const mist = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) mist[i] = island.coastAssault ? coastMist(pos.getX(i), pos.getZ(i)) : island.street ? streetMist(pos.getX(i), pos.getZ(i)) : island.throne ? throneMist(pos.getX(i), pos.getZ(i)) : longField(island) ? clashMist(pos.getX(i), pos.getZ(i), island.gate) : continentalMist(pos.getX(i), pos.getZ(i));
    geo.setAttribute('boundaryMist', new THREE.BufferAttribute(mist, 1));
    const terrainShader = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, renderer) => {
      terrainShader.call(mat, sh, renderer);
      sh.uniforms.boundaryHaze = { value: (realm==='south'?DESERT_HAZE:HAZE).clone().convertLinearToSRGB() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float boundaryMist;\nvarying float vBoundaryMist;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBoundaryMist = boundaryMist;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBoundaryMist;\nuniform vec3 boundaryHaze;')
        .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, boundaryHaze, vBoundaryMist);');
    };
    mat.customProgramCacheKey = () => 'continental-boundary-mist:' + terrainShader.toString() + pics.join(',');
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** 4장 상륙: the wake. Flat flecks of foam on the water: thrown out to either side at the bow (spreading into a V as the
 *  boat goes on), and a churned trail at the stern; each widens and shrinks away. One instanced mesh for the whole fleet. */
interface Fleck { x: number; z: number; vx: number; vz: number; age: number; life: number; size: number; spin: number }
interface Wake { mesh: THREE.InstancedMesh; flecks: Fleck[]; last: Map<THREE.Object3D, { x: number; z: number; owe: number; sp: number }>; bows: Map<THREE.Object3D, THREE.Group>; bowMat: THREE.MeshBasicMaterial; bowGeo: THREE.BufferGeometry }
const WAKE_MAX = 900;
function makeWake(): Wake {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const cx = cv.getContext('2d')!;
  const grad = cx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.45, 'rgba(240,250,250,0.6)'); grad.addColorStop(1, 'rgba(230,245,245,0)');
  cx.fillStyle = grad; cx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.74 });
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, WAKE_MAX);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.noMirror = true;
  // the bow's own white water: a streaked band of foam peeling off along each side of the stem where it meets the sea
  const bc = document.createElement('canvas'); bc.width = 64; bc.height = 128;
  const bx = bc.getContext('2d')!;
  for (let i = 0; i < 140; i++) { // streaks running back from the stem (the canvas top), thick and bright at the front, thinning out
    const y = Math.random() * 128, f = 0.75, x = 6 + Math.random() * 52, w = 2 + Math.random() * 6 * f, h = 6 + Math.random() * 22;
    bx.fillStyle = `rgba(255,255,255,${(0.25 + 0.6 * f) * (0.5 + Math.random() * 0.5)})`;
    bx.beginPath(); bx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); bx.fill();
  }
  const btex = new THREE.CanvasTexture(bc); btex.wrapS = btex.wrapT = THREE.RepeatWrapping;
  // ...seen through a mask that stays put while the streaks run: soft along both long edges, fading in at the stem and out behind
  const mc = document.createElement('canvas'); mc.width = 64; mc.height = 128;
  const mx = mc.getContext('2d')!, img = mx.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = y / 127, edge = Math.sin(Math.PI * u) ** 1.5, front = Math.min(1, v / 0.08), back = (1 - v) ** 1.4;
    const a = Math.round(255 * edge * front * back), i = (y * 64 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = a; img.data[i + 3] = 255;
  }
  mx.putImageData(img, 0, 0);
  const bowMat = new THREE.MeshBasicMaterial({ map: btex, alphaMap: new THREE.CanvasTexture(mc), transparent: true, depthWrite: false, opacity: 0.9 });
  const bowGeo = new THREE.PlaneGeometry(1, 1); bowGeo.rotateX(-Math.PI / 2); bowGeo.translate(0, 0, 0.5); // from its front edge back
  return { mesh, flecks: [], last: new Map(), bows: new Map(), bowMat, bowGeo };
}
const wakeM = new THREE.Matrix4(), wakeQ = new THREE.Quaternion(), wakeS = new THREE.Vector3(), wakeP = new THREE.Vector3(), wakeUp = new THREE.Vector3(0, 1, 0);
function wakeFrame(w: Wake, fleet: { g: THREE.Group }[], real: number) {
  const dt = Math.min(real, 0.1);
  if (dt > 0) for (const { g } of fleet) {
    const was = w.last.get(g), x = g.position.x, z = g.position.z;
    w.last.set(g, { x, z, owe: was?.owe ?? 0, sp: was?.sp ?? 0 });
    const cur = w.last.get(g)!;
    let bow = w.bows.get(g);
    if (!bow) { // two bands, one down each side of the stem, splayed out a little from the hull
      bow = new THREE.Group(); bow.userData.noMirror = true;
      for (const side of [-1, 1]) { const m = new THREE.Mesh(w.bowGeo, w.bowMat); m.renderOrder = 3; m.userData.side = side; bow.add(m); }
      w.bows.set(g, bow); w.mesh.parent?.add(bow);
    }
    if (!was || !g.visible) { bow.visible = false; continue; }
    const dx = x - was.x, dz = z - was.z, raw = Math.hypot(dx, dz) / dt;
    if (raw > 40) { bow.visible = false; continue; } // a jump (skipped)
    cur.sp += (raw - cur.sp) * Math.min(1, dt * 4); // smoothed, so the foam swells and dies away rather than flickers
    const sp = cur.sp;
    // the bow's white water, where the stem meets the sea: as wide and long as the boat is quick, always shifting a little
    const S = g.scale.x, kb = Math.min(1, sp / 3.5);
    bow.visible = kb > 0.05;
    if (bow.visible && raw > 0.05) {
      const hx = dx / (raw * dt), hz = dz / (raw * dt), head = Math.atan2(hx, hz);
      bow.position.set(x + hx * 1.12 * S, SEA_Y + 0.05, z + hz * 1.12 * S); bow.rotation.y = head;
      const t = performance.now() / 1000;
      for (const m of bow.children) {
        const side = m.userData.side as number, flick = 1 + 0.08 * Math.sin(t * 9 + side * 2) + 0.05 * Math.sin(t * 23 + side);
        m.rotation.y = Math.PI + side * (0.5 + 0.06 * Math.sin(t * 3.1 + side)); // back along the hull, splayed out
        m.position.set(side * 0.1 * S, 0, -0.05 * S);
        m.scale.set((0.36 + 0.3 * kb) * S * flick, 1, (0.75 + 1.0 * kb) * S * flick);
      }
      w.bowMat.opacity = 0.6 + 0.4 * kb;
      (w.bowMat.map as THREE.Texture).offset.y = -t * 0.9; // the streaks running back along the hull
    }
    if (sp < 0.25) continue; // aground
    const fx = dx / (raw * dt), fz = dz / (raw * dt), sx = -fz, sz = fx; // heading, and across it
    const k = Math.min(1, sp / 4);
    cur.owe += dt * (12 + 22 * k); // flecks owed this frame, by speed
    while (cur.owe >= 1) {
      cur.owe -= 1;
      if (w.flecks.length >= WAKE_MAX) w.flecks.shift();
      const r = Math.random(), side = Math.random() < 0.5 ? -1 : 1;
      if (r < 0.2) { // froth broken right at the stem: small, quick to go, hardly moving off
        w.flecks.push({ x: x + fx * 1.2 * S + sx * side * 0.12 * S, z: z + fz * 1.2 * S + sz * side * 0.12 * S,
          vx: sx * side * 0.5 + fx * 0.2, vz: sz * side * 0.5 + fz * 0.2, age: 0, life: 0.6 + Math.random() * 0.5, size: 0.2 + 0.15 * k, spin: Math.random() * 6 });
      } else if (r < 0.6) { // the bow wave: off either side of the stem, out and a little back
        const out = 1.1 + Math.random() * 0.6;
        w.flecks.push({ x: x + fx * 1.15 * S + sx * side * 0.25 * S, z: z + fz * 1.15 * S + sz * side * 0.25 * S,
          vx: sx * side * out * (0.6 + k) - fx * 0.3, vz: sz * side * out * (0.6 + k) - fz * 0.3, age: 0, life: 2.2 + Math.random() * 1.6, size: 0.27 + 0.22 * k, spin: Math.random() * 6 });
      } else { // the stern: churned water left behind, drifting a little apart
        const j = (Math.random() - 0.5) * 0.6 * S;
        w.flecks.push({ x: x - fx * 1.2 * S + sx * j, z: z - fz * 1.2 * S + sz * j,
          vx: sx * (Math.random() - 0.5) * 0.4, vz: sz * (Math.random() - 0.5) * 0.4, age: 0, life: 2.8 + Math.random() * 1.8, size: 0.42 + 0.28 * k, spin: Math.random() * 6 });
      }
    }
  }
  let n = 0;
  for (let i = 0; i < w.flecks.length; i++) {
    const f = w.flecks[i];
    f.age += dt;
    if (f.age >= f.life) continue;
    const drag = Math.exp(-1.6 * dt); f.vx *= drag; f.vz *= drag;
    f.x += f.vx * dt; f.z += f.vz * dt;
    const a = f.age / f.life, grow = f.size * (1 + 1.2 * a) * (a < 0.12 ? a / 0.12 : 1) * (1 - a * a); // swell out, then shrink away
    w.flecks[n++] = f;
    wakeQ.setFromAxisAngle(wakeUp, f.spin); wakeS.set(grow * 1.6, 1, grow); wakeP.set(f.x, SEA_Y + 0.03, f.z);
    wakeM.compose(wakeP, wakeQ, wakeS); w.mesh.setMatrixAt(n - 1, wakeM);
  }
  w.flecks.length = n;
  w.mesh.count = n; w.mesh.instanceMatrix.needsUpdate = true;
}

/** 4장 상륙: how far out a boat still is at k (0..1) of its run in: rowing at a steady stroke, easing only at the end as it
 *  grounds (no burst off the line). */
function seaOut(boat: { from: number }, k: number) { return boat.from * (1 - k) * (1 - 0.45 * k) / 1; }

/** 4장 상륙지: the land past the field fades into mist behind the keep and along the flanks; the sea side stays clear. */
/** 능선 대회전: mist past the field's own rounded outline, kept off the forecourt and the gatehouse at the ridge's top. */
/** 4장's long fields (the forest valley, the ridge, the streets): one outline, one reach for the camera. */
const longField = (island?: Island) => !!(island?.clash || island?.convoy || island?.street || island?.throne);

/** 4장 왕도: mist past the town's ragged round edge (chapter4Street's edgeOf). */
function streetMist(x: number, z: number) {
  const a = Math.atan2(z, -x), // the town is laid out turned over (makeChapter4Street)
    edge = 40 * STREET_SCALE * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7 + 2));
  const noise = .35 * Math.sin(x * .47 + z * .18) + .22 * Math.cos(z * .64 - x * .15);
  const t = Math.max(0, Math.min(1, (Math.hypot(x, z) / edge - 0.97 + noise * 0.03) / 0.12));
  return t * t * (3 - 2 * t);
}

function clashMist(x: number, z: number, gate?: { x: number; z: number }) {
  const r = z / (TILE * Math.sqrt(3)), c = x / (TILE * 2);
  const e = Math.pow((c / 17) ** 4 + (r / 9.4) ** 4, 0.25); // as chapter4Clash's outline (W, H)
  const noise = .35 * Math.sin(x * .47 + z * .18) + .22 * Math.cos(z * .64 - x * .15);
  let t = Math.max(0, Math.min(1, (e - 1.0 + noise * 0.04) / 0.16));
  if (gate) { const d = Math.hypot(x - gate.x, z - gate.z); t *= Math.max(0, Math.min(1, (d - 14) / 10)); }
  return t * t * (3 - 2 * t);
}

function coastMist(x: number, z: number) {
  const noise = .35 * Math.sin(x * .47 + z * .18) + .22 * Math.cos(z * .64 - x * .15);
  const d = Math.max((-37 - z) / 5, (Math.abs(x) - 25) / 5 - (z > 18 ? 0.6 : 0)) + noise * 0.4;
  const t = Math.max(0, Math.min(1, d));
  return t * t * (3 - 2 * t);
}

/** Preserve every terrain vertex, normal, shader and triangle. Partition only the
 * indices so WebGL can frustum-cull unseen land and raycasts skip unrelated patches. */
function chunkTerrain(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>) {
  const source = mesh.geometry, pos = source.getAttribute('position'), index = source.getIndex()!;
  const stride = Math.round(Math.sqrt(pos.count)), seg = stride - 1, size = 80;
  const group = new THREE.Group(), p = new THREE.Vector3();
  for (let z = 0; z < seg; z += size) for (let x = 0; x < seg; x += size) {
    const endX = Math.min(seg, x + size), endZ = Math.min(seg, z + size);
    const geo = new THREE.BufferGeometry(), bounds = new THREE.Box3();
    for (const name of Object.keys(source.attributes)) geo.setAttribute(name, source.getAttribute(name));
    const indices = new Uint32Array((endX - x) * (endZ - z) * 6);
    let offset = 0;
    for (let row = z; row < endZ; row++) {
      const start = (row * seg + x) * 6, count = (endX - x) * 6;
      for (let n = 0; n < count; n++) indices[offset++] = index.getX(start + n);
    }
    for (let row = z; row <= endZ; row++) for (let col = x; col <= endX; col++) {
      p.fromBufferAttribute(pos, row * stride + col); bounds.expandByPoint(p);
    }
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.boundingBox = bounds; geo.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const part = new THREE.Mesh(geo, mesh.material);
    part.receiveShadow = mesh.receiveShadow; group.add(part);
  }
  // Source was never rendered; its attributes are owned by the new chunks now.
  source.dispose();
  return group;
}

export const kindName = (k: UnitKind) => UNITS[k].name;
export { kindColor } from './figure.ts';

// small still pictures of each kind, for the tree screen; drawn once on a renderer of their own
let still: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
const stills = new Map<string, string>();
function stillRenderer() {
  if (!still) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(128, 128);
    // if the phone takes the picture renderer's GPU context away, drop the blank pictures and start afresh next time
    r.domElement.addEventListener('webglcontextlost', () => { stills.clear(); still = null; r.dispose(); });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#55606a', 2));
    const key = new THREE.DirectionalLight('#ffffff', 2);
    key.position.set(2, 4, 3);
    scene.add(key);
    // Portraits are shown in compact UI slots; use a wider lens so fitting the full figure
    // does not leave excessive empty space around it.
    const cam = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
    cam.position.set(0, 1, 8);
    still = { r, scene, cam };
  }
  return still;
}

const terrainStills = new Map<string, string>();
/** The actual deterministic test terrain, rendered once as a lightweight 3D thumbnail. */
export function terrainPortrait(island: Island): string {
  const id = `${island.field}:${island.seed}`;
  const hit = terrainStills.get(id);
  if (hit) return hit;
  const { r } = stillRenderer();
  const scene = new THREE.Scene();
  scene.background = SEA;
  scene.add(new THREE.HemisphereLight('#ffffff', '#5d6358', 2));
  const sun = new THREE.DirectionalLight('#fff2d6', 2);
  sun.position.set(-5, 9, 6); scene.add(sun);
  const land = terrain(island, 'dead', true);
  scene.add(land);
  const shapes = [new THREE.CylinderGeometry(.08,.13,.65,5), new THREE.IcosahedronGeometry(.6,0),
    new THREE.IcosahedronGeometry(.34,0), new THREE.BoxGeometry(.8,.75,.8), new THREE.ConeGeometry(.68,.5,4).rotateY(Math.PI/4),
    new THREE.CircleGeometry(.65,7).rotateX(-Math.PI/2)];
  const mats = ['#785438','#587a3c','#939185','#c3a27b','#74503b','#79958c'].map(color => new THREE.MeshLambertMaterial({color, flatShading:true}));
  const add = (i:number,x:number,y:number,z:number) => {
    const mesh = new THREE.Mesh(shapes[i], mats[i]);
    mesh.position.set(x,y,z); mesh.scale.setScalar(TILE); scene.add(mesh);
  };
  let extentX=0, extentZ=0;
  for (const t of island.tiles.values()) {
    const {x,z} = propAt(t), y = groundAt(island,x,z);
    extentX=Math.max(extentX,Math.abs(x)); extentZ=Math.max(extentZ,Math.abs(z));
    if(t.tree) { add(0,x,y+.33*TILE,z); add(1,x,y+1.05*TILE,z); }
    if(t.rock) add(2,x,y+.2*TILE,z);
    if(t.wall && t.house === undefined && t.barricade === undefined) { add(3,x,y+.38*TILE,z); add(4,x,y+.98*TILE,z); }
    if(t.mud) add(5,x,y+.035,z);
  }
  const aspect=240/150, half=Math.max((extentX+TILE*2)/aspect,extentZ*.75+TILE*2.2);
  const cam=new THREE.OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,150);
  cam.position.set(0,35,38); cam.lookAt(0,.5,0);
  r.setSize(240,150); r.render(scene,cam);
  const url=r.domElement.toDataURL();
  land.geometry.dispose(); land.material.dispose();
  shapes.forEach(g=>g.dispose()); mats.forEach(m=>m.dispose());
  terrainStills.set(id,url);
  return url;
}

/** Where a wounded portrait's bandage sits in its picture, 0..1 from the top left. */
export const woundSpot = new Map<string, { x: number; y: number }>();
export function portrait(kind: UnitKind, tier = 0, scale = 2.4, look = 0, px = 128, wound?: WoundId, frame?: 'head'): string {
  const id = `${kind}${tier}${scale}${look ? `L${look}` : ''}${px === 128 ? '' : `@${px}`}${wound ? `W${wound}` : ''}${frame ?? ''}`;
  const hit = stills.get(id);
  if (hit) return hit;
  const still = stillRenderer();
  if (still.r.domElement.width !== px || still.r.domElement.height !== px) still.r.setSize(px, px); // a bigger picture for a big slot (승급 화면)
  const f = new Figure(kind, tier, look);
  f.root.scale.setScalar(scale);
  f.root.rotation.y = 0.5;
  f.update(0, false);
  const cloth = wound ? f.bandage(wound) : null;
  still.scene.add(f.root);
  // The model is already scaled in world space. Do not multiply its bounds by a second
  // reference scale: that pushed compact portraits much too far from the camera.
  // fit the body's own height and width (not a sphere round it, which left a wide empty ring in every small picture)
  {
    const box = f.previewBounds(), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    // Portrait framing uses anatomical height, not long weapons or shields.
    const maul = kind === 'hammerer' || kind === 'armorBreaker';
    if (frame === 'head') c.y = box.max.y - size.y * .23;
    else if (maul) c.y += size.y * .16;
    const half = size.y * (frame === 'head' ? .29 : kind === 'pirateBoatswain' ? .83 : maul ? .78 : .66); // leave room for the raised anchor, and the hammers' heads
    const dist = half / Math.tan(THREE.MathUtils.degToRad(still.cam.fov) / 2) + Math.max(size.x, size.z) * .18;
    still.cam.aspect = 1;
    still.cam.position.set(c.x, c.y, c.z + dist);
    still.cam.near = Math.max(0.01, dist - size.length()); still.cam.far = dist + size.length() * 2;
    still.cam.lookAt(c); still.cam.updateProjectionMatrix();
  }
  still.r.render(still.scene, still.cam);
  let spot: { x: number; y: number } | null = null;
  if (cloth) { f.root.updateMatrixWorld(true); const p = cloth.getWorldPosition(new THREE.Vector3()).project(still.cam); spot = { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  still.scene.remove(f.root);
  f.dispose();
  const url = still.r.domElement.toDataURL();
  stills.set(id, url);
  if (spot) woundSpot.set(url, spot);
  return url;
}
const BIT = new THREE.BoxGeometry(1, 1, 1);
const SHARD_MATS = new Map<string, THREE.MeshLambertMaterial>(), SHARD_MAX = 64;
const DUST_GEO = new THREE.IcosahedronGeometry(0.12, 1);
const FLAME_GEO = new THREE.ConeGeometry(0.22, 0.85, 6).translate(0, 0.3, 0);
const ORANGE = '#ff8a1e'; // a danger mark the colour-blind can tell (not red on green)
const BIT_MATS = new Map<string, THREE.Material>();



/** 전장 미리보기 (0.241.0): the camera's opening heading for a field, as show() sets it (else the one it already has). */
/** Who is coming, as the countdown names them: the training's looters are no realm's host. */
const foeName = (b: Battle) => (b.island.escape ? '약탈병' : REALMS[b.realm].foe);
export function openingYaw(b: Battle, held: number) {
  if (b.island.coastAssault || b.island.escape) return Math.PI / 4; // 훈련: always the same first look, the army in front and the gate behind, whatever way an earlier fight left the camera
  const d = b.clash?.dir ?? b.island.axis;
  return d ? Math.atan2(-(d.x + d.z), d.x - d.z) : held;
}
/** 전장 미리보기: which kinds of step between levels the field has (a cliff, a slope), as the map draws them. */
export function fieldSteps(isl: Island) {
  let cliff = false, slope = false;
  const ground = (t: Tile) => (t.watch ? t.watchBase ?? t.h : t.h);
  for (const t of isl.tiles.values()) for (let i = 0; i < 3; i++) {
    const o = isl.tiles.get(key({ q: t.q + DIRS[i].q, r: t.r + DIRS[i].r }));
    if (!o || ground(o) === ground(t)) continue;
    if (linked(t, o) && !t.ladder && !o.ladder) slope = true; else cliff = true;
  }
  return { cliff, slope };
}
/** 전장 미리보기 colours, shared with the legend under the map. */
export const FIELD_KEY = {
  ally: '#4da3ff', foe: '#ff7a2a', camp: '#ffd45a', cliff: '#1c1712', slope: 'rgba(255,246,214,.85)', wall: '#9a9488', tower: '#a8743e', stream: '#3f86b8', bridge: '#8a5a2e',
  hut: '#d8b27a', tree: '#2f5a2a', rock: '#8c877d', house: '#5b4636', mud: '#5b583c', road: '#a38c62', water: '#2f6488', massif: '#6f6a62',
} as const;
/** 전장 미리보기: the whole field from straight above, turned as the battle's camera will first look at it: its levels (lighter is
 *  higher, a hard dark edge a cliff, an arrow a slope), mud, what no one crosses, the low walls, watchtowers, streams and bridges,
 *  where the foe comes on and where the army starts: what the fight turns on, and nothing for show. */
/** 전장 미리보기 그림 (0.246.3): a hand-drawn war map's pieces, the terrain patterns and the marks. Loaded once; a map drawn
 *  before they are in is drawn again as soon as they are. */
const FIELD_ART = `${import.meta.env.BASE_URL}assets/fieldmap/`;
export const FIELD_ICONS = ['ally_start', 'enemy_spawn', 'enemy_camp', 'shrine', 'tower', 'wall', 'house', 'bridge', 'cliff', 'compass', 'gravestone', 'cart', 'battery', 'pirate_ship'] as const;
const FIELD_TEX = ['grass', 'rock', 'water', 'mud', 'sand', 'snow', 'parchment'] as const;
export const fieldIcon = (n: (typeof FIELD_ICONS)[number]) => `${FIELD_ART}icon_${n}.png`;
export const fieldTex = (n: (typeof FIELD_TEX)[number]) => `${FIELD_ART}${n === 'parchment' ? 'parchment' : `tex_${n}`}.webp`;
const fieldImgs = new Map<string, HTMLImageElement>();
let fieldWait: Promise<void> | null = null;
function fieldArt() {
  fieldWait ??= Promise.all([...FIELD_ICONS.map(fieldIcon), ...FIELD_TEX.map(fieldTex)].map((src) => new Promise<void>((done) => {
    const im = new Image(); im.onload = im.onerror = () => done(); im.src = src; fieldImgs.set(src, im);
  }))).then(() => undefined);
  return fieldWait;
}
const ready = (src: string) => { const im = fieldImgs.get(src); return im && im.complete && im.naturalWidth ? im : null; };
export function drawFieldMap(cv: HTMLCanvasElement, b: Battle, yaw: number, size: number) {
  const all = [...FIELD_ICONS.map(fieldIcon), ...FIELD_TEX.map(fieldTex)];
  if (!all.every((s) => ready(s))) { void fieldArt().then(() => { if (cv.isConnected || !cv.width) paintFieldMap(cv, b, yaw, size); }); }
  paintFieldMap(cv, b, yaw, size);
}
function paintFieldMap(cv: HTMLCanvasElement, b: Battle, yaw: number, size: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), isl = b.island, K = FIELD_KEY;
  cv.width = cv.height = Math.round(size * dpr); cv.style.width = cv.style.height = `${size}px`;
  const c = cv.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tiles = [...isl.tiles.values()], pts = tiles.map((t) => toWorld(t));
  const keyOf = (k: string) => { const [q, r] = k.split(',').map(Number); return toWorld({ q, r }); };
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cz = pts.reduce((a, p) => a + p.z, 0) / pts.length;
  const R = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.z - cz))) + TILE * 1.2, s = (size / 2 - 10) / R;
  const hexR = (2 * TILE / Math.sqrt(3)) * s;
  const cold = b.realm === 'north' || b.realm === 'white', south = b.realm === 'south';
  // a pattern, its tile scaled to about three hexes across and fixed to the paper (not the hex), so neighbours run on unbroken
  const pat = (n: (typeof FIELD_TEX)[number], across = hexR * 8) => {
    const im = ready(fieldTex(n)); if (!im) return null;
    const p = c.createPattern(im, 'repeat'); if (!p) return null;
    const k = across / im.naturalWidth; p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0])); return p;
  };
  const plain = { grass: '#a4b278', rock: '#a29a8c', water: '#8fb8bc', mud: '#8f8a62', sand: '#dcc596', snow: '#e9edee', parchment: '#e6d6b4' } as const;
  // 0.246.3: a calm flat wash first, the hand-drawn pattern only faintly over it (at full strength it was hard on the eyes)
  const faint = { grass: 0.32, rock: 0.4, water: 0.35, mud: 0.4, sand: 0.3, snow: 0.45, parchment: 1 } as const;
  const fill = (n: (typeof FIELD_TEX)[number]) => plain[n];
  const wash = (n: (typeof FIELD_TEX)[number]) => { c.fillStyle = plain[n]; c.fill(); const p = pat(n); if (p) { c.globalAlpha = faint[n]; c.fillStyle = p; c.fill(); c.globalAlpha = 1; } };
  // the paper, and the sea round an island
  c.fillStyle = pat('parchment', size) ?? plain.parchment; c.fillRect(0, 0, size, size);
  if (!isl.continental) { c.fillStyle = plain.water; c.globalAlpha = 0.6; c.fillRect(0, 0, size, size); c.globalAlpha = 1; }
  c.save(); c.translate(size / 2, size / 2); c.rotate(yaw);
  const at = (x: number, z: number) => [(x - cx) * s, (z - cz) * s] as const;
  const hexPath = (x: number, z: number, k = 1.03) => { const [px, py] = at(x, z); c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(px + hexR * k * Math.cos(a), py + hexR * k * Math.sin(a)); } c.closePath(); };
  const icon = (n: (typeof FIELD_ICONS)[number], x: number, y: number, w: number) => { // upright on the screen, whatever way the map is turned
    const im = ready(fieldIcon(n)); if (!im) return false;
    c.save(); c.translate(x, y); c.rotate(-yaw); c.shadowColor = 'rgba(40,24,8,.45)'; c.shadowBlur = w * 0.08; c.shadowOffsetY = w * 0.04;
    c.drawImage(im, -w / 2, -w / 2, w, w); c.restore(); return true;
  };
  for (const k of isl.water ?? []) { const p = keyOf(k); hexPath(p.x, p.z); wash('water'); }
  for (const k of isl.massif ?? []) { const p = keyOf(k); hexPath(p.x, p.z); wash('rock'); }
  const ground = (t: Tile) => (t.watch ? t.watchBase ?? t.h : t.h);
  const land = south ? 'sand' : cold ? 'snow' : 'grass';
  for (const t of tiles) {
    const p = toWorld(t); hexPath(p.x, p.z);
    const built = t.wall && !t.low;
    wash(t.stream ? 'water' : built && (t.rampart || t.tower) ? 'rock' : t.mud ? 'mud' : land);
    // the levels: each one up a wash lighter, the lowest a shade darker (the legend: lighter is higher)
    const lv = Math.max(0, Math.min(3, ground(t)));
    c.fillStyle = lv ? `rgba(255,248,226,${(0.13 * lv).toFixed(2)})` : 'rgba(40,30,10,.12)'; c.fill();
    if (built && !(t.rampart || t.tower)) { c.fillStyle = t.gate ? 'rgba(120,70,30,.45)' : 'rgba(70,52,36,.32)'; c.fill(); }
  }
  // the edges between levels: a cliff an ink line hatched toward the drop, a slope an ink dash
  c.lineCap = 'round';
  for (const t of tiles) for (let i = 0; i < 3; i++) {
    const d = DIRS[i], o = isl.tiles.get(key({ q: t.q + d.q, r: t.r + d.r }));
    if (!o || ground(o) === ground(t)) continue;
    const slope = linked(t, o) && !t.ladder && !o.ladder;
    const a = toWorld(t), bb = toWorld(o), mx = (a.x + bb.x) / 2, mz = (a.z + bb.z) / 2, ux = (bb.x - a.x) / (2 * TILE), uz = (bb.z - a.z) / (2 * TILE), half = TILE / Math.sqrt(3) * 1.02;
    const [x1, y1] = at(mx - uz * half, mz + ux * half), [x2, y2] = at(mx + uz * half, mz - ux * half);
    if (slope) {
      c.setLineDash([Math.max(2, hexR * 0.2), Math.max(2, hexR * 0.16)]); c.strokeStyle = 'rgba(48,32,16,.7)'; c.lineWidth = Math.max(1.2, hexR * 0.09);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); continue;
    }
    c.setLineDash([]); c.strokeStyle = '#2a1c10'; c.lineWidth = Math.max(1.8, hexR * 0.16);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    // the hachures: short strokes off the edge, down onto the lower side
    const down = ground(o) < ground(t) ? 1 : -1, [ox, oy] = at(mx + ux * TILE * 0.32 * down, mz + uz * TILE * 0.32 * down), [ex, ey] = at(mx, mz);
    const hx = ox - ex, hy = oy - ey;
    c.lineWidth = Math.max(1, hexR * 0.07); c.strokeStyle = 'rgba(42,28,16,.75)';
    c.beginPath();
    for (let k = 1; k < 6; k++) { const f = k / 6, sx = x1 + (x2 - x1) * f, sy = y1 + (y2 - y1) * f, l = k % 2 ? 1 : 0.6; c.moveTo(sx, sy); c.lineTo(sx + hx * l, sy + hy * l); }
    c.stroke();
  }
  c.setLineDash([]);
  // the low stone walls: a run of stones from hex to hex, outlined in ink
  const wallRuns: [number, number, number, number][] = [];
  for (const t of tiles) if (t.low) {
    const p = toWorld(t), [x, y] = at(p.x, p.z), runs = DIRS.map((d) => isl.tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))).filter((o) => o?.low);
    wallRuns.push([x, y, x + 0.01, y]);
    for (const o of runs) { const q = toWorld(o!), [x2, y2] = at(q.x, q.z); wallRuns.push([x, y, (x + x2) / 2, (y + y2) / 2]); }
  }
  for (const [w, col] of [[Math.max(4, hexR * 0.56), '#2a1c10'], [Math.max(2.5, hexR * 0.4), '#b9ad97']] as const) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, bq, x2, y2] of wallRuns) { c.moveTo(a, bq); c.lineTo(x2, y2); } c.stroke();
  }
  c.strokeStyle = 'rgba(60,44,28,.6)'; c.lineWidth = Math.max(1, hexR * 0.06); c.setLineDash([Math.max(1.5, hexR * 0.05), Math.max(2.5, hexR * 0.16)]);
  c.beginPath(); for (const [a, bq, x2, y2] of wallRuns) { c.moveTo(a, bq); c.lineTo(x2, y2); } c.stroke(); c.setLineDash([]);
  // the slopes: an ink arrow up each ramp, so a way up a hill shows where a cliff would stop
  for (const t of tiles) if (t.ramp >= 0 && !t.ladder) {
    const p = toWorld(t), d = toWorld(DIRS[t.ramp]), ux = d.x / (2 * TILE), uz = d.z / (2 * TILE), L = TILE * 0.5, W = TILE * 0.32;
    const [ax, ay] = at(p.x - ux * L, p.z - uz * L), [bx, by] = at(p.x + ux * L, p.z + uz * L), [lx, ly] = at(p.x + ux * L * 0.1 - uz * W, p.z + uz * L * 0.1 + ux * W), [rx, ry] = at(p.x + ux * L * 0.1 + uz * W, p.z + uz * L * 0.1 - ux * W);
    c.strokeStyle = 'rgba(42,28,16,.8)'; c.lineWidth = Math.max(1.4, hexR * 0.11);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.moveTo(lx, ly); c.lineTo(bx, by); c.lineTo(rx, ry); c.stroke();
  }
  // the marks: drawn upright, a little larger than a hex
  const big = Math.max(hexR * 2.6, size * 0.065), mid = Math.max(hexR * 2.1, size * 0.05);
  // buildings: a cottage on one hex of each block, so a street reads as houses and not as a heap of them
  const housed = new Set<Tile>();
  for (const t of tiles) if (t.wall && !t.low && !t.rampart && !t.tower && !t.gate && !housed.has(t)) {
    const p = toWorld(t), [x, y] = at(p.x, p.z);
    icon('house', x, y, mid);
    for (const d of DIRS) { const o = isl.tiles.get(key({ q: t.q + d.q, r: t.r + d.r })); if (o) housed.add(o); }
  }
  for (const t of tiles) if (t.bridge) { const p = toWorld(t), [x, y] = at(p.x, p.z); icon('bridge', x, y, mid); }
  for (const t of tiles) if (t.watch) { const p = toWorld(t), [x, y] = at(p.x, p.z); icon('tower', x, y, big); }
  if (b.shrine) { const [x, y] = at(b.shrine.x, b.shrine.z); icon('shrine', x, y, big * 1.15); }
  // 세력 고유 전투: what the fight turns on
  const sig = b.sig;
  if (sig) {
    for (const st of sig.stones ?? []) { const [x, y] = at(st.x, st.z); icon('gravestone', x, y, mid); }
    for (const ct of sig.carts ?? []) { const [x, y] = at(ct.x, ct.z); icon('cart', x, y, mid); }
    if (sig.ship) { const [x, y] = at(sig.ship.x, sig.ship.z); icon('pirate_ship', x, y, big * 1.2); }
    if (sig.battery) { const [x, y] = at(sig.battery.x, sig.battery.z); c.strokeStyle = 'rgba(214,170,60,.95)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, big * 0.55, 0, Math.PI * 2); c.stroke(); icon('battery', x, y, big); }
  }
  const labels: (() => void)[] = []; // the words go on last, over everything
  const label = (x: number, y: number, text: string, col: string, up = hexR * 1.25) => labels.push(() => {
    c.save(); c.translate(x, y); c.rotate(-yaw);
    c.font = `800 ${Math.max(12, Math.round(size / 52))}px 'Noto Sans KR', 'Malgun Gothic', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(30,18,8,.9)'; c.strokeText(text, 0, -up); c.fillStyle = col; c.fillText(text, 0, -up);
    c.restore();
  });
  // where the foe comes on: every spot a wave rises at, an orange ring and the foe's banner
  const spots = new Set<number>();
  if (b.mode === 'breach' && b.flag) spots.add(isl.graves.indexOf(b.flag.tile as Tile)); // 진지 돌파: the whole host stands in its fort from the start; nothing rises anywhere else
  else for (let w = 0; w < b.waves.length; w++) if (!silentWave(b, w)) for (const i of wavePoints(b, w)) spots.add(i);
  for (const i of spots) {
    const g = isl.graves[i]; if (!g) continue;
    const p = toWorld(g), [x, y] = at(p.x, p.z);
    c.strokeStyle = 'rgba(30,18,8,.7)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, big * 0.52, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = K.foe; c.lineWidth = 3; c.beginPath(); c.arc(x, y, big * 0.52, 0, Math.PI * 2); c.stroke();
    if (!icon(b.mode === 'breach' ? 'enemy_camp' : 'enemy_spawn', x, y, big)) { c.fillStyle = K.foe; c.beginPath(); c.arc(x, y, hexR * 0.5, 0, Math.PI * 2); c.fill(); }
    label(x, y, b.mode === 'breach' ? '적 진지' : '적 출현', K.foe, big * 0.5);
  }
  // the army's start
  { const p = toWorld(isl.camp), [x, y] = at(p.x, p.z), r = hexR * 0.8;
    if (!icon('ally_start', x, y, big)) { c.fillStyle = K.camp; c.strokeStyle = '#000'; c.lineWidth = 2; c.save(); c.translate(x, y); c.rotate(-yaw); c.fillRect(-r, -r, 2 * r, 2 * r); c.strokeRect(-r, -r, 2 * r, 2 * r); c.restore(); }
    label(x, y, '아군 시작', '#9fd0ff', big * 0.5); }
  for (const f of labels) f();
  c.restore();
  // the compass, turned with the map: its north where the world's north lies on this view
  const cim = ready(fieldIcon('compass'));
  if (cim) { const w = Math.max(48, size * 0.11), x = size - w * 0.62 - 6, y = w * 0.62 + 6; c.save(); c.translate(x, y); c.rotate(yaw); c.globalAlpha = 0.85; c.drawImage(cim, -w / 2, -w / 2, w, w); c.restore(); }
  // a soft darkening at the paper's edge, under the frame the dialog puts round it
  const g = c.createRadialGradient(size / 2, size / 2, size * 0.36, size / 2, size / 2, size * 0.72);
  g.addColorStop(0, 'rgba(60,36,12,0)'); g.addColorStop(1, 'rgba(60,36,12,.35)'); c.fillStyle = g; c.fillRect(0, 0, size, size);
}
