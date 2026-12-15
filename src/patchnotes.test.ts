import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATCH_NOTES } from './patchnotes.ts';

test('패치 노트: every version has the day it shipped, newest first', () => {
  for (const n of PATCH_NOTES) assert.match(n.d, /^\d{4}-\d{2}-\d{2}$/, n.v);
  for (let i = 1; i < PATCH_NOTES.length; i++) assert.ok(PATCH_NOTES[i - 1].d >= PATCH_NOTES[i].d, `${PATCH_NOTES[i - 1].v} before ${PATCH_NOTES[i].v}`);
});
