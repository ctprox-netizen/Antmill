import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, type UnitKind } from './data.ts';
import { skillsOf, SKILL_INFO, SKILL_LIST } from './skills.ts';

test('특수 기술: 광전사의 분노가 수치와 함께 보인다', () => {
  const rage = skillsOf('berserker').find((s) => s.key === 'rage');
  assert.ok(rage && rage.text.includes('30%') && rage.text.includes('+15'));
});

test('특수 기술: 모든 기술이 이름과 설명을 갖고, 어느 병종이든 하나 이상 쓴다', () => {
  const kinds = Object.keys(UNITS) as UnitKind[];
  for (const key of SKILL_LIST) {
    assert.ok(SKILL_INFO[key].name && SKILL_INFO[key].about, key);
    assert.ok(kinds.some((k) => skillsOf(k).some((s) => s.key === key)), `${key} 쓰는 병종 없음`);
  }
});

test('특수 기술: 수치 범위가 병종 값에서 나온다', async () => {
  const { SKILL_RANGE, skillValue } = await import('./skills.ts');
  assert.equal(skillValue('berserker', 'shieldBreak'), 1.5);
  assert.equal(SKILL_RANGE.shield!(20, 60), '원거리 피해 20% ~ 60% 감소');
  assert.equal(SKILL_RANGE.cleave!(1, 1), '옆의 적 1명');
});
