// All balance numbers live here so playtests only touch this file.
export const DATA = {
  start: { food: 20, mineral: 0, workers: 4, cap: 6 },
  layEvery: 6, // seconds between eggs
  yield: { food: 5, mineral: 3 }, // per tile dug
  killFood: 4, // food for each enemy killed
  sight: 6, // soldiers chase enemies this close (tiles)
  vision: { full: 2, terrain: 5 }, // each ant sees units and resources this far, terrain shape farther
  guard: 6, // an enemy this close to the queen pulls in soldiers and nearby workers
  autoDig: 12, // idle workers dig toward known resources this close to the queen
  exploreFronts: 2, // with nothing known, up to this many exploring tunnels at once
  // auto mode: when to dig out and build rooms by itself
  auto: { thinkEvery: 3, maxNurseries: 4, roomRadius: 7 },
  units: {
    queen: { food: 0, hp: 120, atk: 3 },
    worker: { food: 5, hp: 10, atk: 1 },
    soldier: { food: 8, hp: 30, atk: 5, requires: 'barracks' },
    beetle: { food: 0, hp: 24, atk: 4 },
  },
  rooms: {
    nursery: { name: '육아방', food: 10, mineral: 0, buildTime: 6, cap: 4 },
    barracks: { name: '병영', food: 15, mineral: 5, buildTime: 8, cap: 0 },
  },
  soldierShare: { expand: 0.25, defend: 0.5, attack: 0.5 },
  nests: { count: 7, beetles: 2, aggro: 3 },
  // income: free food per second; grace: seconds before it starts digging toward the player
  rival: { food: 20, workers: 3, layEvery: 9, attackAt: 4, thinkEvery: 3, income: 0.3, grace: 300 },
} as const;

export type Mode = keyof typeof DATA.soldierShare;
export type RoomKind = keyof typeof DATA.rooms;
export type UnitKind = keyof typeof DATA.units;
export type Brood = 'worker' | 'soldier';
