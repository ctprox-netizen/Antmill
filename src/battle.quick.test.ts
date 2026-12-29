import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTRINE_TEST } from './doctrine.ts';
DOCTRINE_TEST.off = true; // 교리는 기본으로 켜진다: 다른 수치를 재는 이 파일에서는 끈다 (교리는 doctrine.test.ts)
import { newArmy } from './army.ts';
import { makeIsland, makeContinentalBattlefield, propAt, linked } from './island.ts';
import { attackArc, realmTargetWeight, activeEnemyCommand, updateEnemyCommands, updateEnemyOperations, commandTargetWeight, commandShotValue, strikeFor, startBattle, step, tileAt, order, modeState, holdGround, stop, hurt, attack, mountedCharging, recordMountedStep, separate, addUnitAt, nearTree, type Unit } from './battle.ts';
import { BATTLE, GOAL, UNITS, codexRealmOrder, codexOriginOrder, CH1_EXTRA_LIVE } from './data.ts';
import { toWorld, dist } from './hex.ts';

test('quick battle smoke: a battle initializes and advances without invalid unit state', () => {
  const army = newArmy(1, ['spearman'], 3);
  const battle = startBattle(makeIsland(3), army, 3);
  assert.ok(battle.units.length > 0);
  for (let i = 0; i < 40 && battle.phase !== 'over'; i++) step(battle, 0.05);
  for (const unit of battle.units) {
    assert.ok(Number.isFinite(unit.x) && Number.isFinite(unit.z), `invalid position for ${unit.kind}`);
    assert.ok(Number.isFinite(unit.hp), `invalid health for ${unit.kind}`);
  }
});


test('enemy detection keeps its full radius while an engaged target is abandoned beyond attack reach plus one', () => {
  const army = newArmy(1, ['spearman'], 17);
  const battle = startBattle(makeIsland(17), army, 17);
  battle.nextWave = Infinity;
  const ally = battle.units.find((u) => u.side === 'ally' && !u.hero)!;
  for (const u of battle.units) if (u !== ally) u.fallen = true;
  const spawnX = ally.x - BATTLE.aggro * 0.6;
  const spawnTile = tileAt(battle, spawnX, ally.z);
  assert.ok(spawnTile, 'enemy spawn tile exists');
  ally.stun = 1e9;
  const enemy: Unit = {
    ...ally, id: 99001, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false,
    x: spawnX, z: ally.z, tile: spawnTile!, post: null, foe: null, lostFoe: undefined,
    leash: { x: spawnX, z: ally.z }, hp: UNITS.skeleton.hp, maxHp: UNITS.skeleton.hp,
    rising: 0, fallen: false, think: 0, cd: 1e9, stun: 0, march: false,
  };
  battle.units = [ally, enemy];
  step(battle, 0.01);
  assert.equal(enemy.foe, ally, 'a fresh enemy detects an ally beyond the half-radius but inside the full detection radius');
  enemy.think = 0;
  step(battle, 0.01);
  assert.equal(enemy.foe, ally, 'a fresh target is not abandoned before the enemy has attacked');
  assert.equal(enemy.lostFoe, undefined, 'the pursuit leash is not active before engagement');

  enemy.engagedFoe = ally; // represents the enemy having landed an attack
  enemy.think = 0;
  step(battle, 0.01);
  assert.equal(enemy.foe, null, 'after attacking, the enemy abandons that target beyond attack reach plus one');
  assert.equal(enemy.lostFoe, ally, 'the abandoned target is remembered so it is not immediately reacquired');
});

test('manual ranged retreat overrides an old firing pause and does not shoot', () => {
  const army = newArmy(3, ['crossbow'], 7);
  const battle = startBattle(makeIsland(7), army, 7);
  battle.nextWave = Infinity;
  const u = battle.units.find((x) => x.hero)!;
  const dest = [...battle.island.tiles.values()].filter((x) => !x.tree && !x.wall && x.ramp < 0).at(-1)!;
  const point = { x: (dest.q + dest.r / 2) * 2, z: dest.r * Math.sqrt(3) };
  const foe: Unit = { ...u, id: 99002, side: 'enemy', kind: 'skeleton', hero: false, x: u.x + 2, hp: 1000, maxHp: 1000, stun: 1e9, cd: 1e9, march: false, foe: null, post: null };
  battle.units = [u, foe];
  u.halt = battle.t + 100;
  order(battle, [u.id], point);
  assert.equal(u.halt, 0);
  for (let i=0;i<15 && u.march;i++) {
    step(battle, .05);
    assert.ok(!battle.events.some((e) => e.type === 'shoot' && e.id === u.id));
  }
  assert.equal(foe.hp, 1000);
});

test('escort exposes its destination and why the cart is waiting', () => {
  const army = newArmy(1, ['crossbow'], 9);
  const b = startBattle(makeIsland(9, 'coast'), army, 9, false, false, undefined, undefined, 'escort');
  assert.ok(b.cart && b.cart.path.length > 1 && b.shrine);
  for (const u of b.units) if (u.side === 'ally') { u.x = b.shrine.x + 100; u.z = b.shrine.z + 100; }
  assert.match(modeState(b).text, /호위 병력 필요/);
  const ally = b.units.find((u) => u.side === 'ally')!;
  ally.x = b.shrine.x; ally.z = b.shrine.z;
  assert.match(modeState(b).text, /이동 중/);
  b.cart.i = b.cart.path.length;
  assert.equal(modeState(b).done, true);
  assert.match(modeState(b).text, /도착/);
});

test('S releases hold-ground on selected allies without issuing a movement order', () => {
  const army = newArmy(1, ['spearman', 'spearman'], 3);
  const b = startBattle(makeIsland(3), army, 3);
  const [a, other] = b.units.filter(u => u.side === 'ally');
  holdGround(b, [a.id, other.id], true);
  assert.equal(a.hold, true);
  const x = a.x, z = a.z;
  stop(b, [a.id]);
  assert.equal(a.hold, false);
  assert.equal(other.hold, true);
  assert.equal(a.march, false);
  assert.equal(a.x, x);
  assert.equal(a.z, z);
});

function ironBandFixture() {
  const army = newArmy(1, ['spearman'], 3);
  const b = startBattle(makeIsland(3,'openfield'),army,3);
  b.realm='west'; b.nextWave=Infinity; b.t=100;
  const ally=b.units.find(u=>u.side==='ally')!;
  const enemy:Unit={...ally,id:99100,side:'enemy',kind:'ironLevy',hero:false,perks:undefined,armyId:0,fallen:false,rising:0,stun:0,cd:100,think:0,foe:null,target:null,post:null,band:0,slot:{f:0,s:0},x:ally.x+3,z:ally.z,hp:100,maxHp:100};
  const second:Unit={...enemy,id:99101,slot:{f:0,s:1},x:enemy.x+0.5};
  enemy.tile=tileAt(b,enemy.x,enemy.z)??ally.tile;second.tile=tileAt(b,second.x,second.z)??enemy.tile;
  ally.stun=1e9;
  b.units=[ally,enemy,second];b.bands={0:{formed:true,leader:enemy.id,dir:0,until:1,held:0}};
  return {b,ally,enemy,second};
}
test('Iron Kingdom holds its band after detection and timeout until attacked',()=>{
  const {b,ally,enemy,second}=ironBandFixture();
  step(b,0.05);
  assert.equal(b.bands![0].formed,true);
  assert.equal(enemy.band,0);
  hurt(b,enemy,1,ally,true);
  assert.equal(b.bands![0].formed,false);
  assert.equal(enemy.band,undefined);
  assert.equal(second.band,undefined);
});
test('Iron Kingdom releases the band upon making its first real strike',()=>{
  const {b,ally,enemy}=ironBandFixture();
  enemy.x=ally.x+0.3;enemy.z=ally.z;enemy.tile=ally.tile;enemy.cd=0;
  step(b,0.05);
  assert.equal(b.bands![0].formed,false);
  assert.ok(b.events.some(e=>e.type==='attack'&&e.id===enemy.id));
});


test('inland waves walk on real ground in formation rather than aboard ships', () => {
 for(const [realm,kinds] of [
  ['west',['ironLevy','ironShield','ironXbow','ironLevy']],
  ['south',['sandLevy','sandGuard','javScout','sandLevy']],
  ['white',['whiteRecruit','whitePike','whiteXbow','whiteRecruit']],
 ] as const){
  const army=newArmy(1,['spearman'],24); army.route.realm=realm;
  const b=startBattle(makeIsland(24,'coast'),army,24,false,false,undefined,{waves:[[...kinds]],tiers:[[1,2,2,1]]});
  assert.ok(b.island.continental);b.nextWave=0;step(b,.01);
  const foes=b.units.filter(u=>u.side==='enemy');
  assert.equal(foes.length,4);
  assert.ok(foes.every(u=>u.landAt===undefined && u.rising>0 && u.entryWalk && u.entryAt!==undefined && u.band!==undefined),realm);
  assert.ok(!b.events.some(e=>e.type==='land'));
  const start=foes.map(u=>({x:u.x,z:u.z,goal:{...u.entryWalk!}}));
  const walkIn=Math.max(...foes.map(u=>u.rising)); // 3장 세력은 더 긴 행군으로 들어온다
  for(let i=0;i<Math.ceil(walkIn/.05)+1;i++)step(b,.05);
  foes.forEach((u,i)=>{
   assert.ok(Math.hypot(u.x-start[i].x,u.z-start[i].z)>1,realm+' walks');
   assert.ok(Math.hypot(u.x-start[i].goal.x,u.z-start[i].goal.z)<.4,realm+' reaches entry');
   assert.equal(u.entryWalk,undefined);assert.equal(u.rising,0);
   assert.equal(tileAt(b,u.x,u.z),u.tile);assert.ok(!u.tile.wall);
  });
 }
});

test('citadel hybrids draw, fight with melee only, then sheath before shooting again', () => {
  for (const kind of ['ironRetainer','ironOathguard','ironHouseGuard'] as const) {
    const b = startBattle(makeIsland(9,'openfield'), newArmy(1,[kind],9),9);
    b.nextWave=Infinity;
    const u=b.units.find(x=>x.side==='ally' && x.kind===kind)!;
    assert.ok(u, kind);
    const enemy:Unit={...u,id:99801,side:'enemy',kind:'skeleton',hero:false,armyId:0,perks:undefined,post:null,foe:null,target:null,stun:1e9,cd:1e9,rising:0,fallen:false,hp:10000,maxHp:10000};
    const far:Unit={...enemy,id:99802};
    b.units=[u,enemy,far];holdGround(b,[u.id],true);
    function tick(distance:number, farDistance=4) {
      enemy.x=u.x+.05;enemy.z=u.z+distance;enemy.tile=u.tile;
      far.x=u.x+.05;far.z=u.z+farDistance;far.tile=tileAt(b,far.x,far.z)??u.tile;
      b.events.length=0;step(b,.05);
      return b.events.filter(e=>(e.type==='shoot'||e.type==='attack')&&e.id===u.id);
    }
    u.cd=0;
    assert.deepEqual(tick(.65),[]);assert.equal(u.citadelSwap?.toSword,true);
    for(let i=0;i<12;i++){assert.deepEqual(tick(.65),[]);assert.equal(!!u.citadelSword,false);}
    const hp=far.hp;
    let attack=false;
    for(let i=0;i<8;i++){const events=tick(.65);assert.ok(!events.some(e=>e.type==='shoot'));attack ||= events.some(e=>e.type==='attack');}
    assert.equal(u.citadelSword,true);assert.equal(attack,true);assert.equal(far.hp,hp,'melee cleave cannot use crossbow range');
    u.cd=0;
    assert.deepEqual(tick(4),[]);assert.equal(u.citadelSwap?.toSword,false);
    for(let i=0;i<10;i++) assert.deepEqual(tick(4),[]);
    let shot=false;
    for(let i=0;i<10;i++){const events=tick(4);assert.ok(!events.some(e=>e.type==='attack'));shot ||= events.some(e=>e.type==='shoot');}
    assert.equal(!!u.citadelSword,false);assert.equal(shot,true);
  }
});

