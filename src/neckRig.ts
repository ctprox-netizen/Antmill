import * as THREE from 'three';

/** Pilot: a closed, deformable collar/neck connecting a rigid helmet to its torso.
 * The original GLB remains untouched. Two bones are driven by the existing body and head animation,
 * with the low rings fixed to the torso and high rings fixed to the head.
 */
export function makeNeckRig(body: THREE.Object3D, headAt: THREE.Vector3, headGeo: THREE.BufferGeometry,
  radiusHint: number | undefined, color: THREE.Color | string) {
  headGeo.computeBoundingBox();
  const box = headGeo.boundingBox!;
  const dimensions = box.getSize(new THREE.Vector3());
  const h = dimensions.y;
  const width = Math.min(dimensions.x, dimensions.z);
  // The conscript's cut is irregular (the helmet extends below the pivot). Overlap both solids;
  // never size the entire bridge from just the narrowest point of that cut.
  const radius = Math.min(width * 0.30, Math.max(width * 0.21, (radiusHint ?? 0) * 1.20));
  const low = box.min.y - h * 0.12;
  const high = box.min.y + h * 0.59;
  const positions: number[] = [], joints: number[] = [], weights: number[] = [], indices: number[] = [];
  const segments = 16, rings = 10;
  const vertex = (x: number, y: number, z: number, weight: number) => {
    positions.push(headAt.x+x, headAt.y+y, headAt.z+z);
    joints.push(0, 1, 0, 0);
    weights.push(1-weight, weight, 0, 0);
  };
  for (let j=0; j<=rings; j++) {
    const t = j/rings;
    const v = Math.max(0, Math.min(1, (t-0.18)/0.58));
    const blend = v*v*(3-2*v);
    const taper = 0.84 + 0.16*Math.sin(Math.PI*t);
    for (let i=0; i<segments; i++) {
      const a = i/segments*Math.PI*2;
      vertex(Math.cos(a)*radius*taper, low+(high-low)*t, Math.sin(a)*radius*taper, blend);
    }
  }
  for (let j=0; j<rings; j++) for (let i=0; i<segments; i++) {
    const a=j*segments+i, b=j*segments+(i+1)%segments, c=a+segments, d=b+segments;
    indices.push(a,c,b,b,c,d);
  }
  const bottom=(rings+1)*segments, top=bottom+1;
  vertex(0, low, 0, 0); vertex(0, high, 0, 1);
  for(let i=0;i<segments;i++){
    const next=(i+1)%segments, a=rings*segments+i, b=rings*segments+next;
    indices.push(bottom,i,next,top,b,a);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geo.setIndex(indices); geo.computeVertexNormals();
  const rootBone=new THREE.Bone(); rootBone.name='conscript-torso';
  const head=new THREE.Bone(); head.name='conscript-head'; head.position.copy(headAt);
  rootBone.add(head); body.add(rootBone);
  const mesh=new THREE.SkinnedMesh(geo,new THREE.MeshLambertMaterial({color, side:THREE.DoubleSide}));
  mesh.name='conscript-neck-rig'; mesh.frustumCulled=false;
  body.add(mesh); body.updateWorldMatrix(true,true);
  mesh.bind(new THREE.Skeleton([rootBone,head])); mesh.normalizeSkinWeights();
  return { head, mesh, dispose: () => { mesh.skeleton.dispose(); geo.dispose(); mesh.material.dispose(); } };
}
