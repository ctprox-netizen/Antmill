import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ART_WIDTH, ART_HEIGHT, titleCover } from './titleMotion.ts';

test('title painting retains the desktop centered cover crop', () => {
  const { scale, x, y } = titleCover(1920, 1080, false);
  assert.ok(ART_WIDTH * scale >= 1920);
  assert.ok(ART_HEIGHT * scale >= 1080);
  assert.equal(x, (1920 - ART_WIDTH * scale) / 2);
  assert.equal(y, (1080 - ART_HEIGHT * scale) / 2);
});

test('portrait retains the original 43 percent mobile crop', () => {
  const { scale, x, y } = titleCover(393, 852, true);
  assert.equal(scale, 852 / ART_HEIGHT);
  assert.equal(x, (393 - ART_WIDTH * scale) * .43);
  assert.equal(y, 0);
});

test('landscape cover never leaves an uncovered edge', () => {
  const { scale, x, y } = titleCover(844, 390, false);
  assert.ok(x <= 0 && y <= 0);
  assert.ok(x + ART_WIDTH * scale >= 844 - 1e-8);
  assert.ok(y + ART_HEIGHT * scale >= 390 - 1e-8);
});
