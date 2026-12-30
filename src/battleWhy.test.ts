import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitKind, newTally, whyLine, nextMove, type LossContext } from './battleWhy.ts';

test('blows our side takes are sorted by who struck them', () => {
  assert.equal(hitKind({ kind: 'crossbow' }, true, 'front'), 'arrow');
  assert.equal(hitKind({ kind: 'lancer' }, false, 'front'), 'cavalry');
  assert.equal(hitKind({ kind: 'conscript' }, false, 'rear'), 'flank');
  assert.equal(hitKind({ kind: 'conscript' }, false, 'front'), 'melee');
  assert.equal(hitKind({ kind: 'conscript', gen: true }, false, 'front'), 'boss');
});

test('a loss names the largest share of the damage', () => {
  const t = newTally(); t.taken = { arrow: 70, melee: 30 };
  const w = whyLine(t, false, 0.8)!;
  assert.equal(w.tone, 'bad'); assert.match(w.text, /화살/); assert.match(w.text, /70%/);
});

test('a lost objective with the army standing says so', () => {
  const t = newTally(); t.taken = { melee: 10 };
  assert.match(whyLine(t, false, 0.2, true)!.text, /지켜야 할 것/);
});

test('a win names what won it, never what went wrong', () => {
  const t = newTally(); t.dealt = { crossbow: 60, conscript: 40 }; t.taken = { cavalry: 50 };
  const good = whyLine(t, true, 0.1)!;
  assert.equal(good.tone, 'good'); assert.match(good.text, /60%/);
  assert.equal(whyLine(t, true, 0.6)!.tone, 'good'); // a costly win is still praised, not scolded
  t.braced = 4; assert.match(whyLine(t, true, 0.1)!.text, /4번/);
});

test('원칙 8: a loss tells the enemy that hurt most, the odds, and what this army can do next', () => {
  const t = newTally(); t.taken = { cavalry: 60, melee: 40 }; t.takenBy = { lancer: 45, conscript: 55 };
  const ctx: LossContext = { field: ['conscript', 'conscript', 'crossbow'], bench: [], ours: 10, foes: 16 };
  const w = whyLine(t, false, 0.9, false, ctx)!;
  assert.match(w.text, /기병에게 받은 피해가 60%/); assert.match(w.text, /가장 아팠던 적은 해안 징집병\(55%\)/); assert.match(w.text, /1\.6배/);
  assert.doesNotMatch(w.text, /세우세요/, 'the advice goes on its own line');
  assert.match(nextMove(t, ctx)!, /창병이 없습니다/);
  assert.match(nextMove(t, { ...ctx, field: ['pikeman', 'pikeman', 'conscript'] })!, /^출전한 해안 장창병 2명을 기병이 오는 쪽/);
  assert.match(nextMove(t, { ...ctx, bench: ['pikeman', 'pikeman'] })!, /^대기 중인 해안 장창병 2명을 출전시켜/);
  t.taken = { arrow: 80 };
  assert.match(nextMove(t, ctx)!, /방패병이 없습니다/, 'a conscript\'s buckler is no shield wall');
  t.taken = { flank: 80 }; assert.match(nextMove(t, ctx)!, /밀집 방진/);
  t.taken = { melee: 80 }; assert.match(nextMove(t, { ...ctx, bench: ['conscript'] })!, /대기 중인 1명/);
  assert.doesNotMatch(whyLine(t, false, 0.9, false, { ...ctx, foes: 11 })!.text, /배였습니다/, 'even odds are not blamed');
  t.takenBy = { lancer: 95, conscript: 5 }; assert.match(whyLine(t, false, 0.9, false, ctx)!.text, /피해 대부분이 해안 창기병에게서/);
});
