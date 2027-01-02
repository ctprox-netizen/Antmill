import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, goalDoctrines, bossDoctrineOffer, lootOffer, offer, armyDoctrines, equipEquipment, gearTaker } from './army.ts';
import { RELICS, RELIC_DROP, RELIC_POOL, type UnitKind } from './data.ts';
import { DOCTRINES, DOCTRINE_LIST, weaponOf } from './doctrine.ts';
import { doctrineOpen, notePool, opensAt, poolStage, relicOpen } from './unlocks.ts';

const store = (v: Record<string, string> = {}) => ({ getItem: (k: string) => v[k] ?? null, setItem: (k: string, x: string) => { v[k] = x; } });
const STARTS: UnitKind[][] = [['conscript', 'conscript', 'highlander', 'woodsman'], ['highlander', 'highlander', 'highlander', 'highlander'], ['woodsman', 'woodsman', 'woodsman', 'conscript']];

test('해금: 첫 판은 유물 11종·교리 10종, 장마다 보스 첫 처치로 늘어 3장 뒤에는 모두 열린다', () => {
  const plain = RELIC_POOL.filter((r) => !RELICS[r].boss);
  assert.deepEqual([0, 1, 2, 3].map((s) => plain.filter((r) => relicOpen(r, s)).length), [11, 15, 18, 20]);
  assert.deepEqual([0, 1, 2, 3].map((s) => DOCTRINE_LIST.filter((d) => doctrineOpen(d, s)).length), [10, 20, 30, 30]);
  assert.ok(RELIC_POOL.filter((r) => RELICS[r].boss).every((r) => relicOpen(r, 0)), "a boss's own relic is never shut");
  assert.ok(RELIC_POOL.every((r) => relicOpen(r)) && DOCTRINE_LIST.every((d) => doctrineOpen(d)), 'no stage: everything');
  assert.deepEqual([1, 2, 3].map((s) => [opensAt(s).doctrines.length, opensAt(s).relics.length]), [[10, 4], [10, 3], [0, 2]]);
});

test('해금 기록: 이미 한 원정을 쳐 주고, 내려가지 않는다', () => {
  assert.equal(poolStage(store(), -1, 0), 0);
  assert.equal(poolStage(store(), -1, 2), 1, 'stood in 2장: its first boss has fallen');
  assert.equal(poolStage(store(), 0, 1), 3, 'a run won: all of it');
  const s = store(); notePool(s, 2); notePool(s, 1); assert.equal(poolStage(s, -1, 0), 2);
});

test('해금: 잠긴 것은 어떤 보상에도 나오지 않고, 첫 판에도 목표마다 셋을 고른다', () => {
  for (const kinds of STARTS) for (let seed = 1; seed <= 40; seed++) {
    const a = newArmy(1, kinds, seed); a.pool = 0;
    for (let ch = 1; ch <= 3; ch++) {
      a.route.chapter = ch;
      for (const r of [...offer(a, 3, RELIC_DROP.eliteTiersLate, true), ...offer(a, 3, RELIC_DROP.merchantTiers), ...lootOffer(a).flatMap((l) => 'relic' in l ? [l.relic] : [])]) assert.ok(relicOpen(r, a.pool), `${r} at ${a.pool}`);
      const goal = goalDoctrines(a); assert.equal(goal.length, 3, `${kinds} ${seed} ${ch}장`);
      for (const d of goal) assert.ok(doctrineOpen(d, a.pool) || (DOCTRINES[d].group === 'weapon' && a.soldiers.some((x) => weaponOf(x.kind) === DOCTRINES[d].target)), d); // 무기 조기 해금: 편성 무기 한정
      assert.equal(new Set(goal.map((d) => DOCTRINES[d].target)).size, 3);
      (a.docSet ??= []).push(goal[seed % 3]);
      const boss = bossDoctrineOffer(a, 'dead'); assert.ok(boss.length >= 2, `boss ${ch}: ${boss.length}`);
      for (const d of boss) assert.ok(doctrineOpen(d, a.pool) || armyDoctrines(a).includes(d) || (DOCTRINES[d].group === 'weapon' && a.soldiers.some((x) => weaponOf(x.kind) === DOCTRINES[d].target)), d);
      const fresh = boss.find((d) => !armyDoctrines(a).includes(d)); if (fresh) (a.docSet ??= []).push(fresh);
      a.pool = ch;
    }
  }
});

test('장비 우클릭: 맨몸이고 입을 수 있는 병사 중 티어가 가장 높은 이', () => {
  const a = newArmy(1, ['shieldbearer', 'ironwall', 'ironclad', 'hunter'], 5), [low, top, mid] = a.soldiers;
  a.equipmentInventory = { spikedShield: 4 };
  assert.equal(gearTaker(a, 'spikedShield'), top);
  equipEquipment(a, top.id, 'spikedShield'); assert.equal(gearTaker(a, 'spikedShield'), mid, 'not one who wears something');
  equipEquipment(a, mid.id, 'spikedShield'); assert.equal(gearTaker(a, 'spikedShield'), low);
  equipEquipment(a, low.id, 'spikedShield'); assert.equal(gearTaker(a, 'spikedShield'), undefined, 'the hunter bears no shield');
});
