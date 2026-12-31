import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './testScale.ts';
import { makeIsland, walk, approachLanes, steps, type Island, type Tile } from './island.ts';
import { dist } from './hex.ts';
import { BATTLE, FIELD_LIST } from './data.ts';
import { key } from './hex.ts';

/** Every tile that can be walked to from here: one flood, instead of a search for each tile. */
function reach(isl: Island, from: Tile) {
  const seen = new Set([from]);
  for (const t of seen) for (const n of steps(isl, t)) seen.add(n);
  return seen;
}
/** An island written out whole, to compare two of them. */
const print = (isl: Island) => JSON.stringify({ ...isl, tiles: [...isl.tiles] });

test('same seed gives the same island', () => {
  const a = makeIsland(7), b = makeIsland(7);
  assert.deepEqual([...a.tiles.values()], [...b.tiles.values()]);
});

test('each chapter boss has a distinct, connected realm arena and a reachable landing approach', () => {
  for (const lair of ['dead', 'pirates', 'north', 'south', 'west'] as const) {
    for (let seed = 1; seed <= 128; seed++) {
      const landing = lair !== 'dead';
      const isl = makeIsland(seed, 'coast', false, landing, undefined, lair);
      assert.equal(isl.bossLair, lair, `${lair} ${seed}: arena identity`);
      assert.equal(isl.graves.length, BATTLE.graves, `${lair} ${seed}: all boss waves have a spawn`);
      assert.equal(new Set(isl.graves.map(key)).size, BATTLE.graves, `${lair} ${seed}: boss spawn points are distinct`);
      const seen = reach(isl, isl.camp);
      for (const t of isl.tiles.values()) if (!t.wall) assert.ok(seen.has(t), `${lair} ${seed}: ${key(t)} cut off`);
      for (const g of isl.graves) {
        assert.ok(dist(g, isl.camp) >= 3, `${lair} ${seed}: spawn too close to camp`);
        assert.ok((walk(isl, isl.camp, (x) => x === g)?.length ?? 0) >= 4, `${lair} ${seed}: spawn path too short`);
      }
      assert.ok([isl.camp, ...isl.graves].every((t) => !t.wall && !t.tree && !t.rock && !t.mud), `${lair} ${seed}: blocked approach`);
    }
  }
});

test('every island is one walkable piece with hills, a coast, a camp and graves across from it', () => {
  for (const field of FIELD_LIST) for (let seed = 1; seed <= sample(120, 40); seed++) {
    const isl = makeIsland(seed, field);
    const tiles = [...isl.tiles.values()];
    const start = isl.camp;
    const seen = reach(isl, start);
    for (const t of tiles) if (!t.wall) assert.ok(seen.has(t), `${field} ${seed}: ${key(t)} cut off`);
    assert.equal(isl.graves.length, BATTLE.graves, `${field} ${seed}: graves`);
    for (const g of isl.graves) assert.ok(dist(g, isl.camp) >= 3, `${field} ${seed}: a grave right by the camp`);
    for (const g of isl.graves) assert.ok((walk(isl, isl.camp, (x) => x === g)?.length ?? 0) >= 4, `${field} ${seed}: a grave too near the camp`);
    assert.ok(isl.graves.every((g, i) => isl.graves.every((o, j) => i === j || dist(g, o) >= 1)), `${field} ${seed}: graves on top of each other`);
    assert.ok(tiles.length >= 50, `${field} ${seed}: only ${tiles.length} tiles`);
    assert.ok(field === 'pass' || tiles.every((t) => !t.coast || t.h === 0));
    assert.ok([isl.camp, ...isl.graves].every((t) => !t.wall && !t.tree && !t.rock && !t.mud), `${field} ${seed}: camp or grave blocked`);
  }
});

test('marshes have substantially more mud, while passes and coasts expose boulders', () => {
  let passRocks = 0, coastRocks = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const marsh = makeIsland(seed, 'marsh'), meadow = makeIsland(seed, 'meadow');
    const pass = makeIsland(seed, 'pass'), coast = makeIsland(seed, 'coast');
    const mudCount = (isl: ReturnType<typeof makeIsland>) => [...isl.tiles.values()].filter((t) => t.mud).length;
    const rockCount = (isl: ReturnType<typeof makeIsland>) => [...isl.tiles.values()].filter((t) => t.rock).length;
    assert.ok(mudCount(marsh) > mudCount(meadow), `marsh ${seed}: should have more mud than meadow`);
    assert.ok([...marsh.tiles.values()].every((t) => !t.rock), `marsh ${seed}: unexpected boulders`);
    passRocks += rockCount(pass); coastRocks += rockCount(coast);
  }
  assert.ok(passRocks > 0, 'passes should expose boulders across deterministic seeds');
  assert.ok(coastRocks > 0, 'coasts should expose boulders across deterministic seeds');
});


