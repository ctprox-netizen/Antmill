import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, takeDoctrine, capsOf } from './army.ts';
import { addUnitAt, hurt, startBattle, strikeFor } from './battle.ts';
import { makeIsland } from './island.ts';
import { save, load } from './save.ts';
import { doctrineReport, firstCompletions, previewChange } from './doctrineFeedback.ts';

test('이동은 양쪽 부대와 엄호를 예고하고 고용·승급은 실제 편성을 바꾸지 않는다', () => {
  const a = newArmy(1, ['shieldbearer','shieldbearer','pikeman','pikeman','shieldbearer'], 21);
  a.soldiers[4].squad = 2;
  const snapshot = JSON.stringify(a);
  const move = previewChange(a, a.soldiers[0], 'shieldbearer', 2);
  assert.match(move, /1부대 · 방패벽 1단계 → 없음/);
  assert.match(move, /상호 엄호 해제/);
  assert.match(move, /2부대 · 방패벽 없음 → 1단계/);
  assert.match(previewChange(a, a.soldiers[0], 'pikeman'), /방패벽 1단계 → 없음/);
  assert.equal(JSON.stringify(a), snapshot);
  a.soldiers = a.soldiers.slice(0, 1);
  assert.match(previewChange(a, undefined, 'shieldbearer'), /방패벽 없음 → 1단계/);
  while (a.soldiers.length < capsOf(a).muster) a.soldiers.push({ ...a.soldiers[0], id: a.nextId++ });
  assert.match(previewChange(a, undefined, 'shieldbearer'), /대기 합류/);
});

test('각성 전에는 완성하지 않고 동시에 완성한 부대는 한 번만 알린다. 저장 후에도 유지', () => {
  const a = newArmy(1, Array(6).fill('shieldbearer'), 21);
  const d = { id: 'shieldWall' as const, q: 1, tier: 3, n: 6 };
  assert.equal(firstCompletions(a, [{ ...d, tier: 2, capped: true }]).size, 0);
  assert.deepEqual(firstCompletions(a, [d, { ...d, q: 2 }]).get(d.id), [1, 2]);
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k,v), removeItem: (k: string) => void data.delete(k) };
  save(store, a, 'map');
  assert.equal(firstCompletions(load(store)!.army, [d]).size, 0);
});

test('전투 중 부대 변경 뒤에도 반사와 상시 효과는 출전 당시 부대에 기록', () => {
  const a = newArmy(1, Array(6).fill('shieldbearer'), 21);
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
  assert.equal(wall().q, 1);
  assert.equal(wall().members, 6);
  assert.ok(doctrineReport(b).some(d => d.action === '상시 효과'));
});

test('돌며 쏘기의 추가 화살은 첫 사격에만 발사하고 집계', () => {
  const a = newArmy(1, Array(6).fill('horseArcher'), 21);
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
