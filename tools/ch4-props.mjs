// 4장 장식 모델: Tripo glb들을 public/models/ch4.glb 하나로 묶는다.
// 시트(여러 물건이 한 메시)는 연결 성분으로 나누고, 바닥면(xz)이 겹치는 조각과 작은 떨어진 조각은 가까운 물건에 붙인다.
// 물건마다 바닥 가운데를 원점에 두고(y 최저 = 0), 면 수를 줄이고, 텍스처는 출처마다 1K JPEG 하나를 같이 쓴다.
// 사용: node tools/ch4-props.mjs <원본 폴더>   (폴더 안에 아래 SOURCES의 파일 이름으로)
//       node tools/ch4-props.mjs <원본 폴더> --list   (시트를 나눈 결과만 출력)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weldPrimitive, simplifyPrimitive, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import path from 'node:path';

// file: 원본, names: 시트면 물건 이름(나눈 조각을 아래 정렬 순서로 늘어놓은 차례; --list와 렌더로 확인한 것), tris: 물건 하나의 목표 면 수
const SOURCES_ALL = [
  { file: 's1.glb', tris: 3000, names: ['crates', 'barrels', 'brazier', 'dummy', 'trough', 'spearRack'] },
  { file: 's4.glb', tris: 3500, names: ['brokenCart', 'brokenLadder', 'mantlet', 'catapultWreck', 'ballista', 'fascines'] },
  { file: 's2.glb', tris: 2500, join: 0.6, names: ['oars', 'rock', 'hedgehog', 'boulder', 'beacon', 'breastwork', 'netRack'] },
  { file: 's3.glb', tris: 3000, names: ['signpost', 'fallenTree', 'bridge'] },
  { file: 'g3.glb', tris: 6000, name: 'crownTent' },
  { file: 'g6.glb', tris: 7000, name: 'commandTent' },
  { file: 'g9.glb', tris: 6000, name: 'stable' },
  { file: 'g7.glb', tris: 4000, name: 'crownBanner' },
  { file: 'g1.glb', tris: 9000, name: 'siegeTower' },
  { file: 'g2.glb', tris: 8000, name: 'shipwreck' },
  { file: 'g5.glb', tris: 6000, name: 'watchtower' },
  { file: 'g4.glb', tris: 8000, name: 'burntFarm' },
  { file: 'g10.glb', tris: 6000, name: 'landingBoat' }, // 노 없는 상륙선 (노걸이는 코드로)
];
// 4장 왕도 (SET=city → public/models/city.glb)
const SOURCES_CITY = [
  { file: 'c1.glb', tris: 14000, name: 'palace' },
  { file: 'c2.glb', tris: 3000, names: ['stallFallen', 'handCart', 'sacks', 'brokenWall', 'burntHeap', 'noticeBoard'] },
  { file: 'c3.glb', tris: 5000, names: ['burntHouse', 'rowHouse', 'townHouse', 'shopHouse', 'cornerHouse', 'ruinHouse'] },
  { file: 'c4.glb', tris: 3500, names: ['rubble', 'stall', 'well', 'cartTipped', 'crateHeap', 'innerGate', 'fountain'] },
  { file: 'c5.glb', tris: 3500, names: ['bannerRed', 'bannerBlue', 'prison', 'scaffold', 'lantern', 'fallenStatue'] },
];
// 4장 왕궁 결전 (SET=throne → public/models/throne.glb)
const SOURCES_THRONE = [
  { file: 'c1.glb', tris: 4000, names: ['brokenThrone', 'balustrade', 'fallenChandelier', 'wallBallista', 'altar', 'brokenPillar'] },
  { file: 'c2.glb', tris: 4000, names: ['pillar', 'throne', 'brazier', 'greatDoors', 'chandelier', 'tapestry'] },
];
// 4장 공성전·진영 (SET=siege → public/models/siege.glb)
const SOURCES_SIEGE = [ // (deslab: the flat base Tripo stood each on, cut away)
  { file: 'a.glb', tris: 5000, deslab: true, names: ['ridgeTent', 'bellTent', 'palisade', 'palisadeCorner', 'campfire', 'supplies'] },
  { file: 'b.glb', tris: 5000, deslab: true, cuts: { ramLog: 0.16, doorSmashed: 0.21 }, names: ['ramShed', 'gatehouse', 'ramLog', 'doorLeaf', 'doorSmashed', 'wheel'] },
  { file: 'c.glb', tris: 2500, deslab: true, cuts: { siegeLadder: 0.2, stairBlock: 0.135 }, names: ['wallStraight', 'siegeLadder', 'streetBarricade', 'wallTower', 'wallCorner', 'stairBlock'] },
  { file: 'd.glb', tris: 6000, deslab: true, names: ['stairWing', 'portal', 'hallWall', 'facadeWing', 'courtWall', 'throneAlcove'] },
  { file: 'e.glb', tris: 2500, deslab: true, names: ['kGate', 'kBastion', 'kWall', 'kFooting', 'kDoors', 'kTurret'] },
  { file: 'f.glb', tris: 3000, deslab: true, names: ['hDoorway', 'hDais', 'hPillar', 'hWall', 'hCorner', 'hDoors'] },
  { file: 'g.glb', tris: 3000, deslab: true, names: ['wEnd', 'wGate', 'wWall'] },
];
if (process.env.SET === 'siege') SOURCES_ALL.splice(0, SOURCES_ALL.length, ...SOURCES_SIEGE);
const CITY = process.env.SET === 'city', THRONE_SET = process.env.SET === 'throne';
if (CITY) SOURCES_ALL.splice(0, SOURCES_ALL.length, ...SOURCES_CITY);
if (THRONE_SET) SOURCES_ALL.splice(0, SOURCES_ALL.length, ...SOURCES_THRONE);
const SOURCES = process.env.ONLY ? SOURCES_ALL.filter((x) => process.env.ONLY.split(',').includes(x.file)) : SOURCES_ALL;

