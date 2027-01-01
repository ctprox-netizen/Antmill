// Island generation and walking. Pure: same seed, same island.
import { BATTLE, FIELDS, type BattleMode, type Field } from './data.ts';
import { DIRS, TILE, add, dist, fromWorld, key, neighbours, ring, rng, toWorld, type Hex } from './hex.ts';

export interface Tile extends Hex {
  coastDefense?: 'palisade' | 'stoneWall' | 'tower';
  continental?: boolean; // gentle terrain, no impassable height steps
  h: number; // ground level 0..2
  ramp: number; // -1, or the direction (DIRS index) of the higher neighbour this ramp climbs to
  coast: boolean; // touching the sea (level 0, except along a pass's ridges)
  tree: boolean;
  rock?: boolean; // exposed boulders: visual landmarks that apply a small tile-level movement penalty
  mud?: boolean; // soft wet ground: slows movement, especially mounted units
  road?: boolean; // paved or worn settlement streets
  trail?: 'dirt' | 'paved'; // 3장의 진입로: the mountain trail (백십자) or the royal road (황금사자) a host comes in by, edge to entry
  wall: boolean; // a building: nobody walks or shoots through it
  beach?: boolean; // 4장 상륙지: sand running down into the water, no shore wall
  house?: number; // 4장 시가전: which big house stands on this spot (a wall)
  yard?: true; // 4장 시가전: house ground no house stands on, a yard (walled, its clutter drawn)
  barricade?: number; // 4장 시가전: which barricade (0, 1, 2) this spot is part of, while it stands (a wall)
  carpet?: boolean; hall?: boolean; // 왕궁 결전: the red runner, the throne hall's marble
  low?: true; // 1~3장: a low stone wall across the field (a wall to walk, not to shoot: cover behind it)
  watch?: true; watchBase?: number; // 1~3장: a wooden watchtower; h is its top's (two up), watchBase the ground's under it
  stream?: true; bridge?: true; // 1~3장: a stream (slow to wade), and a bridge over it
  rampart?: boolean; tower?: boolean; gate?: boolean; ladder?: boolean; stair?: boolean; curtain?: boolean; // curtain: 공성's tall stone wall (its height counts as one level for shots)
  // 4장 공성: the curtain wall's walk, its towers, its gate, a scaling ladder up to a tower
}

export interface Island {
  escape?: import("./escapeTutorial.ts").EscapeBattle;
  coastAssault?: true;
  clash?: true; // 4장 3번 노드: the long ridge up to the old capital's gate
  wallFace?: { ux: number; uz: number; out: number; in: number; gaps?: number[]; walk?: number }; // gaps: where along the wall its battlements leave a gap (set by the view's wall pieces) // 공성: the curtain's outer and inner faces (p·u), where its ladders lean
  convoy?: true; // 4장 2번 노드: the forest valley the siege train comes up
  street?: true; // 4장 4번 노드: the streets inside the gate, up to the palace square
  throne?: true; // 4장 5번 노드: the palace stairs, its great doors and the throne hall behind them
  houses?: { x: number; z: number; id: number; len?: number; dep?: number }[]; // 시가전: each big house's middle
  axis?: { x: number; z: number }; // 4장's long fields: the way the army goes (the camera looks along it)
  relief?: number; // world height of a level on continental ground, where it is not INLAND_LEVEL (the ridge stands up higher)
  gate?: { x: number; z: number }; // 능선 대회전: where the capital's gatehouse stands, so the mist keeps clear of it
  continental?: boolean; // continuous dry land beyond the tactical grid
  inlandLayout?: InlandLayout;
  northLayout?: 'iceflats' | 'runestones'; // 북방 전용 지형
  seed: number;
  field: Field;
  tiles: Map<string, Tile>;
  camp: Tile; // where the army starts
  graves: Tile[]; // where the waves of the dead rise, across the island from the camp
  bossLair?: 'dead' | 'bandits' | 'pirates' | 'north' | 'south' | 'west' | 'white' | 'lion' | 'wolf'; // chapter bosses have distinct arenas by realm
  hillFort?: boolean; // 진지 돌파 on a hill: the foe's position (graves[0]) is the top of the highest ground
  /** 내륙 맵의 모양: the outline the field was cut to; cells taken out of the grid are water or a rock massif (keys) */
  inlandShape?: InlandShape;
  water?: Set<string>;
  seabed?: Map<string, number>; // 4장 상륙지: the sea floor's level by hex, shallow by the beach and deeper out (else WATER_LEVEL)
  massif?: Set<string>;
}
export type InlandShape = 'round' | 'valley' | 'shore' | 'lake' | 'bend' | 'ragged';
/** How often each outline is cut (the rest stay round), and the levels water and rock stand at. */
export const INLAND_SHAPES: [InlandShape, number][] = [['round', 2], ['valley', 2], ['shore', 2], ['lake', 2], ['bend', 1.5], ['ragged', 1.5]];
export const WATER_LEVEL = -2.2, MASSIF_LEVEL = 3.4;

/** 족장의 상륙지: at most this far apart along a terrace step, the slopes up it */
const LAIR_RAMP_GAP = 3;
/** 족장의 상륙지: how far from the army the longships beach, in tiles */
const LAIR_LANDING = [7, 10] as const;
const LAIR_LANDING_SOUTH = [6, 9] as const;
const LAIR_LANDING_WEST = [8, 11] as const;
const LAIR_LANDING_PIRATES = [6, 10] as const;

export function makeIsland(seed: number, field: Field = 'coast', closeOpening = false, landing = false, mode?: BattleMode, lair?: 'dead' | 'bandits' | 'pirates' | 'north' | 'south' | 'west' | 'white' | 'lion' | 'wolf'): Island {
  if (lair === 'bandits' || lair === 'west' || lair === 'white' || lair === 'south' || lair === 'lion' || lair === 'wolf') return makeContinentalBattlefield(seed, field, mode, true, lair);
  // Authored boss arenas and deliberate high-ground/fortress missions retain their geometry.
  if (lair || mode === 'breach' || mode === 'height') return makeIslandCandidate(seed, field, closeOpening, landing, mode, lair);
  // A single blocking tile must not decide an ordinary encounter. Relocate bad landings first;
  // if the outline/terrain cannot support broad approaches, deterministically reroll it.
  for (let attempt = 0; attempt < 8; attempt++) {
    const island = makeIslandCandidate(seed + attempt * 104729, field, closeOpening, landing, mode);
    if (widePositions(island, landing, closeOpening, mode)) return { ...island, seed };
  }
  // Rare pathological outlines fall back to spacious ground while retaining the requested biome and mission.
  for (let attempt = 0; attempt < 8; attempt++) {
    const island = makeIslandCandidate(seed + (attempt + 8) * 104729, 'openfield', closeOpening, landing, mode);
    if (widePositions(island, landing, closeOpening, mode)) return { ...island, seed, field };
  }
  // A fixed open battlefield has verified three-lane approaches in every ordinary mode.
  const island = makeIslandCandidate(11, 'openfield', closeOpening, landing, mode);
  widePositions(island, landing, closeOpening, mode);
  return { ...island, seed, field };
}

/** 북방 전용 지형: the frozen coast's own grounds, laid over an ordinary island without touching its heights or slopes.
 *  'iceflats': frozen tidal flats (slow ground) along the shore, broken ice heaped as rocks;
 *  'runestones': rings of standing stones under dark pine groves. Camp, landings and their ways in stay clear. */
export function northGround(island: Island, seed: number): Island {
  const rand = rng(seed * 31 + 7);
  if (rand() >= REALM_LAYOUT_SHARE) return island;
  const kind = rand() < .5 ? 'iceflats' : 'runestones';
  const tiles = new Map([...island.tiles].map(([k, t]) => [k, { ...t }]));
  const camp = tiles.get(key(island.camp))!, graves = island.graves.map((g) => tiles.get(key(g))!);
  const out: Island = { ...island, tiles, camp, graves, northLayout: kind };
  const free = (t: Tile) => !t.wall && t.ramp < 0 && dist(t, camp) > 2 && graves.every((g) => dist(t, g) > 2);
  const all = [...tiles.values()];
  if (kind === 'iceflats') {
    for (const t of all) if (free(t) && t.h === 0 && !t.tree) {
      const shore = all.some((c) => c.coast && dist(c, t) <= 2);
      if (rand() < (shore ? .55 : .12)) { t.mud = true; t.rock = false; }
      else if (rand() < .06) { t.rock = true; t.mud = false; }
    }
  } else {
    const inner = all.filter((t) => free(t) && !t.coast);
    for (let n = 0; n < 3 && inner.length; n++) {
      const c = inner[Math.floor(rand() * inner.length)];
      for (const t of all) if (free(t) && dist(t, c) === 2 && t.h === c.h && rand() < .5) { t.rock = true; t.tree = t.mud = false; }
    }
    for (let n = 0; n < 4 && inner.length; n++) {
      const c = inner[Math.floor(rand() * inner.length)];
      for (const t of all) if (free(t) && !t.rock && dist(t, c) <= 1 && rand() < .7) { t.tree = true; t.mud = false; }
    }
  }
  return graves.every((g) => approachLanes(out, g) >= 3) ? out : island;
}

