// The drawn ground's height (pure: no Three.js), shared by the view and the battle (where a landing's boat lies).
import { DIRS, TILE, fromWorld, key, toWorld } from './hex.ts';
import { MASSIF_LEVEL, WATER_LEVEL, linked, type Island, type Tile } from './island.ts';

export const LEVEL = 1.3; // world height of one terrain level
export const INLAND_LEVEL = .8; // ...inland, where the ground rolls on past the grid (it was .48: hills there read as flat)
export const SHORE = 0.45; // how high even the lowest land stands out of the water
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smoothstep = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SEA_LEVEL = -0.6; // in levels, what the sea floor near land counts as
export const SEA_Y = -0.2; // the water surface
/** 망루: how high its platform stands over the ground under it (world units), and where that is. */
export const WATCH_RISE = 2.5;
export function watchTop(island: Island, t: Tile) { const c = toWorld(t); return groundAt(island, c.x, c.z, t) + WATCH_RISE; }
/** 개울의 다리: its deck, level with the banks it joins (the stream's bed runs on under it). */
export function deckAt(island: Island, t: Tile) {
  const c = toWorld(t);
  const banks = DIRS.map((d) => island.tiles.get(key({ q: t.q + d.q, r: t.r + d.r }))).filter((o): o is Tile => !!o && !o.stream && !o.wall && !o.watch && o.h === t.h).map((o) => { const p = toWorld(o); return groundAt(island, (p.x + c.x) / 2, (p.z + c.z) / 2, o); });
  return (banks.length ? Math.max(...banks) : groundAt(island, c.x, c.z, t)) + 0.12;
}

/** Terrain level (not world height) of the tile under a point; ramps rise across their tile. */
export function levelAt(island: Island, x: number, z: number) {
  const t = island.tiles.get(key(fromWorld(x, z)));
  if (!t) {
    if (!island.continental) return SEA_LEVEL;
    const k = key(fromWorld(x, z));
    const set = island.seabed?.get(k); // an authored level past the grid: the sea floor, or a forecourt
    if (set !== undefined) return set;
    return island.water?.has(k) ? WATER_LEVEL : island.massif?.has(k) ? MASSIF_LEVEL : 0; // 내륙 맵의 모양: a lake or the sea's edge, a wall of rock
  }
  if (t.watch) return t.watchBase ?? t.h; // 망루: the ground under it (its top is a platform, view standAt)
  if (t.low) return t.h + 0.45; // 돌담: the low bank it stands on
  if (t.stream) return t.h - 0.6; // 개울: its bed
  if (t.ramp < 0 || t.ladder) return t.h; // a ladder stands on flat ground: only the men on it climb (view standAt)
  const c = toWorld(t), d = toWorld(DIRS[t.ramp]);
  const along = ((x - c.x) * d.x + (z - c.z) * d.z) / (2 * TILE * TILE); // -1 at the low edge .. 1 at the high edge
  return t.h + clamp((along + 1) * 0.6, 0, 1);
}

export const BLUR = [[0, 0, 2], ...[...Array(6)].map((_, i) => [Math.cos(i * 1.047 + 0.3) * 0.38 * TILE, Math.sin(i * 1.047 + 0.3) * 0.38 * TILE, 1])];

/** World height of the drawn ground at a point. */
export function groundAt(island: Island, x: number, z: number, on?: Tile) {
  let [wx, wz] = wobble(island, x, z);
  let here = island.tiles.get(key(fromWorld(wx, wz)));
  // a unit at the lip of a drop stands on its own tile: the wobble must not tip it onto the ground below (or the sea),
  // or it would sink and pop back up as it walks along the edge
  if (on && here !== on && (!here || (here.h !== on.h && !linked(here, on)))) { wx = x; wz = z; here = island.tiles.get(key(fromWorld(wx, wz))); }
  const mine = levelAt(island, wx, wz);
  let sum = 0, w = 0;
  for (const [dx, dz, k] of BLUR) {
    const o = island.tiles.get(key(fromWorld(wx + dx, wz + dz)));
    // blur the coast and along ramps, but never across a cliff: plateaus stay flat right up to a sharp edge
    const cliff = here && o && o !== here && o.h !== here.h && (!linked(here, o) || here.ladder || o.ladder);
    sum += (cliff ? mine : levelAt(island, wx + dx, wz + dz)) * k;
    w += k;
  }
  const v = sum / w;
  if (island.continental) return SHORE + v * (island.relief ?? INLAND_LEVEL) + .10 * Math.sin(x*.23+island.seed) * Math.cos(z*.21);
  return v * LEVEL + SHORE * smoothstep(v, -0.35, -0.05); // land stands up out of the sea in a low wall
}

