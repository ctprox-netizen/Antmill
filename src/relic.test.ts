import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeIsland } from './island.ts';
import { armyCap, canChoose, choose, fits, hasRoom, hireCost, takeLoot, meet, newArmy, offer, price, settle, take, wares, type Army } from './army.ts';
import { hurt, startBattle } from './battle.ts';
import { CAMPAIGN, EVENTS, RELICS, RELIC_DROP, RELIC_LIST, LOOT, UNITS } from './data.ts';
import { RELIC_ART } from './relicArt.ts';
import { load, save } from './save.ts';
import type { Place } from './route.ts';

const won = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
const tiers = (t: number) => RELIC_LIST.filter((r) => RELICS[r].tier === t).length;

test('유물 재분류: 18 found outside the bosses (7 common, 10 rare, 1 legendary: the three banners went), every relic ever with a picture', async () => {
  const { RELIC_POOL } = await import('./data.ts');
  const found = (t: number) => RELIC_POOL.filter((r) => RELICS[r].tier === t).length;
  assert.deepEqual([found(1), found(2), found(3)], [7, 10, 1]);
  assert.ok(tiers(1) > 0);
  for (const r of RELIC_LIST) assert.ok(RELIC_ART[r]?.startsWith('<svg'), r);
  assert.ok(EVENTS.merchant && EVENTS.ruins);
});

test('an elite win leaves three different spoils, one suiting the army if any can; choosing keeps one, none is fine too', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const army = newArmy(1, Array(6).fill('hunter'), seed);
    settle(army, won, false, true);
    const o = army.offer!;
    assert.equal(o.length, RELIC_DROP.eliteOffer);
    assert.equal(new Set(o).size, o.length);
    assert.ok(o.some((r) => fits(army, r) && RELICS[r].fit !== 'hero'), `seed ${seed}: ${o}`);
    choose(army, o[1]);
    assert.deepEqual(army.relics, [o[1]]);
    assert.equal(army.offer, undefined);
  }
  const army = newArmy(1, ['conscript'], 3);
  settle(army, won, false, true);
  choose(army, null);
  assert.deepEqual(army.relics, []);
});

test('a relic is never offered twice; a tier that has run out gives way to the next', () => {
  const army = newArmy(1, ['conscript'], 5);
  for (const r of RELIC_LIST) if (RELICS[r].tier === 3) take(army, r);
  for (let i = 0; i < 50; i++) for (const r of offer(army, 3, [0, 0, 1])) assert.ok(!army.relics.includes(r) && RELICS[r].tier === 2);
});

test('how often each tier turns up: about three relics a run, a legendary one now and then', () => {
  // elite spoils late in the chapter: a legendary among three about half the time
  let t3 = 0;
  for (let seed = 1; seed <= 400; seed++) t3 += offer(newArmy(1, ['conscript'], seed), 3, RELIC_DROP.eliteTiersLate).some((r) => RELICS[r].tier === 3) ? 1 : 0;
  assert.ok(t3 > 120 && t3 < 280, `${t3}`);
  // 일반 전투 전리품: a plain win drops nothing on its own; it offers three cards, a relic among them about half the time
  let withRelic = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const a = newArmy(1, ['conscript'], seed), r = settle(a, won, false);
    assert.equal(r.found, null); assert.equal(r.foundEquipment, null); assert.equal(a.relics.length, 0);
    assert.equal(a.loot?.length, 3, 'three cards');
    assert.equal(new Set(a.loot!.map((l) => Object.keys(l)[0] + JSON.stringify(l))).size, 3, 'no card twice');
    if (a.loot!.some((l) => 'relic' in l)) withRelic++;
  }
  assert.ok(Math.abs(withRelic / 400 - LOOT.relic) < 0.08, `${withRelic}`);
});

test('일반 전투 전리품: one card taken, or none; a recruit only while there is room', () => {
  const a = newArmy(1, ['conscript'], 3); settle(a, won, false);
  const i = a.loot!.findIndex((l) => 'recruit' in l), n = a.soldiers.length;
  assert.ok(i >= 0, 'room in a fresh army: a recruit card');
  takeLoot(a, i); assert.equal(a.soldiers.length, n + 1); assert.equal(a.loot, undefined);
  const b = newArmy(1, ['conscript'], 3); settle(b, won, false); const gold = b.gold, relics = b.relics.length;
  takeLoot(b, null); assert.equal(b.loot, undefined); assert.equal(b.gold, gold); assert.equal(b.relics.length, relics);
  const c = newArmy(1, ['conscript'], 3); while (hasRoom(c)) c.soldiers.push({ ...c.soldiers[0], id: 500 + c.soldiers.length });
  settle(c, won, false);
  assert.ok(!c.loot!.some((l) => 'recruit' in l) && c.loot!.some((l) => 'gold' in l), 'a full army: gold in the recruit\'s place');
  const g = c.loot!.findIndex((l) => 'gold' in l), before = c.gold; takeLoot(c, g); assert.ok(c.gold > before);
});

test('relics that change the army: a wagon makes room, the levy roll cheapens hiring, the crown helm acts in battle', () => {
  const army = newArmy(1, ['conscript'], 2);
  const before = army.route.rows.flat().filter((p) => p.type === 'village').reduce((n, p) => n + p.stock, 0);
  take(army, 'wagon');
  assert.equal(armyCap(army), CAMPAIGN.armySize + 2);
  assert.ok(army.route.rows.flat().filter((p) => p.type === 'village').reduce((n, p) => n + p.stock, 0) > before);
  take(army, 'levy');
  assert.equal(hireCost(army), CAMPAIGN.hireCost - RELIC_DROP.levyOff);
  take(army, 'crownHelm'); // 부대장 장비 now: to the stores, not the relics
  assert.ok(!army.relics.includes('crownHelm') && army.equipmentInventory?.crownHelm === 1);
});

