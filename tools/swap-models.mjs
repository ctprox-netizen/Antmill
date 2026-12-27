// 블렌더로 다시 만든 조각을 기존 모델 파일에 이름 그대로 끼워 넣는다(이름이 같은 노드의 메시를 바꾸고 위치·회전·크기는 초기화,
// 새 이름은 덧붙임, 나머지 노드는 그대로). 새 조각은 모두 팔레트 그림 하나를 같이 쓴다. 끝으로 쓰지 않는 자료를 지우고 meshopt로 줄인다.
// 사용: node tools/swap-models.mjs <기존.glb> <새.glb> [출력.glb (기본: 기존 파일에 덮어씀)]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, meshopt, dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [oldPath, newPath, outPath = oldPath] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(oldPath), src = await io.read(newPath);
await doc.transform(dequantize()); await src.transform(dequantize());
const root = doc.getRoot(), buf = root.listBuffers()[0] ?? doc.createBuffer();
const srcTex = src.getRoot().listTextures()[0];
const tex = doc.createTexture('kitPalette').setImage(srcTex.getImage()).setMimeType(srcTex.getMimeType());
const mat = doc.createMaterial('kit').setBaseColorTexture(tex).setRoughnessFactor(0.9).setMetallicFactor(0);
mat.getBaseColorTextureInfo().setMagFilter(9728).setMinFilter(9728); // nearest: the swatches stay flat
const copy = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buf);
const swapped = [], added = [];
for (const n of src.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue;
  const name = n.getName(), p = m.listPrimitives()[0];
  const prim = doc.createPrimitive().setMaterial(mat).setIndices(copy(p.getIndices()))
    .setAttribute('POSITION', copy(p.getAttribute('POSITION'))).setAttribute('TEXCOORD_0', copy(p.getAttribute('TEXCOORD_0')));
  const mesh = doc.createMesh(name).addPrimitive(prim);
  const old = root.listNodes().find((o) => o.getName() === name && o.getMesh()) ?? root.listNodes().find((o) => o.getName() === name);
  if (old) {
    // a node that held its mesh one level down keeps that child: put the new mesh there
    const holder = old.getMesh() ? old : old.listChildren().find((c) => c.getMesh()) ?? old;
    for (const o of [old, holder]) o.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    holder.setMesh(mesh); swapped.push(name);
  } else { root.listScenes()[0].addChild(doc.createNode(name).setMesh(mesh)); added.push(name); }
}
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(outPath, doc);
console.log(`swapped ${swapped.length}: ${swapped.join(' ')}${added.length ? `\nadded ${added.length}: ${added.join(' ')}` : ''}`);
