import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wholeMapViewBox, visibleRoutePaths } from './mapLayout.ts';

test('full chart preserves its base frame when nodes already fit', () => {
  assert.equal(wholeMapViewBox(1600, 900, [{ x: 80, y: 80, extent: 40 }]), '0 0 1600 900');
});
test('edge icons and edge badges stay fully within every side of the chart', () => {
  const nodes = [{ x: 20, y: 16, extent: 62 }, { x: 1590, y: 890, extent: 68 }, { x: 800, y: 3, extent: 44 }];
  const [x, y, w, h] = wholeMapViewBox(1600, 900, nodes).split(' ').map(Number);
  for (const n of nodes) {
    assert.ok(n.x-n.extent >= x && n.y-n.extent >= y);
    assert.ok(n.x+n.extent <= x+w && n.y+n.extent <= y+h);
  }
});

test('only the travelled branch and all connected future branches remain available in colour', () => {
  const rows = [
    [{ next: [0, 1] }, { next: [1] }],
    [{ next: [0] }, { next: [1] }],
    [{ next: [0, 1] }, { next: [1, 2] }],
    [{ next: [] }, { next: [] }, { next: [] }]
  ];
  const { nodes, edge } = visibleRoutePaths({ rows, row: 1, col: 0, trail: [0, 0] });
  assert.deepEqual(nodes.map(n => [...n]), [[0], [0], [0], [0, 1]]);
  assert.equal(edge(0, 0, 0), true);
  assert.equal(edge(0, 0, 1), false);
  assert.equal(edge(1, 1, 1), false);
  assert.equal(edge(2, 0, 1), true);
  assert.equal(edge(2, 1, 1), false);
});
test('before landing every connected start remains available; choosing a new branch recalculates paths', () => {
  const rows = [[{next:[0]}, {next:[1]}], [{next:[0]}, {next:[1]}], [{next:[]}, {next:[]}]];
  const initial = visibleRoutePaths({rows, row:-1, col:0, trail:[]});
  assert.deepEqual(initial.nodes.map(n=>[...n]), [[0,1],[0,1],[0,1]]);
  const chosen = visibleRoutePaths({rows, row:0, col:1, trail:[1]});
  assert.deepEqual(chosen.nodes.map(n=>[...n]), [[1],[1],[1]]);
  assert.equal(chosen.edge(0,0,0), false);
});
