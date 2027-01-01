import * as THREE from 'three';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Figure } from './figure.ts';
import { UNITS, type UnitKind } from './data.ts';
import { attackAnticipation, startBattle, type Unit } from './battle.ts';
import { makeIsland } from './island.ts';
import { newArmy } from './army.ts';

test('procedural infantry has independent feet and head, and gait settles when stopped', () => {
  const f = new Figure('conscript');
  const right = f.root.getObjectByName('right-hip')!, left = f.root.getObjectByName('left-hip')!;
  assert.ok(right && left && f.root.getObjectByName('head-joint'));
  for (let i = 0; i < 10; i++) f.update(.016, true);
  assert.ok(Math.abs(right.rotation.x) > .05);
  assert.ok(Math.abs(right.rotation.x + left.rotation.x) < .001);
  const atStop = right.rotation.x;
  f.update(.016, false);
  assert.ok(Math.abs(right.rotation.x - atStop) < .23);
  for (let i = 0; i < 60; i++) f.update(.016, false);
  assert.ok(Math.abs(right.rotation.x) < .01);
  f.dispose();
});
test('contact consumes the anticipated move without replaying the wind-up; previews retain it', () => {
  const f = new Figure('spearman');
  f.prepare(.08, false);
  const style = f.attackStyle;
  const before = f.busy;
  assert.ok(style && before > 0);
  f.attack(true);
  assert.equal(f.attackStyle, style);
  assert.ok(f.busy < before);
  const contact = f.busy;
  f.update(.016, false, true);
  assert.equal(f.busy, contact);
  for (let i = 0; i < 60; i++) f.update(.016, false);
  assert.equal(f.attackStyle, null);
  f.prepare(.08, false);
  f.cancelPreparation();
  for (let i = 0; i < 30; i++) f.update(.016, true);
  assert.equal(f.attackStyle, null);
  f.attack();
  assert.ok(f.busy > contact);
  f.dispose();
});
test('javelin vanishes at release and returns after recovery', () => {
  const f = new Figure('javelineer');
  const j = f.root.getObjectByName('held-javelin')!;
  assert.ok(j.visible);
  f.shoot(true); f.update(.016, false, true);
  assert.equal(j.visible, false);
  for (let i = 0; i < 90; i++) f.update(.016, false);
  assert.equal(j.visible, true);
  f.dispose();
});
test('every procedural unit animates and falls with finite transforms', () => {
  for (const kind of Object.keys(UNITS) as UnitKind[]) {
    const f = new Figure(kind);
    f.update(.05, true); f.update(.05, false, true);
    f.attack(); for (let i = 0; i < 15; i++) f.update(.05, false, true);
    if (UNITS[kind].ranged) { f.shoot(); for (let i = 0; i < 15; i++) f.update(.05, false, true); }
    f.hurt(true); f.update(.05, false); f.fall();
    for (let i = 0; i < 12; i++) f.update(.05, false);
    f.root.updateMatrixWorld(true);
    f.root.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), kind));
    f.dispose();
  }
});
test('anticipation is read-only and respects retreat, stun and weapon swap', () => {
  const b = startBattle(makeIsland(3), newArmy(1, ['spearman'], 3), 3);
  const u = b.units.find(x => x.kind === 'spearman')!;
  const foe: Unit = { ...u, id: 999, side: 'enemy', x: u.x + .1, fallen: false, rising: 0 };
  u.foe = foe; u.cd = .12; u.stun = 0; u.rising = 0; u.march = false;
  const events = b.events.length;
  assert.equal(attackAnticipation(b, u), false);
  assert.equal(u.cd, .12); assert.equal(b.events.length, events);
  u.march = true; u.amove = false; assert.equal(attackAnticipation(b, u), null);
  u.march = false; u.stun = .1; assert.equal(attackAnticipation(b, u), null);
  u.stun = 0; u.citadelSwap = { toSword: true, start: 0, end: 1 };
  assert.equal(attackAnticipation(b, u), null);
});

