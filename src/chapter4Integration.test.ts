import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newArmy,nextChapter,campaignWon,capsOf,developerChapter,enableDeveloperArmy,settle} from './army.ts';
import {choices,go,commit,finished,makeRoute} from './route.ts';
import {coastHost,coastFor,startCoastBattle,stepCoastBattle} from './chapter4Enemies.ts';
import {result} from './battle.ts';
import {musterFor} from './data.ts';
import {save,load} from './save.ts';
import {toWorld} from './hex.ts';
test('chapter 3 -> 4 carries actual army, single node locks until victory, save round trip',()=>{
 const a=newArmy(1,['conscript'],42);
 a.route=makeRoute(42,3,'white'); a.route.row=a.route.rows.length-1;a.route.col=0;a.route.rows.at(-1)![0].cleared=true;
 const ids=a.soldiers.map(s=>s.id); const heroes=a.heroes.map(h=>h.id);
 assert.equal(campaignWon(a),false); a.endAt3=true; assert.equal(campaignWon(a),true); a.endAt3=false; assert.equal(campaignWon(a),false); // past 3장 the player chooses: end the voyage there, or on into the old capital
 a.developerMode=true;
 nextChapter(a);assert.equal(a.route.chapter,4); assert.deepEqual(a.soldiers.map(s=>s.id),ids);assert.deepEqual(a.heroes.map(h=>h.id),heroes);
 assert.deepEqual(capsOf(a),{army:32,muster:20});assert.equal(musterFor('coast',4,0),20);
 assert.deepEqual(choices(a.route),[0]);const p=go(a.route,0);commit(a.route);
 assert.equal(p.coastAssault,true);assert.equal(finished(a.route),false);
 const c=startCoastBattle(a,42);assert.equal(coastFor(c.battle),c);
 assert.deepEqual(c.enemies.map(m=>m.unit.kind).sort(),coastHost().waves.flat().sort());
 for(const m of [...c.enemies.map(m=>m.unit),c.captain]){m.fallen=true;m.hp=0;}
 const u=c.battle.units.find(u=>u.side==='ally')!;Object.assign(u,toWorld(c.map.objective));u.tile=c.map.objective;u.hold=true;u.post=toWorld(c.map.objective);
 for(let i=0;i<80&&c.battle.phase==='fight';i++)stepCoastBattle(c,.05);
 assert.equal(c.battle.won,true);p.cleared=true;settle(a,result(c.battle),false,false);
 assert.equal(finished(a.route),false);assert.equal(campaignWon(a),false);assert.deepEqual(choices(a.route),[0,1]); // on past the coast: a rest of two ways, then the convoy
 const rest=go(a.route,1);assert.equal(rest.type,'village');assert.deepEqual(choices(a.route),[0]);
 const convoy=go(a.route,0);assert.equal(convoy.convoy,true);assert.deepEqual(choices(a.route),[]);convoy.cleared=true;assert.deepEqual(choices(a.route),[0,1]);
 assert.equal(a.route.rows[8][0].throne,true);
 const mem=new Map<string,string>();const store={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);},removeItem:(k:string)=>{mem.delete(k);}};
 save(store,a,"map");const loaded=load(store,true)!;assert.equal(loaded.army.route.rows[0][0].cleared,true);assert.equal(loaded.army.route.rows.length,9);assert.equal(campaignWon(loaded.army),false);
});
test('developer can jump into actual chapter 4 node without changing army',()=>{
 const a=enableDeveloperArmy(newArmy(1,['conscript'],43));const s=a.soldiers[0];developerChapter(a,4,'west');
 assert.equal(a.route.rows[0][0].coastAssault,true);assert.equal(a.soldiers[0],s);
});
