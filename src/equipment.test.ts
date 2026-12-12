import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT, EQUIPMENT_LIST } from './equipment.ts';
import { buyEquipment, equipEquipment, equipmentCount, newArmy, unequipEquipment } from './army.ts';
import { startBattle } from './battle.ts';
import { makeIsland } from './island.ts';

test('30 shared equipment pieces across four tiers', () => {
 assert.equal(EQUIPMENT_LIST.length,30);
 assert.deepEqual([1,2,3,4].map(t=>EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier===t).length),[12,9,6,3]);
 for(const id of EQUIPMENT_LIST) assert.ok(EQUIPMENT[id].price>0&&EQUIPMENT[id].note.length>0);
});
test('a soldier wears one item and replacing it returns the old item to stock', () => {
 const army=newArmy(1,['conscript','woodsman'],812), [a,b]=army.soldiers; army.gold=1000;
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
 assert.ok(buyEquipment(army,'guardianMedal')); assert.ok(equipEquipment(army,s.id,'guardianMedal'));
 const b=startBattle(makeIsland(813),army,813), u=b.units.find(x=>x.armyId===s.id)!;
 assert.equal(u.gearDef,3); assert.ok(u.maxHp>60);
});
