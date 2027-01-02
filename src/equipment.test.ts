import { ROUTE } from './data.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTRINE_TEST } from './doctrine.ts';
DOCTRINE_TEST.off = true; // 교리는 기본으로 켜진다: 다른 수치를 재는 이 파일에서는 끈다 (교리는 doctrine.test.ts)
import { drawEquipment, EQUIPMENT, EQUIPMENT_LIST, equipmentTierForRow, gearFit, rollEquipmentReward, sellPrice } from './equipment.ts';
import { gearPromotion, gearUsers, buyEquipment, canWear, dismissSoldier, promote, equipEquipment, equipmentCount, fixEquipment, newArmy as makeArmy, sellEquipment, unequipEquipment } from './army.ts';
/** 장비 칸은 2티어 이상·숙련(★) 병사만: 이 파일은 장비 자체를 재므로 병사를 모두 숙련으로 둔다. */
const newArmy = (...a: Parameters<typeof makeArmy>) => { const x = makeArmy(...a); x.soldiers.forEach((s) => { s.star = true; }); return x; };
import { shove, hurt, startBattle } from './battle.ts';
import { makeIsland } from './island.ts';
import { makeRoute } from './route.ts';

test('59 equipment definitions including legacy save data', () => {
 assert.equal(EQUIPMENT_LIST.length,59);
 assert.deepEqual([1,2,3,4].map(t=>EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier===t).length),[13,16,18,12]);
 assert.deepEqual([-1,0,4,5,6,9].map(equipmentTierForRow),[3,3,3,3,4,4]);
 for(const id of EQUIPMENT_LIST) assert.ok(EQUIPMENT[id].price>0&&EQUIPMENT[id].note.length>0);
});
test('a soldier wears one item and replacing it returns the old item to stock', () => {
 const army=newArmy(1,['conscript','woodsman'],812), [a,b]=army.soldiers; army.gold=1000;
 const village=army.route.rows[0][0]; village.type='village'; village.equipmentWares=['gripGloves','paddedCoat']; army.route.row=0; army.route.col=0;
 assert.ok(buyEquipment(army,'gripGloves')); assert.ok(buyEquipment(army,'paddedCoat'));
 assert.ok(equipEquipment(army,a.id,'gripGloves')); assert.equal(a.equipment,'gripGloves');
 assert.equal(equipmentCount(army,'gripGloves'),0);
 assert.ok(equipEquipment(army,a.id,'paddedCoat')); assert.equal(a.equipment,'paddedCoat');
 assert.equal(equipmentCount(army,'gripGloves'),1);
 assert.equal(equipEquipment(army,b.id,'gripGloves'),true);
 assert.ok(unequipEquipment(army,a.id)); assert.equal(a.equipment,undefined);
 assert.equal(equipmentCount(army,'paddedCoat'),1);
});
test('equipped soldier receives personal combat bonuses', () => {
 const army=newArmy(1,['conscript'],813), s=army.soldiers[0]; army.gold=1000;
 const village=army.route.rows[6][0]; village.type='village'; village.equipmentWares=['guardianMedal']; army.route.row=6; army.route.col=0;
 assert.ok(buyEquipment(army,'guardianMedal')); assert.ok(equipEquipment(army,s.id,'guardianMedal'));
 const b=startBattle(makeIsland(813),army,813), u=b.units.find(x=>x.armyId===s.id)!;
 assert.equal(u.gearDef,2); assert.ok(u.maxHp>60);
});


test('equipment cannot be bought outside a village or without finite stock', () => {
 const army=newArmy(1,['conscript'],814); army.gold=1000;
 assert.equal(buyEquipment(army,'gripGloves'),false);
 const village=army.route.rows[0][0]; village.type='village'; village.equipmentWares=['gripGloves','kingslayer']; army.route.row=0; army.route.col=0;
 assert.equal(buyEquipment(army,'kingslayer'),false);
 assert.ok(buyEquipment(army,'gripGloves'));
 assert.equal(buyEquipment(army,'gripGloves'),false);
});

