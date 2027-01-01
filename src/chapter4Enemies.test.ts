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
test('32 real enemies are deployed at distinct walkable positions, with 20 soldiers and untouched roster',()=>{
  const a=army(),before=JSON.stringify(a);
  for(const seed of [401,987]){
    const c=startCoastBattle(a,seed);
    assert.equal(c.battle.island,c.map.island);
    assert.equal(c.enemies.length,32);
    assert.equal(c.battle.units.filter(u=>u.side==='ally'&&!u.hero).length,20);
    assert.equal(c.battle.units.filter(u=>u.side==='ally'&&u.hero).length,1);
    assert.equal(JSON.stringify(a),before);
    const counts=c.enemies.reduce((o,m)=>(o[m.group]++,o),{front:0,reserve:0,objective:0});
    assert.deepEqual(counts,{front:16,reserve:14,objective:2});
    assert.equal(new Set(c.enemies.map(m=>m.unit.x+','+m.unit.z)).size,32);
    for(const m of c.enemies){
      assert.equal(m.unit.kind,COAST_ENEMY_TYPES[m.type].kind);
      assert.ok(m.unit.hp>0&&m.unit.guard&&!m.unit.rising);
      assert.equal(tileAt(c.battle,m.unit.x,m.unit.z),m.unit.tile);
      const onRidge=c.map.flankPosts.some(p=>Math.hypot(toWorld(p).x-m.unit.x,toWorld(p).z-m.unit.z)<1.2); // the goat paths' watch
      assert.ok(!m.unit.tile.wall&&m.unit.tile.ramp<0&&m.unit.tile.h===(onRidge||m.group==='objective'||(m.group==='reserve'&&['crossbow','shield','pike'].includes(m.type))?2:1));
    }
  }
});
test('finite enemies, heavy support reacts first, knights and rear shooters remain posted',()=>{
  const c=startCoastBattle(army());
  for(let i=0;i<40;i++)stepCoastBattle(c,.05);
  assert.equal(c.policy.reserveReleased,false);
  assert.ok(c.enemies.filter(m=>m.group==='reserve').every(m=>m.unit.guard));
  assert.equal(c.battle.units.filter(u=>u.side==='enemy').length,33); // and the 수비대장
  assert.ok(c.captain.guard&&c.captain.captain);
  c.enemies.filter(m=>m.group==='front').slice(0,8).forEach(m=>down(m.unit));
  stepCoastBattle(c,.05);
  assert.equal(c.policy.supportReleased,true);
  assert.equal(c.policy.reserveReleased,false);
  assert.ok(c.enemies.filter(m=>m.type==='heavy').every(m=>!m.unit.guard&&!m.unit.home));
  assert.ok(c.enemies.filter(m=>m.type==='knight'||(m.group==='reserve'&&['crossbow','shield','pike'].includes(m.type))).every(m=>m.unit.guard));
  assert.ok(c.enemies.filter(m=>m.group==='objective').every(m=>m.unit.guard));
});
test('crossing the gate independently releases reserves',()=>{
  const c=startCoastBattle(army()),hero=c.battle.units.find(u=>u.hero)!;
  move(hero,c.map.reservePoint);
  stepCoastBattle(c,.05);
  assert.equal(c.policy.reserveReleased,true);
  assert.ok(c.enemies.filter(m=>m.type==='knight').every(m=>!m.unit.guard));
  assert.ok(c.enemies.filter(m=>m.group==='reserve'&&['crossbow','shield','pike'].includes(m.type)).every(m=>m.unit.guard));
});
test('real battle issues hits when attackers advance, finite enemy count',()=>{
  const c=startCoastBattle(army()),b=c.battle;
  order(b,b.units.filter(u=>u.side==='ally').map(u=>u.id),toWorld(c.map.firstGate),false,true);
  for(let i=0;i<600&&b.phase==='fight';i++)stepCoastBattle(c,.05);
  assert.ok(b.events.some(e=>e.type==='hit'&&c.enemies.some(m=>m.unit.id===e.id)));
  assert.ok(b.events.some(e=>e.type==='hit'&&c.enemies.some(m=>m.unit.id===e.by)));
  assert.equal(c.enemies.length,32);
  assert.ok(c.counterattack,'ranged hit triggers counterattack');
  assert.ok(c.enemies.filter(m=>m.type==='assault').every(m=>!m.unit.guard||m.unit.fallen));
});
test('a real frontal attack crosses both ramps and fells the 수비대장 with no scripted pauses',()=>{
  const c=startCoastBattle(army(),401),b=c.battle;
  let supportAt=0,knightsAt=0;
  for(let i=0;i<2800&&b.phase==='fight';i++){
    if(i%100===0)order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen).map(u=>u.id),toWorld(c.map.objective),false,true);
    stepCoastBattle(c,.05);
    if(!supportAt&&c.policy.supportReleased)supportAt=b.t;
    if(!knightsAt&&c.policy.reserveReleased)knightsAt=b.t;
  }
  assert.equal(b.won,true);
  assert.ok(supportAt>0&&knightsAt>supportAt);
  assert.ok(b.units.some(u=>u.side==='ally'&&!u.fallen&&u.tile.h===2));
  assert.ok(!c.captain.hp||c.captain.fallen);
  assert.ok(b.t>=45&&b.t<140,String(b.t));
  assert.equal(c.enemies.length,32);
});
test('standing on the height does not win; the 수비대장 falling ends the battle once',()=>{
  const c=startCoastBattle(army()),b=c.battle;
  c.enemies.forEach(m=>down(m.unit));
  const hero=b.units.find(u=>u.hero)!;
  move(hero,c.map.objective);
  // Keep a surviving enemy away: no extermination needed.
  const far=c.enemies[0].unit;far.hp=far.maxHp;far.fallen=false;
  const cap=c.captain,ch=cap.hp;
  for(let i=0;i<35;i++){cap.hp=ch;stepCoastBattle(c,.1);}
  assert.equal(b.won,null);
  down(cap);
  stepCoastBattle(c,.1);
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

test('Black Crown IDs have their own stats, direct fire, counter and mace rules',async()=>{
  const {UNITS,COUNTERS,DIRECT_FIRE,MACE_KINDS,realmsForChapter,FOE_TREES,PROMOTIONS}=await import('./data.ts');
  const expected={crownShield:67,crownPike:88,crownCrossbow:46,crownMace:72,crownHeavy:83,crownKnight:104,crownGuard:108};
  for(const [key,hp] of Object.entries(expected)){
    const k=key as keyof typeof expected;
    assert.equal(UNITS[k].hp,hp);
    assert.ok(COUNTERS[k]);
    assert.equal(UNITS[k].origin,undefined);
    assert.ok(!Object.values(PROMOTIONS).some(list=>list?.includes(k)));
    for(const r of [1,2,3].flatMap(realmsForChapter)) {
      const t=FOE_TREES[r];
      assert.ok(![t.root,t.zero,t.boss,...t.specials,...t.lines.flat()].includes(k));
    }
  }
  assert.ok(DIRECT_FIRE.has('crownCrossbow')&&MACE_KINDS.has('crownMace'));
  assert.ok(UNITS.crownKnight.charge&&UNITS.crownKnight.mounted);
  assert.ok(UNITS.crownPike.antiCharge&&UNITS.crownPike.pikeRank);
  assert.equal(UNITS.ironShield.hp,58);
  assert.equal(UNITS.heavyShield.hp,72);
  assert.equal(UNITS.royalGuard.hp,86);
});
test('each dedicated crown figure can be constructed with its own weapon',async()=>{
  const {Figure,weaponOf}=await import('./figure.ts');
  const expected={crownShield:'sword',crownPike:'pike',crownCrossbow:'crossbow',crownMace:'mace',crownHeavy:'sword',crownKnight:'pike',crownGuard:'spear'} as const;
  for(const k of Object.keys(expected) as (keyof typeof expected)[]){
    assert.equal(weaponOf(k),expected[k]);
    const model=new Figure(k);
    assert.ok(model.root.children.length>0);
    model.dispose();
  }
});
test('crown shield rank has directional defense, not rear immunity',async()=>{
  const {hurt,addUnitAt}=await import('./battle.ts');
  const damage=(front:boolean)=>{
    const c=startCoastBattle(army()),b=c.battle;
    const shields=c.enemies.filter(e=>e.type==='shield');
    const target=shields[2].unit; target.facing=0;
    const attacker=addUnitAt(b,'ally','ironLevy',target.x,target.z+(front?1:-1),1);
    const before=target.hp;
    hurt(b,target,20,attacker,false);
    return before-target.hp;
  };
  assert.ok(damage(true)<damage(false),'frontal shield-neighbor protection should matter');
});

test('clearing the right watch does not signal the center; breach releases infantry before knights',()=>{
 const c=startCoastBattle(army()),hero=c.battle.units.find(u=>u.hero)!;
 const watch=c.enemies.filter(m=>m.ridge&&m.unit.x>0);
 assert.equal(watch.length,2);
 assert.equal(c.enemies.filter(m=>m.ridge&&m.unit.x<0).length,3);
 const five=[hero,...c.battle.units.filter(u=>u.side==='ally'&&!u.hero).slice(0,4)];
 five.forEach(u=>{move(u,c.map.beacon);u.post={x:u.x,z:u.z};});
 watch.forEach(m=>{m.unit.stun=99;});
 stepCoastBattle(c,.05);
 assert.equal(c.beacon.hp,c.beacon.max,'the watch is fought first');
 watch.forEach(m=>down(m.unit));
 let took=0;
 for(;took<20&&c.beacon.hp>0;took+=.05)stepCoastBattle(c,.05);
 assert.ok(took>2&&took<15,`beacon down in ${took.toFixed(1)}s`);
 stepCoastBattle(c,.05);
 assert.ok(c.policy.beaconBroken);
 assert.equal(c.policy.supportReleased,false);
 assert.equal(c.policy.breached,false);
 move(hero,c.map.reservePoint);
 stepCoastBattle(c,.05);
 assert.ok(c.policy.breached);
 assert.ok(c.enemies.filter(m=>m.type==='pike'&&m.group==='front').every(m=>!m.unit.guard));
 const knights=c.enemies.filter(m=>m.type==='knight');
 const near=(k:typeof knights[0])=>c.battle.units.some(u=>u.side==='ally'&&!u.fallen&&Math.hypot(u.x-k.unit.x,u.z-k.unit.z)<=4);
 assert.ok(knights.some(m=>m.unit.guard)&&knights.every(m=>!!m.unit.guard!==near(m)),'only those the army is near');
});

test('the left shelf provides clear shots at both lines without triggering a breach',async()=>{
 const {sight}=await import('./battle.ts');
 const {UNITS}=await import('./data.ts');
 for(const seed of [401,402,403,987]){
  const c=startCoastBattle(army(),seed);
  const shelf=c.map.firingLedge;
  assert.ok(shelf.length>=8 && shelf.every(t=>t.h===2&&!t.tree&&!t.rock&&!t.wall));
  for(const group of ['front','reserve']){
   const targets=c.enemies.filter(m=>m.group===group&&m.type==='pike');
   const perch=shelf.find(tile=>{
    const u={...toWorld(tile),tile,kind:'marksman' as const};
    return targets.some(({unit})=>Math.hypot(unit.x-u.x,unit.z-u.z)<=UNITS.marksman.range&&sight(c.battle,u,unit));
   });
   assert.ok(perch,group);
   move(c.battle.units.find(u=>u.hero)!,perch);
   stepCoastBattle(c,.05);
   assert.equal(c.policy.breached,false);
  }
 }
});
