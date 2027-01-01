import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_LIST, fieldMix, lineup, type Realm } from './data.ts';

// 지도 미리보기에 '도적(undefined)'이 뜬 적이 있다 (0.321.6).
test('지도 미리보기: the map line never reads undefined', () => {
  for (const realm of ['dead', 'bandits', 'pirates', 'north', 'south', 'west', 'white', 'lion', 'wolf'] as Realm[])
    for (const f of FIELD_LIST) if (fieldMix(realm, f)) for (const n of [1, 4, 9]) for (const s of lineup(f, n, realm)) assert.ok(!s.includes('undefined'), `${realm} ${f}: ${s}`);
});
