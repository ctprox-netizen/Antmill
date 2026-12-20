import { ROUTE } from './data.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT, EQUIPMENT_LIST, equipmentTierForRow, rollEquipmentReward } from './equipment.ts';
import { buyEquipment, dismissSoldier, equipEquipment, equipmentCount, newArmy, unequipEquipment } from './army.ts';
import { startBattle } from './battle.ts';
import { makeIsland } from './island.ts';
import { makeRoute } from './route.ts';

test('30 shared equipment pieces across four tiers', () => {
 assert.equal(EQUIPMENT_LIST.length,30);
 assert.deepEqual([1,2,3,4].map(t=>EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier===t).length),[12,9,6,3]);
 assert.deepEqual([-1,0,5,6,9,10,20].map(equipmentTierForRow),[2,2,2,3,3,4,4]);
 for(const id of EQUIPMENT_LIST) assert.ok(EQUIPMENT[id].price>0&&EQUIPMENT[id].note.length>0);
});
test('a soldier wears one item and replacing it returns the old item to stock', () => {
 const army=newArmy(1,['conscript','woodsman'],812), [a,b]=army.soldiers; army.gold=1000;
 const village=army.route.rows[0][0]; village.type='village'; village.equipmentWares=['whetstone','ironCap']; army.route.row=0; army.route.col=0;
 assert.ok(buyEquipment(army,'whetstone')); assert.ok(buyEquipment(army,'ironCap'));
 assert.ok(equipEquipment(army,a.id,'whetstone')); assert.equal(a.equipment,'whetstone');
 assert.equal(equipmentCount(army,'whetstone'),0);
 assert.ok(equipEquipment(army,a.id,'ironCap')); assert.equal(a.equipment,'ironCap');
 assert.equal(equipmentCount(army,'whetstone'),1);
 assert.equal(equipEquipment(army,b.id,'whetstone'),true);
 assert.ok(unequipEquipment(army,a.id)); assert.equal(a.equipment,undefined);
 assert.equal(equipmentCount(army,'ironCap'),1);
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
 assert.equal(buyEquipment(army,'whetstone'),false);
 const village=army.route.rows[0][0]; village.type='village'; village.equipmentWares=['whetstone','kingslayer']; army.route.row=0; army.route.col=0;
 assert.equal(buyEquipment(army,'kingslayer'),false);
 assert.ok(buyEquipment(army,'whetstone'));
 assert.equal(buyEquipment(army,'whetstone'),false);
});

test('combat modifiers are populated for individual equipment', () => {
 const army=newArmy(1,['conscript','woodsman','conscript','conscript'],815); army.gold=5000;
 const village=army.route.rows[10][0]; village.type='village'; village.equipmentWares=['duelistSabre','phantomBoots','armorPiercer','dragonScale']; army.route.row=10; army.route.col=0;
 for (const id of village.equipmentWares.slice()) assert.ok(buyEquipment(army,id));
 const gearIds = ['duelistSabre','phantomBoots','armorPiercer','dragonScale'] as const;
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
 assert.ok(route.rows[ROUTE.restRows[1]].some(place=>place.type==='village'));
 route.rows.forEach((row,index)=>row.filter(place=>place.type==='village').forEach(place=>{
  assert.equal(place.equipmentWares?.length,ROUTE.villageWares);
  assert.equal(new Set(place.equipmentWares).size,ROUTE.villageWares);
  for(const id of place.equipmentWares??[]) assert.ok(EQUIPMENT[id].tier<=equipmentTierForRow(index));
 }));
});


test('common and advanced-common gear use flat bonuses; only selected tier 3–4 gear scales', () => {
 for (const id of EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier<=2)) {
  const s=EQUIPMENT[id].stats;
  assert.equal(s.hp,undefined, id); assert.equal(s.dmg,undefined, id); assert.equal(s.speed,undefined, id); assert.equal(s.cooldown,undefined, id);
 }
 assert.equal(EQUIPMENT.leatherVest.stats.hpFlat,8);
 assert.equal(EQUIPMENT.whetstone.stats.dmgFlat,1);
 assert.ok(EQUIPMENT.executionerEdge.stats.dmg && EQUIPMENT.executionerEdge.tier>=3);
});
test('gear is not a relic: the same piece can be had again, and the store counts each one', () => {
 const army=newArmy(1,['conscript'],913); army.gold=1000;
 const [v1,v2]=[army.route.rows[0][0],army.route.rows[1]?.[0] ?? army.route.rows[0][0]];
 v1.type='village'; v1.equipmentWares=['whetstone']; army.route.row=0; army.route.col=0;
 assert.ok(buyEquipment(army,'whetstone'));
 v2.type='village'; v2.equipmentWares=['whetstone']; army.route.row=v2===v1?0:1; army.route.col=0;
 if(v2===v1) v1.equipmentWares=['whetstone'];
 assert.ok(buyEquipment(army,'whetstone'));
 assert.equal(equipmentCount(army,'whetstone'),2);
 // a battle's find does not look at what is already owned: across many rolls some piece comes twice
 let r=1; const rand=()=>{ r=(r*16807)%2147483647; return r/2147483647; };
 const seen=new Set<string>(); let twice=false;
 for(let i=0;i<400;i++){ const id=rollEquipmentReward(rand,2,true,false); if(!id) continue; if(seen.has(id)) twice=true; seen.add(id); }
 assert.ok(twice);
});


test('heroes can equip, fight with bonuses, and return items; dismissal returns soldier gear only',()=>{
 const a=newArmy(1,['conscript'],4), h=a.heroes[0], s=a.soldiers[0];
 a.equipmentInventory={guardianMedal:1,ironCap:1};
 assert.ok(equipEquipment(a,h.id,'guardianMedal')); assert.ok(equipEquipment(a,s.id,'ironCap'));
 const b=startBattle(makeIsland(4),a,4), u=b.units.find(x=>x.hero)!;
 assert.equal(u.gearDef,2); assert.equal(u.equipment,'guardianMedal');
 assert.ok(dismissSoldier(a,s.id)); assert.equal(a.soldiers.length,0); assert.equal(equipmentCount(a,'ironCap'),1);
 assert.equal(dismissSoldier(a,h.id),false);assert.ok(unequipEquipment(a,h.id));assert.equal(equipmentCount(a,'guardianMedal'),1);
});
