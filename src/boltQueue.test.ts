import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boltFor, type BoltLike } from './boltQueue.ts';

// 친구 제보 (2026-12-30): 카이의 연속 사격은 피해가 한 발씩 들어가지 않고 사격이 끝날 때 한 번에 박혔다.
test('연속 사격: each blow rides the oldest arrow still flying at that target, not the newest', () => {
  const bolts: BoltLike[] = [{ t: 0.8, shooterId: 3, targetId: 9 }, { t: 0.4, shooterId: 3, targetId: 9 }, { t: 0.1, shooterId: 3, targetId: 9 }];
  const first = boltFor(bolts, 3, 9)!; first.carries = true;
  assert.equal(first, bolts[0]);
  const second = boltFor(bolts, 3, 9)!; second.carries = true;
  assert.equal(second, bolts[1]);
  assert.equal(boltFor(bolts, 4, 9), undefined); // another shooter's arrow carries none of it
});
