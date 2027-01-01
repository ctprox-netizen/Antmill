import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Clash,startClashBattle,stepClashBattle,clashFor,legionPeople,legionKindsOf} from './chapter4Clash.ts';
import {UNITS,ORIGINS,type Origin} from './data.ts';
import {extendChapter4,makeRoute,routePeoples} from './route.ts';
import {tileAt} from './battle.ts';
import {walk,type Tile} from './island.ts';
import {toWorld,key,DIRS} from './hex.ts';
import {CLASH} from './data.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:32},(_,i)=>({id:200+i,kind:i<8?'heavyShield':i<14?'whitePike':'heavyXbow',xp:0,squad:1}));
  return a;
}
test('the ridge: walkable entries, the camp low at one end and the castle gate high at the other, a curtain wall across between',()=>{
  for(const seed of [431,777]){
    const m=makeChapter4Clash(seed);
    for(const t of [...m.foeEntries,...m.allyEntries,m.camp,m.gate]) assert.ok(!t.wall&&!t.tree&&!t.rampart&&m.island.tiles.get(`${t.q},${t.r}`)===t);
    assert.ok(toWorld(m.camp).x<0&&toWorld(m.gate).x>0);
    assert.ok(m.gate.h>m.camp.h);
    assert.ok([...m.island.tiles.values()].some(t=>t.rampart&&t.h===2+CLASH.wallRise)); assert.ok(m.stairs.length>=2&&m.stairs.every(t=>t.stair&&t.ladder));
    assert.equal(m.towers.length,2); assert.ok(m.ladders.length>=2); assert.ok(m.wallGate.length>=1&&m.wallGate.every(t=>t.wall&&t.gate));
  }
});
test('the wall cannot be walked round or through: from the camp the yard is reached only up a ladder (onto the wall, no further) or through the broken gate',()=>{
  const m=makeChapter4Clash(431),isl=m.island;
  const wf=isl.wallFace!,yard=(t:Tile)=>!t.rampart&&!t.wall&&!t.stair&&toWorld(t).x*wf.ux+toWorld(t).z*wf.uz>wf.in+0.5;
  const stairs=(t:Tile)=>!!t.stair; // the Crown's own stairs: the army is barred from them till the gate is down
  assert.equal(walk(isl,m.camp,yard,stairs),null);
  assert.ok(walk(isl,m.gate,(t)=>!!t.rampart)); // from the castle, up the stairs onto the wall
  for(const t of m.wallGate)t.wall=false;
  assert.ok(walk(isl,m.camp,yard,stairs));
  for(const t of m.wallGate)t.wall=true;
  assert.ok(walk(isl,m.camp,(t)=>!!t.tower)); // up a ladder onto a tower
});
test('the coalition keeps coming in with its rams, takes no orders, and the commander rides out once the army is close',()=>{
  const c=startClashBattle(army()),b=c.battle;
  assert.equal(clashFor(b),c);
  assert.equal(b.units.filter(u=>u.side==='ally'&&!u.hero&&!u.legion).length,CLASH.deployed);
  for(let i=0;i<20*20&&b.phase==='fight';i++)stepClashBattle(c,.05);
  assert.ok(b.units.some(u=>u.legion)); assert.ok(b.clash!.rams!.length>=1); assert.ok(b.units.filter(u=>u.side==='enemy'&&!u.fallen).every(u=>u.guard));
  assert.ok(b.units.filter(u=>u.legion).every(u=>u.armyId<0));
  assert.equal(b.clash!.out,false);
  for(const u of b.units.filter(u=>u.side==='ally'&&!u.legion&&!u.fallen)){const g=toWorld(c.map.gate);u.x=g.x-6;u.z=g.z+3;u.tile=tileAt(b,u.x,u.z)!;}
  stepClashBattle(c,.05);
  assert.equal(b.clash!.out,true); assert.equal(c.commander.guard,false);
});
test('won only with the commander down and the banner held',()=>{
  const c=startClashBattle(army()),b=c.battle,g=toWorld(c.map.gate);
  for(const u of b.units)if(u.side==='enemy'){u.fallen=true;u.hp=0;}
  c.nextAlly=c.nextFoe=Infinity;
  const hero=b.units.find(u=>u.hero)!; Object.assign(hero,g); hero.tile=c.map.gate; hero.hold=true; hero.post={...g};
  for(let i=0;i<100&&b.phase==='fight';i++)stepClashBattle(c,.05);
  assert.equal(b.won,true);
});
test('the wall manned from the start; a tower is taken when it and its stretch of wall are cleared; its top is no longer refilled, its walk slowly is, on foot up the stairs',()=>{
  const c=startClashBattle(army()),b=c.battle;
  assert.equal(c.garrisons.length,2); assert.ok(c.garrisons.every(g=>g.length>=CLASH.towerKinds.length&&g.every(u=>u.guard)));
  assert.ok(c.held.every(u=>u&&!u.fallen));
  for(const u of c.garrisons[0]){u.fallen=true;u.hp=0;}
  stepClashBattle(c,.05);
  assert.equal(b.clash!.outposts![0].taken,true); assert.equal(b.clash!.outposts![1].taken,false);
  const tops=c.map.posts.map((p,i)=>i).filter(i=>c.map.posts[i].tower===0&&!c.map.posts[i].wall);
  const first=new Set(c.garrisons[0]); let up=false;
  for(let i=0;i<90*20;i++){stepClashBattle(c,.05); up||=c.garrisons[0].some(u=>!first.has(u)&&!u.fallen&&u.tile.rampart);}
  assert.ok(tops.every(i=>!c.held[i]||first.has(c.held[i]!))); // nobody sent to a taken tower's top
  const sent=c.garrisons[0].filter(u=>!first.has(u)).length;
  assert.ok(sent>=1&&sent<=6,`walk refilled slowly: ${sent} in 90s`);
  assert.ok(up,'one walked from the castle and got up the stairs onto the wall');
});
test('the coalition alone never breaks the gate while the towers stand, and never holds the wall',()=>{
  const c=startClashBattle(army()),b=c.battle;
  for(const u of b.units)if(u.side==='ally'&&!u.legion)u.rising=1e9;
  let wrecks=0;
  for(let i=0;i<240*20;i++){stepClashBattle(c,.05); for(const e of b.events.splice(0)) if(e.type==='ramDown')wrecks++;}
  assert.equal(b.clash!.breached,false); assert.ok(wrecks>=3,`${wrecks} rams wrecked`);
  assert.equal(b.clash!.outposts!.filter(o=>o.taken).length,0);
});
test('with both towers taken a ram gets to the gate and breaks it, and the way into the yard opens',()=>{
  const c=startClashBattle(army()),b=c.battle;
  for(const u of b.units)if(u.side==='ally'&&!u.legion)u.rising=1e9;
  for(const g of c.garrisons)for(const u of g){u.fallen=true;u.hp=0;}
  for(let i=0;i<300*20&&!b.clash!.breached;i++)stepClashBattle(c,.05);
  assert.equal(b.clash!.breached,true);
  assert.ok(c.map.wallGate.every(t=>!t.wall));
});
test('the coalition is of the people with most men in the army; level, one of the road\'s own',()=>{
  const of=(o:Record<string,number>)=>{const a=army();a.soldiers=Object.entries(o).flatMap(([k,n])=>Array.from({length:n},(_,i)=>({id:900+i,kind:ORIGINS[k as Origin].recruit,xp:0})));return a;};
  assert.equal(legionPeople(of({mountain:4,forest:2}),()=>0.99),'mountain');
  const e=of({}); assert.ok(routePeoples(e.route).includes(legionPeople(e,()=>0.5)));
  for(const o of ['coast','mountain','forest'] as const) assert.ok(legionKindsOf(o).every(k=>UNITS[k].origin===o&&!UNITS[k].mounted));
  const c=startClashBattle(of({forest:5})),b=c.battle;
  for(let i=0;i<10*20;i++)stepClashBattle(c,.05);
  assert.ok(b.units.filter(u=>u.legion).every(u=>UNITS[u.kind].origin==='forest'));
});
test('4장 road: five fights, a rest of two ways between each; older saves laid out anew, keeping what they did',()=>{
  const r=makeRoute(1,4);
  assert.equal(r.rows.length,9);
  assert.ok(r.rows[0][0].coastAssault&&r.rows[2][0].convoy&&r.rows[4][0].clash&&r.rows[6][0].street);
  assert.ok(r.rows[8][0].type==='boss'&&r.rows[8][0].throne);
  for(const i of [1,3,5,7]) { assert.equal(r.rows[i].length,2); for(const p of r.rows[i]) assert.deepEqual(p.next,[0]); }
  for(const i of [0,2,4,6]) assert.deepEqual(r.rows[i][0].next,[0,1]);
  assert.deepEqual(r.rows[1].map(p=>p.type),['camp','village']); assert.equal(r.rows[3][1].event,'siegePrep'); assert.equal(r.rows[7][1].event,'royalSpy');
  assert.ok(r.rows[3][0].equipmentWares!.length>0);
  // the coast alone (the first 4장 saves)
  const c=makeRoute(1,4); c.rows=[c.rows[0]]; c.rows[0][0].next=[]; c.rows[0][0].cleared=true; c.row=0;
  extendChapter4(c); assert.equal(c.rows.length,9); assert.equal(c.rows[0][0].cleared,true); assert.equal(c.row,0);
  extendChapter4(c); assert.equal(c.rows.length,9);
  // the five-place road, standing at the ridge battle: now the siege, the convoy before it counted as come through
  const o=makeRoute(1,4), stub=(locked:boolean)=>({type:'camp' as const,origin:null,field:null,stock:0,lane:1,next:[0],stub:true as const,...(locked?{locked:true as const}:{})});
  o.rows=[[{...o.rows[0][0],next:[0],cleared:true}],[stub(false)],[{type:'battle',origin:null,field:'plain',stock:0,lane:1,next:[0],clash:true,cleared:true}],[stub(true)],[{...stub(true),next:[]}]];
  o.row=2; o.col=0; o.trail=[0,0,0];
  extendChapter4(o);
  assert.equal(o.rows.length,9); assert.equal(o.row,4); assert.equal(o.trail.length,5); assert.equal(o.rows[4][0].cleared,true); assert.equal(o.rows[2][0].cleared,true); assert.equal(o.ch4?.carts,2);
});
test('the commander down, no more come out of the gate (the banner can be held)',()=>{
  const c=startClashBattle(army()),b=c.battle;
  b.clash!.breached=true; c.commander.hp=0; c.commander.fallen=true;
  const n=()=>b.units.filter(u=>u.side==='enemy'&&!u.fallen).length, before=n();
  c.nextFoe=b.t;
  for(let i=0;i<200&&b.phase==='fight';i++)stepClashBattle(c,.05);
  assert.ok(n()<=before);
});

