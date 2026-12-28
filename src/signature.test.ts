import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoute } from './route.ts';
import { SIG_OF } from './data.ts';

// 세력 고유 전투: one or two on a realm's chapter map, never two on any one road, only for the realms that have one
test('세력 고유 전투: 지도마다 1~2개, 한 경로에 최대 1개', () => {
  for (const realm of ['dead', 'bandits', 'pirates'] as const) for (let seed = 1; seed <= 60; seed++) {
    const route = makeRoute(seed, 1, realm);
    const at = route.rows.flatMap((row, r) => row.map((p, i) => (p.sig ? [r, i] : null)).filter((x): x is number[] => !!x));
    assert.ok(at.length >= 1 && at.length <= 2, `${realm} ${seed}: ${at.length}`);
    assert.ok(at.every(([r, i]) => route.rows[r][i].sig === SIG_OF[realm] && route.rows[r][i].type === 'battle' && !route.rows[r][i].mode));
    // every road from the first row to the last
    const most = (r: number, i: number): number => (route.rows[r][i].sig ? 1 : 0) + Math.max(0, ...route.rows[r][i].next.map((j) => most(r + 1, j)));
    assert.ok(Math.max(...route.rows[0].map((_, i) => most(0, i))) <= 1, `${realm} ${seed}: two on a road`);
  }
});

test('세력 고유 전투: 고유 전투가 없는 세력의 지도에는 없음', () => {
  for (let seed = 1; seed <= 20; seed++) for (const ch of [2, 3]) {
    const route = makeRoute(seed, ch);
    if (SIG_OF[route.realm]) continue;
    assert.ok(!route.rows.flat().some((p) => p.sig));
  }
});