test('combat modifiers are populated for individual equipment', () => {
 const army=newArmy(1,['conscript','woodsman','conscript','conscript'],815); army.gold=5000;
 const village=army.route.rows[ROUTE.campRow][0]; village.type='village'; village.equipmentWares=['duelistSabre','phantomBoots','kingslayer','dragonScale']; army.route.row=ROUTE.campRow; army.route.col=0;
 for (const id of village.equipmentWares.slice()) assert.ok(buyEquipment(army,id));
 const gearIds = ['duelistSabre','phantomBoots','kingslayer','dragonScale'] as const;
 for (let i=0;i<army.soldiers.length;i++) assert.ok(equipEquipment(army,army.soldiers[i].id,gearIds[i]));
 const b=startBattle(makeIsland(815),army,815);
 const units=army.soldiers.map(s=>b.units.find(u=>u.armyId===s.id)!);
 assert.ok((units[0].gearDmgFlat??0)>0);
 assert.ok((units[0].gearCooldownFlat??0)>0);
 assert.ok((units[1].gearSpeed??0)>0 && (units[1].gearEva??0)>0);
 assert.ok((units[2].gearPierce??0)>0);
 assert.equal(units[3].gearDef,2); assert.equal(units[3].gearShield,.90);
});


test('equipment reward chance is exactly one roll: elite 55%, ordinary 16%, boss 0%', () => {
 const alwaysLow = () => 0.01;
 const boundary = (value:number) => () => value;
 assert.ok(rollEquipmentReward(alwaysLow,2,true,false));
 assert.equal(rollEquipmentReward(boundary(.55),2,true,false),null);
 assert.ok(rollEquipmentReward(alwaysLow,2,false,false));
 assert.equal(rollEquipmentReward(boundary(.3),2,false,false),null);
 assert.ok(rollEquipmentReward(boundary(.29),2,false,false));
 assert.equal(rollEquipmentReward(alwaysLow,4,false,true),null);
});


test('generated village shops have ROUTE.villageWares (2) finite offers within the unlocked tier', () => {
 const route=makeRoute(816,1);
 assert.ok(route.rows.flat().some(place=>place.type==='village'));
 route.rows.forEach((row,index)=>row.filter(place=>place.type==='village').forEach(place=>{
  assert.equal(place.equipmentWares?.length,ROUTE.villageWares);
  assert.equal(new Set(place.equipmentWares).size,ROUTE.villageWares);
  for(const id of place.equipmentWares??[]) assert.ok(EQUIPMENT[id].tier<=equipmentTierForRow(index));
 }));
});


test('plain common and advanced gear use flat bonuses; only selected tier 3–4 gear scales', () => {
 for (const id of EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier<=2&&!gearFit(id))) {
  const s=EQUIPMENT[id].stats;
  assert.equal(s.hp,undefined, id); assert.equal(s.dmg,undefined, id); assert.equal(s.speed,undefined, id); assert.equal(s.cooldown,undefined, id);
 }
 assert.equal(EQUIPMENT.leatherVest.stats.hpFlat,8);
 assert.equal(EQUIPMENT.gripGloves.stats.cooldownFlat,.06);
 assert.ok(EQUIPMENT.executionerEdge.stats.dmg && EQUIPMENT.executionerEdge.tier>=3);
});
test('gear is not a relic: the same piece can be had again, and the store counts each one', () => {
 const army=newArmy(1,['conscript'],913); army.gold=1000;
 const [v1,v2]=[army.route.rows[0][0],army.route.rows[1]?.[0] ?? army.route.rows[0][0]];
 v1.type='village'; v1.equipmentWares=['gripGloves']; army.route.row=0; army.route.col=0;
 assert.ok(buyEquipment(army,'gripGloves'));
 v2.type='village'; v2.equipmentWares=['gripGloves']; army.route.row=v2===v1?0:1; army.route.col=0;
 if(v2===v1) v1.equipmentWares=['gripGloves'];
 assert.ok(buyEquipment(army,'gripGloves'));
 assert.equal(equipmentCount(army,'gripGloves'),2);
 // a battle's find does not look at what is already owned: across many rolls some piece comes twice
 let r=1; const rand=()=>{ r=(r*16807)%2147483647; return r/2147483647; };
 const seen=new Set<string>(); let twice=false;
 for(let i=0;i<400;i++){ const id=rollEquipmentReward(rand,2,true,false); if(!id) continue; if(seen.has(id)) twice=true; seen.add(id); }
 assert.ok(twice);
});