test('swordbow slings its bow before melee, holds sword near the threshold, and sheaths before firing', () => {
  const b = startBattle(makeIsland(9,'openfield'), newArmy(1,['swordbow'],9),9);
  b.nextWave = Infinity;
  const u = b.units.find(x=>x.side==='ally' && x.kind==='swordbow')!;
  const foe:Unit = {...u,id:99803,side:'enemy',kind:'skeleton',hero:false,armyId:0,perks:undefined,post:null,foe:null,target:null,stun:1e9,cd:1e9,rising:0,fallen:false,hp:10000,maxHp:10000};
  b.units = [u,foe]; holdGround(b,[u.id],true);
  const tick=(d:number)=>{
    foe.x=u.x+.05; foe.z=u.z+d; foe.tile=u.tile;
    b.events.length=0; step(b,.05);
    return b.events.filter(e=>(e.type==='shoot'||e.type==='attack')&&e.id===u.id);
  };
  u.cd=0; assert.deepEqual(tick(4),[]);
  for(let i=0;i<10;i++) assert.deepEqual(tick(4),[]);
  let firstShot=false;
  for(let i=0;i<5;i++) firstShot ||= tick(4).some(e=>e.type==='shoot');
  assert.ok(firstShot,'first bow shot waits for its draw');
  u.cd=0; assert.deepEqual(tick(.65),[]); assert.equal(u.citadelSwap?.toSword,true);
  for(let i=0;i<12;i++) assert.deepEqual(tick(.65),[]);
  let attacks=0;
  for(let i=0;i<8;i++){ const ev=tick(.65); assert.ok(!ev.some(e=>e.type==='shoot')); attacks+=ev.filter(e=>e.type==='attack').length; }
  assert.ok(attacks>0); assert.equal(u.citadelSword,true);
  u.cd=0; assert.deepEqual(tick(1.95),[]); assert.equal(u.citadelSwap,undefined);
  assert.deepEqual(tick(4),[]); assert.equal(u.citadelSwap?.toSword,false);
  for(let i=0;i<10;i++) assert.deepEqual(tick(4),[]);
  let shots=0;
  for(let i=0;i<28;i++){ const ev=tick(4); assert.ok(!ev.some(e=>e.type==='attack')); shots+=ev.filter(e=>e.type==='shoot').length; }
  assert.ok(shots>0); assert.equal(u.citadelSword,false);
});

test('mounted charge requires 2.5 actual continuous flat hex spacings and resets on stop, turn or stun', () => {
  const b = startBattle(makeIsland(21,'plain'), newArmy(1,['lancer'],21),21);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values()) Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const r=b.units.find(u=>u.kind==='lancer')!;
  const pos=(u: Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  pos(r,-10,0); r.rising=0;
  const foe={...r,id:991,kind:'skeleton',side:'enemy',stun:1e9,hero:false,hp:10000,maxHp:10000,fallen:false,run:undefined} as Unit;
  pos(foe,7,0); b.units=[r,foe]; b.rand=()=>.1;
  assert.equal(BATTLE.chargeRun,7.5);
  // A former two-hex run-up is no longer sufficient to trigger a charge.
  pos(r,1,0); attack(b,[r.id],foe);
  for(let i=0;i<120 && !b.events.some(e=>e.type==='attack'&&e.id===r.id);i++)step(b,.05);
  assert.ok(b.events.some(e=>e.type==='attack'&&e.id===r.id&&!e.charge));
  assert.ok(!b.events.some(e=>e.type==='charging'));
  stop(b,[r.id]);r.cd=0;b.events=[];pos(r,-10,0);
  attack(b,[r.id],foe);
  let called=0;
  for(let i=0;i<100 && !mountedCharging(r);i++){step(b,.05);called+=b.events.filter(e=>e.type==='charging').length;b.events.length=0;}
  assert.ok(mountedCharging(r));assert.ok(r.run!>=BATTLE.chargeRun);assert.equal(called,1);
  stop(b,[r.id]); assert.equal(r.run,0); assert.equal(mountedCharging(r),false);
  pos(r,-10,0); attack(b,[r.id],foe);
  for(let i=0;i<100 && (r.run??0)<BATTLE.chargeRun;i++)step(b,.05);
  assert.ok(r.run!>=BATTLE.chargeRun);
  order(b,[r.id],{x:-13,z:0});step(b,.05);
  assert.ok(r.run!<1,'reversal starts a fresh run');
  r.stun=1;step(b,.05);assert.equal(r.run,0);
  r.stun=0;pos(r,-10,0);attack(b,[r.id],foe);b.events=[];
  for(let i=0;i<120 && !b.events.some(e=>e.type==='attack'&&e.id===r.id);i++)step(b,.05);
  assert.ok(b.events.some(e=>e.type==='attack'&&e.id===r.id&&e.charge));assert.equal(r.run,0);
});

test('conventional bows draw before first shot, preserve sustained cadence and re-draw after interruption', () => {
  const b = startBattle(makeIsland(17,'openfield'),newArmy(1,['longbow'],17),17);
  b.nextWave=Infinity;
  const u=b.units.find(x=>x.kind==='longbow')!;
  const foe:Unit={...u,id:99804,side:'enemy',kind:'skeleton',hero:false,armyId:0,perks:undefined,post:null,foe:null,target:null,stun:1e9,cd:1e9,rising:0,fallen:false,hp:1e6,maxHp:1e6};
  for(const t of b.island.tiles.values()) Object.assign(t,{h:0,ramp:-1,wall:false,tree:false});
  b.units=[u,foe]; holdGround(b,[u.id],true); b.rand=()=>.5;
  const times:number[]=[];
  const tick=()=>{foe.x=u.x+2;foe.z=u.z;foe.tile=tileAt(b,foe.x,foe.z)??u.tile;b.events=[];step(b,.05);if(b.events.some(e=>e.type==='shoot'&&e.id===u.id))times.push(b.t);};
  for(let i=0;i<50;i++)tick();
  assert.ok(times.length>=2);
  assert.ok(times[0]>=.6 && times[0]<.8);
  assert.ok(Math.abs(times[1]-times[0]-UNITS.longbow.cooldown)<.06);
  u.stun=.2;u.cd=0;
  for(let i=0;i<6;i++)tick();
  const resume=b.t;
  for(let i=0;i<8;i++)tick();
  assert.ok(!times.some(t=>t>resume),'cannot instantly release after a disrupted draw');
  for(let i=0;i<12;i++)tick();
  assert.ok(times.some(t=>t>resume));
});

/** Flat isolated melee engagement; use actual orders and battle ticks. */
function withdrawalFixture() {
  const b = startBattle(makeIsland(3, 'openfield'), newArmy(1, ['spearman','spearman'], 3), 3);
  b.nextWave = Infinity;
  const [ally, cover] = b.units.filter(u => !u.hero);
  const tile = [...b.island.tiles.values()].find(t => !t.wall && !t.tree && !t.rock && !t.mud && !t.coast && t.h === 0 && t.ramp < 0 &&
    tileAt(b, toWorld(t).x+4,toWorld(t).z)?.h === 0)!;
  assert.ok(tile);
  const {x,z}=toWorld(tile);
  Object.assign(ally,{x:x+.85,z,tile:tileAt(b,x+.85,z)!,hp:1000,maxHp:1000,cd:100,think:100,post:null});
  Object.assign(cover,{x:x,z:z+.85,tile:tileAt(b,x,z+.85)!,hp:1000,maxHp:1000,cd:100,think:100,stun:100,post:null});
  const enemy:Unit={...ally,id:99007,side:'enemy',kind:'charger',x,z,tile,hero:false,foe:ally,post:null,cd:0,think:100,rising:0,fallen:false,charged:true,stun:0,power:1};
  b.units=[ally,enemy];b.rand=()=>.1;
  return {b,ally,enemy,cover,x,z};
}
test('fast melee enemy pauses after a swing, allowing manual retreat beyond reach', () => {
  const {b,ally,enemy,x,z}=withdrawalFixture();
  step(b,.01);
  assert.equal(enemy.engagedFoe,ally);
  assert.equal(enemy.meleeRecoveryUntil,b.t+BATTLE.meleeRecovery);
  order(b,[ally.id],{x:x+4,z});
  const origin=enemy.x;
  for(let i=0;i<11;i++) step(b,.05);
  assert.ok(Math.abs(enemy.x-origin)<.05,'enemy does not pursue during recovery');
  assert.ok(ally.x>origin+1.8,'slow ally gains separation while enemy recovers');
  enemy.think=0;step(b,.05);
  assert.equal(enemy.lostFoe,ally);
  assert.equal(enemy.foe,null);
});
test('a close melee hit from a covering ally redirects an engaged enemy, but ranged hits do not', () => {
  const {b,ally,enemy,cover,x,z}=withdrawalFixture();
  step(b,.01);
  order(b,[ally.id],{x:x+4,z});
  b.units.push(cover);
  hurt(b,enemy,3,cover,true);
  assert.equal(enemy.foe,ally);
  hurt(b,enemy,3,cover,false);
  assert.equal(enemy.foe,cover);
  assert.equal(enemy.coveringFoe,cover);
  enemy.think=0;step(b,.01);
  assert.equal(enemy.foe,cover,'nearby cover takes priority even without the normal distance margin');
  cover.fallen=true;enemy.think=0;step(b,.01);
  assert.equal(enemy.coveringFoe,undefined,'dead cover is released');
});
test('enemy archery does not acquire a melee recovery pause', () => {
  const {b,ally,enemy}=withdrawalFixture();
  enemy.kind='archerSkel'; enemy.cd=0;
  for(let i=0;i<15;i++)step(b,.05);
  assert.equal(enemy.engagedFoe,ally);
  assert.equal(enemy.meleeRecoveryUntil,undefined);
});

