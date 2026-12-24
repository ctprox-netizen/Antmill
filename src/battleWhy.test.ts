import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitKind, newTally, whyLine } from './battleWhy.ts';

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