const [dir, flag] = process.argv.slice(2);
if (!dir) { console.error('원본 폴더를 주세요'); process.exit(1); }
const list = flag === '--list';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

/** Split a mesh's triangles into separate objects: connected pieces (welded by position), then pieces whose ground
 *  rectangles overlap joined, then small loose pieces given to the nearest big one. */
let JOIN = 0.25;
function split(pos, idx, count) {
  const nv = pos.length / 3, canon = new Int32Array(nv), seen = new Map();
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); }
  const q = Math.max(hi[0] - lo[0], hi[2] - lo[2]) * 1e-5;
  for (let i = 0; i < nv; i++) {
    const k = `${Math.round(pos[i * 3] / q)},${Math.round(pos[i * 3 + 1] / q)},${Math.round(pos[i * 3 + 2] / q)}`;
    const c = seen.get(k); if (c === undefined) { seen.set(k, i); canon[i] = i; } else canon[i] = c;
  }
  const par = new Int32Array(nv).map((_, i) => i);
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const nt = idx.length / 3;
  for (let t = 0; t < nt; t++) { const a = find(canon[idx[t * 3]]); for (let k = 1; k < 3; k++) { const b = find(canon[idx[t * 3 + k]]); if (a !== b) par[b] = a; } }
  const groups = new Map();
  for (let t = 0; t < nt; t++) {
    const r = find(canon[idx[t * 3]]);
    let g = groups.get(r); if (!g) groups.set(r, (g = { tris: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }));
    g.tris.push(t);
    for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; for (let a = 0; a < 3; a++) { g.lo[a] = Math.min(g.lo[a], pos[v * 3 + a]); g.hi[a] = Math.max(g.hi[a], pos[v * 3 + a]); } }
  }
  let gs = [...groups.values()];
  for (const g of gs) {
    const xs = [], zs = [];
    for (const t of g.tris) for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; xs.push(pos[v * 3]); zs.push(pos[v * 3 + 2]); }
    xs.sort((a, b) => a - b); zs.sort((a, b) => a - b);
    const at = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
    g.rlo = [at(xs, 0.03), 0, at(zs, 0.03)]; g.rhi = [at(xs, 0.97), 0, at(zs, 0.97)];
  }
  // joined only when one piece's ground rectangle lies a quarter or more inside the other's: a rope in a barrel pile, not two neighbours
  const area = (g) => Math.max(1e-12, (g.rhi[0] - g.rlo[0]) * (g.rhi[2] - g.rlo[2]));
  const overlap = (a, b) => {
    const w = Math.min(a.rhi[0], b.rhi[0]) - Math.max(a.rlo[0], b.rlo[0]), d = Math.min(a.rhi[2], b.rhi[2]) - Math.max(a.rlo[2], b.rlo[2]);
    const h = Math.min(a.hi[1], b.hi[1]) - Math.max(a.lo[1], b.lo[1]); // and at the same height: a plank lying in a heap, not one hanging over a wall
    return w > 0 && d > 0 && h > 0 && (w * d) / Math.min(area(a), area(b)) > JOIN;
  };
  const join = (a, b) => { a.tris.push(...b.tris); for (let k = 0; k < 3; k++) { a.lo[k] = Math.min(a.lo[k], b.lo[k]); a.hi[k] = Math.max(a.hi[k], b.hi[k]); a.rlo[k] = Math.min(a.rlo[k], b.rlo[k]); a.rhi[k] = Math.max(a.rhi[k], b.rhi[k]); } };
  if (process.env.DBG) for (const g of [...gs].sort((a, b) => b.tris.length - a.tris.length).slice(0, 14)) console.log('   comp', g.tris.length, 'y', g.lo[1].toFixed(3), g.hi[1].toFixed(3), 'x', g.rlo[0].toFixed(3), g.rhi[0].toFixed(3), 'z', g.rlo[2].toFixed(3), g.rhi[2].toFixed(3), 'full x', g.lo[0].toFixed(3), g.hi[0].toFixed(3), 'z', g.lo[2].toFixed(3), g.hi[2].toFixed(3));
  for (let changed = true; changed;) {
    changed = false;
    gs.sort((a, b) => b.tris.length - a.tris.length);
    for (let i = 0; i < gs.length && !changed; i++) for (let j = i + 1; j < gs.length; j++) if (overlap(gs[i], gs[j])) { join(gs[i], gs[j]); gs.splice(j, 1); changed = true; break; }
  }
  // the biggest `count` pieces are the objects; everything else goes to whichever is nearest on the ground
  gs.sort((a, b) => b.tris.length - a.tris.length);
  const main = gs.slice(0, count), rest = gs.slice(count);
  const mid = (g) => [(g.lo[0] + g.hi[0]) / 2, (g.lo[2] + g.hi[2]) / 2];
  const gap = (a, b) => Math.hypot(Math.max(0, a.lo[0] - b.hi[0], b.lo[0] - a.hi[0]), Math.max(0, a.lo[2] - b.hi[2], b.lo[2] - a.hi[2]));
  let dropped = 0;
  for (const r of rest) { const m = main.reduce((best, m) => (gap(r, m) < gap(r, best) ? m : best), main[0]); if (gap(r, m) < 0.01) join(m, r); else dropped++; }
  // order: front row first (bigger z is nearer the camera Tripo used? rows by z), within a row by x
  const rowH = (hi[2] - lo[2]) / 4;
  main.sort((a, b) => Math.round(mid(a)[1] / rowH) - Math.round(mid(b)[1] / rowH) || mid(a)[0] - mid(b)[0]);
  return { groups: main, lo, hi, loose: rest.length - dropped, dropped };
}

