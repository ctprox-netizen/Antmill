import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newArmy } from './army.ts';
import { addUnitAt, startBattle, step, tileAt, type Unit, type GeneralMove } from './battle.ts';
import { ISLE_BOSSES, ISLE_MOVES, foeRealm } from './data.ts';
import { makeIsland } from './island.ts';
import { Figure } from './figure.ts';
import { toWorld } from './hex.ts';

function arena(kind: typeof ISLE_BOSSES[number], distance: number) {
  const a = newArmy(1,['conscript'],101);
  a.heroes = [];
  const island = makeIsland(101,'plain');
  for (const t of island.tiles.values()) Object.assign(t,{ h:0, tree:false, rock:false, wall:false });
  const b = startBattle(island,a,101);
  Object.assign(b,{waves:[[kind]],tiers:[[1]],powers:[[1]],nextWave:0,captain:-1,tactics:[],huts:undefined});
  step(b,.05);
  const boss = b.units.find(u=>u.kind===kind)!, target = b.units.find(u=>u.side==='ally')!;
  assert.ok(boss.gen);
  const center = toWorld([...island.tiles.values()].sort((x,y)=>Math.hypot(toWorld(x).x,toWorld(x).z)-Math.hypot(toWorld(y).x,toWorld(y).z))[0]);
  function put(u:Unit,dx:number,dz:number) {
    const x=center.x+dx, z=center.z+dz, tile=tileAt(b,x,z);
    assert.ok(tile);
    Object.assign(u,{x,z,tile,rising:0,foe:null,post:null,kv:undefined});
  }
  put(boss,0,0); put(target,0,distance);
  target.hp=target.maxHp=500; target.stun=50;
  boss.gen.sweepAt=boss.gen.chargeAt=0;
  boss.cd=30;
  const events=(move:GeneralMove)=>b.events.filter(e=>e.type==='boss' && e.move===move);
  const run=(seconds:number)=>{ for(let i=0;i<Math.round(seconds*20);i++) step(b,.05); };
  return {b,boss,target,put,events,run};
}

test('island bosses have their own models and lead their own realm',()=>{
  for (const kind of ISLE_BOSSES) {
    assert.equal(foeRealm(kind),kind==='varkan'?'bandits':'pirates');
    const f=new Figure(kind);
    f.play(kind==='varkan'?'sweep':'heavySpin');
    f.update(.1,false);
    f.root.updateMatrixWorld(true);
    f.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    f.dispose();
  }
});

test('Varkan locks a lane and the first soldier intercepts the bolt',()=>{
  const {b,boss,target,events,run}=arena('varkan',5);
  run(.1);
  assert.equal(events('boltAim').length,1);
  const cover=addUnitAt(b,'ally','guardsman',boss.x,boss.z+2,1);
  cover.stun=5;
  run(ISLE_MOVES.bolt.wind);
  assert.equal(events('boltFire').length,1);
  assert.ok(cover.hp<cover.maxHp);
  assert.equal(target.hp,target.maxHp);
});

test('the second cut keeps the original angle and misses a sidestep',()=>{
  const {target,put,events,run}=arena('varkan',1.5);
  run(1.25);
  assert.equal(events('bladeHit').length,1);
  const hp=target.hp;
  assert.ok(hp<target.maxHp);
  put(target,1.6,0);
  run(.6);
  assert.equal(events('bladeHit').length,2);
  assert.equal(target.hp,hp);
});

test('Varkan only calls two assassins once',()=>{
  const {b,boss,run,events}=arena('varkan',3);
  boss.hp=boss.maxHp/2;
  run(6);
  assert.equal(events('ravens').length,1);
  const guards=b.units.filter(u=>u.kind==='banditAssassin');
  assert.equal(guards.length,2);
  assert.ok(guards.every(u=>u.summoned && u.walkIn && !u.rising));
});

test('Roque pulls the soldier into a warned whirl, or misses if the soldier steps aside',()=>{
  for (const dodge of [false,true]) {
    const {target,boss,events,put,run}=arena('roque',4);
    run(.1);
    assert.equal(events('grappleAim').length,1);
    if (dodge) put(target,2,4);
    run(2);
    assert.equal(events('grapple').length,1);
    assert.equal(events('whirlAim').length,dodge?0:1);
    if (dodge) assert.equal(target.hp,target.maxHp);
    else {
      assert.ok(target.z-boss.z<2.6);
      const hp=target.hp;
      put(target,3,0);
      run(1.5);
      assert.equal(events('whirlHit').length,1);
      assert.equal(target.hp,hp);
    }
  }
});

test('three separate cannon warnings stay on the ground, then hit in order only once',()=>{
  const {b,target,boss,events,run,put}=arena('roque',3);
  boss.hp=boss.maxHp/2;
  run(.1);
  const marks=b.events.filter(e=>e.type==='boss'&&e.move==='shellAim');
  assert.equal(marks.length,3);
  assert.equal(new Set(marks.map(e=>e.type==='boss' && [e.x,e.z].join(','))).size,3);
  put(target,0,-3);
  run(1.8);
  assert.equal(events('shellHit').length,1);
  run(1);
  assert.equal(events('shellHit').length,3);
  assert.equal(target.hp,target.maxHp);
  run(4);
  assert.equal(events('broadside').length,1);
});

test('a defeated pirate cannot finish the barrage',()=>{
  const {boss,target,events,run}=arena('roque',2);
  boss.hp=boss.maxHp*.4;
  run(.1);
  assert.equal(events('shellAim').length,3);
  boss.fallen=true;
  run(4);
  assert.equal(events('shellHit').length,0);
  assert.equal(target.hp,target.maxHp);
});

test('stun interrupts a wind-up but cannot delay shells already in flight',()=>{
  const crow=arena('varkan',4);
  crow.run(.1);
  crow.boss.stun=2;
  crow.run(2.1);
  assert.equal(crow.events('interrupted').length,1);
  assert.equal(crow.events('boltFire').length,0);
  const pirate=arena('roque',4);
  pirate.boss.hp=pirate.boss.maxHp/2;
  pirate.run(.1);
  pirate.boss.stun=5;
  pirate.run(3);
  assert.equal(pirate.events('shellHit').length,3);
  assert.ok(pirate.target.hp<pirate.target.maxHp);
});
