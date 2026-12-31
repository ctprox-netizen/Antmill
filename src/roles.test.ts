import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, type UnitKind } from './data.ts';
import { roleOf } from './roles.ts';
import { TIPS, markTip, resetTips, tipsSeen } from './firstTips.ts';

describe('병종 역할', () => {
  it('every soldier gets a short strength and a weakness', () => {
    for (const k of Object.keys(UNITS) as UnitKind[]) {
      const r = roleOf(k);
      assert.ok(r.tag.length > 0, k);
      assert.ok(r.tag.length <= 8, k);
      assert.ok(r.weak.length > 0, k);
    }
  });
  it('reads the role from the numbers', () => {
    assert.equal(roleOf('spearman').tag, '창병'); assert.equal(roleOf('spearman').doctrine, '근접·보병·창');
    assert.equal(roleOf('conscript').tag, '방패병');
    assert.equal(roleOf('lancer').tag, '돌격 기병');
    assert.equal(roleOf('woodsman').tag, '보병'); assert.equal(roleOf('woodsman').doctrine, '근접·보병·검');
  });
});

describe('처음 안내', () => {
  it('remembers what was shown, and forgets on reset', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    markTip(store, 'wound'); markTip(store, 'relic');
    assert.deepEqual([...tipsSeen(store)].sort(), ['relic', 'wound']);
    resetTips(store);
    assert.equal(tipsSeen(store).size, 0);
  });
  it('keeps every tip to two short lines', () => {
    for (const t of Object.values(TIPS)) { assert.ok(t.lines.length <= 2); for (const l of t.lines) assert.ok(l.length <= 60, l); }
  });
});
