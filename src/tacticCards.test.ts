import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tacticCards, type TacticBriefing } from './tacticCards.ts';
const ordinary: TacticBriefing = { realm:'dead', boss:false, elite:false };
test('ordinary battles always announce their real default approach', () => {
  assert.deepEqual(tacticCards(ordinary).map(c=>c.title), ['기본 돌진']);
  assert.deepEqual(tacticCards({...ordinary,realm:'north'}).map(c=>c.title), ['진형 진격']);
  assert.deepEqual(tacticCards({...ordinary,realm:'west',tactics:['raid']}).map(c=>c.title), ['철왕국 대열 유지','기습']);
});
test('special tactics are shown separately, without inventing default charge for a defensive encounter', () => {
  assert.deepEqual(tacticCards({...ordinary,mode:'breach',tactics:['cleave','cleave']}).map(c=>c.title), ['진지 방어','휩쓸기']);
  assert.deepEqual(tacticCards({...ordinary,tactics:['pincer','raid']}).map(c=>c.title), ['협공','기습']);
});
test('mission, elite, boss and lopsided composition each get their own cards', () => {
  assert.deepEqual(tacticCards({...ordinary,goal:'hold',tactics:['raid'],elite:true,lopsidedName:'석궁병'}).map(c=>c.title), ['거점 집중 공격','기습','정예 대장','극단 편성']);
  assert.deepEqual(tacticCards({...ordinary,boss:true}).map(c=>c.title), ['보스 전투']);
});
