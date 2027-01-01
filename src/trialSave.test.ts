import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trialData, packSave } from './saveFile.ts';
import { PERM_CORE } from './save.ts';
const mem = (o: Record<string, string> = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } } as unknown as Storage; };
const trial = packSave(mem({ 'isles.cleared': '3', 'isles-run': '{}' }), '0.333.1');
test("the trial edition's save is taken only when this game has none of its own", () => {
  assert.equal(trialData(mem(), trial, PERM_CORE)?.['isles.cleared'], '3');
  assert.ok(trialData(mem({ 'isles-vol': '5' }), trial, PERM_CORE));
  assert.equal(trialData(mem({ 'isles.cleared': '1' }), trial, PERM_CORE), null);
  assert.equal(trialData(mem({ 'isles-run': '{}' }), trial, PERM_CORE), null);
});
test('no trial save, a broken one or one with only settings is left alone', () => {
  assert.equal(trialData(mem(), null, PERM_CORE), null);
  assert.equal(trialData(mem(), '{oops', PERM_CORE), null);
  assert.equal(trialData(mem(), packSave(mem({ 'isles-vol': '5' }), '0.333.1'), PERM_CORE), null);
});