test('scaling ladder: offset walkers align with the rungs, stairs keep their own path',async()=>{
 const {siegeLadder}=await import('./ground.ts');
 for(const seed of [431,777]){
  const m=makeChapter4Clash(seed);
  for(const stair of m.stairs)assert.equal(siegeLadder(m.island,stair),null);
  for(const tile of m.ladders){
   const {foot,head,y0,y1,at,yaw,rungs}=siegeLadder(m.island,tile)!;
   assert.ok(y1>y0);
   for(let j=0;j<rungs;j++){
    const k=(j+.5)/rungs,x=foot.x+(head.x-foot.x)*k,z=foot.z+(head.z-foot.z)*k;
    const p=at(x+.55*Math.cos(yaw),z-.55*Math.sin(yaw));
    assert.ok(Math.hypot(p.x-x,p.z-z,p.y-(y0+(y1-y0)*k))<1e-6);
   }
  }
 }
});

test('marching onto the tower uses the slower climbing pace and clears it on arrival',async()=>{
 const {siegeLadder}=await import('./ground.ts');
 const {order,step}=await import('./battle.ts');
 const {DIRS}=await import('./hex.ts');
 const c=startClashBattle(army()),b=c.battle,t=c.map.ladders[0];
 const L=siegeLadder(b.island,t)!,{foot}=L;
 const d=DIRS[t.ramp], goal=toWorld({q:t.q+d.q,r:t.r+d.r});
 const u=b.units.find(o=>o.side==='ally'&&!o.hero&&!o.legion)!;
 b.units=[u]; Object.assign(u,foot,{tile:t});
 order(b,[u.id],goal);
 step(b,.05);
 assert.equal(u.scaling,t);
 const pace=((u.x-foot.x)*(L.head.x-foot.x)+(u.z-foot.z)*(L.head.z-foot.z))/L.run/.05; // up the rungs (the ladder stands square to the wall, aslant the way to the tile it leads onto)
 assert.ok(Math.abs(pace-UNITS[u.kind].speed*CLASH.ladderPace*L.run/L.len)<.01,String(pace));
 let climb=.05; for(;climb<8 && u.tile===t;climb+=.05)step(b,.05);
 assert.ok(climb>2.5&&climb<6,`up the wall in ${climb.toFixed(1)}s`);
 assert.ok(u.tile.rampart);
 assert.equal(u.scaling,undefined);
});