test('mounted momentum follows gradual turns and obstacle detours, without forgiving an abrupt reversal',()=>{
  const b=startBattle(makeIsland(21,'openfield'),newArmy(1,['lancer'],21),21);
  const u=b.units.find(u=>u.kind==='lancer')!;
  recordMountedStep(u,0,0,3,false,1);
  recordMountedStep(u,.45,0,3,false,2);
  recordMountedStep(u,.92,.2,3,false,3);
  recordMountedStep(u,1.35,.3,2,true,4);
  assert.equal(u.run,11);
  recordMountedStep(u,-.45,.3,1,true,5); // sharp local detour (~103°), same destination direction
  assert.equal(u.run,12);
  recordMountedStep(u,Math.PI,Math.PI,1,false,6);
  assert.equal(u.run,1);
});
test('mounted run tolerates a short attempted blockage, but not prolonged blockade or intentional stop',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['lancer'],23),23);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const r=b.units.find(u=>u.kind==='lancer')!;
  const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  pos(r,0,0);r.rising=0;
  const foe:Unit={...r,id:991,side:'enemy',kind:'skeleton',hero:false,stun:1e9,hp:1e6,maxHp:1e6};
  pos(foe,12,0);b.units=[r,foe];
  attack(b,[r.id],foe);
  recordMountedStep(r,Math.PI/2,Math.PI/2,8,false,b.t);
  const walls=[...b.island.tiles.values()].filter(t=>dist(t,r.tile)===1);
  for(const t of walls)t.wall=true;
  for(let i=0;i<4;i++)step(b,.05);
  assert.equal(r.run,8,'0.2 seconds blocked did not reset or add distance');
  for(let i=0;i<3;i++)step(b,.05);
  assert.equal(r.run,0,'longer than grace resets');
  for(const t of walls)t.wall=false;
  recordMountedStep(r,Math.PI/2,Math.PI/2,8,false,b.t);
  stop(b,[r.id]);assert.equal(r.run,0);
});
test('only hostile mounted chargers pass and turn for repeated real charges',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['lancer'],23),23);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const r=b.units.find(u=>u.kind==='lancer')!;
  const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  const enemy:Unit={...r,id:998,side:'enemy',kind:'boneRider',hero:false,stun:0,cd:0,rising:0,hp:1e6,maxHp:1e6,foe:null,target:null,post:null,think:0,route:null};
  pos(enemy,-15,0);pos(r,0,0);r.stun=1e9;r.hp=r.maxHp=1e6;b.units=[r,enemy];b.rand=()=>.1;
  let charges=0;const phases=new Set<string>();
  for(let i=0;i<800&&charges<2;i++){
    pos(r,0,0);r.kv=undefined;b.events=[];step(b,.05);
    charges+=b.events.filter(e=>e.type==='attack'&&e.id===enemy.id&&e.charge).length;
    if(enemy.wheelPhase)phases.add(enemy.wheelPhase);
  }
  assert.ok(phases.has('pass')&&phases.has('turn'),JSON.stringify([...phases]));
  assert.ok(charges>=2,`repeated charges: ${charges}`);
  // A directly ordered allied lancer may charge once, but never starts an autonomous wheel.
  enemy.stun=1e9;enemy.wheelPhase=undefined;enemy.kv=undefined;pos(enemy,0,0);
  r.stun=0;r.cd=0;pos(r,-15,0);r.kv=undefined;attack(b,[r.id],enemy);b.events=[];
  let hit=false;
  for(let i=0;i<150;i++){step(b,.05);assert.equal(r.wheelPhase,undefined);if(b.events.some(e=>e.type==='attack'&&e.id===r.id&&e.charge))hit=true;}
  assert.ok(hit);
});
test('hostile cavalry blocked by an anti-charge spear cannot pass behind it',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['spearman'],23),23);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const ally=b.units.find(u=>u.kind==='spearman')!;
  const enemy:Unit={...ally,id:999,side:'enemy',kind:'boneRider',hero:false,stun:0,cd:0,rising:0,hp:1e6,maxHp:1e6,foe:null,target:null,post:null,think:0,route:null};
  const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  pos(enemy,-15,0);pos(ally,0,0);ally.facing=-Math.PI/2;ally.stun=1e9;ally.hp=ally.maxHp=1e6;b.units=[ally,enemy];b.rand=()=>.1;
  for(let i=0;i<160;i++){
    step(b,.05);
    if(b.events.some(e=>e.type==='counter'&&e.id===enemy.id&&e.word==='저지!'))break;
  }
  assert.ok(b.events.some(e=>e.type==='counter'&&e.id===enemy.id&&e.word==='저지!'));
  assert.equal(enemy.wheelPhase,undefined);
  assert.ok(enemy.stun>0);
});

test('a real tree detour can still lead into a mounted charge',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['lancer'],23),23);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const r=b.units.find(u=>u.kind==='lancer')!;
  const obstacle=tileAt(b,0,0)!;obstacle.tree=true;
  const p=propAt(obstacle);
  const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  pos(r,p.x-12,p.z);r.rising=0;
  const foe:Unit={...r,id:991,side:'enemy',kind:'skeleton',hero:false,stun:1e9,hp:1e6,maxHp:1e6};
  pos(foe,p.x+8,p.z);b.units=[r,foe];b.rand=()=>.1;attack(b,[r.id],foe);
  let wentAround=false;
  for(let i=0;i<250&&!b.events.some(e=>e.type==='attack'&&e.id===r.id);i++){
    step(b,.05);wentAround ||= Math.abs(r.z-p.z)>.15;
  }
  assert.ok(wentAround);
  assert.ok(b.events.some(e=>e.type==='attack'&&e.id===r.id&&e.charge),`run ${r.run}, x ${r.x}, z ${r.z}`);
});
test('hostile cavalry with no safe staging point fights instead of hanging',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['conscript'],23),23);
  b.nextWave=Infinity;
  const tile=tileAt(b,0,0)!;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:t!==tile,tree:false,rock:false,mud:false});
  const a=b.units.find(u=>u.kind==='conscript')!;
  Object.assign(a,{x:.35,z:0,tile,stun:1e9,rising:0,hp:1e6,maxHp:1e6});
  const e:Unit={...a,id:997,side:'enemy',kind:'boneRider',stun:0,cd:0,rising:0,hero:false,foe:a,route:null,think:0,x:-.35};
  b.units=[a,e];b.rand=()=>.1;
  for(let i=0;i<160;i++)step(b,.05);
  const attacks=b.events.filter(x=>x.type==='attack'&&x.id===e.id);
  assert.ok(attacks.length>=2,`attacks ${attacks.length}`);
  assert.equal(e.wheelPhase,undefined);
});

test('wave commanders and elite captains spawn in the rear; the ordinary front guide leads the formation',()=>{
  for(const realm of ['dead','north','south','west'] as const){
    const a=newArmy(1,['conscript'],24);a.route.realm=realm;
    const kinds=realm==='dead'?['skeleton','skeleton','archerSkel','shaman','armoredSkel','skeleton'] as const:
      realm==='north'?['raider','raider','bowRaider','hornblower','huscarl','raider'] as const:
      realm==='south'?['sandLevy','sandLevy','javScout','warDrummer','sandGuard','sandLevy'] as const:
      ['ironLevy','ironShield','ironXbow','standardBearer','maceman','ironLevy'] as const;
    const b=startBattle(makeIsland(24,'openfield',false,realm==='north'||realm==='south'),a,24,false,false,undefined,{waves:[[...kinds]],tiers:[[1,1,2,2,3,1]]});
    b.captain=kinds.length-1;b.nextWave=0;
    for(const u of b.units)if(u.side==='ally')u.stun=1e9;
    step(b,.01);
    const enemies=b.units.filter(u=>u.side==='enemy'),commanders=enemies.filter(u=>u.leader||u.captain),ordinary=enemies.filter(u=>!u.leader&&!u.captain);
    assert.equal(commanders.length,2,realm);
    const entry=toWorld(b.island.graves[0]),home=toWorld(b.island.camp);
    const proj=(u:Unit)=>(u.x-entry.x)*(home.x-entry.x)+(u.z-entry.z)*(home.z-entry.z);
    assert.ok(Math.max(...commanders.map(proj))<=Math.min(...ordinary.map(proj))+.1,realm+' commanders spawn behind escort');
    if(realm!=='dead'){
      assert.ok(b.bands?.[0]);
      assert.ok(ordinary.some(u=>u.id===b.bands![0].leader),realm+' guide not commander');
      assert.ok(commanders.every(u=>u.slot!.f<Math.min(...ordinary.map(u=>u.slot!.f))));
      if(realm!=='west')assert.ok(Math.min(...commanders.map(u=>u.rising))>=Math.max(...ordinary.map(u=>u.rising)));
    }
  }
});
test('a fast melee commander follows the rear of its escort once it is outside formation',()=>{
  const a=newArmy(1,['conscript'],23);
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),a,23,false,false,undefined,{waves:[['skeleton','skeleton','boneRider']],tiers:[[1,1,3]]});
  b.nextWave=0;step(b,.01);
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const player=b.units.find(u=>u.side==='ally')!,foes=b.units.filter(u=>u.side==='enemy'),leader=foes.find(u=>u.leader)!,escort=foes.filter(u=>u!==leader);
  const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
  for(const u of b.units)if(u.side==='ally'&&u!==player)u.fallen=true;
  pos(player,12,0);player.stun=1e9;player.hp=player.maxHp=1e6;
  pos(leader,-6,0);pos(escort[0],-4,-.6);pos(escort[1],-4,.6);
  for(const u of foes){u.rising=0;u.stun=0;u.think=0;u.band=undefined;u.foe=null;}
  for(let i=0;i<90;i++){
    step(b,.05);
    assert.ok(leader.x<Math.max(...escort.map(o=>o.x))+.15,'commander stays behind during approach');
  }
  escort.forEach(u=>u.fallen=true);
  const before=leader.x;for(let i=0;i<30;i++)step(b,.05);
  assert.ok(leader.x>before+.5,'commander advances normally with escorts gone');
});
test('사기 없음: a wave leader felled leaves the others of its wave fighting on, unstunned',()=>{
  const a=newArmy(1,['conscript'],23);
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),a,23,false,false,undefined,{waves:[['skeleton','skeleton','armoredSkel']],tiers:[[1,1,3]]});
  b.nextWave=0;step(b,.01);
  const killer=b.units.find(u=>u.side==='ally')!,foes=b.units.filter(u=>u.side==='enemy'),lead=foes.find(u=>u.leader)!;
  const near=foes.find(u=>u!==lead)!;near.stun=0;
  hurt(b,lead,1e6,killer,false,true);
  assert.equal(near.stun,0);
  assert.ok(!('morale' in b));
});
test('boss enters behind its ordinary escorts without losing its special combat state',()=>{
  const a=newArmy(1,['conscript'],23);a.route.realm='west';
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),a,23,true,false,undefined,{waves:[['ironShield','ironLevy','ironXbow','ironMarshal']],tiers:[[2,1,2,3]]});
  b.nextWave=0;step(b,.01);
  const foes=b.units.filter(u=>u.side==='enemy'),boss=foes.find(u=>u.gen)!;
  const entry=toWorld(b.island.graves[0]),home=toWorld(b.island.camp);
  const proj=(u:Unit)=>(u.x-entry.x)*(home.x-entry.x)+(u.z-entry.z)*(home.z-entry.z);
  assert.ok(foes.filter(u=>u!==boss).every(u=>proj(u)>=proj(boss)-.1));
  assert.ok(boss.gen);assert.equal(boss.band,undefined);
});

