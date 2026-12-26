import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Convoy,startConvoyBattle,stepConvoyBattle,convoyCarts,convoyProgress,toggleConvoy,convoyHost} from './chapter4Convoy.ts';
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
  assert.equal(convoyHost().waves.flat().length, 67);
});
test('the train waits for the army: left alone it does not roll and nothing comes',()=>{
  const c=startConvoyBattle(army(),211),b=c.battle;
  for(let i=0;i<20*60;i++) stepConvoyBattle(c,.05);
  assert.ok(convoyProgress(b)<0.06); assert.equal(c.ambush,0); assert.equal(convoyCarts(b),3);
});
test('walked through by a strong army, the train comes in with carts to spare and the woods break out on the way',()=>{
  const c=startConvoyBattle(army(),212),b=c.battle;
  const host=new Set<typeof b.units[number]>();
  while(b.phase!=='over'&&b.t<400){
    if(Math.round(b.t*20)%40===0) order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen).map(u=>u.id),{x:b.shrine!.x,z:b.shrine!.z},false,true);
    stepConvoyBattle(c,.05);
    for(const u of b.units) if(u.side==="enemy") host.add(u);
  }
  assert.equal(b.won,true); assert.equal(c.ambush,CONVOY.ambushAt.length); assert.equal(c.raid,CONVOY.raidAt.length);
  assert.ok(convoyCarts(b)>=1);
  assert.equal(c.cleared,CONVOY.breakTime); assert.ok(c.pursuit);
  assert.equal(b.units.filter(u=>u.legion).length,2);
  assert.equal([...host].filter(u=>u.captain).length,1);
  assert.deepEqual([...host].map(u=>u.kind).sort(),convoyHost().waves.flat().sort());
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
  assert.equal(c.ambush,5); assert.equal(c.raid,2);
 }
});

test('a stopped train can scout ahead, losing progress below three and splitting the attack only once',()=>{
  const c=startConvoyBattle(army(),211), b=c.battle, p=c.map.ambushPoints[0], start={x:b.shrine!.x,z:b.shrine!.z};
  const scouts=b.units.slice(0,3);
  function place(i:number,point:{x:number;z:number}){
    const x=point.x+i-1, z=point.z;
    Object.assign(scouts[i],{x,z,tile:tileAt(b,x,z),hold:true,post:{x,z},rising:0});
  }
  toggleConvoy(c);
  const run=(ticks:number)=>{for(let i=0;i<ticks;i++)stepConvoyBattle(c,.05);};
  for(let i=0;i<3;i++) place(i,p);
  run(30); assert.ok(c.scout>1);
  place(2,start); run(1); assert.equal(c.scout,0);
  place(2,p); run(59); assert.equal(c.ambush,0);
  run(2); assert.ok(c.scouted.has(0)); assert.equal(c.pending.length,2);
  assert.equal(b.units.filter(u=>u.side==='enemy').length,3);
  run(120); assert.equal(c.pending.length,0); assert.equal(b.units.filter(u=>u.side==='enemy').length,5);
  assert.equal(convoyProgress(b),0);
  toggleConvoy(c); run(5); assert.ok(convoyProgress(b)>0); assert.equal(c.ambush,1);
});

test('the bridge stops the cart until an escort clears the palisade',()=>{
  const c=startConvoyBattle(army(),212), b=c.battle, cart=b.cart!, sh=b.shrine!;
  c.ambush=4; c.raid=1;
  Object.assign(sh,c.bridge);
  cart.i=c.map.path.findIndex(p=>p.x>sh.x);
  const u=b.units[0];
  Object.assign(u,c.bridge,{tile:tileAt(b,sh.x,sh.z),hold:true,post:{...c.bridge},rising:0});
  stepConvoyBattle(c,.05);
  const x=sh.x;
  for(let i=0;i<77;i++) stepConvoyBattle(c,.05);
  assert.equal(cart.blocked,true); assert.equal(sh.x,x);
  for(let i=0;i<6;i++) stepConvoyBattle(c,.05);
  assert.equal(cart.blocked,false); assert.ok(sh.x>x);
});
