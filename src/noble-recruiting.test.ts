import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, nextChapter, settle, hireBoard, hireSlot, canChoose, meet, capsOf, dismissSoldier, mustered } from './army.ts';
import { UNITS, isHouse, growthStep } from './data.ts';
import { go, commit, hostStage, realmOf, type Route } from './route.ts';
import { hostFor } from './battle.ts';
function plan(r: Route) {
 const values = r.rows.map(row=>row.map(()=>0));
 for(let i=r.rows.length-1;i>=0;i--) for(let j=0;j<r.rows[i].length;j++){
  const p=r.rows[i][j];
  values[i][j]=(p.event==='nobleCompany'?9:p.type==='village'?(r.chapter===1?0:4):p.type==='battle'?1:0)+(p.next.length?Math.max(...p.next.map(k=>values[i+1][k])):0);
 }
 return values;
}
// This is a recruitment/economy feasibility model, not a combat simulation.
// Assume each generated host is defeated without friendly losses, and choose a legal path.
function run(seed:number) {
 const a=newArmy(1,['conscript','conscript','conscript'],seed);
 let bought=0, company=0, villages=0;
 for(let c=1;c<=3;c++){
  if(c>1)nextChapter(a);
  const v=plan(a.route);
  for(let i=0;i<a.route.rows.length;i++){
   const options=i===0?a.route.rows[0].map((_,j)=>j):a.route.rows[i-1][a.route.col].next;
   const col=options.reduce((best,j)=>v[i][j]>v[i][best]?j:best,options[0]);
   const p=go(a.route,col);commit(a.route);
   if(p.type==='village'){
    const board=hireBoard(a,p);
    if(c===1){for(let r=0;r<3;r++)for(let j=0;j<6;j++){if(a.soldiers.length>=capsOf(a).muster)break;hireSlot(a,p,r,j);}}
    else {villages++;for(let r=3;r<board.length;r++)for(let j=0;j<6;j++)if(hireSlot(a,p,r,j))bought++;}
   }else if(p.type==='event'){
    if(p.event==='nobleCompany'){const choice=canChoose(a,p,0)?0:canChoose(a,p,1)?1:2;meet(a,p,choice);company+=choice===0?5:choice===1?2:0;}
    else if(p.event!=='merchant'&&canChoose(a,p,1))meet(a,p,1);
   } else if(p.field) {
    const h=hostFor(p.field,hostStage(a.route),seed*97+1009*(i+1)+31*col+c*7,p.type==='boss',p.elite??p.type==='elite',p.goal,realmOf(a.route),growthStep(c,i),p.mode);
    const n=h.waves.flat().length;
    settle(a,{won:true,kills:new Map([[a.soldiers[0]?.id??1,n]]),xp:new Map(),heroKills:new Map(),fallen:[],fallenHeroes:[]},p.type==='boss',p.type==='elite',p.goal);
    p.cleared=true;
   }
   if(c>=2){
    const nobles=a.soldiers.filter(s=>isHouse(UNITS[s.kind].origin!));
    if(nobles.length>=capsOf(a).muster){
     for(const s of [...a.soldiers])if(!isHouse(UNITS[s.kind].origin!))dismissSoldier(a,s.id);
     for (const [j,s] of nobles.entries()) { if(j<capsOf(a).muster) delete s.squad; else s.squad=0; }
     if(c===3&&capsOf(a).muster>=13){return {seed,c,row:i,nobles:nobles.length,muster:mustered(a).length,allNoble:a.soldiers.every(s=>isHouse(UNITS[s.kind].origin!)),gold:a.gold,bought,company,villages};}
    }
   }
  }
 }
 return null;
}
test('a legal seeded route can fund a full noble-only chapter-three muster using normal rewards', () => {
 let result: ReturnType<typeof run> = null; for (let s = 1000; s < 1100 && !(result && result.company === 5); s++) result = run(s); // such a road is rare (two or three in 1500): start near one
 assert.ok(result);
 assert.equal(result.muster,13);
 assert.ok(result.allNoble);
 assert.equal(result.company,5);
 assert.ok(result.gold>=0);
});
