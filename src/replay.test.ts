import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy } from './army.ts';
import { makeIsland } from './island.ts';
import { startBattle, step, order, setAuto } from './battle.ts';
import { recStart, recStop, recFrame, recCmd, snapshot, battleHash, decode, parseBug, Player } from './replay.ts';

// 버그 제보 파일 (0.246.8): the same start, the same calls in the same order, the same frame times give the same field
test('버그 제보: 기록한 전투를 재생하면 저장한 순간과 똑같다', () => {
  const make = () => startBattle(makeIsland(9), newArmy(1, ['spearman', 'spearman', 'crossbow', 'swordsman'], 9), 9);
  const fns: Record<string, (b: ReturnType<typeof make>, ...a: never[]) => unknown> = { order, setAuto };
  const live = make();
  recStart('{}', 'test', undefined, battleHash(live));
  const ids = live.units.filter((u) => u.side === 'ally').map((u) => u.id);
  for (let i = 0; i < 900; i++) {
    if (i === 40) { recCmd('order', [ids, { x: 2, z: 1 }]); order(live, ids, { x: 2, z: 1 }); }
    if (i === 300) { recCmd('setAuto', [ids.slice(0, 2), true]); setAuto(live, ids.slice(0, 2), true); }
    const dt = i % 7 === 0 ? 0 : 0.016 + (i % 5) * 0.003; // 고르지 않은 프레임, 가끔 멈춤
    recFrame(dt); step(live, dt);
  }
  const r = parseBug(JSON.stringify(snapshot(live, '시험')));
  recStop();
  assert.ok(typeof r !== 'string');
  const b = make();
  assert.equal(battleHash(b), r.h0);
  const p = new Player(r);
  for (;;) {
    for (const [name, args] of p.due()) fns[name](b, ...(decode(b, args) as never[]));
    const dt = p.next(); if (dt === null) break; step(b, dt);
  }
  assert.ok(p.done);
  assert.equal(battleHash(b), r.hash);
  assert.ok(b.t > 10);
});
