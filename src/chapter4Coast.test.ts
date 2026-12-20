import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeChapter4Coast,CHAPTER4_COAST_RULES,initialCoastAssault,advanceCoastAssault} from './chapter4Coast.ts';
import {walk, linked, steps} from './island.ts';
import {key,toWorld} from './hex.ts';

test('terraced landing map connects both frontal openings and objective',()=>{
 for(const seed of [401,402,403,987]){
  const {island,landing,approach,firstGate,reservePoint,finalGate,objective,defenses}=makeChapter4Coast(seed);
  assert.equal(new Set([...island.tiles.values()].map(t=>t.r)).size,21);
  for(const point of [approach,firstGate,reservePoint,finalGate,objective]){
   const path=walk(island,landing,t=>t===point);
   assert.ok(path?.length,key(point));
   assert.ok(path.every((t,i)=>linked(i?path[i-1]:landing,t)));
   assert.ok(path.every(t=>!t.wall && t.h>=0));
  }
  const path=walk(island,landing,t=>t===objective)!;
  assert.deepEqual([...new Set(path.map(t=>t.h))],[0,1,2]);
  assert.equal(path.filter(t=>t.ramp>=0).length,2);
  for(const {tile} of defenses) assert.ok(tile.wall);
  for(const t of island.tiles.values()){const p=toWorld(t); assert.ok(Math.abs(p.x)+1.5<=25.5 && Math.abs(p.z)+1.8<=28);}
 }
});
test('the whole connected component stays in the central lane, with no coastal bypass',()=>{
 const {island,landing,objective}=makeChapter4Coast();
 const queue=[landing],visited=new Set([key(landing)]);
 for(let i=0;i<queue.length;i++) for(const t of steps(island,queue[i])) if(!visited.has(key(t))){visited.add(key(t));queue.push(t);}
 assert.ok(visited.has(key(objective)));
 assert.ok(queue.every(t=>Math.abs(t.q+t.r/2)<=5));
 for(const row of [2,-6]){
  const gate=[...island.tiles.values()].filter(t=>t.r===row && Math.abs(t.q+t.r/2)<=5 && !t.wall);
  assert.ok(gate.length>=4);
  assert.ok(queue.filter(t=>t.r===row).every(t=>gate.includes(t)));
  // Remove the entire frontal opening and prove no route around that line.
  const closed=new Set(gate.map(key));
  assert.equal(walk(island,landing,t=>t.r<row,t=>closed.has(key(t))),null);
 }
});
test('opening area allows at least 7 tile positions across and 20 soldiers are a separate cap',()=>{
 const {island}=makeChapter4Coast();
 for(const r of [6,7,8]) assert.ok([...island.tiles.values()].filter(t=>t.r===r && t.h===0 && !t.wall).length>=7);
 assert.equal(CHAPTER4_COAST_RULES.retainedSoldiers,32);
 assert.equal(CHAPTER4_COAST_RULES.deployedSoldiers,20);
 assert.equal(CHAPTER4_COAST_RULES.firstLine+CHAPTER4_COAST_RULES.reserve+CHAPTER4_COAST_RULES.objectiveGuard,32);
});
const sample={dt:1,livingAllies:20,livingFirstLine:16,frontUnderAttack:false,allyBeyondFirstLine:false,alliesAtObjective:0,enemiesAtObjective:2};
test('heavy support responds to damage, knights only to breach; each once',()=>{
 const a=advanceCoastAssault(initialCoastAssault(),sample);
 assert.equal(a.releaseSupport,false); assert.equal(a.releaseReserve,false);
 const b=advanceCoastAssault(a.state,{...sample,frontUnderAttack:true});
 assert.equal(b.releaseSupport,true); assert.equal(b.releaseReserve,false);
 const c=advanceCoastAssault(b.state,{...sample,livingFirstLine:0});
 assert.equal(c.releaseSupport,false); assert.equal(c.releaseReserve,false);
 const d=advanceCoastAssault(c.state,{...sample,allyBeyondFirstLine:true});
 assert.equal(d.releaseReserve,true);
 assert.equal(advanceCoastAssault(d.state,{...sample,allyBeyondFirstLine:true}).releaseReserve,false);
});
test('both ramps have at least eight linked entry tiles and flat combat yards',()=>{
 const {island}=makeChapter4Coast();
 for(const row of [5,-4]){
  const ramps=[...island.tiles.values()].filter(t=>t.r===row&&t.ramp>=0);
  assert.ok(ramps.length>=8);
  assert.ok(ramps.every(t=>steps(island,t).some(n=>n.h===t.h+1)));
 }
 for(const r of [4,3,1,0,-1,-2,-3,-5,-7,-8,-9])
  assert.ok([...island.tiles.values()].filter(t=>t.r===r&&Math.abs(t.q+t.r/2)<=5&&!t.wall&&t.ramp<0).length>=10);
});
test('objective requires uninterrupted uncontested capture; no forced enemy extermination',()=>{
 const at={...sample,alliesAtObjective:1,enemiesAtObjective:0};
 let s=advanceCoastAssault(initialCoastAssault(),{...at,dt:2}).state;
 assert.equal(s.won,false);
 s=advanceCoastAssault(s,{...at,enemiesAtObjective:1}).state;
 assert.equal(s.heldSeconds,0);
 s=advanceCoastAssault(s,{...at,dt:3}).state;
 assert.equal(s.won,true);
 assert.deepEqual(advanceCoastAssault(s,{...sample,livingAllies:0}).state,s);
 assert.equal(advanceCoastAssault(initialCoastAssault(),{...at,livingAllies:0}).state.lost,true);
});