test('the expanded openfield is broad, completely flat and free of ramps', () => {
  for (let seed = 1; seed <= sample(120, 40); seed++) {
    const isl = makeIsland(seed, 'openfield');
    const tiles = [...isl.tiles.values()];
    assert.ok(tiles.length >= 100, `openfield ${seed}: only ${tiles.length} tiles`);
    assert.ok(tiles.every((t) => t.h === 0 && t.ramp < 0), `openfield ${seed}: unexpected hill or ramp`);
    assert.ok(tiles.filter((t) => !t.coast).length >= 70, `openfield ${seed}: too little inland ground`);
  }
});

test('meadow uses low gentle hills rather than tall ridges', () => {
  for (let seed = 1; seed <= sample(120, 40); seed++) {
    const isl = makeIsland(seed, 'meadow');
    const tiles = [...isl.tiles.values()];
    assert.ok(tiles.length >= 100, `meadow ${seed}: only ${tiles.length} tiles`);
    assert.ok(Math.max(...tiles.map((t) => t.h)) <= 1, `meadow ${seed}: hill too high`);
    assert.ok(tiles.some((t) => t.h === 1), `meadow ${seed}: no gentle rise`);
  }
});


test('the first three fights bring graves closer without changing later island layouts', () => {
  let closerLayouts = 0;
  for (const field of FIELD_LIST) for (let seed = 1; seed <= sample(120, 40); seed++) {
    const normal = makeIsland(seed, field);
    const opening = makeIsland(seed, field, true);
    assert.equal(opening.graves.length, BATTLE.graves);
    assert.ok(opening.graves.every((g) => dist(g, opening.camp) >= 3), `${field} ${seed}: grave too close`);
    assert.ok(opening.graves.every((g) => (walk(opening, opening.camp, (x) => x === g)?.length ?? 0) >= 4), `${field} ${seed}: grave path too short`);
    const normalNearest = Math.min(...normal.graves.map((g) => dist(g, normal.camp)));
    const openingNearest = Math.min(...opening.graves.map((g) => dist(g, opening.camp)));
    if (openingNearest < normalNearest) closerLayouts++;
    assert.equal(print(normal), print(makeIsland(seed, field)), 'default island generation remains deterministic (mud and rocks with it)');
  }
  assert.ok(closerLayouts > 0, 'opening layouts should bring at least some enemy spawns closer');
});


test('ordinary landings and grave waves have three reasonably direct, tile-disjoint approaches to camp', () => {
  for (const field of FIELD_LIST) for (const landing of [false,true]) for (const mode of [undefined,'ring','escort'] as const) for (let seed=1;seed<=8;seed++) {
    const isl=makeIsland(seed,field,false,landing,mode);
    for (const g of isl.graves) assert.equal(approachLanes(isl,g),3,`${field}/${seed}/${landing}/${mode}: single corridor`);
  }
});


test('western land is continuous, open enough with wide access, and defending positions stand inside the perimeter', async () => {
  const { makeContinentalBattlefield, BATTLE_MIN_ZOOM, CONTINENTAL_RADIUS, continentalMist, linked } = await import('./island.ts');
  for (const field of FIELD_LIST) for (let seed=1;seed<=24;seed++) {
    const isl=makeContinentalBattlefield(seed,field);
    assert.ok(isl.continental);
    assert.ok([...isl.tiles.values()].every(t=>!t.coast && t.h<=2));
    assert.ok([...isl.tiles.values()].filter(t=>t.h===0).length > isl.tiles.size*(field==='pass'?.45:.6)); // hills and terraces now, but most of the field still open
    for (const g of isl.graves) assert.ok(approachLanes(isl,g,isl.camp)>=3);
    const fort=makeContinentalBattlefield(seed,field,'breach');
    assert.equal(dist(fort.graves[0],{q:0,r:0}),4); // the fort out on its own hill, six steps from the camp
  }
  assert.equal(BATTLE_MIN_ZOOM, .5);
  assert.equal(continentalMist(0,0),0);
  const { DIRS, toWorld } = await import('./hex.ts');
  for (const d of DIRS) {
    const inner=toWorld({q:d.q*(CONTINENTAL_RADIUS-3),r:d.r*(CONTINENTAL_RADIUS-3)}), edge=toWorld({q:d.q*CONTINENTAL_RADIUS,r:d.r*CONTINENTAL_RADIUS}), outer=toWorld({q:d.q*(CONTINENTAL_RADIUS+3),r:d.r*(CONTINENTAL_RADIUS+3)});
    assert.equal(continentalMist(inner.x,inner.z),0);
    assert.ok(continentalMist(edge.x,edge.z)>0 && continentalMist(edge.x,edge.z)<1);
    assert.equal(continentalMist(outer.x,outer.z),1);
  }
});