test('player attack-move orders close to fight with a lancer or knight and resume the march without auto-wheeling',()=>{
  for(const kind of ['lancer','knight'] as const){
    const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,[kind],23),23);
    b.nextWave=Infinity;
    for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
    const r=b.units.find(u=>u.kind===kind)!;
    const pos=(u:Unit,x:number,z:number)=>{u.x=x;u.z=z;u.tile=tileAt(b,x,z)!;};
    pos(r,-14,0);r.rising=0;r.think=0;r.cd=0;
    const foe:Unit={...r,id:991,side:'enemy',kind:'skeleton',hero:false,stun:1e9,hp:1e6,maxHp:1e6,foe:null,post:null};
    pos(foe,0,0);b.units=[r,foe];b.rand=()=>.1;
    order(b,[r.id],{x:10,z:0},false,true);
    let hit=false,charge=false;
    for(let i=0;i<250&&!hit;i++){
      step(b,.05);assert.equal(r.wheelPhase,undefined);
      const e=b.events.find(e=>e.type==='attack'&&e.id===r.id);
      if(e){hit=true;charge=!!e.charge;}
    }
    assert.ok(hit,kind+' must approach and attack an enemy outside melee reach');
    assert.ok(charge,kind+' should keep run-up momentum during attack-move');
    foe.fallen=true;
    for(let i=0;i<250&&r.march;i++){step(b,.05);assert.equal(r.wheelPhase,undefined);}
    assert.equal(r.march,false,kind+' should finish the original march after combat');
    assert.ok(Math.hypot(r.x-r.post!.x,r.z-r.post!.z)<.4);
    const distant:Unit={...foe,id:992,fallen:false};pos(distant,5,0);b.units.push(distant);
    const x=r.x,z=r.z;
    for(let i=0;i<60;i++)step(b,.05);
    assert.ok(Math.hypot(r.x-x,r.z-z)<.1,kind+' should not chase when no longer ordered');
  }
});


test('listed factions follow chapter progression and only lance riders can charge',()=>{
 const ch1=CH1_EXTRA_LIVE?['dead','bandits','pirates']:['dead'], h1=CH1_EXTRA_LIVE?['greytower','oakhill','beacon']:['greytower'];
 assert.deepEqual(codexRealmOrder(),[...ch1,'north','south','west','white','lion','wolf']);
 assert.deepEqual(codexOriginOrder(),['coast','mountain','forest','wetland','nomad',...h1,'noble','crescent','citadel','alpine','ashen','hawk']);
 assert.equal(!!UNITS.horseRaider.charge,false); assert.equal(!!UNITS.horseArcher.charge,false);
 assert.ok(UNITS.horseScout.charge && UNITS.lancer.charge && UNITS.knight.charge);
});
test('automatic horse archer moves while closing in and keeps manual stop/move control',()=>{
 const b=startBattle(makeIsland(817,'openfield'),newArmy(1,['horseArcher'],817),817);b.nextWave=Infinity;
 for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
 const u=b.units.find(x=>x.kind==='horseArcher')!;
 const foe:Unit={...u,id:999,side:'enemy',kind:'skeleton',hero:false,stun:1e9,fallen:false,hp:1e6,maxHp:1e6};
 const p=toWorld(b.island.camp);u.x=p.x;u.z=p.z;u.tile=b.island.camp;foe.x=p.x+1;foe.z=p.z;foe.tile=tileAt(b,foe.x,foe.z)??u.tile;b.units=[u,foe];b.hunt=true;
 for(let i=0;i<20;i++)step(b,.05);
 assert.ok(Math.hypot(u.x-p.x,u.z-p.z)>.5);
});
test('spent thrower draws melee weapon and never replenishes exhausted ammunition',()=>{
 const b=startBattle(makeIsland(22,'openfield'),newArmy(1,['javelineer'],22),22);b.nextWave=Infinity;
 const u=b.units.find(x=>x.kind==='javelineer')!;
 u.ammo=0;u.star=true;
 const e:Unit={...u,id:999,side:'enemy',kind:'skeleton',hero:false,stun:1e9,fallen:false,hp:1e6,maxHp:1e6,ammo:undefined};e.x=u.x+.8;e.tile=u.tile;b.units=[u,e];
 for(let i=0;i<30;i++)step(b,.05);
 assert.equal(u.ammo,0);assert.equal(u.citadelSword,true);
});

test('southern seal and boss reinforcements use walking entry instead of boats',()=>{
 const a=newArmy(1,['spearman'],24);a.route.realm='south';
 const host={waves:[['sandLevy','sandGuard','sandLord'] as const].map(w=>[...w]),tiers:[[1,2,3]]};
 const seal=startBattle(makeIsland(24,'coast'),a,24,false,false,'seal',host);
 step(seal,.01);
 assert.ok(seal.units.some(u=>u.side==='enemy'&&u.entryWalk));
 assert.ok(!seal.events.some(e=>e.type==='land'));
 const b=startBattle(makeIsland(24,'coast',false,false,undefined,'south'),a,24,true,false,undefined,host);
 b.nextWave=0;step(b,.01);
 for(let i=0;i<29;i++)step(b,.05);
 const chief=b.units.find(u=>u.gen)!;chief.hp=chief.maxHp*.60;step(b,.05);
 assert.ok(b.events.some(e=>e.type==='boss'&&e.move==='horn'));
 assert.ok(b.units.some(u=>u.side==='enemy'&&u.entryWalk));
 assert.ok(!b.events.some(e=>e.type==='land'||e.type==='boss'&&e.move==='ships'));
});

test('spatial collision broad phase preserves ordered contacts, shoves and obstacle separation for 150 units', () => {
  function fixture() {
    const b = startBattle(makeContinentalBattlefield(819, 'coast', undefined, false, 'white'), newArmy(1, ['spearman'], 819), 819);
    const template = b.units.find(u => !u.hero)!;
    const tiles = [...b.island.tiles.values()].filter(t => !t.wall && t.ramp < 0).slice(20, 50);
    b.units = Array.from({ length: 150 }, (_, i) => {
      const tile = tiles[i % tiles.length], c = toWorld(tile), shift = Math.floor(i / tiles.length);
      return { ...template, id: 1000 + i, hero: false, side: i % 2 ? 'ally' : 'enemy', x: c.x + shift * .11, z: c.z - shift * .10, tile, foe: null, kv: undefined, shover: undefined, rising: 0, fallen: false };
    });
    return b;
  }
  const reference = fixture(), indexed = fixture();
  const pace = (b: ReturnType<typeof fixture>) => new Map(b.units.map((u, i) => [u, [i % 3 - 1, i % 5 - 2] as const]));
  const state = (b: ReturnType<typeof fixture>) => b.units.map(u => [u.id, u.x, u.z, u.tile.q, u.tile.r, u.kv, u.shover?.id]);
  for (let i = 0; i < 3; i++) {
    separate(reference, pace(reference), Infinity);
    separate(indexed, pace(indexed));
    assert.deepEqual(state(indexed), state(reference));
  }
});

test('fort ranged attrition triggers a limited sortie and then a return, leaving reserves', () => {
  const seed=31, army=newArmy(1,['longbow'],seed);
  const b=startBattle(makeIsland(seed,'openfield'),army,seed,false,false,undefined,
    {waves:[['skeleton','skeleton','skeleton','skeleton','skeleton','skeleton','archerSkel']],tiers:[[2,1,1,1,1,1,1]]},'breach');
  const shooter=b.units.find(u=>u.kind==='longbow')!;
  const sortie=b.units.find(u=>u.guardRole==='sortie')!;
  const reserve=b.units.find(u=>u.guardRole==='reserve'&&u.leader)!;
  const ranged=b.units.find(u=>u.guardRole==='shooter')!;
  assert.ok(sortie&&reserve&&ranged);
  // A controlled, clear test battlefield; place defenders out of contact.
  for(const t of b.island.tiles.values()){t.h=0;t.ramp=-1;t.wall=false;t.tree=false;t.rock=false;}
  b.props=[];b.features=[];b.nextWave=Infinity;
  // Retain the generated map, but choose a centre with a target 12 units away.
  const center=b.island.tiles.get('0,0')!;
  const far=b.island.tiles.get('4,0')!;
  assert.ok(center&&far);
  const c=toWorld(center), f=toWorld(far);
  const set=(u:Unit,pos:{x:number;z:number})=>{u.x=pos.x;u.z=pos.z;u.tile=tileAt(b,pos.x,pos.z)!;u.home={...pos};u.foe=null;u.rising=0;u.cd=1e9;};
  b.units=[shooter,sortie,reserve,ranged];
  Object.assign(b.flag!,c,{tile:center});
  set(shooter,f);shooter.stun=1e9;shooter.home=undefined;
  set(sortie,c);set(reserve,{x:c.x,z:c.z-1.1});set(ranged,{x:c.x,z:c.z+1.1});
  const measure=(u:Unit)=>Math.hypot(u.x-u.home!.x,u.z-u.home!.z);
  for(let i=0;i<10;i++)step(b,.05);
  assert.ok(measure(sortie)<.1,'not triggered without ranged hits');
  hurt(b,reserve,8,shooter,true);
  for(let i=0;i<60;i++)step(b,.05);
  assert.ok(measure(sortie)>2,'sortie closes on distant shooter');
  assert.ok(measure(ranged)>1,'ranged defender advances to firing position');
  assert.ok(measure(reserve)<.5,'chief retains post');
  b.fortThreat=undefined;
  for(let i=0;i<120;i++)step(b,.05);
  assert.ok(measure(sortie)<.8,'sortie returns when threat expires');
  assert.ok(measure(reserve)<.5,'reserve still holds');
});

test('thrown axes gain their shield modifier and citadel sword pierce is distinct from bolts',()=>{
  const b=startBattle(makeIsland(8,'openfield'),newArmy(1,['axethrower','ironHouseGuard'],8),8);
  const axe=b.units.find(u=>u.kind==='axethrower')!, cross=b.units.find(u=>u.kind==='ironHouseGuard')!;
  const victim:Unit={...axe,id:9990,side:'enemy',kind:'swordsman',hp:1000,maxHp:1000,hero:false,gearShield:1,gearDef:0,star:false,perks:undefined,foe:null};
  b.units=[axe,cross,victim];
  hurt(b,victim,20,axe,true);
  assert.ok(Math.abs((1000-victim.hp)-(20-3)*.6*1.5)<1e-6,'shield bonus works on thrown axe');
  victim.kind='ironclad';victim.facing=Math.atan2(cross.x-victim.x,cross.z-victim.z);victim.hp=1000;
  hurt(b,victim,40,cross,false);
  assert.ok(Math.abs((1000-victim.hp)-(40-6*.8))<1e-6,'sword pierces only 20%');
  victim.hp=1000;hurt(b,victim,40,cross,true);
  assert.ok(Math.abs((1000-victim.hp)-(40-6*.15)*.5)<1e-6,'bolts pierce 85%');
});

test('a summoned foe pays no kill and no nearby experience', () => {
  const army = newArmy(1, ['spearman', 'spearman'], 5);
  const b = startBattle(makeIsland(5), army, 5);
  b.nextWave = Infinity;
  const [me, mate] = b.units.filter((u) => u.side === 'ally' && !u.hero);
  const foe = b.units.find((u) => u.side === 'enemy') ?? null;
  const target = foe ?? me;
  const make = (summoned: boolean) => { const o = { ...target, id: 900 + Number(summoned), side: 'enemy', hero: false, hp: 1, maxHp: 1, fallen: false, summoned, x: me.x, z: me.z, tile: me.tile } as Unit; b.units.push(o); return o; };
  mate.x = me.x; mate.z = me.z;
  hurt(b, make(true), 5, me, false, true);
  assert.equal(me.kills, 0); assert.equal(mate.near, 0);
  hurt(b, make(false), 5, me, false, true);
  assert.equal(me.kills, 1); assert.equal(mate.near, 1);
});

