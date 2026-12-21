import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Street,startStreetBattle,stepStreetBattle,currentBar,freedSoldiers} from './chapter4Street.ts';
import {order} from './battle.ts';
import {walk} from './island.ts';
import {STREET} from './data.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:20},(_,i)=>({id:200+i,kind:i<6?'phalanx':i<12?'ironwall':i<16?'armorBreaker':'marksman',xp:0,squad:1}));
  return a;
}
test('the town: three barricades shut the way to the square; ladders up onto the houses before them; the prison door on the street',()=>{
  for(const seed of [617,618]){
    const m=makeChapter4Street(seed);
    assert.equal(m.barTiles.length,3); assert.ok(m.barTiles.every(l=>l.length>=1&&l.every(t=>t.wall)));
    assert.ok(m.ladders.length>=4); assert.ok(m.roofs.every(r=>r.length>=2));
    assert.equal(walk(m.island,m.camp,t=>t===m.square),null);
    assert.ok(walk(m.island,m.camp,t=>t===m.prisonDoor)===null); // past the first barricade
    for(const l of m.barTiles.slice(0,1)) for(const t of l) t.wall=false;
    assert.ok(walk(m.island,m.camp,t=>t===m.prisonDoor)); assert.equal(walk(m.island,m.camp,t=>t===m.square),null);
    for(const l of m.barTiles) for(const t of l) t.wall=false;
    assert.ok(walk(m.island,m.camp,t=>t===m.square));
    assert.ok(m.ladders.some(l=>walk(m.island,m.camp,t=>t===l)!==null));
  }
});
test('sent past a standing barricade, the army is held at it and hacks it down; through all three, the prison opened, the square won',()=>{
  const c=startStreetBattle(army(),618),b=c.battle;
  const broke:number[]=[];
  while(b.phase!=='over'&&b.t<600){
    if(Math.round(b.t*20)%80===0){ const k=currentBar(b); const target=!b.street!.prison.freed&&k===1?b.street!.prison:k>=0?b.street!.bars[k]:b.flag!;
      order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen&&!u.prisoner).map(u=>u.id),{x:target.x,z:target.z},false,true); }
    stepStreetBattle(c,.05);
    b.street!.bars.forEach((x,i)=>{ if(x.broken&&broke[i]===undefined) broke[i]=b.t; });
  }
  assert.equal(b.won,true);
  assert.equal(broke.length,3); assert.ok(broke[0]<broke[1]&&broke[1]<broke[2]);
  assert.equal(b.street!.prison.freed,true); assert.equal(c.freed.length,STREET.prisoners);
  assert.ok(c.freed.every(u=>u.prisoner));
  let id=1000; const joined=freedSoldiers(c,()=>id++);
  assert.ok(joined.length>=1&&joined.every(s=>s.squad===1&&typeof (s as {tier?:number}).tier==='number'));
});