test('swordbow carries both separate weapons and moves them continuously from back to hands and back', () => {
  const f = new Figure('swordbow');
  const bow = f.root.getObjectByName('swordbow-bow')!;
  const sword = f.root.getObjectByName('swordbow-sword')!;
  assert.ok(bow && sword && bow !== sword);
  f.update(.016,false);
  const bowHand=bow.position.clone(), swordBack=sword.position.clone();
  assert.ok(bowHand.z>0 && swordBack.z<-.25); // the sheath close against the back
  // First sling the bow, while the blade is still in the sheath.
  f.setCitadelWeapon(.3); f.update(.016,false,true);
  assert.ok(bow.position.distanceTo(bowHand)>.2);
  assert.ok(sword.position.distanceTo(swordBack)<.001);
  f.setCitadelWeapon(.6); f.update(.016,false,true);
  assert.ok(bow.position.z<-.3 && sword.position.distanceTo(swordBack)>.12);
  const intermediate=sword.position.clone();
  f.setCitadelWeapon(1); f.update(.016,false,true);
  assert.ok(bow.position.z<-.3 && sword.position.z>0);
  assert.ok(sword.position.distanceTo(intermediate)>.1);
  f.attack(true); f.update(.016,false,true);
  assert.ok(bow.position.z<-.3);
  f.setCitadelWeapon(.6); f.update(.016,false,true);
  assert.equal(f.attackStyle,null,'weapon switch cancels the old attack pose');
  f.setCitadelWeapon(0); f.update(.016,false);
  assert.ok(sword.position.distanceTo(swordBack)<.001 && bow.position.z>0);
  f.shoot(true); f.update(.016,false,true);
  assert.ok(sword.position.distanceTo(swordBack)<.001);
  f.root.updateMatrixWorld(true);
  f.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  f.dispose();
});

test('both hands stay on the same weapon grip through heavy swings, polearm thrusts, and the citadel sword mode', () => {
  const kinds = ['greatsword','forestGuardian','heroGreat','warlord','hammerer','armorBreaker','bloodBreaker','crusher','executioner','spearman','pikeman','heroSpear','spearSkel','pikeSkel','ironRetainer','ironOathguard','ironHouseGuard','general'] as const;
  for (const kind of kinds) {
    const f = new Figure(kind);
    const hybrid = kind.startsWith('iron');
    if (hybrid) f.setCitadelWeapon(1);
    if (kind === 'general') f.dropShield();
    const weapon = f.root.getObjectByName(hybrid ? 'citadel-greatsword' : 'twohand-weapon')!;
    const r=f.root.getObjectByName('grip-hand-right')!, l=f.root.getObjectByName('grip-hand-left')!;
    const pole = ['spearman','pikeman','heroSpear','spearSkel','pikeSkel'].includes(kind);
    for (const move of pole ? ['stab','deepStab','spearSweep'] as const : ['chop','sweep','heavySpin','upper'] as const) {
      f.play(move);
      for (let i=0;i<100;i++) {
        f.update(.01,false,true); f.root.updateMatrixWorld(true);
        const expectedR=weapon.position.clone().set(0,0,0);
        const expectedL=expectedR.clone().set(0,pole?.20:-.16,0);
        assert.ok(r.parent!.visible && l.parent!.visible,kind);
        assert.ok(r.getWorldPosition(expectedR.clone()).distanceTo(weapon.localToWorld(expectedR)) < 1e-5,kind+' right');
        assert.ok(l.getWorldPosition(expectedL.clone()).distanceTo(weapon.localToWorld(expectedL)) < 1e-5,kind+' left');
      }
    }
    f.dispose();
  }
});
test('heavy contact stays synchronized and one-handed or dual weapons do not use the two-handed rig', () => {
  for (const kind of ['berserker','bladedancer','twinScimitar','swordsman','conscript','knight'] as const) {
    const f=new Figure(kind);f.attack();f.update(.02,false,true);
    assert.equal(f.anticipationWindow,.3);
    assert.equal(f.root.getObjectByName('grip-hand-left'),undefined,kind);f.dispose();
  }
  const f=new Figure('greatsword');
  assert.ok(f.anticipationWindow>.3);
  f.prepare(.36,false); assert.ok(f.attackStyle);
  f.attack(true); const remaining=f.busy;f.update(.016,false,true);assert.equal(f.busy,remaining);
  const weapon=f.root.getObjectByName('twohand-weapon')!;f.root.updateMatrixWorld(true);
  const rootForward=weapon.localToWorld(weapon.position.clone().set(0,1,0)).sub(weapon.getWorldPosition(weapon.position.clone())).normalize();
  assert.ok(rootForward.z>.8,'impact points toward target');
  f.dispose();
  const crossbow=new Figure('ironRetainer');
  crossbow.update(.016,false,true);
  assert.equal(crossbow.root.getObjectByName('grip-fore-left')!.visible,true,'both hands on the crossbow, never a stock floating before the belly');
  crossbow.setCitadelWeapon(1);crossbow.update(.016,false,true);
  assert.equal(crossbow.root.getObjectByName('grip-fore-left')!.visible,true);
  crossbow.setCitadelWeapon(.5);crossbow.update(.016,false,true);
  assert.equal(crossbow.root.getObjectByName('grip-fore-left')!.visible,false);
  crossbow.dispose();
});

