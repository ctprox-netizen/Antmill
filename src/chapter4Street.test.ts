import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Street,startStreetBattle,stepStreetBattle,frontDistrict,freedSoldiers} from './chapter4Street.ts';
import {order} from './battle.ts';
import {walk} from './island.ts';
import {STREET} from './data.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:20},(_,i)=>({id:200+i,kind:i<6?'phalanx':i<12?'ironwall':i<16?'armorBreaker':'marksman',xp:0,squad:1}));
  return a;
}
const open=(m:ReturnType<typeof makeChapter4Street>,i:number,wall:boolean)=>{ for(const t of m.barTiles[i]) t.wall=wall; };
test('the town: four districts, closed off from each other but for a street and two alleys, each barricaded; three prisons',()=>{
  for(const seed of [617,618]){
    const m=makeChapter4Street(seed);
    assert.equal(m.flags.length,STREET.districts.length); assert.equal(m.barTiles.length,STREET.gates.length*3); assert.equal(m.prisons.length,3);
    assert.ok(m.barTiles.every(l=>l.length>=1&&l.every(t=>t.wall)));
    assert.ok(walk(m.island,m.camp,t=>t===m.flags[0]));
    for(let k=0;k<STREET.gates.length;k++){
      assert.equal(walk(m.island,m.camp,t=>t===m.flags[k+1]),null,`district ${k+1} shut`);
      for(const lane of [0,1,2]){ open(m,k*3+lane,false); assert.ok(walk(m.island,m.camp,t=>t===m.flags[k+1]),`line ${k} lane ${lane}`); open(m,k*3+lane,true); }
      open(m,k*3,false); // leave the street open to go on
    }
    for(let k=0;k<STREET.gates.length;k++) open(m,k*3,true);
    open(m,0,false); open(m,3,false);
    for(const p of m.prisons) assert.ok(walk(m.island,m.camp,t=>t===p.door),`prison in ${p.district}`); assert.equal(walk(m.island,m.camp,t=>t===m.square),null);
  }
});
test('the army takes the town district by district, frees the prison on the way and wins at the palace square',()=>{
  const c=startStreetBattle(army(),618),b=c.battle,st=b.street!;
  while(b.phase!=='over'&&b.t<900){
    if(Math.round(b.t*20)%60===0){
      const f=frontDistrict(b),bar=st.bars.find(x=>x.k===f&&!x.broken&&x.lane===0),through=st.bars.some(x=>x.k===f&&x.broken);
      const shut=st.prisons.find((p,n)=>!p.freed&&c.map.prisons[n].district<=f);
      const target=shut??(through||!bar?st.districts[f+1]:bar);
      order(b,b.units.filter(u=>u.side==='ally'&&!u.fallen&&!u.prisoner&&!u.legion).map(u=>u.id),{x:target.x,z:target.z},false,true);
    }
    stepStreetBattle(c,.05);
  }
  assert.equal(b.won,true,`front ${frontDistrict(b)} t ${b.t.toFixed(0)}`);
  assert.ok(c.taken>=STREET.districts.length-1);
  assert.ok(b.units.some(u=>u.legion)); // the coalition came in
  assert.ok(st.prisons.every(p=>p.freed)); assert.equal(c.freed.length,STREET.prisoners*3);
  let id=1000; assert.ok(freedSoldiers(c,()=>id++).every(s=>s.squad===1));
});
test('the Crown takes the district last taken back when it stands at the banner with no one to stop it',()=>{
  const c=startStreetBattle(army(),617),b=c.battle,st=b.street!;
  st.districts[1].ours=true; // as if taken
  c.nextAlly=Infinity; // no coalition coming up to stand in the way
  const back=st.districts[0];
  for(const u of b.units) if(u.side==='ally'&&!u.fallen){ u.x=back.x; u.z=back.z; u.post=null; } // the army away
  const foe=b.units.find(u=>u.side==='enemy'&&!u.fallen&&!u.captain)!;
  for(let i=0;i<STREET.retake*20+60&&st.districts[1].ours;i++){ foe.guard=false; foe.home=undefined; foe.x=st.districts[1].x; foe.z=st.districts[1].z; foe.post=null; foe.roam=undefined; stepStreetBattle(c,.05); }
  assert.equal(st.districts[1].ours,false); assert.equal(c.lost,1);
});
test('the Crown\'s patrols walk their district\'s side streets, corner to corner',()=>{
  const c=startStreetBattle(army(),617),b=c.battle;
  assert.ok(c.patrols.length>=3);
  const pa=c.patrols[0],first=pa.at;
  for(const u of b.units) if(u.side==='ally'&&!u.fallen) u.post=null; // the army stays at the gate
  for(let i=0;i<600&&pa.at===first;i++) stepStreetBattle(c,.05);
  assert.notEqual(pa.at,first,'on to the next corner');
});
test('a store in a back street: the first of the army there is joined by a band of the coalition',()=>{
  const c=startStreetBattle(army(),617),b=c.battle,st=b.street!;
  const s=st.stores[0],u=b.units.find(u=>u.side==='ally'&&!u.fallen&&!u.legion&&!u.hero)!;
  const before=b.units.filter(u=>u.legion).length;
  u.x=s.x; u.z=s.z; u.rising=0; stepStreetBattle(c,.05);
  assert.equal(s.taken,true); assert.ok(b.units.filter(u=>u.legion).length>=before+STREET.storeBand);
});