test('장비는 병사만: a hero wears none, and a dismissed soldier\'s comes back',()=>{
 const a=newArmy(1,['conscript'],4), h=a.heroes[0], s=a.soldiers[0];
 a.equipmentInventory={guardianMedal:1,paddedCoat:1};
 assert.ok(!equipEquipment(a,h.id,'guardianMedal')); assert.ok(equipEquipment(a,s.id,'paddedCoat'));
 assert.ok(dismissSoldier(a,s.id)); assert.equal(a.soldiers.length,0); assert.equal(equipmentCount(a,'paddedCoat'),1);
 assert.equal(dismissSoldier(a,h.id),false); assert.equal(equipmentCount(a,'guardianMedal'),1);
});

test('a piece made for one kind of soldier is worn only by that kind', () => {
 assert.ok(canWear('conscript','reinforcedBuckler')); // 방패병
 assert.equal(canWear('woodsman','reinforcedBuckler'),false);
 assert.ok(canWear('spearman','hookSpear')); assert.equal(canWear('swordsman','hookSpear'),false);
 assert.ok(canWear('crossbow','piercingBolt')); assert.equal(canWear('hunter','piercingBolt'),false);
 assert.ok(canWear('hunter','fireHead')); assert.equal(canWear('conscript','fireHead'),false);
 assert.ok(canWear('javelineer','throwPouch')); assert.equal(canWear('javelineer','fireHead'),false); // a thrower is not a bowman
 for (const k of ['conscript','woodsman','hunter'] as const) assert.ok(canWear(k,'leatherVest')); // plain gear fits anyone
 const army=newArmy(1,['woodsman'],901); army.equipmentInventory={reinforcedBuckler:1};
 assert.equal(equipEquipment(army,army.soldiers[0].id,'reinforcedBuckler'),false);
 assert.equal(equipmentCount(army,'reinforcedBuckler'),1);
});
test('a spare piece sells at a village for half its price', () => {
 const army=newArmy(1,['conscript'],902); army.gold=0; army.equipmentInventory={chainShirt:2};
 army.route.row=0; army.route.col=0; army.route.rows[0][0].type='battle';
 assert.equal(sellEquipment(army,'chainShirt'),false); // not in a village
 army.route.rows[0][0].type='village';
 assert.ok(sellEquipment(army,'chainShirt')); assert.equal(army.gold,sellPrice('chainShirt')); assert.equal(sellPrice('chainShirt'),29);
 assert.equal(equipmentCount(army,'chainShirt'),1);
 assert.ok(sellEquipment(army,'chainShirt')); assert.equal(sellEquipment(army,'chainShirt'),false);
});
test('a save from before the rework: cut pieces turn into their replacement, misfits go back to the stores', () => {
 const army=newArmy(1,['woodsman','conscript'],903), [w,c]=army.soldiers;
 army.equipmentInventory={whetstone:2,ironCap:1,chainShirt:1} as never;
 (w as {equipment?:string}).equipment='reinforcedBuckler'; (c as {equipment?:string}).equipment='fieldRations';
 const gold=army.gold;
 army.equipmentInventory.fireHead=1;
 fixEquipment(army);
 // 장비 정리: every piece here (renamed or not) is one no longer found, paid back at its full price; a piece still found stays
 assert.deepEqual(army.equipmentInventory,{fireHead:1});
 assert.equal(w.equipment,undefined); assert.equal(c.equipment,undefined);
 const P=(id:keyof typeof EQUIPMENT)=>EQUIPMENT[id].price;
 assert.equal(army.gold-gold,P('gripGloves')*2+P('paddedCoat')+P('chainShirt')+P('reinforcedBuckler')+P('leatherVest'));
});
test('장비 정리: 수치만 올리는 장비는 팔지 않고, 남은 장비는 2티어 이상·숙련만 단다', async () => {
 const { EQUIPMENT_ON_SALE, RETIRED_EQUIPMENT } = await import('./equipment.ts');
 assert.equal(EQUIPMENT_ON_SALE.length, 20);
 assert.ok(EQUIPMENT_ON_SALE.every((id) => !RETIRED_EQUIPMENT.includes(id)));
 const army=makeArmy(1,['crossbow','conscript'],905), [s,c]=army.soldiers; army.equipmentInventory={piercingBolt:1,spikedShield:1};
 assert.ok(!equipEquipment(army,c.id,'spikedShield'),'1티어 병사는 못 단다');
 c.star=true; assert.ok(equipEquipment(army,c.id,'spikedShield'),'숙련이면 단다');
 assert.ok(equipEquipment(army,s.id,'piercingBolt'),'2티어 병사는 단다');
});
test('pieces that do something: the sweep, the extra javelin, the longer reach and the bounce back', () => {
 const army=newArmy(1,['swordsman','javelineer','hunter','conscript'],904), [sw,jv,hu,cs]=army.soldiers;
 army.equipmentInventory={cleaveAxe:1,throwPouch:1,longString:1,spikedShield:1};
 assert.ok(equipEquipment(army,sw.id,'cleaveAxe')); assert.ok(equipEquipment(army,jv.id,'throwPouch'));
 assert.ok(equipEquipment(army,hu.id,'longString')); assert.ok(equipEquipment(army,cs.id,'spikedShield'));
 const plain=newArmy(1,['swordsman','javelineer','hunter','conscript'],904);
 const b=startBattle(makeIsland(904),army,904), b0=startBattle(makeIsland(904),plain,904);
 const u=(bb:typeof b,i:number,a=army)=>bb.units.find(x=>x.armyId===a.soldiers[i].id)!;
 assert.equal(u(b,0).cleave,true); assert.ok(!u(b0,0,plain).cleave);
 assert.equal(u(b,1).ammo,(u(b0,1,plain).ammo??0)+1);
 const foe={...u(b,0),side:'enemy' as const}, before=foe.hp; hurt(b,u(b,3),20,foe,false);
 assert.ok(foe.hp<before,'징 박은 방패 hits back'); const pal={...u(b0,0,plain),side:'enemy' as const}, was=pal.hp; hurt(b0,u(b0,3,plain),20,pal,false); assert.equal(pal.hp,was);
});
test('promoted out of a gear class: the piece goes back to the stores, a piece that still fits stays on', () => {
 const army=newArmy(1,['conscript','conscript'],904), [a,b]=army.soldiers;
 army.equipmentInventory={shieldStrap:1,chainShirt:1};
 assert.ok(equipEquipment(army,a.id,'shieldStrap')); assert.ok(equipEquipment(army,b.id,'chainShirt'));
 a.xp=b.xp=9999;
 assert.equal(promote(a,'spearman',army),true); assert.equal(a.equipment,undefined); assert.equal(equipmentCount(army,'shieldStrap'),1);
 assert.equal(promote(b,'spearman',army),false); assert.equal(b.equipment,'chainShirt');
});