/** Where a downward ray meets the drawn ground, found by marching the heightfield itself.
 *  Picking used to raycast the terrain mesh: a continental field is 320×320 segments, so even
 *  chunked, one pick tested ~12,800 triangles — and picks happen per cursor frame and up to
 *  82 at once when a line order's ends are pulled in from the sea (제보 2027-01-02: 성문 구간
 *  프레임 드랍, 바다 위 선 대형 끊김). Marching groundAt is a few hundred cheap height reads.
 *  The point may lie off the tile grid (sea, past the rim); the caller checks the tile. */
export function rayGround(island: Island, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }):
  { x: number; y: number; z: number; t: number } | null {
  if (d.y >= -1e-4) return null;
  const horiz = Math.hypot(d.x, d.z) || 1e-4;
  const at = (t: number) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
  const gap = (t: number) => { const p = at(t); return p.y - groundAt(island, p.x, p.z); };
  let t = 0, f = gap(0);
  if (f <= 0) return { ...at(0), t: 0 };
  for (let i = 0; i < 800; i++) {
    // wider strides while high above the ground, never wider than a tile, so no ridge is stepped over
    const nt = t + clamp(f * 0.4, 0.25, 1.2) / horiz, nf = gap(nt);
    if (nf <= 0) {
      let lo = t, hi = nt;
      for (let k = 0; k < 16; k++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; }
      return { ...at(hi), t: hi };
    }
    t = nt; f = nf;
    if (at(t).y < SEA_Y - 2) return null; // under the sea and still falling: nothing to hit
  }
  return null;
}

/** The same gentle sideways wobble everywhere, so tile edges never draw straight lines. */
export function wobble(island: Island, x: number, z: number) {
  const s = island.seed % 97;
  // small enough (0.13) that a unit kept off a cliff wall (battle.ts EDGE) is never drawn on the wrong side of it
  return [x + 0.13 * Math.sin(0.9 * z + 1.7 * Math.sin(0.5 * x + s) + s), z + 0.13 * Math.sin(0.8 * x + 1.3 * Math.sin(0.6 * z - s) + 2 * s)];
}

/** 북방: where a landing's longship lies, run in as close to the landing as the water lets it: which way it came in from
 * the sea (dx, dz), which way its stern points (hx, hz: often along the shore rather than straight out), and the point on
 * its rail nearest the landing (gx, gz), where its men step off. No part of the hull touches the ground. Cached. */
