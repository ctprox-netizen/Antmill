import { makeContinentalBattlefield, makeIsland } from './island.ts';
import { key, ring, toWorld } from './hex.ts';
import type { Host } from './battle.ts';
import type { Place, Route } from './route.ts';

export type EscapeBattle = 'gate' | 'harbor';

export function escapeRoute(route: Route): Route {
  const lane = 1;
  const next = [0];
  const stops: Place[] = [
    { type: 'battle', field: 'town', origin: null, stock: 0, lane, next, title: '불타는 성문' },
    { type: 'village', field: null, origin: 'coast', stock: 2, lane, next, title: '피난길 마을', equipmentWares: [] },
    { type: 'event', field: null, origin: null, stock: 1, lane, next, event: 'refugees', title: '갈림길', revealed: true },
    { type: 'camp', field: null, origin: null, stock: 1, lane, next, title: '버려진 야영지' },
    { type: 'battle', field: 'coast', origin: null, stock: 0, lane, next: [], title: '마지막 부두' },
  ];
  return { ...route, rows: stops.map(stop => [stop]), row: -1, col: -1, trail: [], tentative: undefined };
}

// Coordinates follow the road, gate, and dry side of the pier in the supplied artwork.
export const escapeMap = {
  width: 1493,
  height: 640,
  stops: [[236, 320], [488, 329], [809, 323], [1091, 331], [1278, 419]],
  bends: ['M236 320 Q352 349 488 329', 'M488 329 Q691 290 809 323',
    'M809 323 C860 388 973 348 1091 331', 'M1091 331 Q1185 350 1278 419'],
};

export function escapeIsland(place: EscapeBattle) {
  const island = place === 'gate' ? makeContinentalBattlefield(4242, 'town') : makeIsland(4243, 'coast');
  if (place === 'gate') {
    island.water = undefined;
    island.massif = undefined;
    island.seabed = undefined;
    island.tiles = new Map(ring(7).map(hex => [key(hex), {
      ...hex, h: 0, ramp: -1, coast: false, tree: false, wall: false, continental: true,
      road: Math.abs(hex.r + hex.q / 2) < 1.1,
    }]));
    island.camp = island.tiles.get('0,0')!;
    island.graves = [island.tiles.get('4,-2')!];
    // the burning street: houses in blocks along both sides of the road, an alley between blocks, none by the gate or the looters' way in
    const hexDist = (a: { q: number; r: number }, b: { q: number; r: number }) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
    for (const tile of island.tiles.values()) {
      const off = Math.abs(tile.r + tile.q / 2), along = tile.q;
      if (off < 1.9 || off > 3.6) continue; // one row of houses each side, not a whole town
      if (hexDist(tile, island.camp) < 2 || hexDist(tile, island.graves[0]) < 2) continue;
      if (((along % 3) + 3) % 3 === 2) continue; // an alley between pairs
      const w = toWorld(tile), gate = toWorld(island.camp);
      const gx = gate.x - 4.5, gz = gate.z - 6.5, ahead = (w.x - gx) * Math.SQRT1_2 + (w.z - gz) * Math.SQRT1_2; // the wall's line runs through the gate, faced along +45°
      if (Math.hypot(w.x - gx, w.z - gz) < 7.5 || ahead < 4.2) continue; // the gate's ground and a lane along the city wall stay clear of houses
      if (hexDist(tile, { q: 0, r: 0 }) >= 7) continue; // the ring's rim stays walkable
      tile.wall = true;
    }
  }
  island.escape = place;
  return island;
}

export function escapeHost(place: EscapeBattle): Host {
  const waves: Host['waves'] = place === 'gate' ? [['banditThug', 'banditKnife']]
    : [['banditThug', 'banditKnife'], ['banditKnife', 'banditRaider', 'banditArcher', 'banditThug', 'banditKnife']];
  return { waves, tiers: waves.map(wave => wave.map(() => 1)) };
}

export function escapeMapHint(row: number): string {
  return [
    '대장님, 성문은 벗어났지만 부상자가 있습니다. 피난길 마을에서 병력을 보충하시지요.',
    '마을 사람들 말로는 갈림길에서 부두로 이어지는 샛길이 있답니다.',
    '부두까지 한 번은 더 싸워야 합니다. 야영지에서 상처를 돌보고 대열을 정비하시지요.',
    '약탈병이 부두로 몰려갑니다. 피난민들이 배에 오를 때까지 입구를 지켜야 합니다.',
  ][row] ?? '';
}
