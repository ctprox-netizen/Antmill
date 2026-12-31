import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, fits, fitsKind } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step } from './battle.ts';
import { UNITS, type UnitKind } from './data.ts';

const band = (n: number, extra: UnitKind[] = []) => {
  const kinds = [...Array(n).fill('horseArcher'), ...extra] as UnitKind[];
  const a = newArmy(1, kinds as never, 31);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1; });
  return a;
};

test('궁기병 전용 장비·유물: 궁기병만 입고, 궁기병이 있어야 맞는 유물', () => {
  assert.ok(fitsKind('horseArcher', 'horseArcher'));
  assert.ok(!fitsKind('banditArcher' as UnitKind, 'horseArcher'), '걷는 궁수는 아님');
  assert.ok(fits(band(1), 'hornRing'));
  assert.ok(!fits(band(0, ['banditArcher' as UnitKind, 'banditArcher' as UnitKind]), 'hornRing'));
  const a = band(1);
  (a.soldiers[0] as { equipment?: string }).equipment = 'spareQuiver';
  const b = startBattle(makeIsland(31), a, 31); // 한 명
  const worn = b.units.filter((x) => x.side === 'ally' && x.kind === 'horseArcher').map((x) => x.arrows);
  assert.ok(worn.includes(UNITS.horseArcher.quiver! + 5), '여분 화살통 +5');
});

test('궁기병 묶음이 든 전투가 끝까지 돌아간다', () => {
  const a = band(6);
  a.docSet = ['runShot', 'lightHorse', 'rapidShot']; a.doctrines = ['rapidShot'];
  a.relics = ['hornRing', 'steppeBanner', 'lastArrows'];
  (a.soldiers[0] as { equipment?: string }).equipment = 'curvedSabre';
  (a.soldiers[1] as { equipment?: string }).equipment = 'shortBow';
  const b = startBattle(makeIsland(31), a, 31);
  for (let i = 0; i < 60 * 40 && !b.over; i++) step(b, 1 / 60);
  assert.ok(b.units.some((x) => x.side === 'ally' && x.kind === 'horseArcher' && (x.arrows ?? 0) >= 0));
});

test('직군 전설 유물·4티어 장비를 다 단 전투가 끝까지 돌아간다', () => {
  const kinds = ['conscript', 'shieldbearer', 'axeman', 'nomadJavelin', 'horseArcher', 'hunter'] as UnitKind[];
  const a = newArmy(1, kinds as never, 41);
  a.soldiers.forEach((s, i) => { s.kind = kinds[i]; s.squad = 1; });
  a.relics = ['battleSheath', 'gateShield', 'spearOrder', 'throwBelt', 'warhorse', 'throwGrip', 'bell', 'helm', 'boots'];
  const gear = ['knightPike', 'fortShield', undefined, 'twinAxe', 'steelBarding', 'masterBow'];
  a.soldiers.forEach((s, i) => { if (gear[i]) (s as { equipment?: string }).equipment = gear[i]; });
  a.docSet = ['holdGround'];
  const b = startBattle(makeIsland(41), a, 41);
  assert.equal(b.docs?.find((d) => d.id === 'holdGround')?.tier, 1, '걷는 근접·투척 병사 4명');
  for (let i = 0; i < 60 * 40 && !b.over; i++) step(b, 1 / 60);
  assert.ok(b.units.length > 0);
});
