import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, applyTraining, planTraining, settle } from './army.ts';
import { sceneOf, storyBlock, storyChoose } from './roadStory.ts';
import type { Place } from './route.ts';

function reserves(n: number) {
  const a = newArmy(1, Array(n).fill('conscript'), 21);
  for (const s of a.soldiers) { s.squad = 0; s.xp = 0; }
  return a;
}
const camp = (): Place => ({ type: 'camp', origin: null, field: null, stock: 1, lane: 0, next: [] });
const win = () => ({ won: true, xp: new Map<number, number>(), kills: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] });

test('0~24명 대기 훈련은 총 60, 개인 15 이내이며 출전·공적과 무관하다', () => {
  for (let n = 0; n <= 24; n++) {
    const a = reserves(n);
    const t = planTraining(a, 'reserve');
    assert.equal(t.summary.each, n ? Math.min(60 / n, 15) : 0);
    assert.equal(t.summary.count, n);
    assert.ok(a.soldiers.every(s => !s.xp));
    const rep = settle(a, win(), false);
    assert.deepEqual(rep.training, t.summary);
    for (const s of a.soldiers) {
      assert.equal(s.xp, t.summary.each);
      assert.ok(!s.history?.battles && !s.history?.kills);
    }
  }
});

test('분수 누적, 미리보기 승급 수, 패배 및 실제 출전 제외', () => {
  const a = reserves(9);
  for (let i = 0; i < 5; i++) applyTraining(planTraining(a, 'reserve'));
  const t = planTraining(a, 'reserve');
  assert.equal(t.summary.ready, 9);
  applyTraining(t);
  assert.ok(a.soldiers.every(s => s.xp === 40));
  assert.equal(planTraining(a, 'reserve').summary.ready, 0);
  const r = win();
  r.xp.set(a.soldiers[0].id, 0);
  a.soldiers[1].squad = 1;
  assert.equal(settle(a, r, false).training?.count, 7);
  const xp = a.soldiers[2].xp;
  assert.equal(settle(a, { ...win(), won: false }, false).training, undefined);
  assert.equal(a.soldiers[2].xp, xp);
});

test('야영지에서 출전·대기 공동 훈련, 장수와 숙련 완료 병사 제외, 휴식 유지', () => {
  const a = reserves(5), p = camp();
  const [active, bench, done, noble, last] = a.soldiers;
  active.squad = 1;
  bench.hurt = true;
  done.kind = 'guardsman'; done.star = true;
  noble.kind = 'greyOathKnight'; noble.star = true;
  last.kind = 'guardsman'; last.xp = 60;
  const c = sceneOf(p)!.choices[3];
  assert.deepEqual(c.chips(a,p).map(x => x.t), ['출전·대기 3명 · 각 경험치 +40', '승급 가능 2명', '숙련 ★ 1명']);
  a.rand = () => 0;
  storyChoose(a, p, 3);
  assert.deepEqual(a.soldiers.map(s => s.xp), [40,40,0,0,0]);
  assert.ok(last.star && !bench.hurt);
  assert.equal(p.stock, 0);
});

test('공동 훈련은 한 명에게도 120을 지급하고 대상 없으면 선택 불가', () => {
  const a = reserves(1), p = camp();
  storyChoose(a,p,3);
  assert.equal(a.soldiers[0].xp,120);
  a.soldiers[0].kind = 'guardsman'; a.soldiers[0].star = true;
  const other = camp();
  assert.ok(storyBlock(a,sceneOf(other)!.choices[3],other));
  assert.throws(() => storyChoose(a,other,3));
});