/** Inland maps retain a wide, continuous tactical grid, but the terrain and streets vary by biome. */
export const CONTINENTAL_RADIUS = 10;
export type InlandLayout = 'open' | 'highland' | 'rolling' | 'valley' | 'gorge' | 'woodland' | 'wetland' | 'foothill' | 'village'
  | 'dunes' | 'mesa' | 'ashfield' | 'terraces' | 'summit' | 'pineRidge' | 'hedgerow' | 'ruinedKeep' | 'river' | 'kurgans';
/** 세력 전용 지형: two grounds of each realm's own, drawn now and then in place of the field's usual layout. */
export const REALM_LAYOUTS: Record<'bandits' | 'west' | 'white' | 'south' | 'lion' | 'wolf', [InlandLayout, InlandLayout]> = {
  bandits: ['woodland', 'valley'], // 까마귀 숲: deep woods; a hidden valley camp
  south: ['dunes', 'mesa'], // 붉은 모래: dune ridges; flat-topped rock mesas
  west: ['ashfield', 'terraces'], // 잿빛 평원: a burnt field of broken walls; stepped grey terraces
  white: ['summit', 'pineRidge'], // 산간지대: a high plateau under peaks; two pine-clad ridges
  lion: ['hedgerow', 'ruinedKeep'], // 왕령: hedged farmland on the royal road; an old keep on its rise
  wolf: ['river', 'kurgans'], // 초원: a muddy river with fords; burial mounds and standing stones
};
export const REALM_LAYOUT_SHARE = 0.4;
/** 보스 전장: a chapter boss always fights on its realm's own ground, its signature ground most often (BOSS_LAYOUT_LEAD),
 *  the realm's other ground now and then; the hills, groves and the side it faces still change from fight to fight. */