test('mounted lance stays forward during the real charge and returns upright when it ends', () => {
  for(const kind of ['lancer','knight','boneRider','horseScout','desertCavalry'] as UnitKind[]){
    const f=new Figure(kind), lance=f.root.getObjectByName('mounted-lance')!;
    assert.ok(lance,kind);
    const axis=()=>new THREE.Vector3(0,1,0).applyQuaternion(lance.getWorldQuaternion(new THREE.Quaternion()));
    for(let i=0;i<25;i++)f.update(.016,true,true,true);
    assert.ok(axis().z>.9,kind+' forward');
    for(let i=0;i<40;i++)f.update(.016,false,false,false);
    assert.ok(axis().y>.95,kind+' upright');f.dispose();
  }
});
test('archers grip the center with a drawn nock, then release the held arrow', () => {
  for(const kind of ['hunter','longbow','marksman','horseArcher','heroBow','archerSkel','bowSkel','wraithArcher','swordbow'] as UnitKind[]){
    const f=new Figure(kind), bow=f.root.getObjectByName(['swordbow','horseArcher','oakWarden','oakLongbow','oakMarksman'].includes(kind)?'swordbow-bow':'held-bow') // 궁기병: its bow, like the swordbow's, can be slung for the blade!;
    const arrow=f.root.getObjectByName('nocked-arrow')!, hand=f.root.getObjectByName('grip-hand-left')!;
    assert.ok(bow&&arrow&&hand,kind);
    f.prepare(.035,true);f.update(.016,false,true);
    assert.ok(arrow.visible,kind);
    const pos=()=>new THREE.Vector3();
    assert.ok(bow.getWorldPosition(pos()).distanceTo(hand.getWorldPosition(pos()))<.001,kind+' left grip');
    const dir=new THREE.Vector3(0,0,1).applyQuaternion(arrow.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(dir.z>.94,kind+' forward');
    f.shoot(true);f.update(.016,false,true);assert.equal(arrow.visible,false,kind);f.dispose();
  }
});
test('dual wielders use both arms in shuffled pairs', () => {
  for(const kind of ['berserker','bladedancer','ghoul','berserkRaider','warmonger','twinScimitar'] as UnitKind[]){
    const f=new Figure(kind);
    // Only genuine dual-wield specs use the paired hand selector.
    const weapon=(f as any).spec.weapon;
    assert.ok(['axes','daggers','scimitars'].includes(weapon),kind);
    for(let i=0;i<4;i++){
      f.attack();const a=(f as any).strikeHand;f.attack();const b=(f as any).strikeHand;
      assert.notEqual(a,b,kind);
    } f.dispose();
  }
});

test('bow windup lasts long enough to aim, draw and release in the preview and battle', () => {
  for (const kind of ['hunter','longbow','horseArcher','swordbow','heroBow','archerSkel'] as UnitKind[]) {
    const f = new Figure(kind);
    const arrow = f.root.getObjectByName('nocked-arrow')!;
    assert.ok(f.anticipationWindow >= .6);
    f.shoot();
    assert.ok(f.busy > .9);
    f.update(.20,false,true); assert.ok(arrow.visible,kind+' still drawing');
    f.update(.10,false,true); assert.ok(arrow.visible,kind+' not released prematurely');
    f.shoot(true); f.update(.016,false,true); assert.equal(arrow.visible,false,kind+' release');
    f.dispose();
  }
  const xbow=new Figure('crossbow');
  assert.equal(xbow.anticipationWindow,.68);xbow.dispose();
});

test('every procedural preview normalizes actual head-to-boot or hoof height, ignoring equipment', () => {
  for (const kind of Object.keys(UNITS) as UnitKind[]) {
    const f=new Figure(kind); f.root.scale.setScalar(1);f.update(0,false);
    const bounds=f.previewBounds(), h=bounds.max.y-bounds.min.y;
    assert.ok(h>0 && Number.isFinite(h),kind);
    f.root.scale.setScalar(2.05/h);f.root.updateMatrixWorld(true);
    f.root.position.y=-f.previewFootY();f.root.updateMatrixWorld(true);
    const b=f.previewBounds();
    assert.ok(Math.abs(b.min.y)<1e-6,kind+' boots on podium');
    assert.ok(Math.abs(b.max.y-2.05)<1e-6,kind+' body height');
    const head=f.root.getObjectByName('head-joint')!;
    assert.ok(Math.abs(new THREE.Box3().setFromObject(head).max.y-2.05)<1e-6,kind+' actual visible head');
    f.dispose();
  }
});


test('장수: every hero is built from its own look, and its outline differs from its kind\'s plain figure', async () => {
  const { HERO_DEFS, heroLook } = await import('./heroes.ts');
  for (const d of HERO_DEFS) {
    const f = new Figure(d.kind, 0, heroLook(d.id));
    f.update(0.05, false);
    const own = new THREE.Box3().setFromObject(f.root), plain = new THREE.Box3().setFromObject(new Figure(d.kind).root);
    assert.ok(Number.isFinite(own.min.x) && Number.isFinite(own.max.y), d.name);
    assert.ok(!own.equals(plain), `${d.name} looks like any other ${d.kind}`);
  }
});
test('a blow never jumps the body to a pose, pushes it the way it came, and a lighter man goes farther', () => {
  const lean = (dir: { x: number; z: number }, mass: number) => {
    const f = new Figure('conscript'); for (let i = 0; i < 20; i++) f.update(1 / 60, false);
    const body = f.root.children[0], rest = { x: body.rotation.x, z: body.rotation.z }; let last = body.rotation.x, jump = 0, x = 0, z = 0;
    f.hurt(true, false, dir, mass);
    for (let i = 0; i < 90; i++) { f.update(1 / 60, false); jump = Math.max(jump, Math.abs(body.rotation.x - last)); last = body.rotation.x; if (Math.abs(body.rotation.x - rest.x) > Math.abs(x)) x = body.rotation.x - rest.x; if (Math.abs(body.rotation.z - rest.z) > Math.abs(z)) z = body.rotation.z - rest.z; }
    const end = Math.abs(body.rotation.x - rest.x); f.dispose(); return { x, z, jump, end };
  };
  const back = lean({ x: 0, z: -1 }, 1), front = lean({ x: 0, z: 1 }, 1), side = lean({ x: 1, z: 0 }, 1), heavy = lean({ x: 0, z: -1 }, 4);
  assert.ok(back.x < -0.15 && front.x > 0.15 && side.z < -0.15, JSON.stringify({ back, front, side }));
  assert.ok(back.jump < 0.12 && back.end < 0.06, JSON.stringify(back));
  assert.ok(Math.abs(heavy.x) < Math.abs(back.x) * 0.8);
});
test('the fallen lie the way they were pushed', () => {
  for (const d of [{ x: 0, z: -1 }, { x: 0, z: 1 }, { x: 1, z: 0 }]) {
    const f = new Figure('conscript'); f.update(.016, false); f.fall(false, d, 1);
    for (let i = 0; i < 90; i++) f.update(1 / 60, false);
    const body = f.root.children[0], e = body.matrix.compose(body.position, body.quaternion, body.scale).elements; // its own up, now along the ground
    const l = Math.hypot(e[4], e[5], e[6]); assert.ok((e[4] * d.x + e[6] * d.z) / l > 0.99, `${e[4]} ${e[5]} ${e[6]}`);
    f.dispose();
  }
});
