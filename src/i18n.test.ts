import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, translateLine, useDict, LANGS } from './i18n.ts';

test('0.244.4 언어: Korean is the only language for now and passes through untouched', () => {
  assert.deepEqual(LANGS.map((l) => l.id), ['ko']);
  assert.equal(t('새로 시작'), '새로 시작');
  assert.equal(t('금 {n}', { n: 5 }), '금 5');
  assert.equal(translateLine('새로 시작'), null);
});

test('0.244.4 a translation file: whole lines, lines with numbers by pattern, the rest left as written', () => {
  useDict({ exact: { '새로 시작': 'New Game', '징집병': 'Levy' }, patterns: { '금 {n}': '{n} gold', '{who} 고용': 'Hire {who}' } });
  assert.equal(t('새로 시작'), 'New Game');
  assert.equal(translateLine('  새로 시작 '), '  New Game ');
  assert.equal(translateLine('금 120'), '120 gold');
  assert.equal(translateLine('징집병 고용'), 'Hire Levy', 'a pattern part is translated too');
  assert.equal(translateLine('없는 문장'), null);
  assert.equal(translateLine('Already English'), null);
  useDict(null);
  assert.equal(t('새로 시작'), '새로 시작');
});
