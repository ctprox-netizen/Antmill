import {startBattle,addUnitAt,step,tileAt} from '../src/battle.ts';
import {newArmy} from '../src/army.ts';
import {makeIsland} from '../src/island.ts';
import {UNITS, PEOPLES,type UnitKind} from '../src/data.ts';
import {toWorld} from '../src/hex.ts';
const roster = Object.keys(UNITS) as UnitKind[];
function match(a:UnitKind[],e:UnitKind[],seed:number) {
 const b=startBattle(makeIsland(seed,'openfield'),newArmy(1,[],seed),seed,false,false,undefined,{waves:[],tiers:[]});
 b.units=[];b.nextWave=Infinity;b.hunt=true;b.phase='fight';
 for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
 const anchor=[...b.island.tiles.values()].filter(t=>!t.coast).sort((a,b)=>Math.hypot(a.q,a.r)-Math.hypot(b.q,b.r))[0];
 const p=toWorld(anchor);
 for(const [side,arr,sign] of [['ally',a,-1],['enemy',e,1]] as const) {
  arr.forEach((k,i)=>{let z=p.z+(i-(arr.length-1)/2)*1.05,x=p.x+sign*(UNITS[k].ranged?4:2.5); if(!tileAt(b,x,z))throw Error('tile');const u=addUnitAt(b,side,k,x,z);u.post=null;u.foe=null;u.facing=sign===1?-Math.PI/2:Math.PI/2;u.cd=0;u.think=0;});
 }
 let t=0;
 for(;t<1200&&b.units.some(u=>u.side==='ally'&&!u.fallen)&&b.units.some(u=>u.side==='enemy'&&!u.fallen);t++){b.phase='fight';b.events.length=0;step(b,.05);}
 const hp=(s:string)=>b.units.filter(u=>u.side===s).reduce((a,u)=>a+(u.fallen?0:u.hp/u.maxHp),0);
 return [hp('ally'),hp('enemy'),t*.05];
}
const pairs: [UnitKind,UnitKind][]=[['nomadRecruit','conscript'],['nomadRecruit','woodsman'],['marshRecruit','highlander'],['marshRecruit','conscript'],['nomadSaber','swordsman'],['nomadShield','guardsman'],['nomadGuard','ironwall'],['nomadBow','hunter'],['nomadComposite','longbow'],['nomadEliteBow','marksman'],['nomadJavelin','slinger'],['nomadVeteranJav','javelineer'],['nomadTwin','bladedancer'],['nomadHorseBow','horseArcher'],['marshBill','spearman'],['marshGlaive','warlord'],['marshReaper','forestGuardian'],['marshPike','pikeman'],['marshMace','shieldbearer'],['marshVeteranMace','hammerer'],['marshGuard','ironwall'],['marshSpearShield','guardsman'],['marshSling','slinger'],['marshVeteranSling','stoneSlinger'],['marshCrossbow','arbalest']];
for(const [a,b] of pairs){let win=0,draw=0,n=0,h=0;for(let i=0;i<6;i++){const flip=i%2;const r=match([flip?b:a],[flip?a:b],41+i);const d=(r[0]-r[1])*(flip?-1:1);win+=d>0?1:0;draw+=r[0]>0&&r[1]>0?1:0;n++;h+=d;}console.log(a,b,win+'/'+n,'timeout',draw,'margin',(h/n).toFixed(2));}
for(const tier of [2,3,4])for(const o of ['wetland','nomad'])for(const e of ['coast','mountain','forest']){
 const kinds=(origin:string)=>roster.filter(k=>UNITS[k].origin===origin&&UNITS[k].tier===tier);
 const pick=(x:UnitKind[],seed:number)=>Array.from({length:6},(_,i)=>x[(i+seed)%x.length]);let win=0,h=0,n=0;
 for(let i=0;i<6;i++){const a=pick(kinds(o),i),b=pick(kinds(e),i),flip=i%2,r=match(flip?b:a,flip?a:b,81+i);const d=(r[0]-r[1])*(flip?-1:1);win+=d>0?1:0;h+=d;n++;}
 console.log('TEAM',tier,o,e,win+'/'+n,'margin',(h/n).toFixed(2));
}
for (const tier of [2,3,4]) {
 const enemy:UnitKind[] = tier===2?['shieldSkel','shieldSkel','armoredSkel','charger','archerSkel','spearSkel']:tier===3?['crownShield','crownPike','crownMace','crownHeavy','crownCrossbow','crownCrossbow']:['crownGuard','crownGuard','crownKnight','crownHeavy','crownCrossbow','crownPike'];
 for (const o of PEOPLES) {
  const pool=roster.filter(k=>UNITS[k].origin===o&&UNITS[k].tier===tier);
  if(!pool.length)continue;
  let win=0,h=0;
  for(let i=0;i<6;i++) {
   const a=Array.from({length:6},(_,j)=>pool[(i+j)%pool.length]);
   const r=match(a,enemy,121+i); const d=r[0]-r[1];win+=d>0?1:0;h+=d;
  }
  console.log('CAMPAIGN',tier,o,win+'/6','margin',(h/6).toFixed(2));
 }
}