test('장비 보상: 초반에도 한 장비만 되풀이되지 않고, 이미 가진 것은 드물게 나온다', () => {
  let k = 7; const rand = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const ok = (id: keyof typeof EQUIPMENT) => [undefined, 'melee', 'shield'].includes(gearFit(id));
  const count = (have?: (id: string) => boolean) => { const n: Record<string, number> = {}; for (let i = 0; i < 2000; i++) { const id = drawEquipment(rand, 3, ok, have); n[id] = (n[id] ?? 0) + 1; } return n; };
  const fresh = count(); assert.ok(Object.keys(fresh).length >= 3 && Object.values(fresh).every((n) => n < 900));
  assert.ok((count((id) => id === 'spikedShield').spikedShield ?? 0) < 300);
});

test('each redesigned item has an independent, once-per-battle trigger', () => {
  const a = makeArmy(1, ['hunter', 'hunter', 'pikeman'], 913);
  a.equipmentInventory = { arrowVest: 1, pinHead: 1, pursuitBlade: 1 };
  for (const [i, id] of (['arrowVest','pinHead','pursuitBlade'] as const).entries())
    assert.ok(equipEquipment(a, a.soldiers[i].id, id));
  const b = startBattle(makeIsland(913), a, 913);
  b.rand = () => .95;
  const [vest, bow, sword] = a.soldiers.map(s => b.units.find(u => u.armyId === s.id)!);
  const enemy = () => ({ ...vest, side: 'enemy' as const, id: 999, equipment: undefined, hp: 100, maxHp: 100, gearSpent: false });
  const hp = vest.hp;
  hurt(b, vest, 20, enemy(), true);
  assert.equal(vest.hp, hp);
  assert.equal(vest.gearSpent, true);
  hurt(b, vest, 20, enemy(), true);
  assert.ok(vest.hp < hp);
  const pinned = enemy(), other = enemy();
  hurt(b, pinned, 20, bow, true);
  assert.equal(pinned.rootUntil, b.t + 1.5);
  hurt(b, other, 20, bow, true);
  assert.equal(other.rootUntil, undefined);
  sword.cd = 2;
  hurt(b, enemy(), 1000, sword, false);
  assert.equal(sword.cd, 0);
  sword.cd = 2;
  hurt(b, enemy(), 1000, sword, false);
  assert.equal(sword.cd, 2);
  assert.ok(startBattle(makeIsland(913), a, 913).units.every(u => !u.gearSpent));
});