test('each hunted shaman stands behind spears that stop a charge', () => {
  const army = newArmy(1, ['spearman'], 9);
  for (const realm of ['dead', 'north', 'south', 'west'] as const) {
    army.route.realm = realm;
    const b = startBattle(makeIsland(9), army, 9, false, false, 'hunt');
    const shamans = b.units.filter((u) => u.marked);
    const guards = b.units.filter((u) => u.side === 'enemy' && u.braced);
    assert.equal(guards.length, shamans.length * GOAL.huntEscort, realm);
    for (const s of shamans) assert.equal(guards.filter((g) => g.home === s.home).length, GOAL.huntEscort, `${realm}: a guard by each shaman`);
  }
});

test('the contract sellsword keeps by the army by itself, covers it, and its kills pay gold', async () => {
  const { selfSteered, result: res, SELLSWORD_SQUAD } = await import('./battle.ts');
  const army = newArmy(1, ['spearman', 'spearman'], 11);
  army.relics = ['contract'];
  const b = startBattle(makeIsland(11), army, 11);
  b.nextWave = Infinity;
  const s = b.units.find((u) => u.sellsword)!;
  assert.ok(s && selfSteered(s) && s.squad === SELLSWORD_SQUAD);
  const ours = b.units.filter((u) => u.side === 'ally' && !u.sellsword);
  const x0 = ours.reduce((a, u) => a + u.x, 0) / ours.length, z0 = ours.reduce((a, u) => a + u.z, 0) / ours.length;
  const goal = [...b.island.tiles.values()].map(toWorld).filter((p) => { const d = Math.hypot(p.x - x0, p.z - z0); return d > 5 && d < 8; })
    .find((p) => { order(b, ours.map((u) => u.id), p); return ours.every((u) => u.march); })!;
  assert.ok(goal, 'somewhere to march to');
  for (let i = 0; i < 200; i++) step(b, 0.05);
  const cx = ours.reduce((a, u) => a + u.x, 0) / ours.length, cz = ours.reduce((a, u) => a + u.z, 0) / ours.length;
  assert.ok(Math.hypot(cx - x0, cz - z0) > 2.5, 'the army moved off');
  assert.ok(Math.hypot(s.x - cx, s.z - cz) < 4, 'it followed the army');
  s.kills = 3;
  assert.equal(res(b).kills.get(-1), 3, 'its kills count for gold');
  assert.ok(!res(b).xp.has(-1), 'but it learns nothing');
});

test('측면 우회: a fighter behind a friend already engaged walks round to an open side of the foe', () => {
  const army = newArmy(1, ['spearman'], 5);
  const battle = startBattle(makeIsland(5), army, 5);
  battle.nextWave = Infinity;
  const ally = battle.units.find((u) => u.side === 'ally' && !u.hero)!;
  // an open, level stretch: a plain tile whose ring of neighbours is plain and level too
  const open = (t: ReturnType<typeof tileAt>) => !!t && !t.wall && !t.tree && !t.rock && !t.mud && t.ramp < 0;
  const centre = [...battle.island.tiles.values()].find((t) => {
    if (!open(t)) return false;
    const c = toWorld(t);
    for (let a = 0; a < 12; a++) for (const r of [1.2, 2.4]) {
      const q = tileAt(battle, c.x + Math.sin(a / 12 * Math.PI * 2) * r, c.z + Math.cos(a / 12 * Math.PI * 2) * r);
      if (!open(q) || q!.h !== t.h) return false;
    }
    return true;
  })!;
  assert.ok(centre, 'an open level stretch exists');
  const c = toWorld(centre);
  const at = (dx: number) => ({ x: c.x + dx, z: c.z, tile: tileAt(battle, c.x + dx, c.z)! });
  const base = { ...ally, kind: 'swordsman' as const, post: null, lostFoe: undefined, rising: 0, fallen: false, think: 1e9, stun: 0, march: false, target: null, perks: undefined };
  const foe: Unit = { ...base, id: 99101, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, ...at(1), hp: 1e6, maxHp: 1e6, cd: 1e9, stun: 1e9, foe: null };
  const front: Unit = { ...base, id: 99102, ...at(0.25), hp: 1e6, maxHp: 1e6, cd: 1e9, stun: 1e9, foe };
  const back: Unit = { ...base, id: 99103, ...at(-0.5), hp: 1e6, maxHp: 1e6, cd: 1e9, foe };
  battle.units = [foe, front, back];
  for (let i = 0; i < 40; i++) step(battle, 0.05);
  const reachOf = (UNITS.swordsman.range ?? 0.8) + BATTLE.unitRadius;
  assert.ok(Math.hypot(back.x - foe.x, back.z - foe.z) <= reachOf, 'the rear fighter reaches the foe');
  assert.ok(Math.abs(back.z - foe.z) > BATTLE.unitRadius, 'it came round the side, not through its friend');
});

test('직선 이동: on open level ground a move order walks a straight line, not a hex-grid zigzag', () => {
  const army = newArmy(1, ['swordsman'], 9, undefined, undefined, 'dead');
  const battle = startBattle(makeIsland(9), army, 9);
  battle.nextWave = Infinity;
  const u = battle.units.find((o) => o.side === 'ally' && !o.hero)!;
  battle.units = [u];
  const plain = (x: number, z: number, h: number) => { const t = tileAt(battle, x, z); return !!t && !t.wall && !t.tree && !t.rock && t.ramp < 0 && t.h === h; };
  // a level stretch about five tiles long, at an angle off the hex axes, with room either side
  let from: { x: number; z: number } | null = null, to: { x: number; z: number } | null = null;
  const ang = 0.35;
  for (const t of battle.island.tiles.values()) {
    if (from) break;
    const a = toWorld(t), c = { x: a.x + Math.sin(ang) * 7, z: a.z + Math.cos(ang) * 7 };
    let ok = true;
    for (let k = 0; k <= 1 && ok; k += 0.05) for (const side of [-1.2, 0, 1.2]) {
      const x = a.x + (c.x - a.x) * k + Math.cos(ang) * side, z = a.z + (c.z - a.z) * k - Math.sin(ang) * side;
      if (!plain(x, z, t.h)) { ok = false; break; }
    }
    if (ok) { from = a; to = c; }
  }
  assert.ok(from && to, 'an open level stretch exists');
  u.x = from!.x; u.z = from!.z; u.tile = tileAt(battle, u.x, u.z)!; u.route = null; u.stun = 0; u.rising = 0;
  order(battle, [u.id], to!);
  const goal = { ...u.post! };
  const dx = goal.x - from!.x, dz = goal.z - from!.z, L = Math.hypot(dx, dz);
  let worst = 0;
  for (let i = 0; i < 200 && u.march; i++) {
    step(battle, 0.05);
    worst = Math.max(worst, Math.abs(((u.x - from!.x) * dz - (u.z - from!.z) * dx) / L));
  }
  assert.ok(!u.march, 'it arrived');
  assert.ok(worst < 0.15, `it kept to the straight line (strayed ${worst.toFixed(2)})`);
});

test('투척: a slinger on high ground sent on an attack-move throws at a foe below the cliff instead of walking past', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const army = newArmy(1, ['slinger'], seed);
    const battle = startBattle(makeIsland(seed), army, seed);
    battle.nextWave = Infinity;
    const u = battle.units.find((o) => o.side === 'ally' && !o.hero)!;
    // a high tile with an unjoined lower tile beside it (a cliff), and another high tile to walk to
    const tiles = [...battle.island.tiles.values()];
    let hi = null as null | typeof tiles[0], lo = null as null | typeof tiles[0], far = null as null | typeof tiles[0];
    for (const t of tiles) {
      if (t.wall || t.tree || t.ramp >= 0 || t.h < 1) continue;
      const below = tiles.find((o) => dist(o, t) === 1 && o.h === t.h - 1 && !o.wall && o.ramp < 0 && !linked(t, o));
      const on = tiles.find((o) => dist(o, t) === 2 && o.h === t.h && !o.wall && !o.tree);
      if (below && on) { hi = t; lo = below; far = on; break; }
    }
    if (!hi) continue;
    const a = toWorld(hi), c = toWorld(lo!);
    u.x = a.x; u.z = a.z; u.tile = hi; u.route = null; u.stun = 0; u.rising = 0; u.ammo = UNITS.slinger.ammo;
    const foe: Unit = { ...u, id: 99201, side: 'enemy', kind: 'skeleton', armyId: 0, hero: false, x: c.x, z: c.z, tile: lo!,
      post: null, foe: null, target: null, march: false, hp: 1e6, maxHp: 1e6, cd: 1e9, stun: 1e9, perks: undefined };
    battle.units = [u, foe];
    order(battle, [u.id], toWorld(far!), false, true);
    for (let i = 0; i < 60; i++) step(battle, 0.05);
    assert.equal(u.foe, foe, `seed ${seed}: it took the foe below as its target`);
    assert.ok((u.ammo ?? 0) < UNITS.slinger.ammo!, `seed ${seed}: it threw`);
    return;
  }
  assert.fail('no cliff found');
});

test('호송: after the first wave, the next waves rise as the cart rolls on, not on the clock', async () => {
  const { cartProgress, escortWaveAt } = await import('./battle.ts');
  const army = newArmy(1, ['swordsman', 'swordsman', 'swordsman'], 21);
  const b = startBattle(makeIsland(21), army, 21, false, false, undefined, undefined, 'escort');
  assert.equal(b.mode, 'escort');
  assert.ok(b.waves.length >= 2, 'more than one wave');
  // nobody walks with the cart: let the first wave rise, then stand a long time
  for (const u of b.units) if (u.side === 'ally') u.stun = 1e9;
  for (let t = 0; t < 120 && b.wave < 1; t += 0.05) step(b, 0.05);
  assert.equal(b.wave, 1, 'the first wave still rises on its timer');
  for (const u of b.units) if (u.side === 'enemy') u.fallen = true; // cleared
  for (let t = 0; t < 120; t += 0.05) step(b, 0.05);
  assert.equal(b.wave, 1, 'with the cart standing, no second wave however long it waits');
  // roll the cart past the second wave's mark by hand
  const need = escortWaveAt(1, b.waves.length);
  while (cartProgress(b) < need + 0.02 && b.cart!.i < b.cart!.path.length) { const to = b.cart!.path[b.cart!.i]; b.shrine!.x = to.x; b.shrine!.z = to.z; b.cart!.i++; }
  for (let t = 0; t < BATTLE.waveWarning + 1; t += 0.05) step(b, 0.05);
  assert.equal(b.wave, 2, 'the second wave rises once the cart passes its mark');
});

