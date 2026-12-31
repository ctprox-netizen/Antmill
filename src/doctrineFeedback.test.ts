import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, takeDoctrine, capsOf } from './army.ts';
import { addUnitAt, hurt, startBattle } from './battle.ts';
import { makeIsland } from './island.ts';
import { save, load } from './save.ts';
import { doctrineReport, firstCompletions, previewChange } from './doctrineFeedback.ts';

test('부대 이동은 교리를 바꾸지 않고, 대기·고용·승급은 바뀔 단계를 예고한다', () => {
  const a = newArmy(1, ['shieldbearer','shieldbearer','shieldbearer','pikeman','pikeman','pikeman'], 21);
  a.soldiers.forEach((s, i) => { s.squad = 1 + i % 2; });
  a.docSet = ['shieldSplit'];
  const snapshot = JSON.stringify(a);
  assert.equal(previewChange(a, a.soldiers[0], 'shieldbearer', 2), '교리 변화 없음');
  const bench = previewChange(a, a.soldiers[0], 'shieldbearer', 0);
  assert.match(bench, /방패 부수기 1단계 → 없음/);
  assert.match(previewChange(a, a.soldiers[0], 'pikeman'), /방패 부수기 1단계 → 없음/);
  assert.equal(JSON.stringify(a), snapshot);
  a.soldiers = a.soldiers.slice(0, 2);
  assert.match(previewChange(a, undefined, 'shieldbearer'), /방패 부수기 없음 → 1단계/);
  while (a.soldiers.length < capsOf(a).muster) a.soldiers.push({ ...a.soldiers[0], id: a.nextId++ });
  assert.match(previewChange(a, undefined, 'shieldbearer'), /대기 합류/);
});

test('각성 전에는 완성하지 않고 원정마다 한 번만 알린다. 저장 후에도 유지', () => {
  const a = newArmy(1, Array(7).fill('shieldbearer'), 21);
  const d = { id: 'ironWall' as const, tier: 3, n: 9 };
  assert.deepEqual(firstCompletions(a, [{ ...d, tier: 2, capped: true }]), []);
  assert.deepEqual(firstCompletions(a, [d]), ['ironWall']);
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k,v), removeItem: (k: string) => void data.delete(k) };
  save(store, a, 'map');
  assert.deepEqual(firstCompletions(load(store)!.army, [d]), []);
});

test('전투 중 부대를 바꿔도 되돌림과 적용 인원 기록은 그대로다', () => {
  const a = newArmy(1, Array(10).fill('shieldbearer'), 21);
  a.docSet = ['ironWall'];
  a.route.chapter = 2; a.soldiers.forEach((s) => { s.squad = 1; });
  a.docOffer = ['ironWall']; takeDoctrine(a, 'ironWall');
  const b = startBattle(makeIsland(21), a, 21);
  const u = b.units.find(x => x.kind === 'shieldbearer' && x.side === 'ally')!;
  const foe = addUnitAt(b, 'enemy', 'thrall', u.x + 0.6, u.z);
  foe.rising = 0;
  const wall = () => doctrineReport(b).find(d => d.id === 'ironWall')!;
  assert.equal(wall().action, '되돌림 0회');
  u.squad = 2;
  u.facing = Math.atan2(foe.x - u.x, foe.z - u.z);
  hurt(b, u, 20, foe, false);
  assert.equal(wall().action, '되돌림 1회');
  assert.equal(wall().members, 10);
});
