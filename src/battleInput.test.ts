import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundClickOf, groundFights, lineBounce, mouseReleaseAction, primaryPress, unitDoubleClick } from './battleInput.ts';

test('releasing a mouse gesture over HUD preserves selection, aim and queued commands', () => {
  for (const button of [0, 1, 2]) for (const aiming of [false, true]) for (const drag of [false, true])
    assert.equal(mouseReleaseAction(button, aiming, drag, drag, false), button === 2 && drag && !aiming ? 'line' : 'ignore');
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

test('double-click requires two timely, nearby clicks on the same unit', () => {
  const first = {id:9,x:100,y:100,at:1000};
  assert.equal(unitDoubleClick(first,{id:9,x:105,y:102,at:1250}),true);
  assert.equal(unitDoubleClick(first,{id:8,x:105,y:102,at:1250}),false);
  assert.equal(unitDoubleClick(first,{id:9,x:105,y:102,at:1450}),false);
  assert.equal(unitDoubleClick(first,{id:9,x:150,y:102,at:1200}),false);
  assert.equal(unitDoubleClick(null,{id:9,x:105,y:102,at:1200}),false);
});

test('줄 긋기 직후 끝점에서 튄 우클릭은 이동 명령이 아니다', () => {
  const end = { x: 300, y: 200, at: 1000 };
  assert.ok(lineBounce(end, 303, 198, 1060));
  assert.ok(!lineBounce(end, 303, 198, 1400));
  assert.ok(!lineBounce(end, 500, 198, 1060));
});

test('땅 우클릭: 기본은 이동; 설정에서 공격 이동(두 번은 강제 이동)으로', () => {
  assert.equal(groundClickOf(null), 'move'); assert.equal(groundClickOf('fight'), 'fight');
  assert.equal(groundFights('fight', false), true); assert.equal(groundFights('fight', true), false);
  assert.equal(groundFights('move', false), false); assert.equal(groundFights('move', true, undefined, true), false); // 앱: A로만
  for (const s of ['fight', 'move'] as const) { assert.equal(groundFights(s, false, 'attack'), true); assert.equal(groundFights(s, false, 'move'), false); } // A와 M은 언제나 그대로
});
