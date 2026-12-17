import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mouseReleaseAction, primaryPress } from './battleInput.ts';

test('releasing a mouse gesture over HUD preserves selection, aim and queued commands', () => {
  for (const button of [0, 1, 2]) for (const aiming of [false, true]) for (const drag of [false, true])
    assert.equal(mouseReleaseAction(button, aiming, drag, drag, false), 'ignore');
});
test('field mouse commands preserve normal click, drag and explicit aim cancellation', () => {
  assert.equal(mouseReleaseAction(0, false, false, false, true), 'select');
  assert.equal(mouseReleaseAction(0, false, true, false, true), 'box');
  assert.equal(mouseReleaseAction(2, false, false, false, true), 'command');
  assert.equal(mouseReleaseAction(2, false, false, true, true), 'line');
  assert.equal(mouseReleaseAction(0, true, false, false, true), 'aim-target');
  assert.equal(mouseReleaseAction(2, true, false, false, true), 'aim-cancel');
  assert.equal(mouseReleaseAction(1, true, false, false, true), 'ignore');
});
test('only primary mouse presses activate UI and begin card dragging', () => {
  assert.equal(primaryPress(0), true);
  for (const button of [-1, 1, 2, 3, 4]) assert.equal(primaryPress(button), false);
});