test('the wall: its blades come at a man who has got up onto it, and go back to their posts once he is down',async()=>{
 const {UNITS}=await import('./data.ts');
 const c=startClashBattle(army()),b=c.battle,o=c.map.towers[0],p=toWorld(o);
 const u=b.units.find(x=>x.side==='ally'&&!x.hero&&!x.legion)!;
 b.units=[u,...b.units.filter(x=>x.side==='enemy')]; u.hp=u.maxHp=1e6; u.stun=1e9;
 Object.assign(u,{x:p.x,z:p.z,tile:o}); u.post=null;
 const near=()=>c.garrisons[0].filter(x=>!x.fallen&&!UNITS[x.kind].ranged&&x.tile.rampart&&Math.hypot(x.x-u.x,x.z-u.z)<2.2).length;
 const before=near();
 for(let i=0;i<160;i++){Object.assign(u,{x:p.x,z:p.z,tile:o});c.nextAlly=c.nextFoe=c.nextRam=Infinity;stepClashBattle(c,.05);b.events.length=0;}
 const at=near(); assert.ok(at>=3&&at>=before,`${before} -> ${at}`);
 const men=c.garrisons[0].filter(x=>!x.fallen&&x.tile.rampart&&!UNITS[x.kind].ranged); u.fallen=true; b.units.push({...u,id:99999,fallen:false,x:toWorld(c.map.camp).x,z:toWorld(c.map.camp).z,tile:c.map.camp,foe:null});
 for(let i=0;i<200;i++)stepClashBattle(c,.05);
 assert.ok(men.every(x=>Math.hypot(x.x-x.home!.x,x.z-x.home!.z)<1.2));
});

