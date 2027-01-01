import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newArmy,type Army} from './army.ts';
import {COMMON_HEROES} from './heroes.ts';
import {makeChapter4Throne,startThroneBattle,stepThroneBattle,throneStatus} from './chapter4Throne.ts';
import {hurt,tileAt} from './battle.ts';
import {walk} from './island.ts';
import {toWorld} from './hex.ts';
import {THRONE} from './data.ts';
import {extendChapter4,CH4_ROWS} from './route.ts';

function army():Army{
  const a=newArmy(COMMON_HEROES[0].id,[],123);
  a.soldiers=Array.from({length:20},(_,i)=>({id:200+i,kind:i<6?'phalanx':i<12?'ironwall':i<16?'armorBreaker':'marksman',xp:0,squad:1}));
  return a;
}
const run=(c:ReturnType<typeof startThroneBattle>,secs:number)=>{ for(let i=0;i<secs*20;i++) stepThroneBattle(c,0.05); };
/** one army man put on the terrace before the doors, the doors at their last splinter */
const atDoors=(c:ReturnType<typeof startThroneBattle>)=>{ const b=c.battle, me=b.units.find(u=>u.side==='ally'&&!u.fallen)!, p=toWorld(c.map.doorFront[0]);
  me.x=p.x; me.z=p.z; me.tile=tileAt(b,p.x,p.z)!; b.throne!.doors.hp=0.01; me.hp=me.maxHp=1e5; me.rising=0; me.post=null; me.march=false; me.walkIn=undefined;
  for(const u of b.units) if(u.side==='enemy'&&u!==c.king&&!u.sideshow&&!c.guards.includes(u)) u.fallen=true; // the doors' own watch down: a foe is fought before the doors
  return me; };

test('the palace: the hall shut behind its great doors till they fall, the side yards walled off from the courtyard',()=>{
  const m=makeChapter4Throne(619), tiles=[...m.island.tiles.values()], seat=tiles.find(t=>{const p=toWorld(t); return Math.hypot(p.x-m.seat.x,p.z-m.seat.z)<1.6&&!t.wall;})!;
  assert.ok(m.doorTiles.length>0&&m.doorTiles.every(t=>t.wall));
  assert.equal(walk(m.island,m.camp,t=>t===seat),null,'the hall is shut');
  assert.ok(walk(m.island,m.camp,t=>m.doorFront.includes(t)),'the terrace before the doors is reached');
  const side=tiles.find(t=>{const p=toWorld(t); return !t.wall&&Math.abs(p.x)>27&&p.z>20&&p.z<45;})!;
  assert.ok(side,'a side yard'); assert.equal(walk(m.island,m.camp,t=>t===side),null,'the side yards are for looking at');
  for(const t of m.doorTiles) t.wall=false;
  assert.ok(walk(m.island,m.camp,t=>t===seat),'the doors down, the throne is reached');
});

test('the king cannot be hurt before the doors fall; the doors fall to the army standing at them',()=>{
  const c=startThroneBattle(army(),619), b=c.battle;
  hurt(b,c.king,500,c.king); run(c,0.2);
  assert.equal(c.king.hp,c.king.maxHp);
  assert.equal(throneStatus(c).phase,1);
  atDoors(c); run(c,4);
  assert.equal(throneStatus(c).phase,2);
  assert.ok(b.throne!.doors.broken);
});

test('the great doors lose strength only to blows seen to land, never to men merely standing near',()=>{
  const c=startThroneBattle(army(),619), b=c.battle, me=atDoors(c), d=b.throne!.doors; d.hp=d.max; b.events.length=0;
  let blows=0;
  for(let i=0;i<200;i++){ const was=d.hp; stepThroneBattle(c,0.05); const hit=b.events.filter(e=>e.type==='bar').length; if(was>d.hp) assert.ok(hit>0); blows+=hit; b.events.length=0; }
  assert.ok(blows>=3&&d.hp<d.max,`${blows} blows`);
  me.stun=99; const still=d.hp; for(let i=0;i<60;i++) stepThroneBattle(c,0.05);
  assert.equal(d.hp,still);
});

test('at 30% the king takes his throne behind a shield his priests hold; it breaks when they are all down',()=>{
  const c=startThroneBattle(army(),619), b=c.battle;
  atDoors(c); run(c,4); run(c,THRONE.rise+0.5);
  assert.equal(throneStatus(c).phase,2);
  c.king.hp=c.king.maxHp*0.29; run(c,0.3);
  const s=throneStatus(c);
  assert.ok(s.shield); assert.equal(s.priests,THRONE.priests);
  assert.ok(Math.hypot(c.king.x-b.throne!.seat.x,c.king.z-b.throne!.seat.z)<2,'back on his throne');
  const before=c.king.hp; hurt(b,c.king,40,c.king); run(c,0.1);
  assert.ok(c.king.hp>=before*0.99,'the shield holds him up');
  for(const p of c.priests) hurt(b,p,9999,p);
  run(c,0.5);
  assert.equal(throneStatus(c).shield,false);
});

test('the king falling wins the fight and sends the finishing blow',()=>{
  const c=startThroneBattle(army(),619), b=c.battle;
  atDoors(c); run(c,THRONE.rise+0.8);
  c.king.hp=1; b.throne!.shield=false; c.awed=true;
  hurt(b,c.king,50,b.units.find(u=>u.side==='ally'&&!u.fallen)!);
  run(c,0.5);
  assert.equal(b.won,true);
  assert.ok(b.events.some(e=>e.type==='finisher')||b.phase==='end');
});

test('an old 4장 save with the palace still a stub gets the palace',()=>{
  const r={chapter:4,rows:Array.from({length:CH4_ROWS},(_,i)=>[{type:i===CH4_ROWS-1?'boss':'battle',origin:null,field:'plain',stock:0,lane:1,next:[0],...(i===0?{coastAssault:true}:i===2?{convoy:true}:{}),...(i===CH4_ROWS-1?{stub:true,locked:true}:{})}]),row:4,col:0} as never;
  const last=extendChapter4(r).rows[CH4_ROWS-1][0];
  assert.equal(last.throne,true); assert.ok(!last.stub); assert.ok(!last.locked);
});