export const BOSS_LAYOUTS: Record<'bandits' | 'west' | 'white' | 'south' | 'lion' | 'wolf', [InlandLayout, InlandLayout]> = {
  bandits: ['gorge', 'woodland'], // 까마귀왕: the camp in its rock gorge; or the deep woods round it
  south: ['mesa', 'dunes'], // 모래 군주: a rock fortress over the sand; or open dune ridges
  west: ['terraces', 'ashfield'], // 철왕국 원수: stepped grey ramparts; or the burnt field before them
  white: ['summit', 'pineRidge'], // 용병대장: the high plateau under the peaks; or two pine ridges
  lion: ['ruinedKeep', 'hedgerow'], // 기사단장: the old royal keep on its rise; or the hedged royal road
  wolf: ['kurgans', 'river'], // 칸: the khans' burial mounds; or the river fords
};
export const BOSS_LAYOUT_LEAD = 0.65;
type InlandRealm = 'bandits' | 'west' | 'white' | 'south' | 'lion' | 'wolf';
export function makeContinentalBattlefield(seed: number, field: Field, mode?: BattleMode, boss = false, realm: InlandRealm = 'west'): Island {
  const rand = rng(seed), R = CONTINENTAL_RADIUS;
  const dir = Math.floor(rand()*6), D = DIRS[dir], L = DIRS[(dir+1)%6], U = DIRS[(dir+5)%6];
  const at = (d: Hex,n:number) => ({q:d.q*n,r:d.r*n});
  const center = {q:0,r:0}, home = mode==='ring'||mode==='height'?center:at(DIRS[(dir+3)%6],2);
  const depth = 8;
  const entries = mode==='ring'?[at(D,depth),at(DIRS[(dir+1)%6],depth),at(DIRS[(dir+3)%6],depth),at(DIRS[(dir+4)%6],depth)]
    :[at(D,depth),add(at(D,depth-3),at(L,3)),add(at(D,depth-3),at(U,3))];
  if(mode==='breach')entries[0]=at(D,4); // 진지: well out from the camp (six steps), not on its doorstep
  const fort=mode==='breach'?entries[0]:null;
  const base: InlandLayout = field==='openfield'?'open':field==='plain'?(rand()<.6?'open':'highland'):field==='meadow'?'rolling':
    field==='pass'?(rand()<.5?'valley':'gorge'):field==='forest'?'woodland':field==='marsh'?'wetland':field==='town'?'village':'foothill';
  const own = boss ? BOSS_LAYOUTS[realm][rand()<BOSS_LAYOUT_LEAD?0:1] : mode!=='breach'&&mode!=='height'&&rand()<REALM_LAYOUT_SHARE ? REALM_LAYOUTS[realm][rand()<.5?0:1] : null;
  const bare = field==='openfield' && !boss; // 대초원: always the open ground it says it is, whoever's realm: nothing standing but at its rim
  const layout: InlandLayout = bare ? 'open' : own ?? base;
  const angle=dir*Math.PI/3*(-1), ax=Math.cos(angle), az=Math.sin(angle), phase=rand()*Math.PI*2;
  function local(t:Hex){const x=t.q+t.r/2,z=t.r*Math.sqrt(3)/2;return {a:x*ax+z*az,c:-x*az+z*ax};}
  const cells=ring(R);
  const hillPool=ring(5).filter(p=>dist(p,center)>=1 && dist(p,home)>2);
  const pick=(pool:Hex[])=>pool[Math.floor(rand()*pool.length)];
  const hillCount=layout==='rolling'?5:layout==='foothill'?4:layout==='woodland'?3:layout==='highland'?2:layout==='mesa'?3:layout==='summit'?3:layout==='kurgans'?6:layout==='river'?3:0;
  const hills=Array.from({length:hillCount},()=>pick(hillPool));
  if(layout==='highland')hills[0]=add(at(D,1),at(rand()<.5?L:U,2));
  const groves=Array.from({length:layout==='woodland'?6:layout==='summit'?5:4},()=>pick(hillPool));
  const tiles=new Map<string,Tile>();
  const tall=realm!=='wolf'; // the steppe alone keeps to low, rolling ground (its burial mounds aside)
  const keep=layout==='ruinedKeep'?pick(ring(3).filter(p=>dist(p,center)>=1&&dist(p,home)>3)):null;
  for(const p of cells){
    const {a,c}=local(p), bank=Math.abs(c-.65*Math.sin(a*.55+phase));
    const outer=dist(p,center)>=R-1, safe=dist(p,home)<=2||entries.some(g=>dist(p,g)<=2);
    const hillDist=Math.min(...hills.map(h=>dist(h,p)),Infinity);
    let h=0, road=false;
    if(!outer&&!safe){
      if(layout==='highland')h=hillDist<=1&&tall?2:hillDist<=3?1:0;
      if(layout==='rolling')h=hillDist<=2?1:0;
      if(layout==='foothill')h=hillDist<=1&&tall?2:hillDist<=2?1:0;
      if(layout==='woodland')h=hillDist<=2?1:0;
      if(layout==='valley'||layout==='gorge'){
        const width=layout==='gorge'?2.0:3.3;
        h=bank>width+1.7&&tall?2:bank>width?1:0;
      }
      if(layout==='wetland')h=bank>4.2&&Math.sin(a*.7+phase)>.25?1:0;
      // 세력 전용 지형
      if(layout==='dunes'){const crest=Math.sin(a*.95+phase+.7*Math.sin(c*.45));h=crest>.86?2:crest>.45?1:0;}
      if(layout==='mesa')h=hillDist<=1?2:hillDist===2?1:0;
      if(layout==='terraces'){const step=a+.8*Math.sin(c*.5+phase);h=step>4.5?2:step>1.5?1:0;}
      if(layout==='summit')h=hillDist<=1?2:1;
      if(layout==='pineRidge'){const ridge=Math.abs(Math.abs(c-.5*Math.sin(a*.5+phase))-3.6);h=ridge<.7?2:ridge<1.8?1:0;}
      if(layout==='ruinedKeep'&&keep){const d=dist(p,keep);h=d<=1?2:d<=3?1:0;}
      if(layout==='kurgans')h=hillDist===0?2:hillDist===1?1:0;
      if(layout==='river')h=bank>2.4&&bank<3.4&&Math.sin(a*.8+phase)>.3?1:bank>4.4&&hillDist<=2?1:0; // banks, and low rises on the steppe beyond
    }
    if(mode==='height'){const d=dist(p,home);h=d<=2?2:d<=4?Math.max(h,1):Math.min(h,1);} // 고지 사수: a real hill, two levels up, the highest ground on the field
    if(fort){const d=dist(p,fort);if(d<=2)h=2;else if(d<=4)h=Math.max(h,1);} // 언덕 위 진지: a real hill, its top two levels up and broad enough for a big host's camp
    if(layout==='village'&&Math.abs(a)<6&&Math.abs(c)<5)road=Math.abs(c)<1.05||Math.abs(a)<1.05;
    const grove=groves.some(g=>dist(g,p)<=2);
    const ownTree=layout==='dunes'?.004:layout==='mesa'?(hillDist===3?.05:.006):layout==='ashfield'?(grove?.22:.03):layout==='terraces'?(grove?.25:.03)
      :layout==='summit'?(grove?.6:.1):layout==='pineRidge'?(h>0?.42:.03):layout==='ruinedKeep'?(grove?.35:.04)
      :layout==='hedgerow'?((Math.abs(((a+20)%4.2)-2.1)>1.85||Math.abs(((c+20)%3.6)-1.8)>1.55)&&Math.abs(c)>1.1?.62:.01)
      :layout==='river'?(bank>1.8&&bank<2.8?.3:grove?.12:.01):layout==='kurgans'?(grove?.1:.008):-1;
    const treeChance=ownTree>=0?ownTree:realm==='south'?(layout==='woodland'?(grove ? .5 : .06):grove ? .06 : .01):realm==='wolf'?(layout==='woodland'?(grove ? .55 : .1):grove ? .12 : .01): // 사막 오아시스·초원 자작나무 숲만, 나머지는 트인 땅
      layout==='woodland'?(grove ? .8 : .36):grove ? .35 : .05;
    const rockChance=layout==='mesa'&&hillDist===3?.3:layout==='kurgans'&&hillDist===2?.25:layout==='terraces'?.1:layout==='ashfield'?.09:layout==='dunes'?.03
      :layout==='foothill' ? .22 : layout==='gorge'||layout==='valley' ? .12 : realm==='south'||realm==='wolf' ? .06 : .045;
    if(layout==='hedgerow'&&Math.abs(c)<1.05&&Math.abs(a)<R)road=true; // the royal road through the fields
    const clear=safe||road; // the misty rim keeps its woods and stones too: the field does not end in a bare ring
    const few=layout==='open'&&!outer?(bare?0:.35):1;
    const tree=!clear&&rand()<treeChance*(outer?1.3:1)*few, rock=!clear&&!tree&&rand()<rockChance*few;
    const wetGround=layout==='wetland'?(bank<3.8?.78:.3):layout==='river'?(bank<1.8&&Math.abs(Math.sin(a*.45+phase))>.28?.92:bank<3?.1:0):layout==='hedgerow'?.04:0;
    const mud=!clear&&!tree&&!rock&&h===0&&rand()<wetGround;
    tiles.set(key(p),{...p,continental:true,h,ramp:-1,coast:false,tree,rock,mud,wall:false,road});
  }
  // A two-level escarpment may overlook low ground, but never strand a summit.
  // Soften isolated high tiles bordering the protected clear approaches.
  for(const t of tiles.values())if(t.h===2&&neighbours(t).some(n=>(tiles.get(key(n))?.h??0)===0))t.h=1;
  if(mode==='height')rampedHill(tiles,home,entries,rand);
  const island:Island={seed,field,continental:true,inlandLayout:layout,tiles,camp:tiles.get(key(home))!,graves:entries.map(g=>tiles.get(key(g))!),...(boss?{bossLair:realm}:{}),...(fort?{hillFort:true}:{})};
  cutOutline(island,rand,local,home,entries,mode,boss,layout);
  if(layout==='village'){
    // Cluster buildings into blocks on either side of two intersecting roads; avoid camp and entry lanes.
    const blocks=cells.filter(p=>{const {a,c}=local(p);return Math.abs(a)<5.7&&Math.abs(c)<4.7&&Math.abs(a)>1.45&&Math.abs(c)>1.45&&dist(p,home)>2&&entries.every(g=>dist(p,g)>2);});
    for(const p of blocks)if(rand()<.7){
      const t=tiles.get(key(p))!;t.wall=true;t.tree=t.rock=t.mud=false;
      if(reachable(tiles,island.camp).size+count(tiles,t=>t.wall)<tiles.size)t.wall=false;
    }
    // Preserve three usable lanes rather than letting a random building decide a battle.
    if(island.graves.some(g=>approachLanes(island,g)<3))for(const p of blocks){
      const t=tiles.get(key(p))!;if(!t.wall)continue;t.wall=false;
      if(island.graves.every(g=>approachLanes(island,g)>=3))break;
    }
  }
  // 무너진 성벽: the burnt field's broken wall-lines and the old keep's ring, never cutting the ground in two or narrowing a way in
  if(layout==='ashfield'||layout==='ruinedKeep'){
    const cand:Tile[]=[];
    if(layout==='ruinedKeep'&&keep){for(const p of ring(R))if(dist(p,keep)===2&&rand()<.7)cand.push(tiles.get(key(p))!);}
    else for(let n=0;n<5;n++){const s=pick(hillPool),d=DIRS[Math.floor(rand()*6)];for(let i=0;i<3;i++)cand.push(tiles.get(key(add(s,{q:d.q*i,r:d.r*i})))!);}
    for(const t of cand){
      if(!t||t.wall||dist(t,home)<=2||entries.some(g=>dist(t,g)<=2))continue;
      t.wall=true;t.tree=t.rock=t.mud=false;
      if(reachable(tiles,island.camp).size+count(tiles,x=>x.wall)<tiles.size||island.graves.some(g=>approachLanes(island,g)<3))t.wall=false;
    }
  }
  // All inland approaches must remain traversable, including escort and ring objectives.
  if(reachable(tiles,island.camp).size+count(tiles,t=>t.wall)<tiles.size){
    for(const t of tiles.values())if(t.h===2)t.h=1;
  }
  // 3장의 진입로: the mercenaries march down a mountain trail, the royal host up its paved road, from the map's edge to
  // each entry point: flat, clear ground (a host never comes in over a ridge or out of a wood)
  if((realm==='white'||realm==='lion')&&mode!=='breach'){
    const h0=toWorld(home);
    for(const g of island.graves){
      const p=toWorld(g),dx=p.x-h0.x,dz=p.z-h0.z,len=Math.hypot(dx,dz)||1;
      for(let s=-TILE;s<TILE*2*(CONTINENTAL_RADIUS+2);s+=TILE*.5){
        const t=tiles.get(key(fromWorld(p.x+dx/len*s,p.z+dz/len*s)));
        if(!t)break;
        if(t.wall)continue;
        t.trail=realm==='white'?'dirt':'paved';t.tree=t.rock=t.mud=false;t.h=0;
      }
    }
  }
  return island;
}

/** 고지 사수 (내륙): the hill is a real height with cliff sides, climbed only by its ramps. Its top (two levels) and its
 * shoulder (one level, a ring round the top) are cut off from the gentle inland slopes, low ground is cleared all round
 * at its foot, and a few ramps go up: onto the shoulder from the sides the foe comes from, then from the shoulder onto
 * the top at other points, so a climb winds round the hill under its archers. */
