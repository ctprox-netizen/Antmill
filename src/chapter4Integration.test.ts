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
 assert.equal(campaignWon(a),true); // 4장 is open in 개발자 모드 only: an ordinary run ends with chapter 3
 a.developerMode=true; assert.equal(campaignWon(a),false);
 nextChapter(a);assert.equal(a.route.chapter,4); assert.deepEqual(a.soldiers.map(s=>s.id),ids);assert.deepEqual(a.heroes.map(h=>h.id),heroes);
 assert.deepEqual(capsOf(a),{army:32,muster:20});assert.equal(musterFor('coast',4,0),20);
 assert.deepEqual(choices(a.route),[0]);const p=go(a.route,0);commit(a.route);
 assert.equal(p.coastAssault,true);assert.equal(finished(a.route),false);
 const c=startCoastBattle(a,42);assert.equal(coastFor(c.battle),c);
 assert.deepEqual(c.enemies.map(m=>m.unit.kind).sort(),coastHost().waves.flat().sort());
 for(const m of c.enemies){m.unit.fallen=true;m.unit.hp=0;}
 const u=c.battle.units.find(u=>u.side==='ally')!;Object.assign(u,toWorld(c.map.objective));u.tile=c.map.objective;u.hold=true;u.post=toWorld(c.map.objective);
 for(let i=0;i<80&&c.battle.phase==='fight';i++)stepCoastBattle(c,.05);
 assert.equal(c.battle.won,true);p.cleared=true;settle(a,result(c.battle),false,false);
 assert.equal(finished(a.route),false);assert.equal(campaignWon(a),false);assert.deepEqual(choices(a.route),[0]); // on past the coast: the place still to be made, then the ridge
 const stub=go(a.route,0);assert.equal(stub.stub,true);assert.deepEqual(choices(a.route),[0]);
 const ridge=go(a.route,0);assert.equal(ridge.clash,true);assert.equal(finished(a.route),false);ridge.cleared=true;assert.deepEqual(choices(a.route),[0]);assert.equal(a.route.rows[3][0].locked,true);assert.equal(a.route.rows[4][0].locked,true);
 const mem=new Map<string,string>();const store={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);},removeItem:(k:string)=>{mem.delete(k);}};
 save(store,a,"map");const loaded=load(store,true)!;assert.equal(loaded.army.route.rows[0][0].cleared,true);assert.equal(loaded.army.route.rows.length,5);assert.equal(campaignWon(loaded.army),false);
});
test('developer can jump into actual chapter 4 node without changing army',()=>{
 const a=enableDeveloperArmy(newArmy(1,['conscript'],43));const s=a.soldiers[0];developerChapter(a,4,'west');
 assert.equal(a.route.rows[0][0].coastAssault,true);assert.equal(a.soldiers[0],s);
});
