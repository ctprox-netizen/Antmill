// The chart is fitted to its full geometry, including badges and glow at the edges.
export interface MapNodeBounds { x: number; y: number; extent: number }
export function wholeMapViewBox(width: number, height: number, nodes: readonly MapNodeBounds[]): string {
  const pad = 5;
  const minX = Math.min(0, ...nodes.map((n) => n.x - n.extent - pad));
  const minY = Math.min(0, ...nodes.map((n) => n.y - n.extent - pad));
  const maxX = Math.max(width, ...nodes.map((n) => n.x + n.extent + pad));
  const maxY = Math.max(height, ...nodes.map((n) => n.y + n.extent + pad));
  return [minX, minY, maxX - minX, maxY - minY].join(' ');
}

// Keep the travelled path and every future path connected to the army in colour.
// This is structural reachability, not the immediate movement permission (e.g. an uncleared fight).
export function visibleRoutePaths(route: { rows: readonly (readonly { next: readonly number[] }[])[]; row: number; col: number; trail: readonly number[] }) {
  const nodes = route.rows.map(() => new Set<number>());
  const start = Math.max(0, route.row);
  for (let ri = 0; ri < route.row; ri++) {
    const col = route.trail[ri];
    if (route.rows[ri]?.[col]) nodes[ri].add(col);
  }
  if (route.row < 0) route.rows[0]?.forEach((_, i) => nodes[0].add(i));
  else if (route.rows[start]?.[route.col]) nodes[start].add(route.col);
  for (let ri = start; ri < route.rows.length - 1; ri++) {
    for (const i of nodes[ri]) for (const j of route.rows[ri][i].next)
      if (route.rows[ri + 1][j]) nodes[ri + 1].add(j);
  }
  const edge = (ri: number, i: number, j: number) => !!nodes[ri]?.has(i) && !!nodes[ri + 1]?.has(j) && !!route.rows[ri]?.[i]?.next.includes(j);
  return { nodes, edge };
}
