// Chapter 4, node 1 only: short, frontal coastal assault.
// No campaign registration or shared combat/route mutations.
import { DIRS, key, neighbours, rng, type Hex } from './hex.ts';
import type { Island, Tile } from './island.ts';

export interface CoastDefense { tile: Tile; kind: 'palisade' | 'stoneWall' | 'tower' }
export const CHAPTER4_COAST_RULES = {
  retainedSoldiers: 32, // chapter 3 cap retained; heroes separate
  deployedSoldiers: 20,
  firstLine: 16, reserve: 14, objectiveGuard: 2,
  captureSeconds: 3, captainPower: 4, beaconSeconds: 3, beaconRadius: 2.2, knightDelay: 45,
  foePower: 1.5, // every defender's strength, on top of its own (the first fight of the last chapter: no walkover)
  targetSeconds: [90, 140] as const, // tuning target, not a time limit
} as const;
export interface Chapter4Coast {
  island: Island;
  landing: Tile;
  approach: Tile;
  firstGate: Tile;
  reservePoint: Tile;
  finalGate: Tile;
  objective: Tile;
  defenses: CoastDefense[];
  beacon: Tile;
  firingLedge: Tile[];
  flankPaths: Tile[][]; // each side's goat path: up off the beach onto the ridge, along it, and down behind the first line
  flankPosts: Tile[]; // where a few of the Crown watch each path, on the ridge
}
const col = (t: Hex) => t.q + t.r / 2;
const at = (x: number, r: number): Hex => ({ q: Math.round(x - r / 2), r });
export function makeChapter4Coast(seed = 401): Chapter4Coast {
  const random = rng(seed);
  const tiles = new Map<string, Tile>();
  // 21 rows, three broad fighting terraces, two full-width ramp approaches.
  // Side ridges change height at the second climb, remaining unlinked to the
  // central corridor on every row; only the frontal gate openings are walkable.
  // The outline is the coast's own, not a box: the flanks come and go row by row, the back corners are worn away, and the
  // beach below the landing is cut by shallow sandy bays. All of it stays inside the drawn ground (|x| <= 8, rows -10..10),
  // and the middle of the beach, where the fleet runs in, keeps its full depth.
  const wave = rng(seed * 13 + 5), ph = [0, 0, 0, 0, 0].map(() => wave() * Math.PI * 2);
  const flank = (r: number) => Math.max(6, Math.min(8, Math.round(7.3 + 1.1 * Math.sin(r * 0.55 + ph[0]) + 0.6 * Math.sin(r * 1.3 + ph[1]))));
  const shore = (x: number) => { // the last row of sand at this x
    const v = 9.2 + 1.1 * Math.sin(x * 0.42 + ph[2]) + 0.7 * Math.sin(x * 0.97 + ph[3]);
    return Math.abs(x) <= 2 ? 10 : Math.round(Math.max(Math.abs(x) <= 5 ? 9 : 7, Math.min(10, v)));
  };
  for (let r = -10; r <= 10; r++) {
    const level = r >= 5 ? 0 : r >= -4 ? 1 : 2;
    for (let q = -22; q <= 22; q++) {
      const x = q + r / 2, a = Math.abs(x);
      // Keep the left shelf two to three tiles across even on a narrow shoreline.
      if (a > flank(r) && !(x < 0 && a <= 7.5 && r >= -3 && r <= 3)) continue;
      const central = a <= 5;
      if (r > shore(x)) continue; // the sea's edge
      if (!central && r <= -9 && a > 6 + Math.sin(x * 0.8 + ph[4]) + (r + 10)) continue; // the back corners worn round
      const h = central ? level : r <= -4 ? 0 : 2;
      const ramp = central && (r===5 || r===-4) && a<=4.5 ? (x<0?1:2) : -1;
      const road = central && (ramp>=0 || (r<=6 && a<=1.5));
      tiles.set(key({q,r}), {q,r,h,ramp,coast:false,tree:false,wall:false,
        ...(road ? {road:true,trail:'dirt' as const} : {}), ...(h===0 && r>=8 ? {beach:true} : {})});
    }
  }
  for (const t of tiles.values()) {
    t.coast = neighbours(t).some(n=>!tiles.has(key(n)));
    // Decoration never obstructs the playable ramps, gates or charge yards.
    if (Math.abs(col(t))>5 && !t.coast && random()<.42) t.rock=true; // never on the edge: a boulder there stands half off the land
    if (Math.abs(col(t))>5 && !t.coast && t.r<1 && random()<.28) t.tree=true;
  }
  const get = (x:number,r:number) => {
    const t=tiles.get(key(at(x,r)));
    if (!t) throw new Error('Missing authored coast landmark');
    return t;
  };
  const defenses: CoastDefense[]=[];
  const block=(t:Tile,kind:CoastDefense['kind'])=>{
    t.coastDefense=kind; t.wall=true; t.tree=false; delete t.rock; delete t.road; delete t.trail;
    defenses.push({tile:t,kind});
  };
  for(const t of tiles.values()){
    const a=Math.abs(col(t));
    // Four-to-five-tile/12–15 world-unit central opening, sufficient for multiple ranks.
    if(t.r===2 && a>2 && a<=5) block(t,'palisade');
    if(t.r===-6 && a>2 && a<=5) block(t,a===3?'tower':'stoneWall');
  }
  // 우회로: on either side a goat path climbs off the beach (sand, a rough step, the ridge), runs along the ridge's top among the
  // rocks, and drops down onto the middle terrace just behind the palisade: narrow, long, watched, and it turns only the first
  // line (the stone wall above is still taken from the front)
  const flankPaths: Tile[][]=[], flankPosts: Tile[]=[];
  const up=(lo:Tile,hi:Tile)=>{ lo.ramp=DIRS.findIndex(d=>key({q:lo.q+d.q,r:lo.r+d.r})===key(hi)); };
  for(const k of [-1,1]){
    // exact hex spots (q = column - r/2), mirrored: sand (column ±5, row 8), a rough step (±5.5, 7), the ridge (±6, 6);
    // and at the far end the ridge (±5.5, -1) down onto the terrace (±5, 0)
    const hx=(c:number,r:number)=>tiles.get(key({q:c-r/2,r}));
    const a=hx(k*5,8), b=hx(k*5.5,7), c=hx(k*6,6), e=hx(k*5.5,-1), d=hx(k*5,0);
    if(!a||!b||!c||!d||!e) continue;
    a.h=0; b.h=1; c.h=2; e.h=2; d.h=1; up(a,b); up(b,c); up(d,e);
    const ridge=[...tiles.values()].filter(t=>Math.sign(col(t))===k && Math.abs(col(t))>5 && Math.abs(col(t))<=7 && t.r>=-1 && t.r<=5 && t.h===2);
    for(const t of [a,b,c,d,e,...ridge]){ t.tree=false; if(t!==c&&t!==e) delete t.rock; delete t.beach; }
    for(const t of [a,b,d]){ t.road=true; t.trail='dirt'; }
    // 0.230.5: two abreast, not one: a second lane up beside the first (one column out), the ridge a column wider
    const a2=hx(k*5.5,8), b2=hx(k*6,7), c2=hx(k*6.5,6);
    if(a2&&b2&&c2&&!a2.wall&&!b2.wall&&!c2.wall){ a2.h=0; b2.h=1; c2.h=2; up(a2,b2); up(b2,c2);
      for(const t of [a2,b2,c2]){ t.tree=false; delete t.rock; delete t.beach; delete t.coastDefense; } for(const t of [a2,b2]){ t.road=true; t.trail='dirt'; } }
    for(const t of tiles.values()) if(Math.sign(col(t))===k && Math.abs(col(t))>7 && Math.abs(col(t))<=8 && t.r>=-1 && t.r<=5 && !t.wall && t.h>=1){ t.h=2; t.tree=false; delete t.rock; ridge.push(t); }
    flankPaths.push([a,b,c,...ridge.sort((p,q)=>q.r-p.r),e,d]);
    const post=ridge.filter(t=>t.r===2||t.r===1).sort((p,q)=>Math.abs(col(p))-Math.abs(col(q)))[0];
    if(post) flankPosts.push(post);
  }
  // The tip looks onto the second approach, but ends before the stone wall.
  const innerEdge = new Map([[-3,-2.5],[-2,-3],[-1,-3.5],[1,-3.5]]);
  const firingLedge = [...tiles.values()].filter(t => t.r >= -3 && t.r <= 3 &&
    col(t) >= -7.5 && col(t) <= (innerEdge.get(t.r) ?? -5.5));
  for (const t of firingLedge) { t.h=2; t.tree=false; delete t.rock; }
  const beacon = get(5.5,1);
  const landing=get(0,9), approach=get(0,6), firstGate=get(0,2),
    reservePoint=get(0,-1), finalGate=get(0,-6), objective=get(0,-9);
  // The land goes on past the field, as on the mainland: the sea only off the beach (shallow by the sand, deeper out), rock
  // heights behind the keep and along the flanks above the beach, low dunes beside the beach, all of it lost in mist.
  const water=new Set<string>(), massif=new Set<string>(), seabed=new Map<string,number>();
  for(let r=-26;r<=30;r++) for(let q=-44;q<=44;q++){
    const k=key({q,r}); if(tiles.has(k)) continue;
    const x=q+r/2, a=Math.abs(x), edge=shore(Math.max(-8,Math.min(8,x)));
    if(r>edge && r>4){ const out=r-edge; water.add(k); seabed.set(k, out<=1?-.5:out<=2?-1:out<=4?-1.6:-2.2); }
    else if(r<-10 && r>=-13 && a<=6.5) seabed.set(k,2); // the castle's forecourt behind the keep, level with the top terrace: the wall and its gate stand on it
    else if(r<-10 || (r<5 && a>5)) massif.add(k);
  }
  const island:Island={seed,coastAssault:true,continental:true,field:'coast',tiles,camp:landing,graves:[firstGate,reservePoint],water,massif,seabed};
  return {island,landing,approach,firstGate,reservePoint,finalGate,objective,defenses,flankPaths,flankPosts,beacon,firingLedge};
}

