import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memorialEntries } from './unitHistory.ts';

test('전사자 명부는 저장된 활약과 기록이 없는 경우를 구별한다', () => {
  const veteran = { id: 7, name: '말릭', kind: 'pikeman', island: 10 } as const;
  assert.deepEqual(memorialEntries(veteran), [{ note: '남아 있는 전투 기록이 없습니다.' }]);
  const history = { battles: 10, kills: 25, survived: 9, falls: 1, bestIsland: 8, saves: 4, clutch: 1 };
  assert.deepEqual(memorialEntries({ ...veteran, history }), [
    { label: '참전', value: '10회' }, { label: '처치', value: '25명' },
    { label: '돌격 저지', value: '0회' }, { label: '아군 보호', value: '4회' },
    { label: '전열 유지', value: '0회' }, { label: '위기 생환', value: '1회' },
  ]);
});
