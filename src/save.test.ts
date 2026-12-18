import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, promote, promotions } from './army.ts';
import { go } from './route.ts';
import { forget, load, save, noteEquipment, seenEquipment } from './save.ts';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test('a run survives saving and loading', () => {
  const store = memory();
  const army = newArmy(1, ['conscript', 'woodsman'], 42);
  go(army.route, 0);
  army.route.rows[army.route.row][army.route.col].cleared = true;
  army.gold = 77;
  army.soldiers[0].xp = 999;
  army.soldiers[0].history = { battles: 6, kills: 31, survived: 5, falls: 1, bestIsland: 7 };
  army.soldiers[0].name = '레온';
  army.soldiers[0].namedAt = 7;
  army.soldiers[0].nickname = '철벽의';
  army.fallenVeterans = [{ id: 999, kind: 'conscript', name: '코린', nickname: '불굴의', island: 8 }];
  promote(army.soldiers[0], promotions(army.soldiers[0])[0]);
  save(store, army, 'here');
  const got = load(store)!;
  assert.equal(got.at, 'here');
  const { rand: _a, ...want } = army;
  const { rand: _b, ...have } = got.army;
  assert.deepEqual(have, want);
  assert.equal(typeof got.army.rand(), 'number');
});

test('nothing saved, broken or forgotten loads as nothing', () => {
  const store = memory();
  assert.equal(load(store), null);
  store.setItem('isles-run', '{oops');
  assert.equal(load(store), null);
  save(store, newArmy(1, ['conscript'], 1), 'map');
  forget(store);
  assert.equal(load(store), null);
});

test('landing preview with no army is not resumable; equipment discoveries survive independently', () => {
  const store = memory();
  const army = newArmy(1, [], 42);
  army.heroes = [];
  save(store, army, 'map');
  assert.equal(load(store), null);
  noteEquipment(store, 'test-gear');
  noteEquipment(store, 'test-gear');
  forget(store);
  assert.deepEqual(seenEquipment(store), { 'test-gear': 1 });
});


test('developer saves are isolated, restore free gold and cannot erase regular progress', async () => {
  const { enableDeveloperArmy, goldText, hire, buyEquipment, developerChapter } = await import('./army.ts');
  const { developerJump } = await import('./route.ts');
  const store = memory();
  const normal = newArmy(1, ['conscript'], 15);
  normal.gold = 87;
  save(store, normal, 'map');
  const dev = enableDeveloperArmy(newArmy(1, ['conscript'], 15));
  assert.equal(goldText(dev), '∞');
  const money = dev.gold;
  dev.gold -= 999999;
  assert.equal(dev.gold, money);
  developerChapter(dev, 3, 'white');
  const villageRow = dev.route.rows.findIndex(row => row.some(p => p.type === 'village'));
  const col = dev.route.rows[villageRow].findIndex(p => p.type === 'village');
  const village = developerJump(dev.route, villageRow, col);
  assert.equal(hire(dev, village), true);
  const item = village.equipmentWares?.[0];
  if (item) assert.equal(buyEquipment(dev, item), true);
  assert.equal(dev.gold, money);
  save(store, dev, 'here');
  assert.equal(load(store)?.army.gold, 87);
  const loaded = load(store, true)!.army;
  assert.equal(loaded.developerMode, true);
  assert.equal(loaded.route.chapter, 3);
  assert.equal(loaded.route.realm, 'white');
  assert.equal(goldText(loaded), '∞');
  loaded.gold = 0;
  assert.equal(loaded.gold, money);
  forget(store, true);
  assert.equal(load(store, true), null);
  assert.equal(load(store)?.army.gold, 87);
});