function rampedHill(tiles: Map<string, Tile>, home: Hex, entries: Hex[], rand: () => number) {
  const at = (h: Hex) => tiles.get(key(h));
  for (const t of tiles.values()) {
    const d = dist(t, home);
    if (d <= 2) t.h = 2; else if (d <= 4) t.h = 1; else if (d <= 6) t.h = 0; // a moat of level ground round its foot
    if (d <= 4) { t.continental = false; t.wall = false; } // cliffs: no walking up or down but by a ramp
    if (d <= 6) t.mud = false;
  }
  const c = toWorld(home), angle = (t: Hex) => { const p = toWorld(t); return Math.atan2(p.z - c.z, p.x - c.x); };
  const apart = (a: number, list: number[], gap: number) => list.every((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > gap);
  // a ramp: a low tile at distance d+1 rising to its neighbour at distance d (that neighbour one level up)
  const ramps = (d: number, want: number[], n: number, gap: number) => {
    const used: number[] = [];
    const cands = [...tiles.values()].filter((t) => dist(t, home) === d + 1).map((lo) => {
      const k = DIRS.findIndex((dir) => { const hi = at(add(lo, dir)); return !!hi && dist(hi, home) === d && hi.h === lo.h + 1; });
      return { lo, k, a: angle(lo) };
    }).filter((x) => x.k >= 0);
    // nearest first to each wanted bearing, then fill the rest spread round
    const order = [...want.map((w) => cands.slice().sort((p, q) => Math.abs(Math.atan2(Math.sin(p.a - w), Math.cos(p.a - w))) - Math.abs(Math.atan2(Math.sin(q.a - w), Math.cos(q.a - w))))[0]), ...cands.sort(() => rand() - .5)];
    for (const x of order) {
      if (!x || used.length >= n || !apart(x.a, used, gap)) continue;
      used.push(x.a);
      x.lo.ramp = x.k; x.lo.tree = x.lo.rock = x.lo.mud = x.lo.wall = false; x.lo.continental = false;
      const hi = at(add(x.lo, DIRS[x.k]))!; hi.tree = hi.rock = hi.wall = false;
      const below = at(add(x.lo, DIRS[(x.k + 3) % 6])); if (below) { below.tree = below.rock = below.wall = false; } // room at its foot
    }
    return used;
  };
  const foe = entries.map(angle);
  const outer = ramps(4, foe.length ? foe : [rand() * 6.283], 3, 1.2);
  // onto the top: between the ramps up onto the shoulder, so a climb walks round under the top's bows
  ramps(2, outer.map((a) => a + Math.PI / Math.max(2, outer.length)), 3, 1.2); // three, so a host still has three ways to the top
}

/** 내륙 맵의 모양: not every field is a round patch of land. A long valley between rock walls, a shore or a lake
 * edging it with water, a bend round a rocky spur, or a ragged rim. The camp, the ways in (and the road each host
 * comes along from the map's edge) are never cut; if a cut would leave the ground in pieces or narrow a way in, the
 * field stays round. */
function cutOutline(island: Island, rand: () => number, local: (t: Hex) => { a: number; c: number }, home: Hex, entries: Hex[], mode: BattleMode | undefined, boss: boolean, layout: InlandLayout) {
  island.inlandShape = 'round';
  if (boss || mode === 'breach' || layout === 'village' || layout === 'valley' || layout === 'gorge') return; // a town keeps its streets, a pass its own walls
  const total = INLAND_SHAPES.reduce((n, [, w]) => n + w, 0);
  let roll = rand() * total, shape: InlandShape = 'round';
  for (const [k, w] of INLAND_SHAPES) { roll -= w; if (roll < 0) { shape = k; break; } }
  if (island.field === 'openfield' && shape !== 'shore') shape = 'round'; // no lake, spur or rock walls in the way of a charge
  const side = rand() < .5 ? 1 : -1, phase = rand() * Math.PI * 2, R = CONTINENTAL_RADIUS;
  const lake = { a: -1 + rand() * 4, c: side * (2.6 + rand() * 1.4), r: 1.7 + rand() * .9 };
  const wob = (a: number, c: number) => .55 * Math.sin(a * .9 + phase) + .35 * Math.sin(c * 1.3 - phase * .7);
  const cut = (p: Hex): 'water' | 'massif' | null => {
    const { a, c } = local(p), w = wob(a, c);
    if (shape === 'valley') return Math.abs(c - 1.2 * Math.sin(a * .32 + phase)) > 4.6 + w ? 'massif' : null;
    if (shape === 'shore') return side * c > 4.2 + .9 * Math.sin(a * .45 + phase) + w ? 'water' : null;
    if (shape === 'lake') return Math.hypot(a - lake.a, (c - lake.c) * .85) < lake.r + .4 * w ? 'water' : null;
    if (shape === 'bend') return Math.hypot(a - 1.5, c - side * 7.2) < 5 + w ? 'massif' : dist(p, { q: 0, r: 0 }) > R - 2 + w ? 'massif' : null;
    if (shape === 'ragged') return dist(p, { q: 0, r: 0 }) > R - 2.6 + 1.6 * w ? (Math.sin(a * .6 + c * .4 + phase) > .2 ? 'water' : 'massif') : null;
    return null;
  };
  if (shape === 'round') return;
  const h = local(home), ways = entries.map(local);
  const onRoad = (p: Hex) => { const q = local(p); return ways.some((g) => {
    const dx = g.a - h.a, dz = g.c - h.c, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; // from the way in on out to the map's edge
    const t = Math.max(0, Math.min(R + 3, (q.a - g.a) * ux + (q.c - g.c) * uz));
    return Math.hypot(q.a - g.a - ux * t, q.c - g.c - uz * t) < 1.7;
  }); };
  const safe = (p: Hex) => dist(p, home) <= 2 || entries.some((g) => dist(p, g) <= 2) || onRoad(p);
  const taken = new Map<string, Tile>(), water = new Set<string>(), massif = new Set<string>();
  for (const t of [...island.tiles.values()]) {
    if (safe(t)) continue;
    const k = cut(t); if (!k) continue;
    taken.set(key(t), t); island.tiles.delete(key(t)); (k === 'water' ? water : massif).add(key(t));
  }
  const ok = taken.size >= 8 && reachable(island.tiles, island.camp).size + count(island.tiles, (t) => t.wall) >= island.tiles.size
    && island.graves.every((g) => approachLanes(island, g) >= 3);
  if (!ok) { for (const [k, t] of taken) island.tiles.set(k, t); return; }
  // ground by the water runs down to it; ground under the rock walls is a foot of rough land, not a two-level drop
  for (const t of island.tiles.values()) {
    const by = neighbours(t).map(key);
    if (by.some((k) => water.has(k))) { t.h = 0; t.tree = false; t.rock = false; }
  }
  island.inlandShape = shape; island.water = water; island.massif = massif;
}

/** One camera range for every terrain and screen aspect. */
export const BATTLE_MIN_ZOOM = .5;
/** Inland wilderness fades into opaque mist just beyond the tactical grid.
 * Fractional axial coordinates keep the fade aligned with all six outer edges. */
export function continentalMist(x: number, z: number) {
  const r = z / (TILE * Math.sqrt(3)), q = x / (TILE * 2) - r / 2;
  const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) - CONTINENTAL_RADIUS;
  const noise=.4*Math.sin(x*.47+z*.18)+.26*Math.cos(z*.64-x*.15)+.15*Math.sin(x*.91+z*.82);
  const t=Math.max(0,Math.min(1,(d+1.2+noise)/2.5));
  return t*t*(3-2*t);
}

