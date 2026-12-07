// The route map between islands: pick one of the linked places in the next row. Pure.
import { FIELD_LIST, ROUTE, type Field, type Origin } from './data.ts';
import { rng } from './hex.ts';

export type PlaceType = 'battle' | 'village' | 'boss';
export interface Place { type: PlaceType; origin: Origin | null; field: Field | null; stock: number; next: number[] }
export interface Route { chapter: number; rows: Place[][]; row: number; col: number } // row -1: not started

const ORIGIN_LIST: Origin[] = ['coast', 'mountain', 'forest'];

export function makeRoute(seed: number, chapter: number): Route {
  const rand = rng(seed * 7919 + chapter);
  const rows: Place[][] = [];
  for (let r = 0; r < ROUTE.rows; r++) {
    const boss = ROUTE.bossRows.includes(r);
    const n = boss ? 1 : ROUTE.width[0] + Math.floor(rand() * (ROUTE.width[1] - ROUTE.width[0] + 1));
    rows.push([...Array(n)].map((): Place => {
      const village = !boss && r > 0 && rand() < ROUTE.villageShare;
      return {
        type: boss ? 'boss' : village ? 'village' : 'battle',
        origin: village ? ORIGIN_LIST[Math.floor(rand() * 3)] : null,
        // the very first battle is always the familiar coast; after that any field
        field: village ? null : r === 0 ? 'coast' : FIELD_LIST[Math.floor(rand() * FIELD_LIST.length)],
        stock: village ? ROUTE.villageStock : 0,
        next: [],
      };
    }));
  }
  // Link each place to the places across from it in the next row, then make sure nobody is left unreachable.
  for (let r = 0; r < rows.length - 1; r++) {
    const a = rows[r], b = rows[r + 1];
    const across = (i: number) => (a.length === 1 ? 0 : (i * (b.length - 1)) / (a.length - 1));
    a.forEach((p, i) => {
      const x = across(i);
      p.next = [...new Set([Math.floor(x), Math.ceil(x)])];
      if (b.length > a.length && rand() < 0.5) p.next.push(Math.min(b.length - 1, Math.ceil(x) + 1));
      p.next = [...new Set(p.next)].sort();
    });
    b.forEach((_, j) => {
      if (a.some((p) => p.next.includes(j))) return;
      const nearest = a.reduce((best, _, i) => (Math.abs(across(i) - j) < Math.abs(across(best) - j) ? i : best), 0);
      a[nearest].next.push(j);
      a[nearest].next.sort();
    });
  }
  return { chapter, rows, row: -1, col: 0 };
}

/** Which places in the next row can be chosen now. */
export const choices = (route: Route): number[] =>
  route.row < 0 ? route.rows[0].map((_, i) => i) : route.row >= route.rows.length - 1 ? [] : route.rows[route.row][route.col].next;

export function go(route: Route, col: number): Place {
  if (!choices(route).includes(col)) throw new Error(`cannot go to ${col}`);
  route.row++;
  route.col = col;
  return route.rows[route.row][col];
}

export const finished = (route: Route) => route.row === route.rows.length - 1;
