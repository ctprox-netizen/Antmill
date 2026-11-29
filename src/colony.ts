import { DATA, type Mode, type RoomKind, type UnitKind } from './data.ts';

export type Stock = { food: number; mineral: number };

export const popCap = (built: RoomKind[]) =>
  DATA.start.cap + built.reduce((s, r) => s + DATA.rooms[r].cap, 0);

export const canAfford = (s: Stock, r: RoomKind) => s.food >= DATA.rooms[r].food && s.mineral >= DATA.rooms[r].mineral;

/** What the queen lays next, or null if she can't. */
export function nextUnit(s: Stock, workers: number, soldiers: number, built: RoomKind[], mode: Mode): UnitKind | null {
  if (workers + soldiers >= popCap(built)) return null;
  const soldiersAllowed = built.includes(DATA.units.soldier.requires);
  const kind: UnitKind =
    soldiersAllowed && soldiers < (workers + soldiers + 1) * DATA.soldierShare[mode] ? 'soldier' : 'worker';
  return s.food >= DATA.units[kind].food ? kind : null;
}
