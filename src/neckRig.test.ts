import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeNeckRig } from './neckRig.ts';

// Decode the actual compressed conscript head rather than using an invented geometry.
// The game loader normally does this; no image/WebGL API is needed for this CPU-only test.
async function actualHead() {
  const file=readFileSync(new URL('../public/models/units/conscript.glb',import.meta.url));
  const jsonLength=file.readUInt32LE(12);
  const gltf=JSON.parse(file.toString('utf8',20,20+jsonLength));
  const bin=file.subarray(28+jsonLength);
  const node=gltf.nodes.find((n:any)=>n.name==='head');
  const accessor=gltf.accessors[gltf.meshes[node.mesh].primitives[0].attributes.POSITION];
  const ext=gltf.bufferViews[accessor.bufferView].extensions.EXT_meshopt_compression;
  await MeshoptDecoder.ready;
  const decoded=new Uint8Array(ext.count*ext.byteStride);
  MeshoptDecoder.decodeGltfBuffer(decoded,ext.count,ext.byteStride,bin.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter??'NONE');
  const dv=new DataView(decoded.buffer);
  const pos:number[]=[];
  for(let i=0;i<accessor.count;i++)for(let k=0;k<3;k++){
    const raw=dv.getInt16(i*ext.byteStride+(accessor.byteOffset??0)+2*k,true);
    pos.push(Math.max(-1,raw/32767)*node.scale[k]+node.translation[k]-node.extras.pivot[k]);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  return {geom,pivot:new THREE.Vector3().fromArray(node.extras.pivot)};
}
test('conscript neck bridge is closed and reaches both original head and torso',async()=>{
  const {geom,pivot}=await actualHead();
  const body=new THREE.Group(), rig=makeNeckRig(body,pivot,geom,undefined,'#555555');
  const geo=rig.mesh.geometry, p=geo.getAttribute('position'), w=geo.getAttribute('skinWeight');
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox!.min.y < pivot.y-0.12);
  assert.ok(geo.boundingBox!.max.y > pivot.y+0.12);
  const edges=new Map<string,number>(), idx=geo.index!;
  for(let i=0;i<idx.count;i+=3){
    const a=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
    for(let j=0;j<3;j++){ const key=[a[j],a[(j+1)%3]].sort((x,y)=>x-y).join(':'); edges.set(key,(edges.get(key)??0)+1); }
  }
  assert.ok([...edges.values()].every(n=>n===2),'no boundary edges');
  for(let i=0;i<p.count;i++) assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
  assert.ok(Array.from({length:w.count},(_,i)=>w.getY(i)).some(x=>x>0&&x<1),'blended middle');
  rig.dispose(); geom.dispose();
});
test('neck rig keeps base fixed and head end attached during turning, tilting and torso movement',async()=>{
  const {geom,pivot}=await actualHead();
  const body=new THREE.Group(), rig=makeNeckRig(body,pivot,geom,undefined,'#555555');
  const p=rig.mesh.geometry.getAttribute('position'), weights=rig.mesh.geometry.getAttribute('skinWeight');
  const base=0, upper=p.count-3;
  assert.equal(weights.getY(base),0); assert.equal(weights.getY(upper),1);
  const point=(i:number)=>new THREE.Vector3().fromBufferAttribute(p,i);
  for(const yaw of [-1.1,-0.5,0,0.5,1.1])for(const pitch of [-0.5,0,0.5]){
    rig.head.rotation.set(pitch,yaw,0.25);
    body.position.set(1,2,3); body.rotation.y=0.6; body.scale.setScalar(0.68);
    body.updateMatrixWorld(true);
    const fixed=rig.mesh.applyBoneTransform(base,point(base));
    assert.ok(fixed.distanceTo(point(base))<1e-5);
    const rotated=point(upper).sub(pivot).applyQuaternion(rig.head.quaternion).add(pivot);
    assert.ok(rig.mesh.applyBoneTransform(upper,point(upper)).distanceTo(rotated)<1e-5);
    for(let i=0;i<p.count;i++){
      const t=rig.mesh.applyBoneTransform(i,point(i));
      assert.ok([t.x,t.y,t.z].every(Number.isFinite));
    }
  }
  rig.dispose(); geom.dispose();
});
