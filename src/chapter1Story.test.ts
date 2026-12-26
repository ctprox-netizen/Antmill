import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STORIES } from './story.ts';

for (const [id, name] of [['bandits', '검은까마귀 도적단'], ['pirates', '붉은돛 해적단']] as const) {
  test(`${id} has three distinct chapter 1 scenes with faction-only captions`, () => {
    const scenes = STORIES[id];
    assert.equal(scenes.length, 3);
    const images = scenes.map(({ img, text }, i) => {
      assert.equal(img, `${id}-${i + 1}.webp`);
      assert.match(text, /^[^\n]+\n[^\n]+$/);
      assert.doesNotMatch(text, /바르칸|로크|까마귀왕|해적왕/);
      const data = readFileSync(new URL(`../public/assets/story/${img}`, import.meta.url));
      assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      return data;
    });
    assert.ok(scenes[2].text.includes(name));
    images.forEach((image, i) => assert.ok(!images.slice(0, i).some(prev => prev.equals(image))));
  });
}
