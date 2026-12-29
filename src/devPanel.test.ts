import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, enableDeveloperArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { addFeatures, DEV_FEATURES } from './features.ts';
import { startBattle, step } from './battle.ts';

// 개발자 패널 (0.246.7): what the panel sets reaches the fight itself
test('개발자 패널: 교리 단계를 손으로 고정하면 출전 인원과 상관없이 그 단계', () => {
  const a = enableDeveloperArmy(newArmy(1, ['spearman'], 4));
  a.doctrines = ['shieldWall']; a.devDocTier = { shieldWall: 3 };
  const b = startBattle(makeIsland(4), a, 4);
  assert.equal(b.docs?.find((d) => d.id === 'shieldWall')?.tier, 3);
  a.devDocTier = { shieldWall: 0 };
  assert.ok(!startBattle(makeIsland(4), a, 4).docs?.some((d) => d.id === 'shieldWall'), '0단계: 꺼짐');
  const plain = newArmy(1, ['spearman'], 4); plain.doctrines = ['shieldWall']; plain.devDocTier = { shieldWall: 3 }; // 일반 원정에는 듣지 않는다
  assert.ok(!startBattle(makeIsland(4), plain, 4).docs?.some((d) => d.id === 'shieldWall'), '창병 한 명: 방패벽은 켜지지 않는다');
});

test('개발자 패널: 아군 무적이면 아군 체력이 줄지 않는다', () => {
  const b = startBattle(makeIsland(5), newArmy(1, ['spearman', 'spearman'], 5), 5);
  b.devGod = true;
  const al = b.units.filter((u) => u.side === 'ally');
  for (let i = 0; i < 1200 && b.phase !== 'over'; i++) step(b, 0.05);
  assert.ok(al.every((u) => !u.fallen && u.hp === u.maxHp), al.map((u) => `${u.hp}/${u.maxHp}`).join(' '));
});

test('개발자 패널: 망루를 항상·없음으로 강제', () => {
  try {
    for (const seed of [3, 8, 13, 21]) {
      DEV_FEATURES.tower = true;
      assert.ok([...addFeatures(makeIsland(seed), seed).tiles.values()].some((t) => t.watch), `${seed}: 항상`);
      DEV_FEATURES.tower = false;
      assert.ok(![...addFeatures(makeIsland(seed), seed).tiles.values()].some((t) => t.watch), `${seed}: 없음`);
    }
  } finally { delete DEV_FEATURES.tower; }
});
