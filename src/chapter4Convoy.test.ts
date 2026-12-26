import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Convoy,startConvoyBattle,stepConvoyBattle,convoyCarts,convoyProgress,convoyHost} from './chapter4Convoy.ts';
import {siegeBoost} from './chapter4Clash.ts';
import {order,tileAt} from './battle.ts';
import {CLASH,CONVOY} from './data.ts';

function army(strong=true):Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:20},(_,i)=>({id:200+i,kind:strong?(i<6?'phalanx':i<12?'ironwall':i<16?'armorBreaker':'marksman'):'spearman',xp:0,squad:1}));
  return a;
}
test('the valley: a road from the camp to the far end, woods on either side, the train\'s way all on open ground',()=>{
  const m=makeChapter4Convoy(211);
  assert.ok(m.path.length>20);
  const b=startConvoyBattle(army(),211).battle;
  for(const p of m.path){ const t=tileAt(b,p.x,p.z); assert.ok(t&&!t.wall&&!t.tree); }
  assert.ok(m.edges[0].length>5&&m.edges[1].length>5);
  assert.ok([...m.island.tiles.values()].filter(t=>t.tree).length>40);
  assert.equal(convoyHost().waves.flat().length, CONVOY.ambushBand.reduce((a,n,i)=>a+n*(i?2:1),0)+CONVOY.raidAt.length*CONVOY.raidBand+CONVOY.lineFoot.length+1+CONVOY.lineHill.length+CONVOY.lineRiders*2);
});
test('the train waits for the army: left alone it does not roll and nothing comes',()=>{
  const c=startConvoyBattle(army(),211),b=c.battle;
  for(let i=0;i<20*60;i++) stepConvoyBattle(c,.05);
  assert.ok(convoyProgress(b)<0.06); assert.equal(c.ambush,0); assert.equal(convoyCarts(b),3);
});
test('walked through by a strong army, the train comes in with carts to spare and the woods break out on the way',()=>{
  const c=startConvoyBattle(army(),212),b=c.battle;
  while(b.phase!=='over'&&b.t<400){
    if(Math.round(b.t*20)%40===0) order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen).map(u=>u.id),{x:b.shrine!.x,z:b.shrine!.z},false,true);
    stepConvoyBattle(c,.05);
  }
  assert.equal(b.won,true); assert.equal(c.ambush,CONVOY.ambushAt.length); assert.equal(c.raid,CONVOY.raidAt.length);
  assert.ok(convoyCarts(b)>=1);
});
test('carts brought through make the siege\'s rams sooner and better manned; the engineers\' choice tells too',()=>{
  const none=siegeBoost(), three=siegeBoost({carts:3}), ram=siegeBoost({prep:0}), scout=siegeBoost({carts:1,prep:1});
  assert.equal(none.ramEvery,CLASH.ramEvery); assert.equal(three.ramEvery,CLASH.ramEvery-3*CLASH.cartRamSooner); assert.equal(three.strongRams,3);
  assert.equal(ram.extraCrew,1); assert.equal(ram.mend,0.5); assert.equal(scout.boltEvery,1.6); assert.equal(scout.strongRams,1);
});

test('warnings match cart travel and all foot and mounted attacks walk in from beyond the forest',()=>{
 for(const seed of [211,212,777]){
  const c=startConvoyBattle(army(),seed), b=c.battle;
  const events=[...c.map.ambushPoints.map((p,i)=>({p,f:CONVOY.ambushAt[i]})),
    ...c.map.raidPoints.map((p,i)=>({p,f:CONVOY.raidAt[i]}))].sort((a,b)=>a.f-b.f);
  for(const {p,f} of events){
   b.cart!.i=c.map.path.findIndex(w=>w.x>=p.x);
   Object.assign(b.shrine!,p);
   assert.ok(Math.abs(convoyProgress(b)-f)<1e-6);
   const next=c.map.path[b.cart!.i];
   b.shrine!.x+=.001*(next.x-p.x); b.shrine!.z+=.001*(next.z-p.z);
   const before=b.units.length;
   stepConvoyBattle(c,.01);
   const arrivals=b.units.slice(before);
   assert.ok(arrivals.length>0);
   for(const u of arrivals){
    const w=u.walkIn!;
    assert.ok(w && u.rising>0);
    assert.ok(!tileAt(b,w.x,w.z), 'start outside the playable tiles');
    assert.ok((p.x-u.x)*Math.sin(u.facing)+(p.z-u.z)*Math.cos(u.facing)>0);
    assert.ok(Math.hypot(w.x-p.x,w.z-p.z)>Math.hypot(u.x-p.x,u.z-p.z));
   }
  }
  assert.equal(c.ambush,5); assert.equal(c.raid,CONVOY.raidAt.length);
 }
});

test('목적지 수비선: barricades either side of the road, its men across it; the train halts short of it till they are all down',()=>{
  const c=startConvoyBattle(army(),213),b=c.battle;
  assert.equal(c.line.length,CONVOY.lineFoot.length+1); assert.equal(c.hill.length,CONVOY.lineHill.length);
  assert.ok(c.line.every(u=>u.guard&&u.side==='enemy')); assert.ok(c.elite?.captain);
  assert.ok((b.features??[]).length>=2);
  // the train set down just short of the line with the army beside it and the Crown's ambushes spent: it does not pass
  b.cart!.i=b.cart!.path.findIndex(p=>Math.hypot(p.x-c.map.line.at.x,p.z-c.map.line.at.z)<4); b.shrine!.x=b.cart!.path[b.cart!.i-1].x; b.shrine!.z=b.cart!.path[b.cart!.i-1].z;
  c.ambush=CONVOY.ambushAt.length; c.raid=CONVOY.raidAt.length;
  const back=b.cart!.path[b.cart!.i-2];
  for(const u of b.units) if(u.side==='ally'){ u.x=back.x; u.z=back.z; u.post=null; }
  const before=convoyProgress(b);
  const walkBeside=()=>{ const sh=b.shrine!, q=b.cart!.path[Math.max(0,b.cart!.i-2)], l=Math.hypot(sh.x-q.x,sh.z-q.z)||1;
    for(const u of b.units) if(u.side==='ally'&&!u.fallen){ u.hp=u.maxHp; u.x=sh.x+(q.x-sh.x)/l*1.6; u.z=sh.z+(q.z-sh.z)/l*1.6; } };
  for(let i=0;i<20*10;i++){ walkBeside(); stepConvoyBattle(c,.05); }
  assert.ok(c.lineHit || c.lineDown);
  const held=convoyProgress(b);
  assert.ok(held>before && held<CONVOY.lineAt, 'it comes up to the line and no further');
  for(const u of c.line){ u.hp=0; u.fallen=true; }
  for(let i=0;i<20*20;i++){ walkBeside(); stepConvoyBattle(c,.05); }
  assert.ok(c.lineDown); assert.ok(convoyProgress(b)>held+0.02);
  assert.ok(c.riders, 'riders out of the mist once the train came up to the line');
});
