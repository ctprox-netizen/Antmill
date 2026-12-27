import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, promote, promotions } from './army.ts';
import { go } from './route.ts';
import { forget, load, save, noteEquipment, seenEquipment, loadReport, guardPermanent, snapshotPermanent } from './save.ts';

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

test('0.244.3 a save spoilt on the disk comes back from the one before it, kept aside; an ended run never comes back', () => {
  const store = memory();
  const army = newArmy(1, ['conscript', 'pikeman'], 3);
  save(store, army, 'map', 1000);
  army.gold = 777;
  save(store, army, 'map', 2000);
  assert.equal(load(store)!.army.gold, 777);
  assert.equal(loadReport.t, 2000);
  const good = store.getItem('isles-run')!;
  store.setItem('isles-run', good.slice(0, good.length - 40)); // cut short
  const back = load(store)!;
  assert.ok(back, 'recovered from the backup');
  assert.equal(loadReport.recovered, true);
  assert.equal(store.getItem('isles-run:orphan'), good.slice(0, good.length - 40), 'the spoilt save is kept, not thrown away');
  assert.ok(load(store), 'and the run is whole again');
  // a garbled value that still parses is caught by the check
  const raw = JSON.parse(store.getItem('isles-run')!); raw.army.gold = 999999; store.setItem('isles-run', JSON.stringify(raw));
  assert.notEqual(load(store)?.army.gold, 999999);
  forget(store);
  assert.equal(load(store), null, 'an ended run is not brought back by its backups');
  assert.equal(store.getItem('isles-run:bak1'), null);
});

test('0.244.3 a save from a newer game is not read but kept; nothing is lost when it cannot be written', () => {
  const store = memory();
  const army = newArmy(1, ['conscript'], 4);
  save(store, army, 'map');
  const raw = JSON.parse(store.getItem('isles-run')!); raw.format = 99; delete raw.sum; store.setItem('isles-run', JSON.stringify(raw));
  assert.equal(load(store), null);
  assert.equal(loadReport.problem, 'future');
  assert.ok(store.getItem('isles-run:orphan'));
  const full = { ...memory(), setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.throws(() => save(full, army, 'map'), 'a failed save is told, not swallowed');
});

test('0.244.3 lasting progress is put back when garbled or wiped, and a perk spent on purpose stays spent', () => {
  const m = new Map<string, string>();
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const keys = () => [...m.keys()];
  const keep = new Set(['isles-vol']);
  m.set('isles-deeds', '{"a":1}'); m.set('isles.cleared', '2'); m.set('isles-perk-earned', '1'); m.set('isles-vol', '50');
  assert.equal(guardPermanent(store, keys(), keep), 0);
  m.set('isles-deeds', '{"a":'); // garbled
  assert.equal(guardPermanent(store, keys(), keep), 1);
  assert.equal(m.get('isles-deeds'), '{"a":1}');
  m.delete('isles-perk-earned'); // spent
  snapshotPermanent(store, keys(), keep);
  for (const k of ['isles-deeds', 'isles.cleared']) m.delete(k); // wiped
  assert.ok(guardPermanent(store, keys(), keep) >= 2);
  assert.equal(m.get('isles.cleared'), '2');
  assert.equal(m.get('isles-perk-earned'), undefined, 'a spent perk is not handed back');
});

