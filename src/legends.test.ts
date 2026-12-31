import { historyEntries } from './unitHistory.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, hireLegend, settle } from './army.ts';
import { ORIGINS, UNITS } from './data.ts';
import { LEGEND, readLegends, keepLegend, loseLegend, legendAt, legendSoldier, legendStart, canBeLegend } from './legends.ts';
import type { Place } from './route.ts';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const village = (): Place => ({ type: 'village', origin: 'coast', stock: 5, next: [] } as unknown as Place);

test('전설의 용사: a named survivor is kept, starts again at his line\'s first rung with his name, 기질 and scars', () => {
  const store = memory();
  const vet = { id: 4, kind: 'phalanx', xp: 0, name: '하랄', nickname: '돌벽', traits: ['tough'], hidden: 'brave', scars: ['limpR'], history: { battles: 20, kills: 31, survived: 20, falls: 1, bestIsland: 30 } } as any;
  const unnamed = { id: 5, kind: 'pikeman', xp: 0 } as any;
  assert.ok(canBeLegend(vet)); assert.ok(!canBeLegend(unnamed));
  assert.equal(keepLegend(store, unnamed, 1), null);
  const l = keepLegend(store, vet, 3)!;
  assert.equal(l.origin, 'coast'); assert.deepEqual(l.wins, [3]); assert.deepEqual(l.traits, ['tough', 'brave']);
  assert.equal(legendStart(l), ORIGINS.coast.recruit);
  const army = newArmy(1, ['conscript'], 3);
  const s = legendSoldier(army, l);
  assert.equal(s.kind, 'conscript'); assert.equal(s.name, '하랄'); assert.equal(s.nickname, '돌벽'); assert.deepEqual(s.scars, ['limpR']); assert.equal(s.legend, l.key);
  assert.equal(s.legendWins, undefined, '다시 등장하되 강함은 처음부터: no bonus for campaigns finished');
  assert.equal(s.history?.battles, 20, 'but his record comes with him');
  // a people's legend, whatever he ended as, starts again as its recruit (tier 1)
  const pike = keepLegend(memory(), { id: 6, kind: 'pikeman', xp: 0, name: '오드' } as any, 2)!;
  assert.equal(legendStart(pike), ORIGINS[pike.origin].recruit);
  assert.equal(UNITS[legendSoldier(army, pike).kind].tier ?? 1, 1);
  // kept again after a second campaign: one record, both wins, his battles summed
  const again = keepLegend(store, { ...vet, legend: l.key, history: { battles: 5, kills: 4, survived: 5, falls: 0, bestIsland: 9 } }, 5)!;
  assert.equal(readLegends(store).length, 1); assert.deepEqual(again.wins, [3, 5]); assert.equal(again.battles, 25);
  loseLegend(store, l.key);
  assert.equal(readLegends(store).length, 0);
});

test('전설의 용사: at most a few kept; an inn offers each once a run, never in 개발자 모드; hiring needs gold and room', () => {
  const store = memory();
  for (let i = 0; i < LEGEND.max + 2; i++) keepLegend(store, { id: i, kind: 'pikeman', xp: 0, name: `병사${i}` } as any, 1);
  assert.equal(readLegends(store).length, LEGEND.max);
  assert.equal(readLegends(store)[0].name, '병사2', 'the oldest pushed out');
  const army = newArmy(1, ['conscript'], 3);
  const seen = new Set<string>();
  for (let i = 0; i < LEGEND.max; i++) { const v = village(); const l = legendAt(army, v, store, 0); assert.ok(l); assert.ok(!seen.has(l!.key)); seen.add(l!.key); }
  assert.equal(legendAt(army, village(), store, 0), null, 'all met this run');
  const fresh = newArmy(1, ['conscript'], 4), v = village();
  assert.equal(legendAt(fresh, v, store, 0.99), null, 'no luck at this inn');
  assert.equal(legendAt(fresh, v, store, 0), null, 'settled once per village');
  const dev = newArmy(1, ['conscript'], 5); dev.developerMode = true;
  assert.equal(legendAt(dev, village(), store, 0), null);
  const buyer = newArmy(1, ['conscript'], 6), inn = village(), l = legendAt(buyer, inn, store, 0)!;
  buyer.gold = 10;
  assert.ok(!hireLegend(buyer, inn, l, 200, legendSoldier));
  buyer.gold = 500;
  assert.ok(hireLegend(buyer, inn, l, 200, legendSoldier));
  assert.equal(buyer.gold, 300); assert.ok(buyer.soldiers.some((s) => s.legend === l.key && s.name === l.name));
  assert.equal(legendAt(buyer, inn, store, 0), null, 'hired: gone from the inn');
  assert.ok(!hireLegend(buyer, inn, l, 200, legendSoldier), 'only once');
});

