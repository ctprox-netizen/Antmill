// Chapter 4, node 1 only: short, frontal coastal assault.
// No campaign registration or shared combat/route mutations.
import { key, neighbours, rng, type Hex } from './hex.ts';
import type { Island, Tile } from './island.ts';

export interface CoastDefense { tile: Tile; kind: 'palisade' | 'stoneWall' | 'tower' }
export const CHAPTER4_COAST_RULES = {
  retainedSoldiers: 32, // chapter 3 cap retained; heroes separate
  deployedSoldiers: 20,
  firstLine: 16, reserve: 10, objectiveGuard: 2,
  captureSeconds: 3,
  targetSeconds: [120, 180] as const, // tuning target, not a time limit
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
  // 12 rows rather than 17: 29% shorter longitudinally, retaining frontage.
  // The lateral ridges extend all the way to the sea and rear; no ramps,
  // low coastal strips or traversable alternative paths behind either line.
  for (let r = -5; r <= 6; r++) {
    for (let q = -12; q <= 12; q++) {
      const x = q + r / 2, a = Math.abs(x);
      const width = r === 6 || r === -5 ? 6.5 : 7.5;
      if (a > width) continue;
      const lane = r >= 3 ? 4 : 3.5;
      const h = a <= lane ? 0 : a <= 5 ? 1 : 2;
      const road = h === 0 && r <= 3 && a <= 1.5;
      tiles.set(key({q,r}), { q,r,h,ramp:-1,coast:false,tree:false,wall:false,
        ...(road ? {road:true,trail:'dirt' as const} : {}) });
    }
  }
  for (const t of tiles.values()) {
    t.coast = neighbours(t).some(n=>!tiles.has(key(n)));
    // Higher coastal headlands are deliberately retained: flattening the
    // coastline would create a walkable route around the defenses.
    if (t.h > 0 && random() < .42) t.rock = true;
    if (t.h === 2 && !t.coast && t.r < 1 && random() < .28) t.tree = true;
  }
  const get = (x:number,r:number) => {
    const t=tiles.get(key(at(x,r)));
    if (!t) throw new Error('Missing authored coast landmark');
    return t;
  };
  const defenses: CoastDefense[]=[];
  const block=(t:Tile,kind:CoastDefense['kind'])=>{
    t.wall=true; t.tree=false; delete t.rock; delete t.road; delete t.trail;
    defenses.push({tile:t,kind});
  };
  for(const t of tiles.values()){
    const a=Math.abs(col(t));
    // Four-to-five-tile/12–15 world-unit central opening, sufficient for multiple ranks.
    if(t.r===1 && a>=2.5 && a<=3.5) block(t,'palisade');
    if(t.r===-2 && a>=3 && a<=4) block(t,a===3?'tower':'stoneWall');
  }
  const landing=get(0,5), approach=get(0,3), firstGate=get(0,1),
    reservePoint=get(0,-1), finalGate=get(0,-2), objective=get(0,-4);
  const island:Island={seed,field:'coast',tiles,camp:landing,graves:[firstGate,reservePoint]};
  return {island,landing,approach,firstGate,reservePoint,finalGate,objective,defenses};
}

// Isolated encounter policy; the eventual combat adapter owns spawning,
// combat, elapsed-time calculation and detection of units in each zone.
export interface CoastAssaultState {
  reserveReleased:boolean; heldSeconds:number; won:boolean; lost:boolean;
}
export interface CoastAssaultObservation {
  dt:number; livingAllies:number; livingFirstLine:number;
  allyBeyondFirstLine:boolean; alliesAtObjective:number; enemiesAtObjective:number;
}
export const initialCoastAssault = ():CoastAssaultState =>
  ({reserveReleased:false,heldSeconds:0,won:false,lost:false});
export function advanceCoastAssault(state:CoastAssaultState,obs:CoastAssaultObservation):
  {state:CoastAssaultState; releaseReserve:boolean} {
  if(state.won || state.lost) return {state,releaseReserve:false};
  if(obs.livingAllies<=0) return {state:{...state,lost:true,heldSeconds:0},releaseReserve:false};
  // Moving through the first line OR dismantling half of it with ranged fire
  // triggers the same finite reserve response; no infinite waves.
  const releaseReserve=!state.reserveReleased &&
    (obs.allyBeyondFirstLine || obs.livingFirstLine<=CHAPTER4_COAST_RULES.firstLine/2);
  const reserveReleased=state.reserveReleased||releaseReserve;
  const heldSeconds=obs.alliesAtObjective>0 && obs.enemiesAtObjective===0
    ? Math.min(CHAPTER4_COAST_RULES.captureSeconds,state.heldSeconds+Math.max(0,obs.dt)) : 0;
  return {state:{reserveReleased,heldSeconds,won:heldSeconds>=CHAPTER4_COAST_RULES.captureSeconds,lost:false},releaseReserve};
}
