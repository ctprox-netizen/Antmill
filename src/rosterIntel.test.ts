import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, mustered, squadOf } from './army.ts';
import { matchups, showsWaves, swapReserve, waveHost } from './rosterIntel.ts';
import { previewChange } from './doctrineFeedback.ts';
import type { Host } from './battle.ts';

test('출전 전 부대와 대기 병력을 나눠 집계하고 적 특성은 중복 허용', () => {
  const a = newArmy(1, ['pikeman','pikeman','pikeman','lancer'], 1);
  a.soldiers[1].squad = 3;
  a.soldiers[2].squad = 0;
  const rows = matchups(['lionKnight','lionKnight','lionLongbow'], a.soldiers);
  assert.deepEqual(rows.map(r => r.threat), ['돌격','중갑','사격','보병 사수']);
  const m = rows[0];
  assert.deepEqual([m.n, m.sent, m.reserve], [2, 2, 1]);
  assert.equal(rows[3].sent, 1);
  assert.deepEqual(matchups([], a.soldiers), []);
});

test('웨이브별 등급과 인원 유지, 일괄 배치나 봉인 전투는 분리하지 않는다', () => {
  const h: Host = {waves:[['lionKnight'],['lionLongbow','lionLongbow']], tiers:[[1],[2,3]]};
  const p = newArmy(1, [], 1).route.rows[0][0];
  assert.equal(showsWaves({...p, mode:undefined, goal:undefined}, h), true);
  assert.equal(showsWaves({...p, mode:'breach'}, h), false);
  assert.equal(showsWaves({...p, goal:'seal'}, h), false);
  assert.equal(showsWaves({...p, clash:true}, h), false);
  assert.deepEqual(waveHost(h, 1), { waves:[h.waves[1]], tiers:[[2,3]] });
  assert.equal(waveHost(h, -1), h);
});

test('정원이 찼어도 부대 번호만 교환하고 교리 변화를 미리 계산한다', () => {
  const a = newArmy(1, ['pikeman','pikeman','hunter','hunter','hunter','guardsman','swordsman','lancer'], 21);
  const out = a.soldiers[0], incoming = a.soldiers[7];
  out.squad = 3; incoming.xp = 22; incoming.equipment = 'leatherBarding';
  a.docSet = ['horseBane'];
  assert.match(previewChange(a, out, incoming.kind), /대기병창 1단계 → 없음/);
  assert.ok(swapReserve(incoming, out));
  assert.deepEqual([squadOf(out), squadOf(incoming), mustered(a).length], [0,3,7]);
  assert.equal(incoming.equipment, 'leatherBarding');
  assert.equal(incoming.xp, 22);
  assert.equal(swapReserve(incoming, out), false);
});