const SPOTS = new WeakMap<Island, Map<Tile, ShipSpot>>();
export type ShipSpot = { x: number; z: number; dx: number; dz: number; hx: number; hz: number; gx: number; gz: number; S: number; clear: boolean };
export function shipSpot(island: Island, t: Tile): ShipSpot {
  let m = SPOTS.get(island);
  if (!m) SPOTS.set(island, (m = new Map()));
  let at = m.get(t);
  if (!at) m.set(t, (at = findShipSpot(island, t)));
  return at;
}
function findShipSpot(island: Island, t: Tile): ShipSpot {
  const c = toWorld(t);
  // tested against the ground as drawn (its coast wobbles and blurs past the tiles), with a small margin all round
  const S = TILE * 1.3, BODY = 1.15 * S, HALF_L = BODY + 0.2, HALF_W = 0.4 * S + 0.18; // 0.244.6: a bigger boat, its men standing on its deck
  const land = (x: number, z: number) => island.tiles.has(key(fromWorld(x, z))) || groundAt(island, x, z) > SEA_Y - 0.02;
  const clearAt = (cx: number, cz: number, hx: number, hz: number) => {
    for (let a = -1; a <= 1; a += 0.125) for (const w of [-1, -0.5, 0, 0.5, 1])
      if (land(cx + hx * a * HALF_L - hz * w * HALF_W, cz + hz * a * HALF_L + hx * w * HALF_W)) return false;
    return true;
  };
  const rail = (cx: number, cz: number, hx: number, hz: number) => { // the hull's nearest point to the landing, on its centre line
    const along = Math.max(-BODY * 0.85, Math.min(BODY * 0.85, (c.x - cx) * hx + (c.z - cz) * hz));
    return { gx: cx + hx * along, gz: cz + hz * along };
  };
  let best: ShipSpot | null = null, gap = Infinity;
  for (let i = 0; i < 24; i++) {
    const ux = Math.sin((i * Math.PI) / 12), uz = Math.cos((i * Math.PI) / 12);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, Math.PI / 2, -Math.PI / 2]) {
      const hx = ux * Math.cos(turn) - uz * Math.sin(turn), hz = ux * Math.sin(turn) + uz * Math.cos(turn);
      for (let dist = 0.75; dist < 14; dist += 0.25) {
        if (dist - HALF_L > gap) break; // can only be further than the best already found
        const cx = c.x + ux * dist, cz = c.z + uz * dist;
        if (!clearAt(cx, cz, hx, hz)) continue;
        const g = rail(cx, cz, hx, hz), d = Math.hypot(g.gx - c.x, g.gz - c.z) + Math.abs(turn) * 0.15; // a little in favour of prow first
        if (d < gap) { gap = d; best = { x: cx, z: cz, dx: ux, dz: uz, hx, hz, ...g, S, clear: true }; }
        break;
      }
    }
  }
  if (best) return best;
  // no clear water anywhere near: at least put the stern off the beach, out the first open side
  const d = DIRS.find((d) => !island.tiles.has(key({ q: t.q + d.q, r: t.r + d.r }))) ?? DIRS[0], o = toWorld(d), l = Math.hypot(o.x, o.z), ux = o.x / l, uz = o.z / l;
  const x = c.x + ux * (1.5 + HALF_L), z = c.z + uz * (1.5 + HALF_L);
  return { x, z, dx: ux, dz: uz, hx: ux, hz: uz, ...rail(x, z, ux, uz), S, clear: false };
}

/** Siege ladder in world space. The last rung meets the edge of the wall tile. */
/** `stairs`: the Crown's way up the wall's back from the yard, a ladder too (0.230.3; it was stone steps). */
export function siegeLadder(island: Island, tile: Tile, stairs = false) {
  if (!tile.ladder || (tile.stair && !stairs) || tile.ramp < 0) return null;
  const dir = DIRS[tile.ramp], top = island.tiles.get(key({ q:tile.q+dir.q, r:tile.r+dir.r }));
  if (!top) return null;
  const c=toWorld(tile), d=toWorld(dir), t=toWorld(top);
  let foot={x:c.x-d.x*.3,z:c.z-d.z*.3}; let head={x:c.x+d.x*.5,z:c.z+d.z*.5};
  const wf=island.wallFace;
  if(wf){ // 공성: square to the wall's face as drawn, half a hex toward the tile it climbs onto (square from the hex's middle, it ran
    // up between two of the wall's hexes and never came onto the one it leads to), into a gap between the battlements if one is that near
    const nx=-wf.uz, nz=wf.ux, ac=c.x*nx+c.z*nz, lt=(t.x-c.x)*nx+(t.z-c.z)*nz; let a=ac+lt*.5;
    if(wf.gaps?.length){ const g=wf.gaps.reduce((m,x)=>Math.abs(x-a)<Math.abs(m-a)?x:m); if(Math.sign(g-ac)===Math.sign(lt)&&Math.abs(g-ac)>.25&&Math.abs(g-ac)<1.3) a=g; }
    const cu=c.x*wf.ux+c.z*wf.uz, inner=cu>(wf.out+wf.in)/2, face=inner?wf.in:wf.out, out=inner?1:-1;
    const P=(u0:number)=>({x:wf.ux*u0+nx*a,z:wf.uz*u0+nz*a});
    foot=P(face+out*Math.max(1.1,Math.abs(cu-face)+.75)); head=P(face);
  }
  const y0=groundAt(island,foot.x,foot.z,tile), y1=top.watch?watchTop(island,top):groundAt(island,t.x,t.z,top);
  const dx=head.x-foot.x, dz=head.z-foot.z, run=Math.hypot(dx,dz);
  const len=Math.hypot(run,y1-y0), rungs=Math.max(6,Math.round(len/.4)), yaw=Math.atan2(dx,dz);
  return {foot,head,y0,y1,len,rungs,yaw,run,at(x:number,z:number){
    const k=clamp(((x-foot.x)*dx+(z-foot.z)*dz)/(run*run),0,1);
    return {k,x:foot.x+dx*k,z:foot.z+dz*k,y:y0+(y1-y0)*k};
  }};
}