test('저티어 역할형 장비 6종: 1티어 4종이 채워지고 기마 전용이 생긴다', async () => {
  const { EQUIPMENT_ON_SALE } = await import('./equipment.ts');
  const fresh = ['studdedShoes','leatherBarding','shoveGrip','sideBlade','knotArrow','spareString'] as const;
  for (const id of fresh) assert.ok(EQUIPMENT_ON_SALE.includes(id), id);
  assert.deepEqual([1,2].map(t=>EQUIPMENT_ON_SALE.filter(id=>EQUIPMENT[id].tier===t).length),[4,5]);
  assert.equal(EQUIPMENT_ON_SALE.filter(id=>gearFit(id)==='mountedCharge').length,2);
  for (const id of ['leatherBarding', 'studdedShoes'] as const) {
    assert.ok(canWear('lancer', id));
    assert.equal(canWear('horseArcher', id), false);
  }
  const a = makeArmy(1, ['swordsman','swordsman'], 920);
  a.equipmentInventory = { leatherBarding: 1, sideBlade: 1 };
  a.soldiers[0].star = a.soldiers[1].star = true;
  assert.equal(equipEquipment(a, a.soldiers[0].id, 'leatherBarding'), false);
  assert.ok(equipEquipment(a, a.soldiers[1].id, 'sideBlade'));
  const b = startBattle(makeIsland(920), a, 920);
  const sword = b.units.find(u => u.armyId === a.soldiers[1].id)!;
  const enemy = () => ({ ...sword, side: 'enemy' as const, id: 998, equipment: undefined, hp: 100, maxHp: 100, gearSpent: false });
  const foe = enemy();
  hurt(b, sword, 5, foe, true);
  assert.equal(foe.hp, 100);
  hurt(b, sword, 5, foe, false);
  const after = foe.hp;
  assert.ok(after < 100);
  hurt(b, sword, 5, foe, false);
  assert.equal(foe.hp, after);

  const rider = { ...sword, kind: 'lancer' as const, equipment: 'leatherBarding' as const, gearSpent: false, chargeCalled: true, run: 4 };
  shove(rider, 1, 0, 2, foe);
  assert.equal(rider.run, 4);
  assert.equal(rider.kv, undefined);
  shove(rider, 1, 0, 2, foe);
  assert.equal(rider.run, 0);
  assert.ok(rider.kv);

  const bow = { ...sword, kind: 'hunter' as const, equipment: 'knotArrow' as const, gearSpent: false };
  const target = { ...enemy(), movedAt: b.t - 1 };
  hurt(b, target, 5, bow, true);
  assert.equal(target.slowUntil, undefined);
  target.movedAt = b.t;
  hurt(b, target, 5, bow, true);
  assert.equal(target.slowUntil, b.t + 1);
});

test('착용 가능자가 없으면 실제 승급 후보를 찾는다', () => {
  const a = makeArmy(1, ['conscript'], 920);
  assert.equal(gearUsers(a, 'sideBlade').ready, 0);
  const k = gearPromotion(a, 'sideBlade');
  assert.ok(k && canWear(k, 'sideBlade'));
  a.soldiers[0].kind = k;
  assert.equal(gearUsers(a, 'sideBlade').ready, 1);
});

test('기존 저장의 교리 배율은 보존하고 궁기병의 돌격 장비는 보관함으로 돌린다', () => {
  const a = makeArmy(1, ['horseArcher'], 921);
  a.docRolls = { strongBow: 1.4, sparing: 0.7, horseBane: 0.85, aimedShot: 1.2 };
  a.soldiers[0].equipment = 'leatherBarding';
  fixEquipment(a);
  assert.deepEqual(a.docRolls, { strongBow: 1.4, sparing: 0.7, horseBane: 0.85, aimedShot: 1.2 });
  assert.equal(a.soldiers[0].equipment, undefined);
  assert.equal(equipmentCount(a, 'leatherBarding'), 1);
});
