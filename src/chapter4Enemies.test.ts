import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {COAST_ENEMY_TYPES,startCoastBattle,stepCoastBattle} from './chapter4Enemies.ts';
import {order,tileAt,type Unit} from './battle.ts';
import {toWorld} from './hex.ts';
import type {Tile} from './island.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:32},(_,i)=>({id:200+i,kind:i<8?'heavyShield':i<14?'whitePike':'heavyXbow',xp:0,squad:1}));
  return a;
}
const move=(u:Unit,t:Tile)=>{Object.assign(u,toWorld(t));u.tile=t;u.post=toWorld(t);u.foe=null;u.hold=true;};
const down=(u:Unit)=>{u.fallen=true;u.hp=0;};
test('28 real enemies are deployed at distinct walkable positions, with 20 soldiers and untouched roster',()=>{
  const a=army(),before=JSON.stringify(a);
  for(const seed of [401,987]){
    const c=startCoastBattle(a,seed);
    assert.equal(c.battle.island,c.map.island);
    assert.equal(c.enemies.length,28);
    assert.equal(c.battle.units.filter(u=>u.side==='ally'&&!u.hero).length,20);
    assert.equal(c.battle.units.filter(u=>u.side==='ally'&&u.hero).length,1);
    assert.equal(JSON.stringify(a),before);
    const counts=c.enemies.reduce((o,m)=>(o[m.group]++,o),{front:0,reserve:0,objective:0});
    assert.deepEqual(counts,{front:16,reserve:10,objective:2});
    assert.equal(new Set(c.enemies.map(m=>m.unit.x+','+m.unit.z)).size,28);
    for(const m of c.enemies){
      assert.equal(m.unit.kind,COAST_ENEMY_TYPES[m.type].kind);
      assert.ok(m.unit.hp>0&&m.unit.guard&&!m.unit.rising);
      assert.equal(tileAt(c.battle,m.unit.x,m.unit.z),m.unit.tile);
      assert.ok(!m.unit.tile.wall&&m.unit.tile.h===0);
    }
  }
});
test('no spontaneous enemy spawns and reserves remain posted until first line is broken',()=>{
  const c=startCoastBattle(army());
  for(let i=0;i<40;i++)stepCoastBattle(c,.05);
  assert.equal(c.policy.reserveReleased,false);
  assert.ok(c.enemies.filter(m=>m.group==='reserve').every(m=>m.unit.guard));
  assert.equal(c.battle.units.filter(u=>u.side==='enemy').length,28);
  c.enemies.filter(m=>m.group==='front').slice(0,8).forEach(m=>down(m.unit));
  stepCoastBattle(c,.05);
  assert.equal(c.policy.reserveReleased,true);
  assert.ok(c.enemies.filter(m=>m.group==='reserve').every(m=>!m.unit.guard&&!m.unit.home));
  assert.ok(c.enemies.filter(m=>m.group==='objective').every(m=>m.unit.guard));
});
test('crossing the gate independently releases reserves',()=>{
  const c=startCoastBattle(army()),hero=c.battle.units.find(u=>u.hero)!;
  move(hero,c.map.reservePoint);
  stepCoastBattle(c,.05);
  assert.equal(c.policy.reserveReleased,true);
});
test('real battle issues hits when attackers advance, finite enemy count',()=>{
  const c=startCoastBattle(army()),b=c.battle;
  order(b,b.units.filter(u=>u.side==='ally').map(u=>u.id),toWorld(c.map.firstGate),false,true);
  for(let i=0;i<600&&b.phase==='fight';i++)stepCoastBattle(c,.05);
  assert.ok(b.events.some(e=>e.type==='hit'&&c.enemies.some(m=>m.unit.id===e.id)));
  assert.ok(b.events.some(e=>e.type==='hit'&&c.enemies.some(m=>m.unit.id===e.by)));
  assert.equal(c.enemies.length,28);
  assert.ok(c.counterattack,'ranged hit triggers counterattack');
  assert.ok(c.enemies.filter(m=>m.type==='assault').every(m=>!m.unit.guard||m.unit.fallen));
});
test('eliminating enemies alone does not win; capture ends battle once',()=>{
  const c=startCoastBattle(army()),b=c.battle;
  c.enemies.forEach(m=>down(m.unit));
  stepCoastBattle(c,.05);
  assert.equal(b.phase,'fight');
  const hero=b.units.find(u=>u.hero)!;
  move(hero,c.map.objective);
  // Keep a surviving enemy away from the objective: no extermination needed.
  const far=c.enemies[0].unit;far.hp=far.maxHp;far.fallen=false;
  for(let i=0;i<20;i++)stepCoastBattle(c,.1);
  assert.equal(b.won,null);
  for(let i=0;i<15;i++)stepCoastBattle(c,.1);
  assert.equal(b.won,true);
  assert.equal(far.fallen,false);
  assert.equal(b.events.filter(e=>e.type==='end').length,1);
  stepCoastBattle(c,1);
  assert.equal(b.events.filter(e=>e.type==='end').length,1);
});
test('allied defeat still ends via the combat engine',()=>{
  const c=startCoastBattle(army());
  c.battle.units.filter(u=>u.side==='ally').forEach(down);
  stepCoastBattle(c,.05);
  assert.equal(c.battle.won,false);
  assert.equal(c.policy.lost,true);
});
