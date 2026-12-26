import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STORIES } from './story.ts';
import { realmsForChapter } from './data.ts';

test('all three Chapter 3 prologues contain separate artwork and Korean two-line captions', () => {
  const files = new Set<string>();
  for (const realm of ['white', 'lion', 'wolf'] as const) {
    const scenes = STORIES[realm];
    assert.equal(scenes.length, 3);
    scenes.forEach((scene, index) => {
      assert.equal(scene.img, `${realm}-${index + 1}.webp`);
      assert.ok(!files.has(scene.img));
      files.add(scene.img);
      const data = readFileSync(new URL(`../public/assets/story/${scene.img}`, import.meta.url));
      assert.equal(data.subarray(0, 4).toString(), 'RIFF');
      assert.equal(data.subarray(8, 12).toString(), 'WEBP');
      assert.equal(scene.text.split('\n').length, 2);
      assert.match(scene.text, /[가-힣]/);
    });
  }
  assert.equal(files.size, 9);
  assert.deepEqual(realmsForChapter(3), ['white', 'lion', 'wolf']);
});

test('every scene that is not marked optional has its picture on disk', () => {
  for (const [id, scenes] of Object.entries(STORIES)) for (const s of scenes) {
    if (s.optional) continue;
    assert.doesNotThrow(() => readFileSync(new URL(`../public/assets/story/${s.img}`, import.meta.url)), `${id}: ${s.img}`);
  }
});
