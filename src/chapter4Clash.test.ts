import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Clash,startClashBattle,stepClashBattle,clashFor,legionPeople,legionKindsOf} from './chapter4Clash.ts';
import {dist as hexDist} from './hex.ts';
import {UNITS} from './data.ts';
import {extendChapter4,makeRoute} from './route.ts';
import {callPrisoners,tileAt} from './battle.ts';
import {toWorld} from './hex.ts';
import {CLASH} from './data.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:32},(_,i)=>({id:200+i,kind:i<8?'heavyShield':i<14?'whitePike':'heavyXbow',xp:0,squad:1}));
  return a;
}
test('the ridge: walkable entries on both sides, the camp low at one end and the gate high at the other',()=>{
  for(const seed of [431,777]){
    const m=makeChapter4Clash(seed);
    assert.equal(m.foeEntries.length,6); assert.equal(m.allyEntries.length,6);
    for(const t of [...m.foeEntries,...m.allyEntries,m.camp,m.gate]) assert.ok(!t.wall&&!t.tree&&m.island.tiles.get(`${t.q},${t.r}`)===t);
    assert.ok(toWorld(m.camp).x<0&&toWorld(m.gate).x>0);
    assert.ok(m.gate.h>m.camp.h);
    assert.ok([...m.island.tiles.values()].some(t=>t.h===2));
  }
});
test('both hosts keep coming in, the coalition takes no orders, and the commander rides out once the army is far up',()=>{
  const c=startClashBattle(army()),b=c.battle;
  assert.equal(clashFor(b),c);
  assert.equal(b.units.filter(u=>u.side==='ally'&&!u.hero&&!u.legion).length,CLASH.deployed);
  for(let i=0;i<20*20&&b.phase==='fight';i++)stepClashBattle(c,.05);
  assert.ok(b.units.some(u=>u.legion)); assert.ok(b.units.some(u=>u.side==='enemy'&&!u.guard));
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
test('two small camps of the Crown on the crest, staked round with gaps, each held by its garrison; taken when it falls',()=>{
  const m=makeChapter4Clash(431);
  assert.equal(m.outposts.length,2);
  for(const o of m.outposts){
    assert.ok(!o.wall);
    const ring=[...m.island.tiles.values()].filter(t=>hexDist(t,o)===2);
    assert.ok(ring.filter(t=>t.wall).length>=4); assert.ok(ring.some(t=>!t.wall));
  }
  const c=startClashBattle(army()),b=c.battle;
  assert.equal(c.garrisons.length,2); assert.ok(c.garrisons.every(g=>g.length===CLASH.garrison.length&&g.every(u=>u.guard&&u.outpost)));
  for(const u of c.garrisons[0]){u.fallen=true;u.hp=0;}
  stepClashBattle(c,.05);
  assert.equal(b.clash!.outposts![0].taken,true); assert.equal(b.clash!.outposts![1].taken,false);
});
test('the coalition is of the people the army stands best with; level at the top, any of those',()=>{
  const a=army(); a.rep={mountain:4,forest:2};
  assert.equal(legionPeople(a,()=>0.99),'mountain');
  a.rep={coast:3,forest:3};
  assert.equal(legionPeople(a,()=>0),'coast'); assert.equal(legionPeople(a,()=>0.99),'forest');
  a.rep={}; assert.equal(legionPeople(a,()=>0.5),'mountain');
  for(const o of ['coast','mountain','forest'] as const) assert.ok(legionKindsOf(o).every(k=>UNITS[k].origin===o&&!UNITS[k].mounted));
  const c=startClashBattle(Object.assign(army(),{rep:{forest:5}})),b=c.battle;
  for(let i=0;i<10*20;i++)stepClashBattle(c,.05);
  assert.ok(b.units.filter(u=>u.legion).every(u=>UNITS[u.kind].origin==='forest'));
});
test('the prisoners called on the ridge come up just behind the army, not back at the camp',()=>{
  const a=army(); a.perk='prisoners'; a.prisoners=Array.from({length:4},(_,i)=>({id:900+i,kind:'crownShield',xp:0,squad:1,tier:1}));
  const c=startClashBattle(a),b=c.battle,m=c.map;
  const at=(s:number)=>({x:m.from.x+m.dir.x*s,z:m.from.z+m.dir.z*s});
  const own=b.units.filter(u=>u.side==='ally'&&!u.legion);
  own.forEach((u,i)=>{const p=at(38+(i%5)*.6);u.x=p.x+(i%3)*.5;u.z=p.z;u.tile=tileAt(b,u.x,u.z)!;});
  b.t=40; assert.ok(callPrisoners(b)>0);
  for(let i=0;i<40;i++)stepClashBattle(c,.05);
  const along=(u:{x:number;z:number})=>(u.x-m.from.x)*m.dir.x+(u.z-m.from.z)*m.dir.z;
  for(const u of b.units.filter(u=>u.prisoner)){ assert.ok(along(u)>28&&along(u)<38,`at ${along(u).toFixed(1)}`); assert.ok(!tileAt(b,u.x,u.z)!.wall); }
});
test('a run saved with the coast alone has the road on added, keeping what it did',()=>{
  const r=makeRoute(1,4); r.rows=[r.rows[0]]; r.rows[0][0].next=[]; r.rows[0][0].cleared=true; r.row=0;
  extendChapter4(r);
  assert.equal(r.rows.length,5); assert.equal(r.rows[0][0].cleared,true); assert.deepEqual(r.rows[0][0].next,[0]);
  assert.equal(r.rows[1][0].stub,true); assert.ok(!r.rows[1][0].locked); assert.equal(r.rows[2][0].clash,true);
  assert.ok(r.rows[3][0].locked&&r.rows[4][0].locked); assert.deepEqual(r.rows[4][0].next,[]);
  extendChapter4(r); assert.equal(r.rows.length,5);
  const old=makeRoute(1,4); old.rows=old.rows.slice(0,3); old.rows[2][0].next=[]; old.rows[2][0].cleared=true;
  extendChapter4(old); assert.equal(old.rows.length,5); assert.deepEqual(old.rows[2][0].next,[0]); assert.equal(old.rows[2][0].cleared,true);
});
