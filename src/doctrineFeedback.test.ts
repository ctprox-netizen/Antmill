import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, takeDoctrine, capsOf } from './army.ts';
import { addUnitAt, hurt, startBattle, strikeFor } from './battle.ts';
import { makeIsland } from './island.ts';
import { save, load } from './save.ts';
import { doctrineReport, firstCompletions, previewChange } from './doctrineFeedback.ts';

test('부대 이동은 교리를 바꾸지 않고, 대기·고용·승급은 바뀔 단계와 엄호를 예고한다', () => {
  const a = newArmy(1, ['shieldbearer','shieldbearer','shieldbearer','pikeman','pikeman','pikeman'], 21);
  a.soldiers.forEach((s, i) => { s.squad = 1 + i % 2; });
  const snapshot = JSON.stringify(a);
  assert.equal(previewChange(a, a.soldiers[0], 'shieldbearer', 2), '교리 변화 없음');
  const bench = previewChange(a, a.soldiers[0], 'shieldbearer', 0);
  assert.match(bench, /방패벽 1단계 → 없음/); assert.match(bench, /상호 엄호 해제/);
  assert.match(previewChange(a, a.soldiers[0], 'pikeman'), /방패벽 1단계 → 없음/);
  assert.equal(JSON.stringify(a), snapshot);
  a.soldiers = a.soldiers.slice(0, 2);
  assert.match(previewChange(a, undefined, 'shieldbearer'), /방패벽 없음 → 1단계/);
  while (a.soldiers.length < capsOf(a).muster) a.soldiers.push({ ...a.soldiers[0], id: a.nextId++ });
  assert.match(previewChange(a, undefined, 'shieldbearer'), /대기 합류/);
});

test('각성 전에는 완성하지 않고 원정마다 한 번만 알린다. 저장 후에도 유지', () => {
  const a = newArmy(1, Array(7).fill('shieldbearer'), 21);
  const d = { id: 'shieldWall' as const, tier: 3, n: 9 };
  assert.deepEqual(firstCompletions(a, [{ ...d, tier: 2, capped: true }]), []);
  assert.deepEqual(firstCompletions(a, [d]), ['shieldWall']);
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k,v), removeItem: (k: string) => void data.delete(k) };
  save(store, a, 'map');
  assert.deepEqual(firstCompletions(load(store)!.army, [d]), []);
});

test('전투 중 부대를 바꿔도 반사와 적용 인원 기록은 그대로다', () => {
  const a = newArmy(1, Array(9).fill('shieldbearer'), 21);
  a.route.chapter = 2; a.soldiers.forEach((s) => { s.squad = 1; });
  a.docOffer = ['shieldWall']; takeDoctrine(a, 'shieldWall');
  const b = startBattle(makeIsland(21), a, 21);
  const u = b.units.find(x => x.kind === 'shieldbearer' && x.side === 'ally')!;
  const foe = addUnitAt(b, 'enemy', 'thrall', u.x + 0.6, u.z);
  foe.rising = 0;
  const wall = () => doctrineReport(b).find(d => d.id === 'shieldWall')!;
  assert.equal(wall().action, '반사 0회');
  u.squad = 2;
  hurt(b, u, 20, foe, false);
  assert.equal(wall().action, '반사 1회');
  assert.equal(wall().members, 9);
  assert.ok(doctrineReport(b).some(d => d.action === '상시 효과'));
});

test('돌며 쏘기의 추가 화살은 첫 사격에만 발사하고 집계', () => {
  const a = newArmy(1, Array(9).fill('horseArcher'), 21);
  a.route.chapter = 2; a.soldiers.forEach((s) => { s.squad = 1; });
  a.docOffer = ['ringShot']; takeDoctrine(a, 'ringShot');
  const b = startBattle(makeIsland(21), a, 21);
  const u = b.units.find(x => x.kind === 'horseArcher' && x.side === 'ally')!;
  const foe = addUnitAt(b, 'enemy', 'thrall', u.x + 4, u.z);
  foe.rising = 0; foe.maxHp = foe.hp = 1e6;
  b.rand = () => 0;
  const fire = () => {
    b.events.length = 0; u.cd = 0; u.bowAimAt = b.t;
    strikeFor(b, u, foe);
    b.flying!.shift()!.run();
    return b.events.filter(e => e.type === 'shoot' && e.id === u.id).length;
  };
  assert.equal(fire(), 2);
  assert.equal(fire(), 1);
  assert.equal(doctrineReport(b).find(d => d.id === 'ringShot')?.action, '첫 사격 추가 화살 1회');
  u.shotOnce = false;
  b.rand = () => 0.99999;
  assert.equal(fire(), 1);
  b.rand = () => 0;
  assert.equal(fire(), 1);
  assert.equal(u.docEvents?.ringShot, 1);
});
