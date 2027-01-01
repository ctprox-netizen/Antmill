import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOE_TREES, UNITS, REALM_ELITES, FIELD_LIST, REALM_EVENTS, PROMOTIONS, realmsForChapter, foeRealm, capsAt, houseOf, ROUTE, CH1_EXTRA_LIVE } from './data.ts';
import { makeRoute, drawRealm, hostStage } from './route.ts';
import { newArmy, enableDeveloperArmy, developerChapter, meet, canChoose } from './army.ts';
import { hostFor, startBattle, step, pikeRankSupported, type Unit } from './battle.ts';
import { makeIsland } from './island.ts';
import { Figure } from './figure.ts';

test('white cross roster, chapter pool, and inland hosts are self-contained', () => {
  const t = FOE_TREES.white;
  const kinds = [t.zero,t.root,...t.lines.flat(),...t.specials,t.boss];
  assert.equal(new Set(kinds).size,14);
  assert.deepEqual(realmsForChapter(1),CH1_EXTRA_LIVE?['dead','bandits','pirates']:['dead']);
  assert.deepEqual(realmsForChapter(2),['north','south','west']);
  assert.deepEqual(realmsForChapter(3),['white','lion','wolf']);
  assert.equal(houseOf('white'),'alpine');
  assert.deepEqual(PROMOTIONS.alpineRetainer,['alpineHalberd']);
  assert.ok(capsAt(3,0).army > capsAt(2,11).army);
  for(let i=1;i<=10;i++){
    assert.ok(['white','lion','wolf'].includes(drawRealm(i,3)));
    const r=makeRoute(i,3,'white');
    assert.equal(r.rows.length,ROUTE.rows);
    for(const row of r.rows) for(const p of row){
      if(p.event && p.event!=='merchant') assert.ok(p.event === 'nobleCompany' || REALM_EVENTS.white.includes(p.event));
      if(p.elite) assert.ok(REALM_ELITES.white.includes(p.elite));
    }
    for(const f of FIELD_LIST){
      const host=hostFor(f,hostStage({chapter:3,row:8}),i,false,false,undefined,'white',4);
      assert.ok(host.waves.flat().every(k=>foeRealm(k)==='white'));
    }
  }
  for(const k of [...kinds,'alpineRetainer','alpineHalberd','alpineGuard'] as const){
    assert.ok(UNITS[k]);
    const model=new Figure(k);
    model.update(.05,true); model.attack(); model.update(.1,false); model.dispose();
  }
});
test('white cross land battle and frontal pike support',()=>{
  const a=newArmy(1,['spearman'],88);
  enableDeveloperArmy(a); developerChapter(a,3,'white');
  const b=startBattle(makeIsland(88,'openfield'),a,88,true);
  assert.equal(b.realm,'white'); assert.ok(b.island.continental);
  assert.ok(b.waves.flat().includes('whiteCaptain'));
  for(let i=0;i<200;i++)step(b,.05);
  assert.ok(b.units.some(u=>u.side==='enemy'));
  assert.ok(b.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&Number.isFinite(u.hp)));
  const sample=b.units.find(u=>u.side==='ally')!;
  const p=(id:number,x:number,z:number):Unit=>({...sample,id,kind:'whitePike',side:'enemy',x,z,hp:85,fallen:false,stun:0,rising:0,facing:0});
  const center=p(900,0,0), left=p(901,-1,0),right=p(902,1,0),target={...sample,x:0,z:2};
  b.units=[center,left,right,target];
  assert.equal(pikeRankSupported(b,center,target),true);
  target.z=-2;assert.equal(pikeRankSupported(b,center,target),false);
  target.z=2;right.fallen=true;assert.equal(pikeRankSupported(b,center,target),false);
});
test('white cross encounter recruits local retainer when there is space',()=>{
  const a=newArmy(1,[],21);enableDeveloperArmy(a);developerChapter(a,3,'white');
  const p={type:'event' as const,origin:null,field:null,stock:1,lane:0,next:[],event:'whiteDeserters' as const};
  assert.ok(canChoose(a,p,0));meet(a,p,0);
  assert.ok(a.soldiers.some(s=>s.kind==='alpineRetainer'));
  assert.equal(canChoose(a,p,0),false);
});

test('white cross commander stays behind the pike and bolt ranks at entry',()=>{
  const a=newArmy(1,['spearman'],88);enableDeveloperArmy(a);developerChapter(a,3,'white');
  const b=startBattle(makeIsland(88,'openfield'),a,88,false,false,undefined,{waves:[['whitePike','whiteXbow','whiteBanner','whiteHalberd','whitePike']],tiers:[[2,1,2,2,2]]});
  b.nextWave=0;step(b,.01);
  const men=b.units.filter(u=>u.side==='enemy'),lead=men.find(u=>u.leader)!;
  assert.equal(lead.kind,'whiteBanner');
  assert.ok(men.filter(u=>u!==lead).every(u=>u.slot!.f>lead.slot!.f));
  assert.ok(men.some(u=>u.id===b.bands![0].leader&&UNITS[u.kind].pikeRank));
});