const out = io.createDocument ? null : null;
const { Document } = await import('@gltf-transform/core');
const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene('ch4');
let report = [];

for (const src of SOURCES) {
  const inDoc = await io.read(path.join(dir, src.file));
  const prim = inDoc.getRoot().listMeshes()[0].listPrimitives()[0];
  const P = prim.getAttribute('POSITION').getArray(), UV = prim.getAttribute('TEXCOORD_0').getArray(), I = prim.getIndices().getArray();
  const names = src.names ?? [src.name];
  JOIN = src.join ?? 0.25;
  let all = [...Array(I.length / 3).keys()];
  if (src.trim) { const { y, x, z, any } = src.trim; const up = (k, t) => { const v = I[t * 3 + k]; return P[v * 3 + 1] > y && Math.abs(P[v * 3]) < x && Math.abs(P[v * 3 + 2]) > z; };
    all = all.filter((t) => !(any ? [0, 1, 2].some((k) => up(k, t)) : [0, 1, 2].every((k) => up(k, t)))); }
  const parts = src.names ? split(P, I, names.length) : { groups: [{ tris: all }], loose: 0 };
  if (list) {
    console.log(src.file, 'pieces', parts.groups.length, 'loose joined', parts.loose, 'dropped', parts.dropped); if (!src.names) continue;
    parts.groups.forEach((g, i) => console.log(' ', names[i], 'tris', g.tris.length, 'x', ((g.lo[0] + g.hi[0]) / 2).toFixed(3), 'z', ((g.lo[2] + g.hi[2]) / 2).toFixed(3), 'size', (g.hi[0] - g.lo[0]).toFixed(3), (g.hi[1] - g.lo[1]).toFixed(3), (g.hi[2] - g.lo[2]).toFixed(3)));
    continue;
  }
  // one texture per source, 1K JPEG
  const srcTex = inDoc.getRoot().listMaterials()[0].getBaseColorTexture();
  const jpg = await sharp(Buffer.from(srcTex.getImage())).resize(1024, 1024).jpeg({ quality: 82 }).toBuffer();
  const tex = doc.createTexture(src.file).setImage(new Uint8Array(jpg)).setMimeType('image/jpeg');
  const mat = doc.createMaterial(src.file).setBaseColorTexture(tex).setRoughnessFactor(1).setMetallicFactor(0);
  parts.groups.forEach((g, gi) => {
    if (src.deslab) { // the base: the flat level near the bottom most of the low vertices lie on; every triangle at or under it goes
      const ys = g.tris.flatMap((t) => [0, 1, 2].map((k) => P[I[t * 3 + k] * 3 + 1])), y0 = ys.reduce((a, b) => Math.min(a, b)), y1 = ys.reduce((a, b) => Math.max(a, b)), Hh = y1 - y0, bin = Hh * 0.004;
      const hist = new Map(); for (const y of ys) if (y < y0 + Hh * 0.18) { const k = Math.round((y - y0) / bin); hist.set(k, (hist.get(k) ?? 0) + 1); }
      let top = 0, best = 0; for (const [k, n] of hist) if (n > best || (n > best * 0.6 && k > top && k * bin < Hh * 0.12)) { best = Math.max(best, n); top = k; }
      const cut = src.cuts?.[names[gi]] !== undefined ? y0 + src.cuts[names[gi]] * Hh : y0 + (top + 1.5) * bin, before = g.tris.length;
      const kept = g.tris.filter((t) => [0, 1, 2].some((k) => P[I[t * 3 + k] * 3 + 1] > cut));
      if (kept.length > before * 0.5) g.tris = kept;
      if (process.env.DBG2) console.log('  hist', names[gi], [...hist].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => (k * bin / Hh).toFixed(3) + ':' + n).join(' '));
      if (process.env.DBG) console.log('  deslab', names[gi], 'cut', ((cut - y0) / Hh).toFixed(3), before, '->', g.tris.length);
    }
    const map = new Map(), pos = [], uv = [], ind = [];
    for (const t of g.tris) for (let k = 0; k < 3; k++) {
      const v = I[t * 3 + k]; let n = map.get(v);
      if (n === undefined) { n = map.size; map.set(v, n); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); uv.push(UV[v * 2], UV[v * 2 + 1]); }
      ind.push(n);
    }
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i + k]); hi[k] = Math.max(hi[k], pos[i + k]); }
    const c = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) pos[i + k] -= c[k];
    const p = doc.createPrimitive().setMaterial(mat)
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
      .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(ind)).setBuffer(buf));
    const before = ind.length / 3;
    weldPrimitive(p, { overwrite: false });
    if (before > src.tris) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: src.tris / before, error: 0.01, lockBorder: false });
    const after = p.getIndices().getCount() / 3;
    const name = names[gi];
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
    report.push(`${name}: ${before} -> ${Math.round(after)} tris, size ${(hi[0] - lo[0]).toFixed(3)} x ${(hi[1] - lo[1]).toFixed(3)} x ${(hi[2] - lo[2]).toFixed(3)}`);
  });
}
if (!list) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const outPath = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public', 'models', CITY ? 'city.glb' : THRONE_SET ? 'throne.glb' : process.env.SET === 'siege' ? 'siege.glb' : 'ch4.glb');
  await io.write(outPath, doc);
  console.log(report.join('\n'));
}
