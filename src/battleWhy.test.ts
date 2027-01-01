import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitKind, newTally, lossFacts, nextMove, type LossContext } from './battleWhy.ts';

test('blows our side takes are sorted by who struck them', () => {
  assert.equal(hitKind({ kind: 'crossbow' }, true, 'front'), 'arrow');
  assert.equal(hitKind({ kind: 'lancer' }, false, 'front'), 'cavalry');
  assert.equal(hitKind({ kind: 'conscript' }, false, 'rear'), 'flank');
  assert.equal(hitKind({ kind: 'conscript' }, false, 'front'), 'melee');
  assert.equal(hitKind({ kind: 'conscript', gen: true }, false, 'front'), 'boss');
});

test('원칙 8: a loss tells the enemy that hurt most, the odds, and what this army can do next', () => {
  const t = newTally(); t.taken = { cavalry: 60, melee: 40 }; t.takenBy = { lancer: 45, conscript: 55 };
  const ctx: LossContext = { field: ['conscript', 'conscript', 'crossbow'], bench: [], ours: 10, foes: 16, cap: 3, ready: 0 };
  assert.deepEqual(lossFacts(t, ctx), [{ n: '60%', label: '기병에 맞은 피해' }, { n: '55%', label: '해안 징집병에게 맞은 피해', foe: 'conscript' }, { n: '10 : 16', label: '아군 : 적 수' }]);
  assert.match(nextMove(t, ctx)!, /창병 모집/);
  assert.match(nextMove(t, { ...ctx, field: ['pikeman', 'pikeman', 'conscript'] })!, /^해안 장창병 2명, 기병 오는 쪽/);
  assert.match(nextMove(t, { ...ctx, bench: ['pikeman', 'pikeman'] })!, /^대기 중인 해안 장창병 2명으로 교체/);
  t.taken = { arrow: 80 };
  assert.match(nextMove(t, ctx)!, /방패병 모집/, 'a conscript\'s buckler is no shield wall');
  t.taken = { flank: 80 }; assert.match(nextMove(t, ctx)!, /밀집 진형/);
  t.taken = { melee: 80 }; assert.equal(nextMove(t, { ...ctx, bench: ['conscript'] }), null, 'every place taken, nobody to promote: no empty advice');
  assert.match(nextMove(t, { ...ctx, bench: ['conscript'], cap: 5 })!, /^1명 더 출전/); assert.match(nextMove(t, { ...ctx, ready: 2 })!, /병사 2명 승급/);
  assert.ok(!lossFacts(t, { ...ctx, foes: 11 }).some((f) => f.label === '아군 : 적 수'), 'even odds are not blamed');
  assert.deepEqual(lossFacts(newTally(), ctx), []);
});
