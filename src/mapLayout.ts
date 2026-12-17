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
