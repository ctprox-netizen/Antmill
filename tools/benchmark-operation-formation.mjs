// Controlled combat fixture: a pinned front and nearby mobile/fire elements.
// Both arms use identical units, positions, terrain and seeds. No stat boosts.
import assert from 'node:assert/strict';
import {newArmy} from '../src/army.ts';
import {startBattle,addUnitAt,step} from '../src/battle.ts';
import {makeContinentalBattlefield} from '../src/island.ts';
const compositions={
 north:['shieldRaider','spearRaider','berserkRaider','berserkRaider','bowRaider','bowRaider'],
 south:['sandGuard','sandGuard','horseRaider','horseRaider','sandJavelin','sandJavelin'],
 west:['ironShield','ironShield','maceman','maceman','ironXbow','ironXbow'],
 white:['whiteSpear','whiteSpear','whiteAxe','whiteAxe','whiteXbow','whiteXbow'],
 lion:['lionSword','lionSword','lionKnight','lionKnight','lionBow','lionBow'],
 wolf:['wolfWarrior','wolfWarrior','wolfLancer','wolfLancer','wolfHorseBow','wolfHorseBow'],
};
function simulate(realm,seed,enabled,layout){
 const b=startBattle(makeContinentalBattlefield(seed,'openfield'),newArmy(1,['crossbow'],seed),seed);
 b.realm=realm;b.nextWave=Infinity;b.wave=b.waves.length;b.units=[];
 if(!enabled)b.enemyOperationNext=Infinity;
 for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
 const ally=[addUnitAt(b,'ally','swordsman',3,0),addUnitAt(b,'ally','swordsman',4,1.4),
  addUnitAt(b,'ally','crossbow',5,-1),addUnitAt(b,'ally','crossbow',5,1),
  addUnitAt(b,'ally','crossbow',7,-.7),addUnitAt(b,'ally',layout==='screen'?'spearman':'crossbow',6,2.5)];
 const kinds=compositions[realm];
 const troops=[[2.25,-.3],[2.65,.75],[0,-.9],[0,.9],[-1,-2],[-1,2]].map(([x,z],i)=>{
  const u=addUnitAt(b,'enemy',kinds[i],x,z);u.rearGroup=i%2?101:102;return u;
 });
 troops.slice(0,2).forEach(u=>{u.foe=ally[0];u.think=.15;});
 const ops=new Set();let activity=0;
 for(let i=0;i<3600&&b.phase!=='over';i++){
  step(b,.05);
  for(const op of b.enemyOperations??[])if(op.announced)ops.add(op.kind);
  activity+=troops.filter(u=>u.operationMove&&!u.operationMove.done).length;
  for(const u of b.units)assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.z)&&Number.isFinite(u.hp));
  b.events.length=0;
 }
 return {win:b.won===false,timeout:b.phase!=='over',harm:1-ally.reduce((n,u)=>n+(u.fallen?0:u.hp/u.maxHp),0)/ally.length,
  falls:ally.filter(u=>u.fallen).length,enemyFalls:troops.filter(u=>u.fallen).length,ops:[...ops],activity,t:b.t};
}
for(const realm of Object.keys(compositions))for(const layout of ['open','screen'])for(const seed of [13,29,47,71,97,113]){
 const off=simulate(realm,seed,false,layout),on=simulate(realm,seed,true,layout);
 console.log(JSON.stringify({realm,layout,seed,off,on}));
}