test('선 대형 + 진형: a square keeps its square along the drawn line; free formation still fills the line', async () => {
  const { lineOrder, setFormation } = await import('./battle.ts');
  const army = newArmy(1, Array(9).fill('swordsman'), 31);
  const b = startBattle(makeIsland(31), army, 31);
  b.nextWave = Infinity;
  const men = b.units.filter((u) => u.side === 'ally' && !u.hero);
  const ids = men.map((u) => u.id);
  const c = { x: men[0].x, z: men[0].z }, a = { x: c.x - 4, z: c.z }, e = { x: c.x + 4, z: c.z };
  const spread = () => { const xs = men.map((u) => u.post!.x), zs = men.map((u) => u.post!.z); return [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)]; };
  setFormation(b, ids, 'square');
  lineOrder(b, ids, a, e);
  const [w1, d1] = spread();
  assert.ok(w1 < 3 && d1 > 1, `square: a block, not a long line (w ${w1.toFixed(2)}, d ${d1.toFixed(2)})`);
  setFormation(b, ids, 'base');
  lineOrder(b, ids, a, e);
  const [w2, d2] = spread();
  assert.ok(w2 > 5 && d2 < 0.5, `free: one long rank along the line (w ${w2.toFixed(2)}, d ${d2.toFixed(2)})`);
});

test('무덤 봉인: dragging the fight out never pays more kills than the scouted host', async () => {
  const { result } = await import('./battle.ts');
  const army = newArmy(1, Array(7).fill('swordsman'), 41); army.route.realm = 'dead';
  const b = startBattle(makeIsland(41), army, 41, false, false, 'seal');
  assert.equal(b.goal, 'seal');
  const host = b.pool!.length;
  b.seals = b.seals!.map(() => -1e9); // the graves are never shut: the dead keep coming
  b.hunt = true;
  for (const u of b.units) if (u.side === 'ally') { u.hp = u.maxHp = 1e7; }
  for (let t = 0; t < 900; t += 0.05) step(b, 0.05);
  const r = result(b);
  const kills = [...r.kills.values(), ...r.heroKills.values()].reduce((a, c) => a + c, 0);
  const felled = b.units.filter((u) => u.side === 'enemy' && u.fallen).length;
  assert.ok(felled > host, `the stream went on past the host (${felled} > ${host})`);
  assert.ok(kills <= host, `paid kills ${kills} stay within the host of ${host}`);
});

for (const realm of ['bandits', 'pirates'] as const) test(`${realm} 구출형 목표: the cages / chests send only the island's own host, then no more`, () => {
  const army = newArmy(1, Array(7).fill('swordsman'), 41); army.route.realm = realm;
  const b = startBattle(makeIsland(41), army, 41, false, false, 'seal');
  const host = b.pool!.length;
  b.seals = b.seals!.map(() => -1e9); // never freed: still nothing more comes once the host is out
  for (const u of b.units) if (u.side === 'ally') { u.hp = u.maxHp = 1e7; }
  let risen = 0;
  for (let t = 0; t < 600; t += 0.05) { step(b, 0.05); risen += b.events.filter((e) => e.type === 'rise').length; b.events.length = 0; }
  assert.equal(risen, host, `${realm}: ${risen} came, the host was ${host}`);
});

test('포로: a prisoner called into a won fight gets a battle record, and can earn a name like a soldier', async () => {
  const { recordBattleHistory, awardVeteranNames } = await import('./army.ts');
  const army = newArmy(1, ['swordsman'], 51);
  const p = { id: 7001, kind: 'skeleton' as const, xp: 0, squad: 1, tier: 1 };
  army.prisoners = [p];
  const res = { won: true, kills: new Map([[p.id, 4]]), xp: new Map([[p.id, 10]]), heroKills: new Map(), fallen: [], fallenHeroes: [] } as any;
  recordBattleHistory(army, res);
  assert.equal((p as any).history?.battles, 1);
  assert.equal((p as any).history?.kills, 4);
  (p as any).history = { battles: 99, kills: 999, survived: 99, falls: 0, bestIsland: 9 };
  let named = false;
  for (let island = 1; island < 400 && !named; island++) { army.island = island; named = awardVeteranNames(army, res).named.includes(p as any); }
  assert.ok(named && (p as any).name, 'a long-serving prisoner is given a name');
});

test('망자 무리: a wave of the dead of three or more marches as one band, then breaks on the living', () => {
  for (const seed of [61, 62, 63, 64, 65]) {
    const army = newArmy(1, Array(7).fill('swordsman'), seed);
    army.route.row = 6; army.island = 7;
    const b = startBattle(makeIsland(seed), army, seed);
    if (b.goal || b.mode || b.shrine) continue;
    for (let t = 0; t < 20 && b.wave < 1; t += 0.05) step(b, 0.05);
    const wave = b.units.filter((u) => u.side === 'enemy' && u.wave === 0);
    if (wave.length < 3) continue;
    assert.ok(wave.every((u) => u.band !== undefined), `seed ${seed}: the risen wave is one band`);
    for (let t = 0; t < 120 && wave.some((u) => u.band !== undefined && !u.fallen); t += 0.05) step(b, 0.05);
    assert.ok(wave.every((u) => u.band === undefined || u.fallen), `seed ${seed}: the band broke to fight`);
    return;
  }
  assert.fail('no plain dead battle with a big enough first wave');
});

test('the order line is the way walked: straight where the ground allows, and the soldier keeps to it', async () => {
  const { plannedWay } = await import('./battle.ts');
  const segDist = (p: { x: number; z: number }, a: { x: number; z: number }, c: { x: number; z: number }) => { const dx = c.x - a.x, dz = c.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)); return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz); };
  let straight = 0, near = 0, runs = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const army = newArmy(2, ['conscript'], seed), b = startBattle(makeIsland(seed), army, seed);
    b.nextWave = Infinity;
    for (const u of b.units) if (u.side === 'enemy' || u.hero) u.fallen = true;
    const u = b.units.find((x) => x.side === 'ally' && !x.fallen)!;
    const tiles = [...b.island.tiles.values()].filter((t) => !t.wall && !t.tree);
    order(b, [u.id], toWorld(tiles[(seed * 37) % tiles.length]));
    const way = plannedWay(b, u, u.post!);
    assert.deepEqual(way.at(-1), { x: u.post!.x, z: u.post!.z });
    if (way.length === 2) straight++;
    let worst = 0;
    for (let i = 0; i < 1200 && Math.hypot(u.x - u.post!.x, u.z - u.post!.z) > 0.3; i++) { step(b, 0.05); worst = Math.max(worst, Math.min(...way.slice(1).map((c, k) => segDist(u, way[k], c)))); }
    runs++; if (worst < 1) near++;
  }
  assert.ok(straight >= 4, 'many orders are a single straight line');
  assert.ok(near >= runs - 3, `the soldier keeps near the line drawn (${near}/${runs})`);
});

test('무빙 샷: a mounted archer on a move order keeps riding and shoots what comes in reach; a foot archer only walks', () => {
  const run = (kind: 'horseArcher' | 'longbow') => {
    for (let seed = 1; seed < 40; seed++) {
      const army = newArmy(2, [kind], seed), b = startBattle(makeIsland(seed), army, seed);
      b.nextWave = Infinity;
      const u = b.units.find((x) => x.kind === kind)!;
      for (const x of b.units) if (x !== u) x.fallen = true;
      // a straight, open run of 6 ahead, a foe standing 3 off its side half way
      const to = { x: u.x + 6, z: u.z }, mid = { x: u.x + 3, z: u.z + 3 };
      const open = (p: { x: number; z: number }) => { const t = tileAt(b, p.x, p.z); return !!t && !t.wall && !t.tree && t.h === u.tile.h && t.ramp < 0; };
      if (![0.25, 0.5, 0.75, 1].every((k) => open({ x: u.x + 6 * k, z: u.z })) || !open(mid)) continue;
      const foe = addUnitAt(b, 'enemy', 'skeleton', mid.x, mid.z);
      foe.hp = foe.maxHp = 1e4; foe.stun = 1e9;
      order(b, [u.id], to);
      const x0 = u.x;
      let shot = false;
      for (let i = 0; i < 80 && u.march; i++) { step(b, 0.05); if (u.march && b.events.some((e) => e.type === 'shoot' && e.id === u.id)) shot = true; b.events.length = 0; }
      return { moved: u.x - x0, shot };
    }
    throw new Error('no open ground');
  };
  const rider = run('horseArcher'), foot = run('longbow');
  assert.ok(rider.shot && rider.moved > 3, `rider ${JSON.stringify(rider)}`);
  assert.ok(!foot.shot, 'a foot archer on a move order holds its shots till it arrives');
});


test('directional combat preserves armour, weakens shield protection laterally and bypasses it from behind',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['swordsman'],23),23);
  b.nextWave=Infinity;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const holder=b.units.find(u=>u.kind==='swordsman')!;
  const attacker:Unit={...holder,id:99021,side:'enemy',kind:'swordsman',hero:false,perks:undefined,gearShield:undefined,gearDef:undefined};
  Object.assign(holder,{x:0,z:0,tile:tileAt(b,0,0)!,facing:0,gearShield:undefined,gearDef:undefined,perks:undefined,hp:1000,maxHp:1000});
  b.units=[holder,attacker]; b.rand=()=>.9;
  const damage=(x:number,z:number,ranged:boolean)=>{
    Object.assign(attacker,{x,z,tile:tileAt(b,x,z)!});holder.hp=1000;
    hurt(b,holder,20,attacker,ranged);return 1000-holder.hp;
  };
  assert.equal(attackArc(holder,{x:0,z:1}),'front');
  assert.equal(attackArc(holder,{x:1,z:0}),'side');
  assert.equal(attackArc(holder,{x:0,z:-1}),'rear');
  assert.equal(attackArc(holder,holder),'front');
  const approx=(a:number,c:number)=>assert.ok(Math.abs(a-c)<1e-6,`${a} != ${c}`);
  approx(damage(0,1,false),17);approx(damage(1,0,false),19);approx(damage(0,-1,false),21);
  approx(damage(0,3,true),17*.6);approx(damage(3,0,true),17*.8);approx(damage(0,-3,true),17);
  // Enemy defenders use exactly the same directional rules.
  holder.side='enemy';attacker.side='ally';
  approx(damage(0,1,false),17);approx(damage(0,-1,false),21);
});
test('a held infantry unit cannot instantly reverse its combat facing',()=>{
  const {b,ally,enemy}=withdrawalFixture();
  ally.hold=true;ally.facing=0;ally.cd=0;ally.stun=0;
  enemy.x=ally.x;enemy.z=ally.z-.6;enemy.tile=ally.tile;enemy.stun=1e9;
  ally.foe=enemy;b.dt=.05;b.t=1;
  strikeFor(b,ally,enemy);
  assert.ok(Math.abs(ally.facing)<.5);
  assert.ok(!b.events.some(e=>e.type==='attack'&&e.id===ally.id));
  for(let i=0;i<12;i++){b.t+=.05;strikeFor(b,ally,enemy);}
  assert.ok(b.events.some(e=>e.type==='attack'&&e.id===ally.id),'turn completes and normal attack resumes');
});
test('realm-specific mounted target weighting respects spears, range and player orders',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['spearman','crossbow'],23),23);b.nextWave=Infinity;b.realm='lion';
  const spear=b.units.find(u=>u.kind==='spearman')!,bow=b.units.find(u=>u.kind==='crossbow')!;
  const knight:Unit={...spear,id:99022,side:'enemy',kind:'lionKnight',hero:false,post:null,foe:null,target:null};
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  pos(knight,0,0);pos(spear,4,0);pos(bow,0,5);b.units=[knight,spear,bow];
  assert.ok(realmTargetWeight(b,knight,bow)<realmTargetWeight(b,knight,spear));
  pos(spear,0,4);
  assert.ok(realmTargetWeight(b,knight,bow)>=1,'protected ranged troop is not treated as exposed');
  pos(bow,0,10);
  assert.equal(realmTargetWeight(b,knight,bow),1,'does not expand acquisition range');
  assert.equal(realmTargetWeight(b,spear,knight),1,'player unit unchanged');
  b.mode='breach';pos(bow,0,5);assert.equal(realmTargetWeight(b,knight,bow),1,'special objectives retain existing AI');
});