test('relics at work in battle: a canteen fills the melee, shields hold better, no hired man at the start', () => {
  const army: Army = newArmy(2, ['swordsman', 'crossbow'], 6);
  const plain = startBattle(makeIsland(6), army, 6);
  army.relics = ['canteen', 'contract', 'clanShield']; // 용병 계약서 brings the company at the second wave now, not a man at the start
  const b = startBattle(makeIsland(6), army, 6);
  const sw = (x: typeof b) => x.units.find((u) => u.kind === 'swordsman')!;
  assert.ok(Math.abs(sw(b).maxHp - sw(plain).maxHp * 1.1) < 1e-6);
  assert.equal(b.units.filter((u) => u.side === 'ally').length, plain.units.filter((u) => u.side === 'ally').length);
  assert.ok(!b.units.some((u) => u.armyId === -1));
  const foe = { ...sw(b), side: 'enemy' as const, kind: 'skeleton' as const, hero: false, id: 999 };
  const s1 = sw(plain), s2 = sw(b);
  const h1 = s1.hp, h2 = s2.hp;
  hurt(plain, s1, 10, foe, false, true);
  hurt(b, s2, 10, foe, false, true);
  assert.ok(Math.abs((h2 - s2.hp) - (h1 - s1.hp) * 0.8) < 1e-6);
});

test('a merchant sells one of two for gold; the ruins give the one or gold', () => {
  const army = newArmy(1, ['conscript'], 8);
  const shop: Place = { type: 'event', event: 'merchant', origin: null, field: null, stock: 1, lane: 0, next: [] };
  const w = wares(army, shop);
  assert.equal(w.length, RELIC_DROP.merchantWares);
  army.gold = 0;
  assert.ok(!canChoose(army, shop, 0));
  army.gold = 500;
  meet(army, shop, 1);
  assert.deepEqual(army.relics, [w[1]]);
  assert.equal(army.gold, 500 - price(w[1]));
  const ruins: Place = { type: 'event', event: 'ruins', origin: null, field: null, stock: 1, lane: 0, next: [] };
  const r = wares(army, ruins)[0];
  meet(army, ruins, 0);
  assert.ok(army.relics.includes(r));
});

test('relics and a pending choice are saved; an older save without relics loads with none', () => {
  const store = new Map<string, string>();
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const army = newArmy(1, ['conscript'], 9);
  take(army, 'drum');
  army.offer = ['bell', 'seal', 'wagon'];
  save(s, army, 'map');
  const back = load(s)!.army;
  assert.deepEqual(back.relics, ['drum']);
  assert.deepEqual(back.offer, ['bell', 'seal', 'wagon']);
  const old = JSON.parse(store.get('isles-run')!);
  delete old.army.relics; delete old.sum; // an older save: no relics and no check
  store.set('isles-run', JSON.stringify(old));
  assert.deepEqual(load(s)!.army.relics, []);
});

test('relics at work say so: the drum as the dead rise, the blood flag as allies fall', async () => {
  const { step } = await import('./battle.ts');
  const army = newArmy(2, ['conscript', 'conscript'], 11);
  army.relics = ['drum', 'contract', 'bloodFlag'];
  const b = startBattle(makeIsland(11), army, 11);
  let drum = false, flag = false;
  for (let t = 0; t < 400 && b.phase !== 'over'; t += 0.05) {
    b.events.length = 0;
    step(b, 0.05);
    drum ||= b.events.some((e) => e.type === 'relic' && e.relic === 'drum');
    flag ||= b.events.some((e) => e.type === 'relic' && e.relic === 'bloodFlag');
    if (b.units.some((u) => u.side === 'ally' && u.fallen)) break;
  }
  assert.ok(drum, 'the drum beat');
  if (b.units.some((u) => u.side === 'ally' && u.fallen)) assert.ok(flag, 'the flag counted a fallen ally');
});

test('유물 정리: 바뀐 유물은 조건이 맞을 때만 듣고, 지운 유물은 나오지 않는다', async () => {
  const { addUnitAt, hurt } = await import('./battle.ts');
  const { RETIRED_RELICS, RELIC_POOL } = await import('./data.ts');
  assert.ok(RETIRED_RELICS.every((r) => !RELIC_POOL.includes(r)));
  const a = newArmy(1, ['crossbow'], 21);
  a.relics = ['siegeXbow', 'hammer'];
  const { startBattle } = await import('./battle.ts'), { makeIsland } = await import('./island.ts');
  const b = startBattle(makeIsland(21), a, 21);
  const bow = b.units.find((u) => u.side === 'ally' && !u.hero)!;
  const foe = addUnitAt(b, 'enemy', 'thrall', bow.x + 5, bow.z); foe.rising = 0; foe.maxHp = foe.hp = 1e6;
  const sword = addUnitAt(b, 'ally', 'conscript', foe.x - 0.7, foe.z);
  const hit = () => { const h = foe.hp; hurt(b, foe, 50, sword, false); return h - foe.hp; };
  const plain = hit();
  foe.stun = 1; assert.ok(Math.abs(hit() / plain - 1.3) < 0.02, '명장의 망치: 기절한 적에게만 +30%'); foe.stun = 0;
  hurt(b, foe, 10, bow, true);
  assert.ok((foe.boltMarkUntil ?? 0) > b.t, '공성 쇠뇌: 쇠뇌에 맞으면 표식');
  assert.ok(Math.abs(hit() / plain - 1.2) < 0.02, '표식이 있는 동안 +20%');
});
