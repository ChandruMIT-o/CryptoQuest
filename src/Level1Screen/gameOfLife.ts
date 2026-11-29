export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

export const LEVEL1_GRID_SIZE = 16;

export function pointKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function pointsToSet(points: readonly GridPoint[]): Set<string> {
  const s = new Set<string>();
  for (const p of points) {
    s.add(pointKey(p.x, p.y));
  }
  return s;
}