test('ordinary lance charge is stopped only by a frontal spear, not by a spear facing away',()=>{
  for(const front of [true,false]){
    const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['spearman'],23),23);
    b.nextWave=Infinity;
    for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
    const spear=b.units.find(u=>u.kind==='spearman')!;
    const rider:Unit={...spear,id:99023,side:'enemy',kind:'boneRider',hero:false,stun:0,cd:0,rising:0,hp:1e6,maxHp:1e6,foe:null,target:null,post:null,think:0,route:null};
    const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
    pos(rider,-15,0);pos(spear,0,0);spear.facing=front?-Math.PI/2:Math.PI/2;spear.stun=1e9;spear.hp=spear.maxHp=1e6;
    b.units=[spear,rider];b.rand=()=>.1;
    for(let i=0;i<180&&!b.events.some(e=>e.type==='attack'&&e.id===rider.id);i++)step(b,.05);
    assert.ok(b.events.some(e=>e.type==='attack'&&e.id===rider.id&&e.charge));
    assert.equal(b.events.some(e=>e.type==='counter'&&e.id===rider.id&&e.word==='저지!'),front);
    assert.equal(spear.hp<1e6,!front);
  }
});

test('royal cavalry selects an exposed shooter, and a nearby spear screen changes its preference',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['spearman','crossbow'],23),23);
  b.nextWave=Infinity;b.realm='lion';b.t=10;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const spear=b.units.find(u=>u.kind==='spearman')!,bow=b.units.find(u=>u.kind==='crossbow')!;
  const rider:Unit={...spear,id:99024,side:'enemy',kind:'lionKnight',hero:false,stun:0,cd:0,rising:0,foe:null,target:null,post:null,think:0};
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  pos(rider,0,0);pos(spear,4,0);pos(bow,0,5);spear.stun=bow.stun=1e9;b.units=[spear,bow,rider];
  step(b,.05);assert.equal(rider.foe,bow);
  pos(spear,0,3);pos(bow,0,5);rider.think=0;
  step(b,.05);assert.equal(rider.foe,spear);
});
test('a wounded white-cross infantryman may regroup once, then resumes normal combat',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['spearman'],23),23);
  b.nextWave=Infinity;b.realm='white';b.t=10;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const foe=b.units.find(u=>u.kind==='spearman')!;
  const man:Unit={...foe,id:99025,side:'enemy',kind:'whiteSpear',hero:false,stun:0,cd:0,rising:0,foe,post:null,think:100,hp:20,maxHp:70};
  const mate:Unit={...man,id:99026,stun:1e9,hp:70};
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  pos(man,0,0);pos(mate,-2.5,0);pos(foe,3,0);foe.stun=1e9;b.units=[foe,man,mate];
  step(b,.05);assert.ok(man.regroup);assert.ok(man.regrouped);
  const start=man.x;
  for(let i=0;i<35;i++)step(b,.05);
  assert.ok(man.x<start,'moves toward friendly rear');
  assert.equal(man.regroup,undefined,'bounded regroup completed');
  assert.equal(man.regrouped,true);
  for(let i=0;i<70;i++)step(b,.05);
  assert.equal(b.events.filter(e=>e.type==='counter'&&e.id===man.id&&e.word==='재집결!').length,1);
});

test('command doctrine profiles actual weapons, available roles and faction preferences', async()=>{
  const {threatProfile,chooseDoctrine,assignCommandRoles}=await import('./enemyDoctrine.ts');
  const own=[{id:1,kind:'lionKnight',ranged:false},{id:2,kind:'swordsman',ranged:false},{id:3,kind:'whiteXbow',ranged:true},{id:4,kind:'whiteSpear',ranged:false},{id:5,kind:'whiteSpear',ranged:false},{id:6,kind:'lionKnight',ranged:false}] as const;
  const seen=(kind:Unit['kind'],ranged=false)=>Array.from({length:4},()=>({kind,ranged}));
  assert.equal(threatProfile(seen('crossbow',true)).dominant,'ranged');
  assert.equal(threatProfile(seen('spearman')).dominant,'spear');
  assert.equal(threatProfile(seen('lancer')).dominant,'cavalry');
  assert.equal(threatProfile(seen('swordsman')).dominant,'shield');
  assert.equal(threatProfile(seen('ironclad')).dominant,'armour');
  assert.equal(threatProfile(seen('spearman').slice(0,2)).dominant,'mixed');
  assert.equal(threatProfile([...seen('crossbow',true),...seen('spearman')]).dominant,'mixed');
  assert.equal(chooseDoctrine('north','ranged',own),'shieldAdvance');
  assert.equal(chooseDoctrine('white','ranged',own),'screenedFire');
  assert.equal(chooseDoctrine('lion','ranged',own),'mountedFlank');
  assert.equal(chooseDoctrine('dead','ranged',own),'normal');
  assert.equal(chooseDoctrine('lion','spear',own.filter(o=>o.kind==='lionKnight')),'normal');
  assert.equal(chooseDoctrine('lion','shield',own.filter(o=>o.kind==='swordsman')),'normal');
  assert.equal(chooseDoctrine('white','cavalry',own.filter(o=>o.ranged)),'rangedProbe');
  const roles=assignCommandRoles('pikeScreen',own);
  assert.equal(roles[4],'screen');assert.equal(roles[5],'reserve');
  assert.equal(roles[3],'fire');
  assert.equal(Object.values(assignCommandRoles('mountedFlank',own)).filter(x=>x==='flank').length,2);
  assert.equal(assignCommandRoles('rangedProbe',own,'spear')[1],'reserve');
});

test('a local command changes only after observation and preparation; no RNG, distant or special battle orders',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['crossbow','crossbow','crossbow','crossbow'],23),23);
  b.nextWave=Infinity;b.realm='lion';b.t=1;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const allies=b.units.filter(u=>u.side==='ally'&&u.kind==='crossbow');
  b.units=[...allies];
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  allies.forEach((u,i)=>{pos(u,6,i-1);u.stun=1e9});
  const riders=['lionKnight','lionKnight','lionSword','lionBow','lionSword'] as const;
  const men=riders.map((k,i)=>{const u=addUnitAt(b,'enemy',k,-1,i-2);u.rearGroup=101;return u;});
  const oldRand=b.rand;b.rand=()=>{throw Error('command consumed RNG')};
  updateEnemyCommands(b);assert.equal(b.enemyCommands?.[101]?.doctrine,'mountedFlank');
  assert.equal(activeEnemyCommand(b,men[0]),undefined);
  b.t=2;assert.equal(activeEnemyCommand(b,men[0])?.doctrine,'mountedFlank');
  const original=men[0].z;
  b.rand=oldRand;
  for(let i=0;i<10;i++)step(b,.05);
  assert.ok(men.every(u=>!u.commandMove?.at),'no false flank without a pinned front');
  assert.ok(Math.abs(men[0].z-original)>.1||men[0].x>-1,'normal movement continues');
  allies.forEach((u,i)=>{u.kind='spearman';pos(u,6,i-1);});
  b.t=5;updateEnemyCommands(b);assert.equal(b.enemyCommands?.[101]?.threat,'ranged');
  b.t=7;men.forEach((u,i)=>{pos(u,-1,i-2);u.flee=false;u.hp=u.maxHp;u.rising=0;u.guard=undefined;u.home=undefined;u.roam=undefined;});updateEnemyCommands(b);assert.equal(b.enemyCommands?.[101]?.threat,'spear');
  b.t=8;assert.equal(activeEnemyCommand(b,men[0])?.doctrine,'rangedProbe');
  assert.ok(commandTargetWeight(b,men[0],allies[0])>=1);
  b.hunt=true;assert.equal(activeEnemyCommand(b,men[0]),undefined);b.hunt=false;
  b.t=13;allies.forEach(u=>pos(u,25,0));updateEnemyCommands(b);assert.equal(b.enemyCommands?.[101],undefined);
});

test('command role budgets are shared and a spear-heavy enemy never receives a cavalry flank fallback',async()=>{
  const {chooseDoctrine,assignCommandRoles}=await import('./enemyDoctrine.ts');
  const roster=[
    {id:1,kind:'lionKnight',ranged:false},{id:2,kind:'whiteSpear',ranged:false},
    {id:3,kind:'whiteSpear',ranged:false},{id:4,kind:'whiteXbow',ranged:true},
    {id:5,kind:'swordsman',ranged:false},{id:6,kind:'lionKnight',ranged:false},
  ] as const;
  // Use a known fast unshielded foot troop to force the wide fallback.
  const mobile={id:7,kind:'lionHound' as const,ranged:false};
  const own=[...roster.slice(0,6),mobile];
  for(let n=3;n<=own.length;n++){
    const group=own.slice(0,n);
    for(const doctrine of ['pikeScreen','screenedFire','rangedProbe','shieldAdvance','wideAttack','mountedFlank'] as const){
      const roles=assignCommandRoles(doctrine,group,'spear');
      assert.ok(Object.values(roles).filter(r=>r==='screen'||r==='reserve'||r==='flank').length<=Math.floor(n/3),doctrine);
    }
  }
  const group=[roster[0],roster[5],mobile];
  assert.equal(chooseDoctrine('lion','spear',group),'wideAttack');
  const roles=assignCommandRoles('wideAttack',group,'spear');
  assert.equal(roles[1],'front');assert.equal(roles[6],'front');assert.equal(roles[7],'flank');
});

test('command detour is permanently cancelled by a blocked route or a stun in the same directive',()=>{
  for(const interruption of ['wall','stun','contact','role'] as const){
    const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['crossbow','crossbow','crossbow'],23),23);
    b.nextWave=Infinity;b.realm='lion';b.t=1;
    for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
    const allies=b.units.filter(u=>u.side==='ally'&&u.kind==='crossbow');b.units=[...allies];
    const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
    allies.forEach((u,i)=>{pos(u,6,i-1);u.stun=1e9});
    const men=(['lionKnight','lionSword','lionBow'] as const).map((kind,i)=>{const u=addUnitAt(b,'enemy',kind,-1,i*2);u.rearGroup=101;return u;});
    updateEnemyCommands(b);b.t=2;
    const rider=men[0],plan=activeEnemyCommand(b,rider)!;assert.equal(plan.roles[rider.id],'flank');
    const dest={x:-1,z:-2};
    rider.commandMove={revision:plan.revision,role:'flank',at:dest,until:3.8};
    const tile=tileAt(b,dest.x,dest.z)!;
    if(interruption==='wall')tile.wall=true;
    if(interruption==='stun')rider.stun=.1;
    if(interruption==='contact')pos(allies[0],0,0);
    if(interruption==='role')plan.roles[rider.id]='front';
    step(b,.05);assert.equal(rider.commandMove?.at,undefined,interruption);
    tile.wall=false;rider.stun=0;pos(allies[0],6,-1);plan.roles[rider.id]='flank';
    step(b,.05);assert.equal(rider.commandMove?.at,undefined,'must not resume '+interruption);
  }
});