function makeIslandCandidate(seed: number, field: Field, closeOpening: boolean, landing: boolean, mode?: BattleMode, lair?: 'dead' | 'pirates' | 'north' | 'south' | 'west'): Island {
  const rand = rng(seed);
  const R = BATTLE.islandRadius;
  // The outline differs from island to island: round, long, bitten by a bay, two humps joined, or ragged,
  // always with a wobble of its own; a shape left too small falls back to the round one.
  const shapes = ['round', 'oval', 'bay', 'lobes', 'ragged'] as const;
  const shape = lair === 'dead' ? 'round' : lair === 'north' || lair === 'pirates' ? 'bay' : lair === 'south' ? 'oval' : lair === 'west' ? 'lobes' : field === 'pass' ? 'round' : shapes[Math.floor(rand() * shapes.length)];
  const axis = rand() * Math.PI * 2, ax = Math.cos(axis), az = Math.sin(axis);
  const wob = [1, 2, 3].map((k) => ({ k: k + 1, a: rand() * Math.PI * 2, amp: (shape === 'ragged' ? 0.9 : 0.45) * rand() / k }));
  const inShape = (h: Hex) => { // how far inside the outline (in tiles; > 0 inside)
    const x = h.q + h.r / 2, z = (h.r * Math.sqrt(3)) / 2, al = x * ax + z * az, ac = -x * az + z * ax;
    const th = Math.atan2(z, x), wobble = wob.reduce((s, w) => s + w.amp * Math.sin(w.k * th + w.a), 0);
    const round = R - 1.8 + wobble - Math.hypot(x, z);
    if (shape === 'oval') return R - 0.6 + wobble - Math.hypot(al, ac / 0.72);
    if (shape === 'bay') return Math.min(round + 0.6, Math.hypot(al - (R - 0.8), ac) - 3.6);
    if (shape === 'lobes') return Math.max(4.8 + wobble - Math.hypot(al - 3, ac), 4.5 + wobble - Math.hypot(al + 3, ac), 2.6 - Math.abs(ac));
    return round;
  };
  let land = new Set<string>(), fellBack = false;
  const outline = (inside: (h: Hex) => number) => {
    const out = new Set<string>();
    for (const h of ring(R)) { const e = inside(h); if (e >= 1 || (e > -0.6 && rand() < 0.5 + e * 0.4)) out.add(key(h)); }
    return out;
  };
  land = outline(inShape);
  let main = largestComponent(land);
  const inner = (m: Set<string>) => [...m].filter((k) => { const [q, r] = k.split(',').map(Number); return neighbours({ q, r }).every((n) => m.has(key(n))); }).length;
  if (main.size < 112 || inner(main) < 80) { fellBack = true; main = largestComponent(outline((h) => R - 1.5 - Math.hypot(h.q + h.r / 2, (h.r * Math.sqrt(3)) / 2))); }
  for (const h of ring(R)) {
    const k = key(h);
    if (!main.has(k) && neighbours(h).every((n) => main.has(key(n)))) main.add(k);
  }

  const tiles = new Map<string, Tile>();
  for (const k of main) {
    const [q, r] = k.split(',').map(Number);
    tiles.set(k, { q, r, h: 0, ramp: -1, coast: false, tree: false, wall: false });
  }
  for (const t of tiles.values()) t.coast = neighbours(t).some((n) => !tiles.has(key(n)));

  // Ground by field: hills on the coast and in the forest, gentle low rolls in the meadow, a valley between ridges for a pass,
  // flat streets in a town. Never steeper than one level per step (smoothed below).
  const inland = [...tiles.values()].filter((t) => !t.coast);
  const blob = (top: number, size: number) => {
    const c = inland[Math.floor(rand() * inland.length)];
    for (const t of inland) { const d = dist(t, c); t.h = Math.max(t.h, Math.max(0, Math.min(top, size + 2 - d))); }
  };
  let valley: Tile[] = [];
  // a ridge: a long rise across the island, one level up (two on the coast)
  const ridge = (top: number) => {
    const a = rand() * Math.PI, c = inland[Math.floor(rand() * inland.length)], cw = toWorld(c), dx = Math.cos(a), dz = Math.sin(a);
    for (const t of inland) {
      const w = toWorld(t), al = ((w.x - cw.x) * dx + (w.z - cw.z) * dz) / TILE, ac = Math.abs((-(w.x - cw.x) * dz + (w.z - cw.z) * dx) / TILE);
      if (Math.abs(al) < 3.5 && ac < 1.1) t.h = Math.max(t.h, top);
    }
  };
  const lay = rand(); // how the high ground lies this time
  if (!lair && (field === 'coast' || field === 'forest')) {
    if (lay < 0.25) ridge(field === 'coast' ? 2 : 1);
    else if (lay < 0.45) { blob(2, 2); } // one broad hill
    else if (lay < 0.6) { /* low and open this time but for knolls */ blob(1, 0); blob(1, 0); }
    else for (let i = 1 + Math.floor(rand() * 3); i > 0; i--) blob(rand() < 0.3 ? 1 : 2, Math.floor(rand() * 2));
  }
  if (field === 'meadow' || field === 'marsh') {
    if (lay < 0.3) ridge(1);
    else for (let i = (field === 'marsh' ? 1 : 1 + Math.floor(rand() * 3)); i > 0; i--) blob(1, Math.floor(rand() * 2));
  }
  if (field === 'plain' && lay < 0.4) blob(1, 0); // now and then a single low rise on the flat
  if (mode === 'height' && field !== 'pass') blob(2, 1); // 고지 사수: always a hill to hold
  const hillFort = mode === 'breach' && rand() < 0.5; // 진지 돌파, half the time: the foe has dug in up a hill
  if (hillFort && field !== 'pass') blob(2, 1);
  if (field === 'pass') {
    // ridges everywhere, even down to the sea, with one winding valley cut from rim to rim
    for (const t of tiles.values()) t.h = 2;
    const a = rand() * Math.PI * 2, ax = Math.cos(a), az = Math.sin(a);
    const along = (t: Tile) => { const w = toWorld(t); return (w.x * ax + w.z * az) / TILE; };
    const across = (t: Tile) => { const w = toWorld(t); return (-w.x * az + w.z * ax) / TILE; };
    const bend = rand() * 6;
    for (const t of tiles.values()) if (Math.abs(across(t) - (mode === 'breach' ? 2.2 : 1.3) * Math.sin(along(t) * 0.35 + bend)) < (mode === 'breach' ? 1.9 : 4.2)) { t.h = 0; valley.push(t); }
    valley.sort((x, y) => along(x) - along(y));
  }
  let barrow: Tile | undefined;
  if (lair) for (const t of tiles.values()) t.h = 0; // a lair's ground is its own, whatever the field rolled
  if (lair === 'dead') { // 망자의 왕릉: a great barrow a little off the middle, two steps high, its top broad enough to fight on
    const a = rand() * Math.PI * 2, want = { x: Math.cos(a) * 2 * TILE * 1.5, z: Math.sin(a) * 2 * TILE * 1.5 };
    barrow = inland.reduce((m, t) => { const w = toWorld(t), v = toWorld(m); return Math.hypot(w.x - want.x, w.z - want.z) < Math.hypot(v.x - want.x, v.z - want.z) ? t : m; }, inland[0]);
    for (const t of inland) { const d = dist(t, barrow); t.h = d <= 1 ? 2 : d <= 3 ? 1 : 0; }
  }
  if (lair === 'north') { // 족장의 상륙지: the bay's beach low, then a terrace, then the high ground at the back where the army stands
    for (const t of inland) { const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2, al = x * ax + z * az; t.h = al > 1.5 ? 0 : al > -2.5 ? 1 : 2; }
  }
  if (lair === 'pirates') { // 붉은돛 포구: a deep cove's low beach where the ships come in, rocky headlands either side squeezing the landing to the middle, a raised stone quay behind
    for (const t of inland) {
      const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2, al = x * ax + z * az, ac = -x * az + z * ax;
      t.h = al > 0.3 ? 0 : 1;
      if (al > -1.5 && Math.abs(ac) > 2.3) t.h = 2; // the headlands
    }
  }
  if (lair === 'south') { // 에미르의 모래 요새: an oval oasis basin ringed by broad, stepped dunes.
    for (const t of inland) {
      const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2;
      const d = Math.hypot(x * 0.88, z * 1.12);
      t.h = d < 2.6 ? 0 : d < 5.2 ? 1 : 2;
    }
  }
  if (lair === 'west') { // 잿빛 왕실 전초 요새: a broken twin-lobed shore with a raised stone causeway and rear keep.
    for (const t of inland) {
      const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2;
      const al = x * ax + z * az, ac = -x * az + z * ax;
      t.h = al > 2.4 ? 0 : al > -1.4 ? 1 : 2;
      if (al > -3.5 && al < 2.2 && Math.abs(ac) < 1.5) t.h = 2;
    }
  }
  for (let pass = 0; pass < 3; pass++)
    for (const t of tiles.values())
      for (const n of neighbours(t)) {
        const o = tiles.get(key(n));
        if (o && t.h > o.h + 1) t.h = o.h + 1;
      }
  if (field !== 'pass') for (const t of tiles.values()) if (t.coast) t.h = 0;

  // Ramps: join every raised area to the level below, until the whole island is one walkable piece.
  for (let guard = 0; guard < 80; guard++) {
    const reach = reachable(tiles, valley[0] ?? [...tiles.values()].find((t) => t.coast)!);
    const cut = [...tiles.values()].filter((t) => !reach.has(key(t)));
    if (!cut.length) break;
    // a cut-off tile next to a reachable tile exactly one level lower: turn the low one into a ramp
    const options: [Tile, number][] = [];
    // (or the other way round: a cut-off tile one level below a reachable one ramps up to it)
    for (const c of cut)
      DIRS.forEach((_, d) => {
        const lo = tiles.get(key(add(c, DIRS[(d + 3) % 6])));
        if (lo && reach.has(key(lo)) && lo.h === c.h - 1 && lo.ramp < 0) options.push([lo, d]);
        const hi = tiles.get(key(add(c, DIRS[d])));
        if (hi && reach.has(key(hi)) && hi.h === c.h + 1 && c.ramp < 0) options.push([c, d]);
      });
    if (!options.length) { // boxed in by other ramps: level a cut-off tile with a reachable neighbour instead
      const c = cut.find((t) => neighbours(t).some((n) => reach.has(key(n))));
      if (!c) break; // never seen; the island tests would catch a cut-off piece
      c.h = tiles.get(neighbours(c).map(key).find((k) => reach.has(k))!)!.h;
      continue;
    }
    const [lo, d] = options[Math.floor(rand() * options.length)];
    lo.ramp = d;
  }

  // Add up to three optional secondary slopes after the island is connected.
  const extraRampCount = Math.floor(rand() * 4);
  for (let i = 0; i < extraRampCount; i++) {
    const candidates: [Tile, number][] = [];
    for (const low of tiles.values()) {
      if (low.ramp >= 0 || low.wall) continue;
      DIRS.forEach((dir, index) => {
        const high = tiles.get(key(add(low, dir)));
        if (high && high.h === low.h + 1 && !high.wall && high.ramp < 0) candidates.push([low, index]);
      });
    }
    const spaced = candidates.filter(([low]) => [...tiles.values()].every((t) => t.ramp < 0 || dist(t, low) >= 3));
    const pool = spaced.length ? spaced : candidates;
    if (!pool.length) break;
    const [low, direction] = pool[Math.floor(rand() * pool.length)];
    low.ramp = direction;
  }

  // 족장의 상륙지: the terraces are climbed head-on, a slope every few tiles along each step, not by a long walk round the rim under the bows
  if (lair === 'north' || lair === 'pirates')
    for (let level = 0; level < (lair === 'pirates' ? 1 : 2); level++) { // 포구: the quay is climbed from the beach head-on, the headlands only round their own few slopes
      const cands: [Tile, number][] = [];
      for (const low of tiles.values()) {
        if (low.h !== level || low.ramp >= 0 || low.wall) continue;
        DIRS.forEach((dir, index) => { const high = tiles.get(key(add(low, dir))); if (high && high.h === level + 1 && !high.wall && high.ramp < 0) cands.push([low, index]); });
      }
      for (const [low, d] of cands.sort(() => rand() - 0.5))
        if (low.ramp < 0 && [...tiles.values()].every((t) => t.ramp < 0 || dist(t, low) >= LAIR_RAMP_GAP)) low.ramp = d;
    }

  // The army starts on open inland ground; the dead rise in waves on the far side, a walk away and apart from each other.
  const open = [...tiles.values()].filter((t) => (!t.coast || field === 'pass') && t.ramp < 0);
  const rim = field === 'pass' ? valley.slice(0, 3).filter((t) => t.ramp < 0) : open.filter((t) => dist(t, { q: 0, r: 0 }) >= R - 2);
  // among the rim, only spots with a long way across to the far side
  const reach = new Map((rim.length ? rim : open).map((t) => [t, walkDist(tiles, t)]));
  const span = (t: Tile) => Math.max(...[...reach.get(t)!.entries()].filter(([o]) => dist(o, t) >= 6 && open.includes(o)).map(([, d]) => d), 0);
  const best = Math.max(...[...reach.keys()].map(span));
  const pool = [...reach.keys()].filter((t) => span(t) >= best - 1);
  let camp = pool[Math.floor(rand() * pool.length)];
  if (mode === 'height' || mode === 'ring') { // 고지 사수: the top of the highest ground; 포위망: the middle of the island
    const flat = open.filter((t) => !t.wall);
    const top = Math.max(...flat.map((t) => t.h));
    const score = (t: Tile) => (mode === 'height' ? (t.h === top ? 0 : 100) + neighbours(t).filter((n) => tiles.get(key(n))?.h !== t.h).length : dist(t, { q: 0, r: 0 }));
    camp = flat.reduce((a, t) => (score(t) < score(a) ? t : a), flat[0] ?? camp);
  }
  if (barrow) { const away = open.filter((t) => !t.wall && dist(t, barrow!) >= 6); if (away.length) camp = away.reduce((m, t) => (dist(t, barrow!) > dist(m, barrow!) ? t : m)); }
  if (lair === 'north') { const top = open.filter((t) => t.h === 2 && neighbours(t).every((n) => tiles.get(key(n))?.h === 2)); if (top.length) camp = top[Math.floor(rand() * top.length)]; }
  if (lair === 'pirates') { // the middle of the quay, back from its edge, facing the cove
    const quay = open.filter((t) => t.h === 1 && !t.wall && neighbours(t).every((n) => tiles.get(key(n))?.h === 1));
    const along = (t: Tile) => { const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2; return { al: x * ax + z * az, ac: -x * az + z * ax }; };
    const pick = quay.filter((t) => { const g = along(t); return g.al < -1.5 && Math.abs(g.ac) < 2.2; }).sort((p, q) => along(q).al - along(p).al);
    if (pick.length) camp = pick[Math.min(pick.length - 1, Math.floor(rand() * Math.min(3, pick.length)))];
  }
  if (lair === 'south' || lair === 'west') { const high = pool.filter((t) => t.h === 2); if (high.length) camp = high[Math.floor(rand() * high.length)]; }
  const far = walkDist(tiles, camp);
  const byFar = open.filter((t) => far.has(t)).sort((x, y) => far.get(y)! - far.get(x)!);
  const graves: Tile[] = [];
  // as far as it goes: a long walk, well across the island as the crow flies, and the graves apart
  // a pass: the dead come up the valley floor from its far end, not down off the ridges (the high ground is the army's to take)
  const floor = field === 'pass' ? byFar.filter((t) => t.h === 0) : [];
  // The first three fights are more immediate; later islands retain the long cross-island approach.
  const graveSpacing: readonly (readonly [number, number])[] = closeOpening
    ? [[4, 2], [3, 1]]
    : [[6, 4], [5, 3], [4, 2], [4, 1], [3, 1]];
  // landing: a foe from the sea comes ashore on the beach (low shore ground), not out of the earth
  const beach = landing ? [...tiles.values()].filter((t) => t.coast && t.h === 0 && t.ramp < 0 && !t.wall && far.has(t)).sort((x, y) => far.get(y)! - far.get(x)!) : [];
  const gravePools = beach.length ? (closeOpening ? [beach.slice().reverse()] : [beach]) : closeOpening ? [floor.slice().reverse(), byFar.slice().reverse()] : [floor, byFar];
  for (const pool of gravePools)
  for (const [away, gap] of graveSpacing)
    for (const t of pool)
      if (graves.length < BATTLE.graves && far.get(t)! >= 4 && dist(t, camp) >= away && graves.every((o) => dist(o, t) >= gap) && !graves.includes(t)) graves.push(t);
  if (mode === 'ring') { // 포위망: four ways in, all round the island
    const c = toWorld(camp), spots = (beach.length ? beach : byFar).filter((t) => dist(t, camp) >= 4);
    const turn = rand() * Math.PI * 2;
    graves.length = 0;
    for (let k = 0; k < 4; k++) {
      const want = turn + (k * Math.PI) / 2;
      const off = (t: Tile) => { const w = toWorld(t), a = Math.atan2(w.z - c.z, w.x - c.x); return Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want))); };
      const pick = spots.filter((t) => off(t) < Math.PI / 4 && !graves.includes(t)).sort((x, y) => far.get(y)! - far.get(x)!)[0];
      if (pick) graves.push(pick);
    }
  }
  if (barrow) { // the general lies on top of the barrow; the other two graves at its foot, on the far side from the army
    const cw = toWorld(camp), bw = toWorld(barrow);
    const foot = byFar.filter((t) => dist(t, barrow!) >= 3 && dist(t, barrow!) <= 4 && t.h <= 1 && dist(t, camp) >= 5)
      .sort((x, y) => { const s = (t: Tile) => { const w = toWorld(t); return (w.x - cw.x) * (bw.x - cw.x) + (w.z - cw.z) * (bw.z - cw.z); }; return s(y) - s(x); });
    const two: Tile[] = [];
    for (const t of foot) if (two.length < 2 && two.every((o) => dist(o, t) >= 3)) two.push(t);
    if (dist(barrow, camp) >= 4 && two.length === 2) { graves.length = 0; graves.push(two[0], two[1], barrow); } // the last wave (the general's) comes off the top
  }
  const landingRange = lair === 'north' ? LAIR_LANDING : lair === 'pirates' ? LAIR_LANDING_PIRATES : lair === 'south' ? LAIR_LANDING_SOUTH : lair === 'west' ? LAIR_LANDING_WEST : null;
  const cove = lair === 'pirates' ? beach.filter((t) => { const x = t.q + t.r / 2, z = (t.r * Math.sqrt(3)) / 2; return x * ax + z * az > 0.3; }) : beach; // 포구: the ships come into the cove, not round the back
  if (landingRange && beach.length) { // each realm's landing shore has its own approach distance
    const [lo, hi] = landingRange, mid = (lo + hi) / 2;
    const shore = cove.length >= graves.length * 2 ? cove : beach;
    const near = shore.filter((t) => dist(t, camp) >= lo && dist(t, camp) <= hi).sort((x, y) => Math.abs(dist(x, camp) - mid) - Math.abs(dist(y, camp) - mid));
    const pick: Tile[] = [];
    const rest = shore.filter((t) => dist(t, camp) >= lo && !near.includes(t)).sort((x, y) => dist(x, camp) - dist(y, camp)); // short of beach in range: the nearest beyond it
    for (const t of [...near, ...rest]) if (pick.length < graves.length && pick.every((o) => dist(o, t) >= 3)) pick.push(t);
    if (pick.length === graves.length) graves.splice(0, graves.length, ...pick);
  }
  let onHill = false;
  if (hillFort) { // the highest ground well away from the camp, in from its edges, becomes the position
    const top = Math.max(...byFar.map((t) => t.h));
    const edges = (t: Tile) => neighbours(t).filter((n) => tiles.get(key(n))?.h !== t.h).length;
    const spots = byFar.filter((t) => t.h === top && top >= 1 && !t.wall && dist(t, camp) >= 5 && far.get(t)! >= 6);
    const fort = spots.sort((x, y) => edges(x) - edges(y) || far.get(y)! - far.get(x)!)[0];
    if (fort) { onHill = true; const i = graves.indexOf(fort); if (i >= 0) graves.splice(i, 1); graves.unshift(fort); }
  }
  if (mode === 'breach') {
    // A defending camp needs room for a whole formation and palisade, not a remote beach or peninsula.
    const clear = (t: Tile, r: number) => ring(r).every(o => tiles.has(key(add(t,o))));
    const roomy = byFar.filter(t => dist(t,camp) >= 4 && clear(t,2));
    const safe = roomy.length ? roomy : byFar.filter(t => dist(t,camp) >= 3 && clear(t,1));
    const score = (t: Tile) => (hillFort ? -t.h*2 : t.h) + Math.abs(dist(t,camp)-5)*1.3 + dist(t,{q:0,r:0})*.6
      + neighbours(t).filter(o => tiles.get(key(o))?.h !== t.h).length*.8;
    const fort = safe.sort((a,b) => score(a)-score(b))[0];
    if (fort) {
      const i=graves.indexOf(fort); if (i>=0) graves.splice(i,1);
      graves.unshift(fort); onHill=true; // first grave is the designated camp even on level terrain
    }
  }
  // Boss arenas must always have a complete, reachable set of spawn points. If a shaped shore
  // leaves too few landing tiles, fill the missing graves from the farthest open reachable ground.
  for (const t of byFar) {
    if (graves.length >= BATTLE.graves) break;
    if (graves.includes(t) || dist(t, camp) < 3 || (far.get(t) ?? 0) < 4) continue;
    if (graves.every((o) => dist(o, t) >= 2)) graves.push(t);
  }
  if (!graves.length) graves.push(byFar[0] ?? camp);
  const keep = new Set([camp, ...graves].flatMap((t) => ring(mode === 'breach' && t === graves[0] ? 2 : 1).map(n => tiles.get(key(add(t,n))))));
  // town: buildings fill blocks between the streets, as long as every street stays connected
  const ground = [...tiles.values()].filter((t) => t.ramp < 0 && !keep.has(t));
  if (field === 'town')
    for (const t of ground) {
      if (rand() > 0.205) continue; // a town is mostly open streets: about a fifth of the blocks built up
      t.wall = true;
      if (reachable(tiles, camp).size + count(tiles, (x) => x.wall) < tiles.size) t.wall = false;
    }
  // trees: in groves with open ground between (a forest: thick, with clearings), each island its own
  const pick = () => ground[Math.floor(rand() * ground.length)];
  const groves = ground.length ? Array.from({ length: 2 + Math.floor(rand() * 4) }, pick) : [];
  const groveR = 1 + Math.floor(rand() * 2);
  const thick = FIELDS[field].trees >= 0.4;
  for (const t of ground) {
    if (t.wall || (lair && rand() < 0.6)) continue; // a lair is bare ground: few trees
    const near = groves.some((g) => dist(g, t) <= groveR);
    const p = thick ? (near ? 0.12 : Math.min(0.9, FIELDS[field].trees * 1.15)) : FIELDS[field].trees * (near ? 3.2 : 0.45);
    if (rand() < p) t.tree = true;
  }

  // Small, deterministic wet patches on low ground. Keep them away from the camp,
  // graves and buildings so the opening remains fair and routes stay readable.
  const wet = ground.filter((t) => t.h === 0 && !t.wall && !t.tree && !keep.has(t));
  const mudCentres: Tile[] = [];
  const mudCount = lair ? 0 : field === 'marsh' ? 9 : field === 'meadow' ? 3 : field === 'forest' || field === 'coast' ? 1 : 0;
  for (let i = 0; i < mudCount && wet.length; i++) {
    const centre = wet.splice(Math.floor(rand() * wet.length), 1)[0];
    mudCentres.push(centre);
  }
  for (const t of ground) {
    if (t.h !== 0 || t.wall || t.tree || keep.has(t)) continue;
    const radius = field === 'marsh' ? 2 : 1;
    const chance = field === 'marsh' ? 0.94 : 0.82;
    if (mudCentres.some((c) => dist(c, t) <= radius) && rand() < chance) t.mud = true;
  }

  // Exposed boulders distinguish rocky coasts and passes from wooded obstacles.
  // They are kept off the camp/grave approaches and do not close an entire hex tile.
  const rockChance = field === 'pass' ? 0.16 : field === 'coast' ? 0.075 : field === 'meadow' ? 0.025 : 0;
  for (const t of ground) {
    if (t.coast || t.wall || t.tree || t.mud || keep.has(t) || (field === 'pass' && t.h < 1)) continue;
    if (rand() < rockChance) t.rock = true;
  }

  if (barrow) for (const t of tiles.values()) if (dist(t, barrow) === 4 && !keep.has(t) && !t.wall && t.ramp < 0 && (t.q * 7 + t.r * 3) % 2 === 0) { t.rock = true; t.tree = false; } // a ring of standing stones
  return { seed, field, tiles, camp, graves, ...(lair ? { bossLair: lair } : {}), ...(onHill ? { hillFort: true } : {}) };
}