test('a pavise crossbowman plants after standing, then slings it and walks when ordered', async () => {
  const { newArmy } = await import('./army.ts'); const { makeIsland } = await import('./island.ts');
  const { startBattle, step, addUnitAt, tileAt, order } = await import('./battle.ts');
  const b = startBattle(makeIsland(5), newArmy(1, ['conscript'], 5), 5); b.nextWave = Infinity;
  for (const u of b.units) u.fallen = true;
  const h = b.units.find((u) => u.hero)!;
  const g = addUnitAt(b, 'ally', 'alpineGuard', h.x, h.z);
  for (let t = 0; t < 2; t += 0.05) step(b, 0.05);
  assert.ok(g.planted, 'planted after standing');
  let to: { x: number; z: number } | null = null;
  for (const dx of [3, -3]) for (const dz of [3, -3, 0]) if (!to && tileAt(b, g.x + dx, g.z + dz)) to = { x: g.x + dx, z: g.z + dz };
  order(b, [g.id], to!);
  for (let t = 0; t < 4; t += 0.05) step(b, 0.05);
  assert.ok(Math.hypot(g.x - to!.x, g.z - to!.z) < 0.6, 'reached the order');
});

test('파비스 엄호 joins the wall group: it does not stack with 방패벽 or 거목 방벽', async () => {
  const { newArmy } = await import('./army.ts'); const { makeIsland } = await import('./island.ts');
  const { startBattle, addUnitAt, hurt } = await import('./battle.ts');
  const b = startBattle(makeIsland(5), newArmy(1, ['conscript'], 5), 5); b.nextWave = Infinity;
  for (const u of b.units) u.fallen = true;
  const h = b.units.find((u) => u.hero)!;
  const me = addUnitAt(b, 'ally', 'hunter', h.x, h.z);
  const guard = addUnitAt(b, 'ally', 'alpineGuard', h.x, h.z + 0.8); guard.planted = true;
  const shooter = addUnitAt(b, 'enemy', 'hunter', h.x, h.z + 5);
  const take = () => { me.hp = me.maxHp = 1e4; const def = me.gearDef; me.gearDef = 0; hurt(b, me, 100, shooter, true); me.gearDef = def; return 1e4 - me.hp; };
  const covered = take();
  guard.planted = false; const bare = take();
  assert.ok(covered < bare * 0.75, 'covered behind the board');
  guard.planted = true; const wall = addUnitAt(b, 'ally', 'shieldbearer', h.x + 0.8, h.z); guard.planted = false; const wallOnly = take(); assert.ok(wallOnly < bare, 'the shield wall works alone'); guard.planted = true; void wall;
  const both = take();
  assert.ok(Math.abs(both - covered) < 1e-6, 'a shield wall beside adds nothing to the cover');
});

test('a skirmish (모의 전투 자동): our riders wheel and come round again as the foe does', async () => {
  const { newArmy } = await import('./army.ts'); const { makeIsland } = await import('./island.ts');
  const { startBattle, addUnitAt, step, tileAt } = await import('./battle.ts');
  const run = (hunt: boolean) => {
    const b = startBattle(makeIsland(5), newArmy(1, ['conscript'], 5), 5); b.nextWave = Infinity; b.hunt = hunt;
    for (const u of b.units) u.fallen = true;
    const h = b.units[0], lan = addUnitAt(b, 'ally', 'lancer', h.x, h.z);
    let n = 0;
    for (let dz = 7; dz > -8 && n < 6; dz--) for (let dx = -3; dx <= 3 && n < 6; dx++) { const t = tileAt(b, h.x + dx, h.z + dz); if (t && !t.wall && Math.abs(dz) >= 4) { addUnitAt(b, 'enemy', 'skeleton', h.x + dx, h.z + dz); n++; } }
    let wheeled = false;
    for (let t = 0; t < 70; t += 0.05) { step(b, 0.05); if (lan.wheelPhase) wheeled = true; }
    return { wheeled, left: b.units.filter((u) => u.side === 'enemy' && !u.fallen).length, dead: lan.fallen, kills: lan.kills };
  };
  assert.equal(run(false).wheeled, false, 'a hand-steered rider is left to its orders');
  const auto = run(true);
  assert.ok(auto.wheeled, 'in a skirmish it wheels');
  assert.ok(auto.kills >= 2, 'and still cuts them down');
});
test('위임한 기병: 보병이 적을 붙잡는 동안 빠졌다가 도움닫기를 하고 다시 돌격한다', async () => {
  const { newArmy } = await import('./army.ts'); const { makeContinentalBattlefield } = await import('./island.ts'); const { toWorld } = await import('./hex.ts');
  const { startBattle, addUnitAt, step, setAuto } = await import('./battle.ts');
  let charges = 0, blows = 0;
  for (const seed of [1, 3, 5, 7]) {
    const b = startBattle(makeContinentalBattlefield(seed, 'openfield'), newArmy(1, ['lancer', 'swordsman', 'swordsman', 'swordsman', 'pikeman'], seed), seed); b.nextWave = Infinity;
    for (const u of b.units) if (u.hero) u.fallen = true; else u.hp = u.maxHp = 1e5;
    const lan = b.units.find((u) => u.kind === 'lancer')!, far = (p: { x: number; z: number }) => Math.hypot(p.x - lan.x, p.z - lan.z);
    const spots = [...b.island.tiles.values()].filter((t) => t.h === lan.tile.h && t.ramp < 0 && !t.wall).map((t) => toWorld(t)).filter((p) => far(p) > 8).sort((p, q) => far(p) - far(q));
    for (const p of spots.slice(0, 6)) { const e = addUnitAt(b, 'enemy', 'skeleton', p.x, p.z); e.hp = e.maxHp = 1e5; }
    setAuto(b, b.units.filter((u) => u.side === 'ally' && !u.hero).map((u) => u.id), true, true);
    for (let t = 0; t < 40; t += 0.05) { step(b, 0.05); for (const e of b.events) if (e.type === 'attack' && e.id === lan.id) { blows++; if ((e as { charge?: boolean }).charge) charges++; } b.events.length = 0; }
  }
  assert.ok(charges >= 8 && charges >= blows / 2, `공격 ${blows}번 중 돌격 ${charges}번`);
});