test('the wall: a relief gets up the castle stairs past the man already at his post at the top',async()=>{
 const {siegeLadder}=await import('./ground.ts');
 const c=startClashBattle(army()),b=c.battle;
 const idle=b.units.find(x=>x.side==='ally'&&!x.hero&&!x.legion)!; idle.hp=idle.maxHp=1e6; idle.stun=1e9; // keeps the battle on, far off at the camp
 const foes=c.garrisons[0].filter(x=>!UNITS[x.kind].ranged);
 const t=c.map.stairs.find(l=>foes.some(f=>f.tile===b.island.tiles.get(key({q:l.q+DIRS[l.ramp].q,r:l.r+DIRS[l.ramp].r}))))??c.map.stairs[0];
 const up=b.island.tiles.get(key({q:t.q+DIRS[t.ramp].q,r:t.r+DIRS[t.ramp].r}))!,top=toWorld(up),foot=siegeLadder(b.island,t,true)!.foot;
 const [stand,relief]=foes;
 b.units=[stand,relief,idle];
 Object.assign(stand,{x:top.x,z:top.z,tile:up,home:{x:top.x,z:top.z},foe:null,stun:0,rising:0});
 Object.assign(relief,{x:foot.x,z:foot.z,tile:t,home:{x:top.x+.6,z:top.z},foe:null,stun:0,rising:0,scaling:undefined});
 let s=0; for(;s<15&&!relief.tile.rampart;s+=.05){c.nextAlly=c.nextFoe=c.nextRam=Infinity;stepClashBattle(c,.05);b.events.length=0;}
 assert.ok(relief.tile.rampart,`still below after ${s.toFixed(0)}s`);
});