/** Steps from a tile to every tile it can walk to. */
function walkDist(tiles: Map<string, Tile>, from: Tile) {
  const out = new Map([[from, 0]]);
  let edge = [from];
  while (edge.length) {
    const next: Tile[] = [];
    for (const t of edge) for (const n of neighbours(t)) {
      const o = tiles.get(key(n));
      if (o && !out.has(o) && linked(t, o)) { out.set(o, out.get(t)! + 1); next.push(o); }
    }
    edge = next;
  }
  return out;
}

/** Can a unit step straight from a to neighbouring b? Same level, or along a ramp. */
export function linked(a: Tile, b: Tile): boolean {
  if (dist(a, b) !== 1 || a.wall || b.wall) return false;
  if (a.h === b.h || (a.continental && b.continental && Math.abs(a.h-b.h) <= 1)) return true;
  const climbs = (lo: Tile, hi: Tile) =>
    lo.ramp >= 0 && (lo.ladder ? hi.h > lo.h : hi.h === lo.h + 1) && key(add(lo, DIRS[lo.ramp])) === key(hi); // a scaling ladder goes up any height
  return climbs(a, b) || climbs(b, a);
}

export function steps(island: Island, t: Tile): Tile[] {
  const out: Tile[] = [];
  for (const n of neighbours(t)) {
    const o = island.tiles.get(key(n));
    if (o && linked(t, o)) out.push(o);
  }
  return out;
}

