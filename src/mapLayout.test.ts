import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wholeMapViewBox } from './mapLayout.ts';

test('full chart preserves its base frame when nodes already fit', () => {
  assert.equal(wholeMapViewBox(1600, 900, [{ x: 80, y: 80, extent: 40 }]), '0 0 1600 900');
});
test('focus-sized icons and edge badges stay fully within every side of the chart', () => {
  const nodes = [{ x: 20, y: 16, extent: 62 }, { x: 1590, y: 890, extent: 68 }, { x: 800, y: 3, extent: 44 }];
  const [x, y, w, h] = wholeMapViewBox(1600, 900, nodes).split(' ').map(Number);
  for (const n of nodes) {
    assert.ok(n.x-n.extent >= x && n.y-n.extent >= y);
    assert.ok(n.x+n.extent <= x+w && n.y+n.extent <= y+h);
  }
});
