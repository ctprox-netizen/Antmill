import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Street,startStreetBattle,stepStreetBattle,laneBar,laneProgress,freedSoldiers} from './chapter4Street.ts';
import {order} from './battle.ts';
import {walk} from './island.ts';
import {STREET} from './data.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:20},(_,i)=>({id:200+i,kind:i<6?'phalanx':i<12?'ironwall':i<16?'armorBreaker':'marksman',xp:0,squad:1}));
  return a;
}
const open=(m:ReturnType<typeof makeChapter4Street>,i:number,wall:boolean)=>{ for(const t of m.barTiles[i]) t.wall=wall; };
test('the town: three lanes, two barricades each; any one lane opened leads to the square; the prison between the first barricades and the second',()=>{
  for(const seed of [617,618]){
    const m=makeChapter4Street(seed);
    assert.equal(m.barTiles.length,STREET.lanes.length*2); assert.ok(m.barTiles.every(l=>l.length>=1&&l.every(t=>t.wall)));
    assert.ok(m.roofs.every(r=>r.length>=2)); assert.ok(m.ladders.length>=2);
    assert.equal(walk(m.island,m.camp,t=>t===m.square),null);
    assert.equal(walk(m.island,m.camp,t=>t===m.prisonDoor),null);
    assert.ok(walk(m.island,m.camp,t=>t===m.ladders[0]));
    open(m,0,false); // the left lane's first: the prison by the alley between, not the square
    assert.ok(walk(m.island,m.camp,t=>t===m.prisonDoor)); assert.equal(walk(m.island,m.camp,t=>t===m.square),null);
    open(m,0,true);
    for(let lane=0;lane<STREET.lanes.length;lane++){
      open(m,lane*2,false); open(m,lane*2+1,false);
      assert.ok(walk(m.island,m.camp,t=>t===m.square),`lane ${lane}`);
      open(m,lane*2,true); open(m,lane*2+1,true);
    }
  }
});
test('the army hacks down one lane (the coalition cannot), opens the prison, takes the square',()=>{
  const c=startStreetBattle(army(),618),b=c.battle,lane=2;
  while(b.phase!=='over'&&b.t<600){
    if(Math.round(b.t*20)%80===0){ const k=laneBar(b,lane); const target=k>=0?b.street!.bars[k]:!b.street!.prison.freed?b.street!.prison:b.flag!;
      order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen&&!u.prisoner&&!u.legion).map(u=>u.id),{x:target.x,z:target.z},false,true); }
    stepStreetBattle(c,.05);
  }
  assert.equal(b.won,true);
  const done=laneProgress(b); assert.equal(done[lane],2); assert.equal(done[0],0); // only the lane the army went up
  assert.ok(b.units.some(u=>u.legion)); // the coalition came up
  assert.equal(b.street!.prison.freed,true); assert.equal(c.freed.length,STREET.prisoners);
  let id=1000; const joined=freedSoldiers(c,()=>id++);
  assert.ok(joined.every(s=>s.squad===1));
});
