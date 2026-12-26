import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKeys, saveKeys, bindKey, actionOf, defaultKeys, keysOf, KEY_ACTIONS } from './keymap.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test('battle keys: out of the box every action has its own key, none twice', () => {
  const map = defaultKeys(), seen = new Set<string>();
  for (const a of KEY_ACTIONS) for (const k of map[a.id]) { assert.ok(!seen.has(k), k); seen.add(k); }
  assert.equal(actionOf(map, 'KeyW'), 'delegate');
  assert.equal(actionOf(map, 'Digit1'), null);
});

test('battle keys: a key already used swaps the two actions, a squad number is refused, and the map is kept', () => {
  const store = mem(), map = loadKeys(store);
  assert.equal(bindKey(map, 'delegate', 'KeyA'), 'attack');
  assert.equal(actionOf(map, 'KeyA'), 'delegate');
  assert.equal(actionOf(map, 'KeyW'), 'attack');
  assert.equal(bindKey(map, 'delegate', 'Digit3'), false);
  assert.equal(actionOf(map, 'KeyA'), 'delegate');
  assert.equal(bindKey(map, 'pace', 'KeyD'), null);
  saveKeys(store, map);
  const again = loadKeys(store);
  assert.equal(actionOf(again, 'KeyD'), 'pace');
  assert.equal(keysOf(again, 'zoomIn'), '= / Num +');
  store.setItem('isles.keys', '{broken');
  assert.deepEqual(loadKeys(store), defaultKeys());
});
