// Chapter 4, node 1 only: short, frontal coastal assault.
// No campaign registration or shared combat/route mutations.
import { key, neighbours, rng, type Hex } from './hex.ts';
import type { Island, Tile } from './island.ts';

export interface CoastDefense { tile: Tile; kind: 'palisade' | 'stoneWall' | 'tower' }
export const CHAPTER4_COAST_RULES = {
  retainedSoldiers: 32, // chapter 3 cap retained; heroes separate
  deployedSoldiers: 20,
  firstLine: 16, reserve: 14, objectiveGuard: 2,
  captureSeconds: 3,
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
}
const col = (t: Hex) => t.q + t.r / 2;
const at = (x: number, r: number): Hex => ({ q: Math.round(x - r / 2), r });
export function makeChapter4Coast(seed = 401): Chapter4Coast {
  const random = rng(seed);
  const tiles = new Map<string, Tile>();
  // 21 rows, three broad fighting terraces, two full-width ramp approaches.
  // Side ridges change height at the second climb, remaining unlinked to the
  // central corridor on every row; only the frontal gate openings are walkable.
  for (let r = -10; r <= 10; r++) {
    const level = r >= 5 ? 0 : r >= -4 ? 1 : 2;
    for (let q = -16; q <= 16; q++) {
      const x = q + r / 2, a = Math.abs(x);
      if (a > 8) continue;
      const central = a <= 5;
      const h = central ? level : r <= -4 ? 0 : 2;
      const ramp = central && (r===5 || r===-4) && a<=4.5 ? (x<0?1:2) : -1;
      const road = central && (ramp>=0 || (r<=6 && a<=1.5));
      tiles.set(key({q,r}), {q,r,h,ramp,coast:false,tree:false,wall:false,
        ...(road ? {road:true,trail:'dirt' as const} : {})});
    }
  }
  for (const t of tiles.values()) {
    t.coast = neighbours(t).some(n=>!tiles.has(key(n)));
    // Decoration never obstructs the playable ramps, gates or charge yards.
    if (Math.abs(col(t))>5 && random()<.42) t.rock=true;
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
  const landing=get(0,9), approach=get(0,6), firstGate=get(0,2),
    reservePoint=get(0,-1), finalGate=get(0,-6), objective=get(0,-9);
  const island:Island={seed,coastAssault:true,field:'coast',tiles,camp:landing,graves:[firstGate,reservePoint]};
  return {island,landing,approach,firstGate,reservePoint,finalGate,objective,defenses};
}

// Isolated encounter policy; the eventual combat adapter owns spawning,
// combat, elapsed-time calculation and detection of units in each zone.
export interface CoastAssaultState {
  supportReleased:boolean; reserveReleased:boolean; heldSeconds:number; won:boolean; lost:boolean;
}
export interface CoastAssaultObservation {
  dt:number; livingAllies:number; livingFirstLine:number;
  frontUnderAttack:boolean; allyBeyondFirstLine:boolean; alliesAtObjective:number; enemiesAtObjective:number;
}
export const initialCoastAssault = ():CoastAssaultState =>
  ({supportReleased:false,reserveReleased:false,heldSeconds:0,won:false,lost:false});
export function advanceCoastAssault(state:CoastAssaultState,obs:CoastAssaultObservation):
  {state:CoastAssaultState; releaseSupport:boolean; releaseReserve:boolean} {
  if(state.won || state.lost) return {state,releaseSupport:false,releaseReserve:false};
  if(obs.livingAllies<=0) return {state:{...state,lost:true,heldSeconds:0},releaseSupport:false,releaseReserve:false};
  // Heavy infantry reinforce a threatened first gate, but knights wait
  // for an actual breach. Rear crossbows and objective guards never sortie.
  const releaseSupport=!state.supportReleased &&
    (obs.frontUnderAttack || obs.allyBeyondFirstLine || obs.livingFirstLine<CHAPTER4_COAST_RULES.firstLine);
  const releaseReserve=!state.reserveReleased && obs.allyBeyondFirstLine;
  const supportReleased=state.supportReleased||releaseSupport;
  const reserveReleased=state.reserveReleased||releaseReserve;
  const heldSeconds=obs.alliesAtObjective>0 && obs.enemiesAtObjective===0
    ? Math.min(CHAPTER4_COAST_RULES.captureSeconds,state.heldSeconds+Math.max(0,obs.dt)) : 0;
  return {state:{supportReleased,reserveReleased,heldSeconds,won:heldSeconds>=CHAPTER4_COAST_RULES.captureSeconds,lost:false},releaseSupport,releaseReserve};
}
