// Run from the repository root: node tools/benchmark-command-ai.mjs [--on-only] [--holdout] [--realm=white]
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const path=process.cwd()+'/src/';
const {newArmy}=await import(pathToFileURL(path+'army.ts'));
const {startBattle,hostFor,step}=await import(pathToFileURL(path+'battle.ts'));
const {makeIsland,makeContinentalBattlefield}=await import(pathToFileURL(path+'island.ts'));
const profiles={ranged:'crossbow',spear:'spearman',cavalry:'lancer',shield:'swordsman',armour:'ironclad',light:'skirmisher'};
const realmFilter=process.argv.find(a=>a.startsWith('--realm='))?.split('=')[1];
const realms=['north','south','west','white','lion','wolf'].filter(r=>!realmFilter||r===realmFilter);
const fields=process.argv.includes('--holdout')?['meadow','town','marsh']:['openfield','pass','forest'];
const seeds=process.argv.includes('--holdout')?[37,83]:[19,71];
function simulate(realm,field,seed,profile,enabled){
 const army=newArmy(1,[...Array(6).fill(profiles[profile]),'swordsman','crossbow'],seed);
 army.route.realm=realm;army.route.chapter=['north','west','south'].includes(realm)?2:3;
 for(const s of army.soldiers){s.traits=[];delete s.hidden;s.scars=[];}
 const island=realm==='north'?makeIsland(seed,field):makeContinentalBattlefield(seed,field,undefined,false,realm);
 const b=startBattle(island,army,seed,false,false,undefined,hostFor(field,5,seed,false,false,undefined,realm));
 assert.equal(b.realm,realm);if(!enabled)b.enemyCommandNext=Infinity;
 const initial=b.units.filter(u=>u.side==='ally').length,seen=new Set();
 for(let i=0;i<1800&&b.phase!=='over';i++){
  step(b,.1);for(const p of Object.values(b.enemyCommands??{}))if(p.doctrine!=='normal'&&p.announced)seen.add(p.doctrine);
  b.events.length=0;
 }
 const ally=b.units.filter(u=>u.side==='ally');
 return {win:b.won===false,timeout:b.phase!=='over',falls:ally.filter(u=>u.fallen).length,harm:1-ally.reduce((a,u)=>a+(u.fallen?0:u.hp/u.maxHp),0)/initial,enemySurvivors:b.units.filter(u=>u.side==='enemy'&&!u.fallen).length,plans:[...seen],t:b.t};
}
for(const realm of realms)for(const profile of Object.keys(profiles))for(const field of fields)for(const seed of seeds){
 const off=process.argv.includes('--on-only')?null:simulate(realm,field,seed,profile,false),on=simulate(realm,field,seed,profile,true);
 console.log(JSON.stringify({realm,profile,field,seed,off,on}));
}
