import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Clash,startClashBattle,stepClashBattle,clashFor} from './chapter4Clash.ts';
import {extendChapter4,makeRoute} from './route.ts';
import {tileAt} from './battle.ts';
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
  assert.equal(b.units.filter(u=>u.side==='ally'&&!u.hero).length,CLASH.deployed);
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
  c.next=Infinity;
  const hero=b.units.find(u=>u.hero)!; Object.assign(hero,g); hero.tile=c.map.gate; hero.hold=true; hero.post={...g};
  for(let i=0;i<100&&b.phase==='fight';i++)stepClashBattle(c,.05);
  assert.equal(b.won,true);
});
test('a run saved with the coast alone has the road on added, keeping what it did',()=>{
  const r=makeRoute(1,4); r.rows=[r.rows[0]]; r.rows[0][0].next=[]; r.rows[0][0].cleared=true; r.row=0;
  extendChapter4(r);
  assert.equal(r.rows.length,3); assert.equal(r.rows[0][0].cleared,true); assert.deepEqual(r.rows[0][0].next,[0]);
  assert.equal(r.rows[1][0].stub,true); assert.equal(r.rows[2][0].clash,true);
  extendChapter4(r); assert.equal(r.rows.length,3);
});
