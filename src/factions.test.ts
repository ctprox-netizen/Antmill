import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPeoples, makeRoute, routePeoples } from './route.ts';
import { newArmy, nextChapter, hireBoard, rollStart } from './army.ts';
import { ORIGINS, PEOPLES, PROMOTIONS, UNITS, type UnitKind } from './data.ts';
import { rng } from './hex.ts';
import { Figure } from './figure.ts';

test('each run has three distinct cultures, all represented in villages; strongest reputation survives chapters', () => {
  const seen = new Set<string>(), combinations = new Set<string>();
  for (let seed=1; seed<=120; seed++) {
    const army = newArmy(1, [], seed);
    const initial = routePeoples(army.route);
    assert.deepEqual(initial, drawPeoples(seed,1));
    assert.equal(new Set(initial).size,3);
    initial.forEach(o=>seen.add(o));
    combinations.add([...initial].sort().join(','));
    for(let chapter=1;chapter<=3;chapter++) {
      const active = routePeoples(army.route);
      const villages = army.route.rows.flat().filter(p=>p.type==='village');
      assert.deepEqual(new Set(villages.map(p=>p.origin)),new Set(active));
      for(const v of villages) {
        const board = hireBoard(army,v);
        for(const s of board.slice(0,3).flat()) if(s) assert.ok(active.includes(s.origin));
      }
      if(chapter===1) {
        for(const k of rollStart(rng(seed),active).kinds) assert.ok(active.includes(UNITS[k].origin!));
      }
      if(chapter<3) {
        const favored=active[2]; army.rep={[favored]:1000};
        nextChapter(army); assert.equal(routePeoples(army.route)[0],favored);
      }
    }
  }
  assert.deepEqual(seen,new Set(PEOPLES));
  assert.equal(combinations.size,10);
  assert.deepEqual(routePeoples({}),['coast','mountain','forest']);
});

test('new cultures have complete reachable promotion trees and renderable animated figures', () => {
  for(const o of ['wetland','nomad'] as const) {
    const visited = new Set<UnitKind>();
    const walk=(k:UnitKind)=>{ if(visited.has(k))return; visited.add(k);
      assert.equal(UNITS[k].origin,o);
      for(const n of PROMOTIONS[k]??[]) { assert.equal(UNITS[n].tier!,UNITS[k].tier!+1);walk(n); }
    };
    walk(ORIGINS[o].recruit);
    assert.equal(visited.size,12);
    assert.equal(Object.values(UNITS).filter(u=>u.origin===o).length,12);
    for(const k of visited) {
      const f=new Figure(k);
      assert.ok(f.root.children.length);
      f.update(.016,true); f.attack(); for(let i=0;i<60;i++)f.update(.016,false); f.dispose();
    }
  }
});