test('전설의 용사: falling for good is reported, so the device forgets him', () => {
  const army = newArmy(1, ['conscript', 'conscript'], 7);
  const s = army.soldiers[0]; s.legend = 'abc'; s.hurt = true; s.name = '하랄';
  const rep = settle(army, { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [s.id], fallenHeroes: [] }, false);
  assert.deepEqual(rep.fallenLegends, ['abc']);
  assert.ok(UNITS.greyRetainer);
});

test('전설의 용사: his 전투 이력 goes on run after run, never counted twice', () => {
  const store = memory(), army = newArmy(1, ['conscript'], 3), s = army.soldiers[0];
  s.name = '하랄'; s.history = { battles: 10, kills: 25, survived: 9, falls: 1, bestIsland: 12, wounds: 2 };
  const l = keepLegend(store, s, 1)!;
  const again = legendSoldier(newArmy(1, ['conscript'], 4), l);
  assert.equal(again.history!.battles, 10); assert.equal(again.history!.kills, 25); assert.equal(again.history!.wounds, 2);
  again.history!.battles += 5; again.history!.kills += 7; again.history!.bestIsland = 15;
  const l2 = keepLegend(store, again, 2)!;
  assert.equal(l2.battles, 15); assert.equal(l2.kills, 32); assert.equal(l2.history!.bestIsland, 15); assert.equal(l2.history!.survived, 9);
  assert.equal(l2.history!.carried, undefined);
});

test('활약 네 항목은 전설 등록과 재고용을 거쳐 한 번씩만 누적된다', () => {
  const store = memory(), army = newArmy(1, ['conscript'], 7);
  const s = army.soldiers[0]; s.name = '하랄';
  s.history = { battles: 20, kills: 31, survived: 20, falls: 0, bestIsland: 30, stops: 6, saves: 8, held: 6, clutch: 3 };
  const first = keepLegend(store, s, 1)!;
  const back = legendSoldier(army, first);
  assert.deepEqual(back.history, { ...first.history, carried: true });
  assert.equal(back.history!.stops, 6);
  back.history!.stops = 7;
  const rows = historyEntries(null, back);
  assert.match(JSON.stringify(rows[0]), /이전 원정.*돌격 저지 6/);
  assert.match(JSON.stringify(rows[1]), /이번 원정.*돌격 저지 1/);
  keepLegend(store, back, 2);
  const h = readLegends(store)[0].history!;
  assert.deepEqual([h.stops,h.saves,h.held,h.clutch],[7,8,6,3]);
});

test('전설은 병사만: a 귀족 is never kept anew, but one kept before the rule stays and comes back', () => {
  const store = memory(), noble = { id: 7, kind: 'greyOathKnight', xp: 0, name: '에이릭' } as any;
  assert.ok(!canBeLegend(noble)); assert.equal(keepLegend(store, noble, 1), null);
  store.setItem('isles.legends', JSON.stringify([{ key: 'old', name: '에이릭', origin: 'greytower', was: 'greyGuard', wins: [1], battles: 9, kills: 3 }]));
  const old = readLegends(store)[0], back = legendSoldier(newArmy(1, ['conscript'], 3), old);
  assert.equal(back.kind, 'greyRetainer');
  assert.ok(canBeLegend(back)); assert.deepEqual(keepLegend(store, back, 2)!.wins, [1, 2]);
});
