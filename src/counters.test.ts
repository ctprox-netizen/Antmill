import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTERS, FIELD_LIST, fieldMix, lineup, UNITS, type Realm } from './data.ts';

// 1장의 도적단·해적단은 상성이 하나도 없어, 지도 미리보기에 '도적(undefined)'이 뜨고 '상성!'도 나오지 않았다 (0.246.11).
test('상성: every fighting kind a 1장 host is made of has its bane, and the map line never reads undefined', () => {
  for (const realm of ['dead', 'bandits', 'pirates'] as Realm[]) {
    const missing = new Set<string>();
    for (const f of FIELD_LIST) {
      const mix = fieldMix(realm, f); if (!mix) continue;
      for (const k of Object.keys(mix)) if (!COUNTERS[k as never] && !UNITS[k as never].herald && (UNITS[k as never].tier ?? 1) >= 1 && k !== 'skeleton') missing.add(UNITS[k as never].name);
      for (const n of [1, 4, 9]) for (const s of lineup(f, n, realm)) assert.ok(!s.includes('undefined'), `${realm} ${f}: ${s}`);
    }
    assert.deepEqual([...missing], [], `${realm}: no bane for ${[...missing].join(', ')}`);
  }
});