/** Shortest walk from a to the nearest tile that satisfies goal (breadth-first; islands are small). */
export function walk(island: Island, from: Tile, goal: (t: Tile) => boolean, blocked?: (t: Tile) => boolean): Tile[] | null {
  if (goal(from)) return [];
  const prev = new Map<Tile, Tile | null>([[from, null]]);
  const queue = [from];
  for (let qi = 0; qi < queue.length; qi++) { // an index, not shift(): a big field's search stays linear
    const t = queue[qi];
    for (const n of near(island, t)) {
      if (prev.has(n) || !linked(t, n)) continue;
      prev.set(n, t);
      if (goal(n)) {
        const path = [n];
        for (let p = t; p !== from; p = prev.get(p)!) path.unshift(p);
        return path;
      }
      if (!blocked?.(n)) queue.push(n);
    }
  }
  return null;
}
/** The tiles beside a tile, looked up once per field (walls and gates change whether they link, so that is asked each time). */
const NEAR = new WeakMap<Map<string, Tile>, { size: number; of: WeakMap<Tile, Tile[]> }>();
function near(island: Island, t: Tile): Tile[] {
  let c = NEAR.get(island.tiles);
  if (!c || c.size !== island.tiles.size) NEAR.set(island.tiles, c = { size: island.tiles.size, of: new WeakMap() });
  let out = c.of.get(t);
  if (!out) { out = []; for (const n of neighbours(t)) { const o = island.tiles.get(key(n)); if (o) out.push(o); } c.of.set(t, out); }
  return out;
}

