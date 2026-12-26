import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { piece } from './decor.ts';

export const BOAT_LEN = 6.2, DECK_PACE = 1.7;
/** A man's way up the deck from where he stands to just inside the bow on his side: down the middle first (past the rowers'
 *  rows) when he starts behind them, then across. `at(k)` gives the point and the way he faces, k from 0 to 1. */
export function deckPath(seat: THREE.Vector3, ex: { mid: THREE.Vector3; inside: THREE.Vector3 }, side: number) {
  const end = ex.inside.clone().setX(side * ex.inside.x), pts = seat.z > ex.mid.z ? [seat, ex.mid, end] : [seat, end];
  const legs = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), length = legs.reduce((a, d) => a + d, 0) || 1e-6;
  return { length, at(k: number) {
    let d = Math.min(1, Math.max(0, k)) * length;
    for (let i = 0; i < legs.length; i++) {
      if (d <= legs[i] || i === legs.length - 1) { const a = pts[i], b = pts[i + 1]; return { p: a.clone().lerp(b, legs[i] ? Math.min(1, d / legs[i]) : 1), yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }
      d -= legs[i];
    }
    return { p: end.clone(), yaw: 0 };
  } };
}
/** The hull's own shape, read off the model: along its length (z, in steps of 0.2), how far out its side reaches, how high
 *  its gunwale rail stands, and the level of the floor inside, so the rowlocks sit on the rail and nothing pokes through it. */
function hullProfile(hull: THREE.Object3D, into: THREE.Object3D) {
  into.updateMatrixWorld(true);
  const inv = into.matrixWorld.clone().invert(), v = new THREE.Vector3();
  const rows = new Map<number, { half: number; rail: number; deck: number; keel: number }>();
  hull.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      const k = Math.round(v.z / 0.2), r = rows.get(k) ?? { half: 0, rail: -9, deck: Infinity, keel: Infinity };
      r.half = Math.max(r.half, Math.abs(v.x));
      if (Math.abs(v.x) < 0.35) r.keel = Math.min(r.keel, v.y);
      rows.set(k, r);
    }
  });
  // the rail: the highest point within a hand's breadth of the side (the flagpole in the middle does not count)
  hull.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      const r = rows.get(Math.round(v.z / 0.2));
      if (r && Math.abs(v.x) > r.half - 0.2) r.rail = Math.max(r.rail, v.y);
      // the floor: the lowest surface down the middle that stands clear above the hull's bottom (the boards, not the keel)
      if (r && Math.abs(v.x) < 0.35 && v.y > r.keel + 0.15) r.deck = Math.min(r.deck, v.y);
    }
  });
  // A sparse slice may hold none of the rail's top edge either (the model's vertices fall unevenly in 0.2 steps): its rail then
  // reads low and its side narrow, and a rowlock put there sinks into the planking with its oar through the hull. Such a slice
  // takes what both its neighbours have.
  const measured = new Map([...rows].map(([k, r]) => [k, { half: r.half, rail: r.rail }]));
  for (const [k, r] of rows) {
    const a = measured.get(k - 1), b = measured.get(k + 1);
    if (!a || !b) continue;
    r.rail = Math.max(r.rail, Math.min(a.rail, b.rail));
    r.half = Math.max(r.half, Math.min(a.half, b.half));
  }
  // A sparse slice may contain the keel but no deck vertices. Interpolate
  // between measured boards before computing either path length or position.
  const boards = [...rows].filter(([,r]) => Number.isFinite(r.deck) && r.deck < r.rail)
    .sort(([a],[b]) => a-b);
  for (const [k,r] of rows) {
    if (r.deck < r.rail) continue;
    const left = [...boards].reverse().find(([i]) => i < k);
    const right = boards.find(([i]) => i > k);
    r.deck = left && right
      ? THREE.MathUtils.lerp(left[1].deck, right[1].deck, (k-left[0])/(right[0]-left[0]))
      : left?.[1].deck ?? right?.[1].deck ?? 0.3;
  }
  return (z: number) => rows.get(Math.round(z / 0.2)) ?? { half: 1, rail: 0.8, deck: 0.3, keel: 0 };
}

export function landingDeck(model: GLTF, crew: number) {
  const g = new THREE.Group(), L = BOAT_LEN;
  const hull = piece(model, 'landingBoat', { len: L });
  hull.rotation.y = -Math.PI / 2; hull.position.y = -0.16; // length along z, bow forward; the keel under the water
  g.add(hull);
  const at = hullProfile(hull, g);
  // the army stands down the middle in the gaps between the rowers' rows (and before the first and after the last), clear of
  // them: one to a gap, two abreast in a crowded boat
  const gaps = [-0.33, -0.1, 0.1, 0.31].map((f) => f * L + 0.15), seats: THREE.Vector3[] = [];
  const n = Math.max(4, crew), abreast = n > gaps.length ? 2 : 1;
  for (let j = 0; j < n; j++) {
    const z = gaps[Math.floor(j / abreast) % gaps.length], x = abreast === 2 ? ((j % 2) - 0.5) * 0.56 : 0;
    seats.push(new THREE.Vector3(x, at(z).deck, z));
  }
  // the way off (for the starboard side; the port side mirrors it): up the deck to just inside the bow, over the side rail
  // there (clear of the flagpole on the stem) and down beside the bow, a pace out from the hull
  const inZ = -0.34 * L, outZ = -0.4 * L;
  // down the middle of the boat until past the foremost rowers, then over to the side
  const midZ = -0.25 * L;
  const exit = { mid: new THREE.Vector3(0, at(midZ).deck, midZ), inside: new THREE.Vector3(0.3, at(inZ).deck, inZ), out: new THREE.Vector3(Math.max(at(inZ).half, at(outZ).half) + 0.45, 0, outZ),
    rail: Math.max(at(inZ).rail, at(outZ).rail) };
  return {g, at, seats, exit};
}
