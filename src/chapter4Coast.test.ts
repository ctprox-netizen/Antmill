import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeChapter4Coast } from './chapter4Coast.ts';
import { walk, linked } from './island.ts';
import { key, toWorld } from './hex.ts';
test('landing has three walkable approaches and a reachable final objective', () => {
  for (const seed of [401,402,403,987]) {
    const {island, landing, approaches, firstGate, finalGate, objective, defenses} = makeChapter4Coast(seed);
    for (const point of [...Object.values(approaches), firstGate, finalGate, objective]) {
      const path = walk(island,landing,t=>t===point);
      assert.ok(path?.length, key(point));
      assert.ok(path.every((t,i)=>linked(i?path[i-1]:landing,t)));
      assert.ok(path.every(t=>!t.wall));
    }
    for (const t of Object.values(approaches)) assert.ok(walk(island,t,p=>p===objective));
    for (const {tile} of defenses) assert.ok(tile.wall);
    for (const t of island.tiles.values()) {const p=toWorld(t); assert.ok(Math.abs(p.x)+1.5<=25.5 && Math.abs(p.z)+1.8<=25.5);}
  }
});
test('each approach has a broad open lane and deliberate raised terrain', () => {
 const {island} = makeChapter4Coast();
 for (const r of [1,2,3,4,5]) {
   const row = [...island.tiles.values()].filter(t=>t.r===r && t.h===0 && !t.wall);
   for (const x of [-5.5,0,5.5]) assert.ok(row.filter(t=>Math.abs(t.q+t.r/2-x)<=1.5).length>=2);
 }
 assert.ok([...island.tiles.values()].some(t=>t.h===2));
 assert.ok([...island.tiles.values()].some(t=>t.ramp>=0));
});
test('flanking paths bypass the first gate independently', () => {
 const {island,landing,approaches}=makeChapter4Coast();
 for (const side of [-1,1]) {
   const a=side<0?approaches.left:approaches.right;
   const path=walk(island,a,t=>t.r===-1 && side*(t.q+t.r/2)>=4.5,
     t=>side*(t.q+t.r/2)<4.5);
   assert.ok(path?.length);
   assert.ok(path.every(t=>side*(t.q+t.r/2)>=4.5));
   assert.ok(walk(island,landing,t=>t===a));
 }
});
