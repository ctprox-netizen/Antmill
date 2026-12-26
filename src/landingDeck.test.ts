import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {landingDeck,deckPath,DECK_PACE,BOAT_LEN} from './landingDeck.ts';

test('상륙선: all four deck walks stay below the rail, including the shared waypoint',async()=>{
  await MeshoptDecoder.ready;
  const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'meshopt.decoder':MeshoptDecoder}).read('public/models/ch4.glb');
  const boat=doc.getRoot().listNodes().find(n=>n.getName()==='landingBoat')!;
  const pos=boat.getMesh()!.listPrimitives()[0].getAttribute('POSITION')!;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos.getArray()!,3,pos.getNormalized()));
  const scene=new THREE.Group(), mesh=new THREE.Mesh(geo);
  mesh.name='landingBoat'; scene.add(mesh);
  const {seats,exit,at}=landingDeck({scene} as GLTF,4);
  assert.ok(Math.abs(exit.mid.y-(at(-1.8).deck+at(-1.4).deck)/2)<1e-6);
  for(const [i,seat] of seats.entries()){
    const path=deckPath(seat,exit,i%2?1:-1);
    assert.ok(path.length/DECK_PACE < 3);
    for(let j=0;j<=100;j++){
      const {p}=path.at(j/100);
      assert.ok(p.y>=0 && p.y<exit.rail, 'seat '+i+' height '+p.y);
    }
  }
});

test('상륙선: every oar row reads the rail where it really is (a slice short of the rail\'s top edge takes its neighbours\')',async()=>{
  await MeshoptDecoder.ready;
  const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'meshopt.decoder':MeshoptDecoder}).read('public/models/ch4.glb');
  const boat=doc.getRoot().listNodes().find(n=>n.getName()==='landingBoat')!;
  const pos=boat.getMesh()!.listPrimitives()[0].getAttribute('POSITION')!;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos.getArray()!,3,pos.getNormalized()));
  const scene=new THREE.Group(), mesh=new THREE.Mesh(geo);
  mesh.name='landingBoat'; scene.add(mesh);
  const {at}=landingDeck({scene} as GLTF,4);
  const rows=[-0.2,0,0.2].map(f=>at(f*BOAT_LEN)), rails=rows.map(r=>r.rail), halves=rows.map(r=>r.half);
  assert.ok(Math.max(...rails)-Math.min(...rails)<0.06, 'rails '+rails.join(','));
  assert.ok(Math.max(...halves)-Math.min(...halves)<0.1, 'sides '+halves.join(','));
});