test('inland realm variants preserve connected ground and three approach lanes across biomes and modes', async()=>{
 const {makeContinentalBattlefield,steps,REALM_LAYOUTS}=await import('./island.ts');
 for(const realm of ['west','white','south','lion','wolf'] as const){
  const layouts=new Set<string>(),shapes=new Map<string,Set<string>>();
  for(const field of FIELD_LIST)for(let seed=1;seed<=10;seed++)for(const mode of [undefined,'height','ring','breach','escort'] as const){
   if(mode&&seed>sample(10,3))continue;
   const isl=makeContinentalBattlefield(seed,field,mode,false,realm),tiles=[...isl.tiles.values()],label=[realm,field,seed,mode].join('/');
   const seen=new Set([isl.camp]),queue=[isl.camp];
   for(let i=0;i<queue.length;i++)for(const t of steps(isl,queue[i]))if(!seen.has(t)){seen.add(t);queue.push(t);}
   assert.equal(seen.size,tiles.filter(t=>!t.wall).length,label+' connected');
   if(mode==='height'){ // 고지 사수: the hill is climbed only by its ramps; the ways to its foot stay wide, and it has three ramps up each step
    const ramps=(d:number)=>tiles.filter(t=>t.ramp>=0&&dist(t,isl.camp)===d+1);
    assert.ok(ramps(4).length>=3&&ramps(2).length>=3,label+' ramps up the hill');
    assert.ok(isl.graves.every(g=>{const foot=ramps(4).sort((a,b)=>dist(a,g)-dist(b,g))[0];return approachLanes(isl,g,foot)>=3;}),label+' wide approaches to the hill');
   }else assert.ok(isl.graves.every(g=>approachLanes(isl,g)>=3),label+' wide approaches');
   assert.ok([isl.camp,...isl.graves].every(t=>!t.wall&&!t.tree&&!t.mud&&!t.rock),label+' clear positions');
   if(mode==='height'){assert.equal(isl.camp.h,2,label+' high camp');assert.ok(tiles.every(t=>t.h<=isl.camp.h),label+' the highest ground');}
   if(mode==='breach'){assert.equal(isl.graves[0].h,2,label+' fort hill');assert.ok(dist(isl.graves[0],isl.camp)>=6,label+' fort away from camp');}
   if(mode)continue;
   layouts.add(isl.inlandLayout!);
   if((REALM_LAYOUTS[realm] as string[]).includes(isl.inlandLayout!))continue; // 세력 전용 지형: its own ground, not the field's
   const hash=JSON.stringify(tiles.map(t=>[t.h,t.wall,t.tree,t.rock,t.mud]));
   const variants=shapes.get(field)??new Set();variants.add(hash);shapes.set(field,variants);
   if(field==='openfield')assert.ok(tiles.every(t=>t.h===0&&!t.wall));
   if(field==='meadow')assert.ok(tiles.some(t=>t.h===1));
   if(field==='pass')assert.ok(tiles.filter(t=>t.h>0).length>50);
   if(field==='town')assert.ok(tiles.some(t=>t.wall)&&tiles.some(t=>t.road));
   if(field==='marsh')assert.ok(tiles.some(t=>t.mud));
  }
  assert.ok(REALM_LAYOUTS[realm].every(l=>layouts.has(l)),realm+' own layouts drawn');
  assert.ok(layouts.size>=9,realm+' layouts');
  assert.ok([...shapes.values()].every(s=>s.size>1),realm+' seed variation');
 }
});

test('내륙 맵 모양: about two in three inland fields are cut by a lake, shore or rock wall, and every one stays whole and reachable', async () => {
  const { makeContinentalBattlefield } = await import('./island.ts');
  let cut = 0, n = 0;
  for (const realm of ['west', 'white', 'south', 'lion', 'wolf'] as const) for (let seed = 1; seed <= 24; seed++) {
    const isl = makeContinentalBattlefield(seed * 7919, 'plain', undefined, false, realm);
    n++;
    if (isl.water?.size || isl.massif?.size) cut++;
    for (const g of isl.graves) assert.ok(walk(isl, isl.camp, (t) => t === g) !== null, `${realm} ${seed}: each grave reaches the camp`);
    for (const g of isl.graves) assert.ok(approachLanes(isl, g) >= 3, `${realm} ${seed}: a grave keeps 3 ways in`);
  }
  assert.ok(cut / n > 0.4 && cut / n < 0.9, `cut ${cut}/${n}`);
});