// Isolated encounter policy; the eventual combat adapter owns spawning,
// combat, elapsed-time calculation and detection of units in each zone.
export interface CoastAssaultState {
  beaconHeld:number; beaconBroken:boolean; breached:boolean; delayLeft:number;
  supportReleased:boolean; reserveReleased:boolean; heldSeconds:number; won:boolean; lost:boolean;
}
export interface CoastAssaultObservation {
  dt:number; livingAllies:number; livingFirstLine:number;
  beaconClear?:boolean;
  frontUnderAttack:boolean; allyBeyondFirstLine:boolean; alliesAtObjective:number; enemiesAtObjective:number;
}
export const initialCoastAssault = ():CoastAssaultState =>
  ({beaconHeld:0,beaconBroken:false,breached:false,delayLeft:0,supportReleased:false,reserveReleased:false,heldSeconds:0,won:false,lost:false});
export function advanceCoastAssault(state:CoastAssaultState,obs:CoastAssaultObservation):
  {state:CoastAssaultState; releaseSupport:boolean; releaseReserve:boolean} {
  if(state.won || state.lost) return {state,releaseSupport:false,releaseReserve:false};
  if(obs.livingAllies<=0) return {state:{...state,lost:true,heldSeconds:0},releaseSupport:false,releaseReserve:false};
  // Heavy infantry reinforce a threatened first gate, but knights wait
  // for an actual breach. Rear crossbows and objective guards never sortie.
  const releaseSupport=!state.supportReleased &&
    (obs.frontUnderAttack || obs.allyBeyondFirstLine || obs.livingFirstLine<CHAPTER4_COAST_RULES.firstLine);
  // Sabotage closes at the breach. Only the knights wait, even if the army retreats.
  const dt = Math.max(0, obs.dt);
  const rules = CHAPTER4_COAST_RULES;
  const beaconHeld = state.beaconBroken ? rules.beaconSeconds :
    !state.breached && obs.beaconClear ? Math.min(rules.beaconSeconds, state.beaconHeld + dt) : 0;
  const beaconBroken = beaconHeld >= rules.beaconSeconds;
  const breached = state.breached || obs.allyBeyondFirstLine;
  const delayLeft = state.breached ? Math.max(0, state.delayLeft - dt) :
    breached && beaconBroken ? rules.knightDelay : 0;
  const releaseReserve = !state.reserveReleased && breached && delayLeft <= 1e-8;
  const supportReleased=state.supportReleased||releaseSupport;
  const reserveReleased=state.reserveReleased||releaseReserve;
  const heldSeconds=obs.alliesAtObjective>0 && obs.enemiesAtObjective===0
    ? Math.min(CHAPTER4_COAST_RULES.captureSeconds,state.heldSeconds+Math.max(0,obs.dt)) : 0;
  return {state:{beaconHeld,beaconBroken,breached,delayLeft,supportReleased,reserveReleased,heldSeconds,won:heldSeconds>=CHAPTER4_COAST_RULES.captureSeconds,lost:false},releaseSupport,releaseReserve};
}
