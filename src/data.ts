// All balance numbers live here so playtests only touch this file.
export const DATA = {
  start: { food: 20, mineral: 0, workers: 4, cap: 6 },
  layEvery: 6, // seconds between eggs
  yield: { food: 5, mineral: 3 }, // per tile dug
  units: {
    worker: { food: 5 },
    soldier: { food: 8, requires: 'barracks' },
  },
  rooms: {
    nursery: { name: '육아방', food: 10, mineral: 0, buildTime: 6, cap: 4 },
    barracks: { name: '병영', food: 15, mineral: 5, buildTime: 8, cap: 0 },
  },
  soldierShare: { expand: 0.25, defend: 0.5, attack: 0.5 },
} as const;

export type Mode = keyof typeof DATA.soldierShare;
export type RoomKind = keyof typeof DATA.rooms;
export type UnitKind = keyof typeof DATA.units;
