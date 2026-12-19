import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ART_WIDTH, ART_HEIGHT, titleCover, TITLE_LAYERS } from './titleMotion.ts';

for (const [w,h,mobile] of [[1920,1080,false],[393,852,true],[844,390,false]] as const) {
  test(`title cover fills ${w}x${h} without empty edges`,()=>{
    const {scale,x,y}=titleCover(w,h,mobile);
    assert.ok(x<=1e-8&&y<=1e-8);
    assert.ok(x+ART_WIDTH*scale>=w-1e-8&&y+ART_HEIGHT*scale>=h-1e-8);
    assert.equal(x,(w-ART_WIDTH*scale)*(mobile?.43:.5));
  });
}
test('layer stack contains four companions, with no right swordsman layer',()=>{
  assert.equal(TITLE_LAYERS[0].name,'sky');
  const soldiers=TITLE_LAYERS.filter(r=>r.name.startsWith('soldiers'));
  assert.equal(soldiers.length,2);
  assert.ok(soldiers.every(r=>r.x+r.w<=410));
  assert.ok(TITLE_LAYERS.findIndex(r=>r.name==='pole')<TITLE_LAYERS.findIndex(r=>r.name==='flag'));
  assert.ok(TITLE_LAYERS.findIndex(r=>r.name==='commander')<TITLE_LAYERS.findIndex(r=>r.name==='cape'));
  assert.ok(TITLE_LAYERS.some(r=>r.mode===2)); // water
  assert.equal(new Set(TITLE_LAYERS.map(r=>r.name)).size,TITLE_LAYERS.length);
});