test('an opaque wall prevents observation and loss of the first scout does not change a stable doctrine variant',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['crossbow','crossbow','crossbow'],23),23);
  b.nextWave=Infinity;b.realm='wolf';b.t=1;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const allies=b.units.filter(u=>u.side==='ally'&&u.kind==='crossbow');b.units=[...allies];
  allies.forEach((u,i)=>Object.assign(u,{x:5,z:i-1,tile:tileAt(b,5,i-1)!}));
  const men=(['lionSword','lionKnight','lionSword','lionBow','lionKnight'] as const).map((kind,i)=>{const u=addUnitAt(b,'enemy',kind,-2,(i-2)*.4);u.rearGroup=7;return u;});
  const wall=new Set<ReturnType<typeof tileAt>>();
  for(let z=-4;z<=4;z+=.1)wall.add(tileAt(b,1,z));
  for(const t of wall)if(t)t.wall=true;
  updateEnemyCommands(b);assert.equal(b.enemyCommands?.[7],undefined);
  for(const t of wall)if(t)t.wall=false;
  b.t=7;updateEnemyCommands(b);const first=b.enemyCommands?.[7];assert.ok(first);assert.equal(first.doctrine,'rangedProbe');
  men[0].fallen=true;b.t=13;updateEnemyCommands(b);
  assert.equal(b.enemyCommands?.[7]?.doctrine,first.doctrine);
  assert.equal(b.enemyCommands?.[7]?.revision,first.revision);
});

test('a flank opens only behind real front pressure and stops when support falls',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['crossbow','crossbow','crossbow','swordsman'],23),23);
  b.nextWave=Infinity;b.realm='lion';b.t=1;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  const allies=b.units.filter(u=>u.side==='ally'&&!u.hero);b.units=[...allies];
  const front=allies.find(u=>u.kind==='swordsman')!,bows=allies.filter(u=>u.kind==='crossbow');
  pos(front,3,2);bows.forEach((u,i)=>pos(u,5+i*.5,-.5+i*.3));allies.forEach(u=>u.stun=1e9);
  const rider=addUnitAt(b,'enemy','lionKnight',0,0);
  const support=addUnitAt(b,'enemy','lionSword',2.3,2);
  const mate=addUnitAt(b,'enemy','lionBow',0,2);
  for(const u of [rider,support,mate])u.rearGroup=101;
  support.foe=front;support.think=10;support.cd=10;
  updateEnemyCommands(b);b.t=2;
  assert.equal(activeEnemyCommand(b,rider)?.doctrine,'mountedFlank');
  step(b,.05);
  assert.ok(rider.commandMove?.at,'supported flank has an actual waypoint');
  assert.equal(rider.commandMove?.supportId,support.id);
  assert.ok(b.events.some(e=>e.type==='counter'&&e.id===rider.id&&e.word==='기동부대 우회!'));
  support.fallen=true;step(b,.05);
  assert.equal(rider.commandMove?.at,undefined);
  assert.ok(!rider.fallen);
});

test('fire assessment accounts for armour, shield orientation and available HP, not armour class alone',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['swordsman','crossbow'],23),23);
  b.realm='west';b.nextWave=Infinity;b.t=2;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const x=addUnitAt(b,'enemy','ironXbow',0,0),shield=b.units.find(u=>u.kind==='swordsman')!;
  Object.assign(shield,{x:4,z:0,tile:tileAt(b,4,0)!,facing:-Math.PI/2});
  const front=commandShotValue(b,x,shield);
  shield.facing=Math.PI/2;
  const rear=commandShotValue(b,x,shield);
  assert.ok(rear>front);
  shield.gearDef=12;assert.ok(commandShotValue(b,x,shield)<rear);
  shield.standUntil=3;assert.equal(commandShotValue(b,x,shield),0);
});

function operationFixture(){
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['crossbow','crossbow','swordsman'],23),23);
  b.nextWave=Infinity;b.realm='lion';b.t=1;b.foeMight=1;
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const allies=b.units.filter(u=>u.side==='ally'&&!u.hero);b.units=[...allies];
  const pos=(u:Unit,x:number,z:number)=>Object.assign(u,{x,z,tile:tileAt(b,x,z)!});
  const pinned=allies.find(u=>u.kind==='swordsman')!,bows=allies.filter(u=>u.kind==='crossbow');
  pos(pinned,3,0);pos(bows[0],5,0);pos(bows[1],6,1);allies.forEach(u=>{u.stun=1e9;u.hp=1e6;u.maxHp=1e6;});
  const front=[addUnitAt(b,'enemy','lionSword',2.3,0),addUnitAt(b,'enemy','lionSword',3,.8)];
  const mobile=[addUnitAt(b,'enemy','lionKnight',0,-.8),addUnitAt(b,'enemy','lionKnight',0,.8)];
  const fire=[addUnitAt(b,'enemy','lionBow',-1,-2),addUnitAt(b,'enemy','lionBow',-1,2)];
  [...front,...mobile,...fire].forEach((u,i)=>{u.rearGroup=i<3?101:102;u.cd=10;});
  front.forEach(u=>{u.foe=pinned;u.think=10;});
  return {b,pinned,bows,front,mobile,fire,pos};
}
test('a coordinated mobile element uses one target and shared flank side only after two front soldiers engage',()=>{
  const {b,pinned,bows,front,mobile}=operationFixture();
  front[1].foe=null;updateEnemyOperations(b);assert.deepEqual(b.enemyOperations,[]);
  front[1].foe=pinned;b.t=1.5;updateEnemyOperations(b);
  const op=b.enemyOperations?.[0];assert.ok(op);assert.equal(op.kind,'flank');
  assert.equal(op.target,bows[0].id);assert.equal(op.pinned,pinned.id);
  assert.deepEqual(new Set(op.mobile),new Set(mobile.map(u=>u.id)));
  const initial=mobile.map(u=>u.x);
  step(b,.05);
  assert.ok(mobile.every((u,i)=>u.operationMove?.id===op.id&&u.x>initial[i]),'both move in the same simulation tick');
  assert.equal(b.events.filter(e=>e.type==='counter'&&e.word==='별동대 협공!').length,1);
  for(const u of front)u.fallen=true;
  step(b,.05);
  assert.ok(mobile.every(u=>u.operationMove?.done),'both abandon the joint command when the front collapses');
});
test('group attacks cannot release on hidden or spear-protected routes, small groups, or special missions',()=>{
  for(const obstacle of ['spear','small','boss','wall'] as const){
    const {b,pinned,bows,mobile}=operationFixture();
    if(obstacle==='spear'){pinned.kind='spearman';}
    if(obstacle==='small')mobile[1].fallen=true;
    if(obstacle==='boss')b.boss=true;
    if(obstacle==='wall')for(let z=-3;z<=3;z+=.1){const t=tileAt(b,1,z);if(t)t.wall=true;}
    updateEnemyOperations(b);
    assert.ok(!(b.enemyOperations??[]).some(op=>op.kind==='flank'),obstacle);
  }
});
test('a support volley assigns ready shooters to a common finishable target without changing cooldowns',()=>{
  const {b,pinned,mobile,fire,bows,pos}=operationFixture();
  for(const u of mobile){u.kind='lionSword';u.rearGroup=102;}
  pinned.hp=6;pinned.maxHp=100;bows.forEach((u,i)=>pos(u,14,i));
  for(const u of fire)u.cd=.3;
  updateEnemyOperations(b);
  const op=b.enemyOperations?.find(op=>op.kind==='volley');assert.ok(op);
  assert.equal(op.target,pinned.id);assert.equal(op.fire.length,2);
  assert.ok(fire.every(u=>u.cd===.3),'no cooldown reset');
});

test('a two-member operation also aborts when one of the mobile soldiers is lost',()=>{
  const {b,mobile}=operationFixture();
  updateEnemyOperations(b);assert.ok(b.enemyOperations?.length);
  step(b,.05);assert.ok(mobile[1].operationMove);
  mobile[0].fallen=true;step(b,.05);
  assert.equal(mobile[1].operationMove?.done,true);
  assert.equal(mobile[1].operationMove?.failed,true);
});

test('나무 곁: 엄폐는 나무 칸이 아니라 실제 나무 줄기 가까이에서만',()=>{
  const b=startBattle(makeContinentalBattlefield(23,'openfield'),newArmy(1,['conscript'],23),23);
  for(const t of b.island.tiles.values())Object.assign(t,{h:0,ramp:-1,wall:false,tree:false,rock:false,mud:false});
  const t=tileAt(b,0,0)!; t.tree=true;
  const p=propAt(t), c=toWorld(t);
  assert.ok(nearTree(b,p.x+0.5,p.z), '줄기 옆');
  const far={x:c.x-(p.x-c.x)*0.9,z:c.z-(p.z-c.z)*0.9}; // the far side of the same tile
  assert.equal(tileAt(b,far.x,far.z),t);
  assert.ok(!nearTree(b,far.x,far.z), '같은 칸이라도 나무에서 멀면 엄폐 없음');
});

test('전술 성공·위험 병사: 일제 사격·화살 막기를 세고, 다친 채 붙잡힌 병사를 위험으로 표시한다', async () => {
  const { addUnitAt, hurt } = await import('./battle.ts');
  const b = startBattle(makeIsland(21), newArmy(1, ['conscript'], 21), 21);
  const me = b.units.find((u) => u.side === 'ally' && !u.hero)!;
  const foe = addUnitAt(b, 'enemy', 'thrall', me.x + 1, me.z); foe.rising = 0; foe.maxHp = foe.hp = 1e6;
  // 일제 사격: three different shooters on one foe within a breath
  const bows = [0, 1, 2].map((i) => addUnitAt(b, 'ally', 'crossbow', me.x - 4, me.z + i));
  b.events = [];
  for (const w of bows) hurt(b, foe, 5, w, true);
  assert.equal(b.tally?.tactics?.volley, 1);
  assert.ok(b.events.some((e) => e.type === 'tactic' && e.kind === 'volley'), '처음은 바로 알린다');
  for (const w of bows) hurt(b, foe, 5, w, true);
  assert.equal(b.tally?.tactics?.volley, 2, '계속 센다');
  assert.equal(b.events.filter((e) => e.type === 'tactic').length, 1, '알림은 몇 초에 한 번');
  // 위험 병사: hurt and caught, then whole again
  me.hp = me.maxHp * 0.2;
  step(b, 0.3);
  assert.ok(me.danger, '체력 20%에 적이 붙어 있다');
  me.hp = me.maxHp; b.dangerAt = 0; step(b, 0.01);
  assert.ok(!me.danger);
});