/** Ground height at a tile's centre, for drawing (ramps sit halfway up). */

const count = (tiles: Map<string, Tile>, f: (t: Tile) => boolean) => [...tiles.values()].filter(f).length;

function reachable(tiles: Map<string, Tile>, start: Tile) {
  const seen = new Set([key(start)]);
  const queue = [start];
  while (queue.length) {
    const t = queue.shift()!;
    for (const n of neighbours(t)) {
      const o = tiles.get(key(n));
      if (o && !seen.has(key(o)) && linked(t, o)) { seen.add(key(o)); queue.push(o); }
    }
  }
  return seen;
}

function largestComponent(cells: Set<string>) {
  let best = new Set<string>();
  const seen = new Set<string>();
  for (const k of cells) {
    if (seen.has(k)) continue;
    const comp = new Set([k]);
    const queue = [k];
    seen.add(k);
    while (queue.length) {
      const [q, r] = queue.shift()!.split(',').map(Number);
      for (const n of neighbours({ q, r })) {
        const nk = key(n);
        if (cells.has(nk) && !seen.has(nk)) { seen.add(nk); comp.add(nk); queue.push(nk); }
      }
    }
    if (comp.size > best.size) best = comp;
  }
  return best;
}

/** Where a tile's tree or rock stands: off centre, toward one corner, so paths through the centre slide past it. */
export function propAt(t: Tile) {
  const c = toWorld(t), a = Math.PI / 6 + (((t.q * 7 + t.r * 3) % 6) + 6) % 6 * (Math.PI / 3);
  return { x: c.x + Math.cos(a) * 0.6 * TILE, z: c.z + Math.sin(a) * 0.6 * TILE };
}
/** Test for three independent, reasonably direct tile-wide lanes from the landing to camp (0 for obviously narrow endpoints). */
export function approachLanes(island: Island, from: Tile, to = island.camp): number {
  if (steps(island, from).length < 3 || steps(island, to).length < 3) return 0;
  const first = walkDist(island.tiles, from), last = walkDist(island.tiles, to);
  const direct = first.get(to);
  if (direct === undefined || from === to) return 0;
  const tiles = [...first.keys()].filter(t => first.get(t)! + (last.get(t) ?? Infinity) <= direct + 5);
  const idx = new Map(tiles.map((t,i) => [t,i]));
  type Edge = { to: number; cap: number; rev: number };
  const edges: Edge[][] = tiles.flatMap(() => [[], []]);
  const addEdge = (a: number,b: number,cap: number) => {
    const f = {to:b,cap,rev:edges[b].length}, rev = {to:a,cap:0,rev:edges[a].length};
    edges[a].push(f); edges[b].push(rev);
  };
  for (let i=0;i<tiles.length;i++) {
    const t=tiles[i];
    addEdge(i*2,i*2+1,t===from||t===to?3:1);
    for(const o of steps(island,t)) { const j=idx.get(o); if(j!==undefined) addEdge(i*2+1,j*2,1); }
  }
  const source=idx.get(from)!*2, target=idx.get(to)!*2+1;
  let flow=0;
  while(flow<3) {
    const seen=new Int32Array(edges.length).fill(-1), used=new Int32Array(edges.length);
    seen[source]=source;const q=[source];
    for(let head=0;head<q.length&&seen[target]<0;head++) {
      const u=q[head];
      edges[u].forEach((e,i)=>{if(e.cap>0&&seen[e.to]<0){seen[e.to]=u;used[e.to]=i;q.push(e.to);}});
    }
    if(seen[target]<0) break;
    for(let v=target;v!==source;v=seen[v]){const u=seen[v],e=edges[u][used[v]];e.cap--;edges[v][e.rev].cap++;}
    flow++;
  }
  return flow;
}
/** Replace pockets and choke-bound landings with nearby wide, independent approaches. */
function widePositions(island: Island, landing: boolean, closeOpening: boolean, mode?: BattleMode): boolean {
  const originalCamp = island.camp, originalGraves = [...island.graves];
  const safe = (t: Tile) => !t.wall && t.ramp < 0 && steps(island,t).length >= 3;
  if (originalGraves.every(g => approachLanes(island,g) >= 3)) return true;
  const ground=[...island.tiles.values()].filter(safe);
  const campPool = [originalCamp,...ground.filter(t=>t!==originalCamp && !t.coast && dist(t,originalCamp)<=4 && (mode!=='height'||t.h===originalCamp.h))
    .sort((a,b)=>dist(a,originalCamp)-dist(b,originalCamp)+Math.abs(a.h-originalCamp.h)-Math.abs(b.h-originalCamp.h))].filter(safe);
  for(const camp of campPool.slice(0,6)) {
    const far=walkDist(island.tiles,camp);
    let base=ground.filter(t=>t!==camp && dist(t,camp)>=3 && (far.get(t)??0)>=4 &&
      (!landing||(t.coast&&t.h===0)) && (island.field!=='pass'||t.h===0));
    if(base.length<originalGraves.length) continue;
    const cache=new Map<Tile,number>();
    const wide=(t:Tile)=>{if(!cache.has(t))cache.set(t,approachLanes(island,t,camp));return cache.get(t)!>=3;};
    const chosen:Tile[]=[];
    for(const old of originalGraves) {
      const pool=base.filter(t=>!chosen.includes(t)&&chosen.every(o=>dist(t,o)>=2) && (mode!=='ring'||dist(t,old)<=3))
      .sort((a,b)=>{const score=(t:Tile)=>dist(t,old)*2+Math.abs((far.get(t)??0)-(far.get(old)??0))*.25+(closeOpening?Math.max(0,dist(t,camp)-6):0);return score(a)-score(b);});
      const pick=pool.slice(0,16).find(wide); if(!pick)break;chosen.push(pick);
    }
    if(chosen.length!==originalGraves.length)continue;
    island.camp=camp;island.graves=chosen;
    for(const t of [camp,...chosen].flatMap(t=>[t,...steps(island,t)])){ t.tree=false;t.rock=false;t.mud=false; }
    return true;
  }
  return false;
}

