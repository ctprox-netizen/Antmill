import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCursor, nativeCursor, cursorImageSource, CURSOR_HOTSPOTS, type GameCursor, type CursorState } from './cursorState.ts';

const state: CursorState = { loading:false, nativeDrag:false, gesture:'none', ui:'none', field:true, selected:true, aim:null, ground:true, foe:false, ally:false, rangedOnly:false };
const shape = (s: Partial<CursorState>) => resolveCursor({...state,...s});
test('cursor reflects ground, unit, target, weapon group and explicit move/attack orders', () => {
  assert.equal(shape({}),'iron-arrow');
  assert.equal(shape({selected:false}),'iron-arrow');
  assert.equal(shape({foe:true}),'sword');
  assert.equal(shape({foe:true,rangedOnly:true}),'ranged');
  assert.equal(shape({ally:true}),'gauntlet');
  assert.equal(shape({selected:false,foe:true}),'iron-arrow');
  assert.equal(shape({ground:false}),'iron-arrow');
  assert.equal(shape({aim:'move',ground:false}),'forbidden');
  assert.equal(shape({aim:'move'}),'move');
  assert.equal(shape({aim:'patrol'}),'move');
  assert.equal(shape({aim:'attack',rangedOnly:true}),'ranged');
  assert.equal(shape({aim:'attack',ground:false,foe:true}),'sword');
  assert.equal(shape({aim:'move',foe:true}),'move');
  assert.equal(shape({aim:'patrol',ground:false,foe:true}),'forbidden');
  assert.equal(shape({aim:'attack',selected:false}),'forbidden');
});
test('UI and modal overlays never inherit an active battlefield command', () => {
  assert.equal(shape({field:false,aim:'attack',ui:'action'}),'gauntlet');
  assert.equal(shape({field:false,aim:'attack'}),'iron-arrow');
  assert.equal(shape({ui:'blocked',aim:'move'}),'forbidden');
  assert.equal(shape({ui:'hold'}),'shield');
  assert.equal(shape({ui:'hold',selected:false}),'forbidden');
  assert.equal(shape({ui:'drag'}),'grab');
  assert.equal(shape({loading:true,nativeDrag:true}),'hourglass');
});
test('gesture cursor resets immediately when a drag ends or is cancelled', () => {
  assert.equal(shape({gesture:'pan',field:false}),'grab');
  assert.equal(shape({gesture:'box'}),'grab');
  assert.equal(shape({gesture:'line'}),'move');
  assert.equal(shape({gesture:'line',field:false}),'forbidden');
  assert.equal(shape({gesture:'card',foe:true,rangedOnly:true}),'ranged');
  assert.equal(shape({gesture:'card',field:false,ui:'action'}),'forbidden');
  assert.equal(shape({gesture:'card',field:false,ui:'drag'}),'grab');
  assert.equal(shape({nativeDrag:true}),'grab');
  assert.equal(shape({nativeDrag:false,gesture:'none',field:false}),'iron-arrow');
  assert.equal(shape({gesture:'none',aim:null,selected:true,ground:true}),'iron-arrow');
});
test('cursor asset paths and hotspots are the same for project Pages builds and Windows', () => {
  assert.ok(nativeCursor('./','move').endsWith('url("./assets/cursors/move.png") 16 16, move'));
  assert.ok(nativeCursor('/Antmill/','sword').endsWith('url("/Antmill/assets/cursors/sword.png") 1 1, crosshair'));
  for (const k of Object.keys(CURSOR_HOTSPOTS) as GameCursor[]) {
    const uri=cursorImageSource(k), png=Buffer.from(uri.split(',')[1],'base64');
    assert.equal(png.readUInt32BE(16),32); assert.equal(png.readUInt32BE(20),32);
    assert.ok(nativeCursor('./',k).startsWith('url("data:image/png;base64,'));
  }
});
