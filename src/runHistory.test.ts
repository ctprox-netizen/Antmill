import assert from 'node:assert/strict';
import test from 'node:test';
import type { Army, BattleResult, Report } from './army.ts';
import { beginHistory, syncHistory, archiveHistory, readHistory, recordAttempt, historyAction } from './runHistory.ts';
function army(): Army { return { seed:12, nextId:101, rand:()=>0, island:1, gold:50, heroes:[], soldiers:[{id:100,kind:'coastRecruit',xp:0}], relics:[], route:{chapter:1, row:-1,col:0, trail:[], rows:[[{type:'battle',stock:1,origin:null,field:null,lane:0,next:[]}]]} } as Army; }
function storage() { const data=new Map<string,string>(); return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}}; }
function result(won:boolean): BattleResult { return {won,kills:new Map([[100,3]]),heroKills:new Map(),xp:new Map(),fallen:[100],fallenHeroes:[]}; }
const report={dead:['coastRecruit'],injured:['병사'],gold:20} as Report;
test('tentative node is not recorded until committed',()=>{const a=army();beginHistory(a);a.route.row=0;a.route.tentative=0;syncHistory(a);assert.equal(a.runHistory!.nodes.length,0);delete a.route.tentative;syncHistory(a);assert.equal(a.runHistory!.nodes.length,1);});
test('attempts separate rolled-back losses from completed victory, with immutable archive',()=>{const a=army(),s=storage();beginHistory(a);a.route.row=0;syncHistory(a);recordAttempt(a,result(false),report,12,[]);a.gold+=20;recordAttempt(a,result(true),report,21,[]);historyAction(a,'test');a.runHistory!.elapsedMs=36000;assert.ok(archiveHistory(s,a,'clear'));assert.ok(archiveHistory(s,a,'clear'));a.gold=0;const [r]=readHistory(s);assert.equal(readHistory(s).length,1);assert.equal(r.current.gold,70);assert.deepEqual(r.nodes[0].attempts.map(x=>[x.won,x.dead,x.gold]),[[false,0,0],[true,1,20]]);assert.equal(r.elapsedMs,36000);});
test('old saves marked partial and developer mode excluded',()=>{const a=army();beginHistory(a,true);assert.equal(a.runHistory!.partial,true);const b=army();b.developerMode=true;beginHistory(b);assert.equal(b.runHistory,undefined);});
test('recruit and promotion counts are not repeated on checkpoints',()=>{const a=army();beginHistory(a);a.soldiers.push({...a.soldiers[0],id:101});syncHistory(a);a.soldiers[1].kind='coastSword' as never;syncHistory(a);syncHistory(a);assert.equal(a.runHistory!.hired,1);assert.equal(a.runHistory!.promoted,1);});
test('런 요약: every soldier lost is on the roll with where it fell, and the best soldier is picked by kills',async()=>{
  const { summarize } = await import('./runSummary.ts');
  const a=army(),s=storage();a.soldiers.push({id:102,kind:'coastRecruit',xp:0,name:'바르크',history:{battles:4,kills:9,survived:4,falls:0,bestIsland:3}});beginHistory(a);a.route.row=0;syncHistory(a);
  a.island=3;const fallen=a.soldiers.shift()!;fallen.history={battles:2,kills:3,survived:1,falls:1,bestIsland:3};
  recordAttempt(a,result(true),{...report,fallenSoldiers:[{id:100,kind:'coastRecruit',name:'',history:{...fallen.history},island:3}]},21,[]);
  assert.ok(archiveHistory(s,a,'defeat'));const [r]=readHistory(s);const sum=summarize(r);
  assert.equal(sum.fallen.length,1);assert.equal(sum.fallen[0].fell?.island,3);assert.equal(sum.fallen[0].history?.kills,3);
  assert.equal(sum.home.length,1);assert.equal(sum.best?.name,'바르크');assert.equal(sum.outcome,'defeat');
});
