export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

export const LEVEL1_GRID_SIZE = 16;

/**
 * Initial t = 0 seed points on the 16x16 grid (0-indexed: x in 0..15, y in 0..15).
 * Under Conway's Game of Life (B3/S23), this 10-cell seed evolves for 21 generations
 * strictly inside [2..13] x [2..13] (identical on bounded and infinite grids)
 * before settling into a static 10-cell still life (t = infinity).
 */
export const INITIAL_SEED_POINTS: readonly GridPoint[] = [
  { x: 8, y: 5 },
  { x: 9, y: 5 },
  { x: 7, y: 6 },
  { x: 8, y: 6 },
  { x: 9, y: 6 },
  { x: 6, y: 7 },
  { x: 7, y: 7 },
  { x: 9, y: 7 },
  { x: 9, y: 8 },
  { x: 7, y: 9 },
];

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

/** Advances one generation of Conway's Game of Life (B3/S23). */
export function stepGameOfLife(liveCells: ReadonlySet<string>, size = LEVEL1_GRID_SIZE): Set<string> {
  const neighborCounts = new Map<string, number>();

  for (const key of liveCells) {
    const [cx, cy] = key.split(',').map(Number);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
        const nKey = pointKey(nx, ny);
        neighborCounts.set(nKey, (neighborCounts.get(nKey) ?? 0) + 1);
      }
    }
  }

  const next = new Set<string>();
  for (const [cellKey, count] of neighborCounts.entries()) {
    if (count === 3 || (count === 2 && liveCells.has(cellKey))) {
      next.add(cellKey);
    }
  }
  return next;
}

export function areCellSetsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

/** Computes the static equilibrium (t = infinity) still life from the initial seed. */
export function computeEquilibrium(seed: readonly GridPoint[]): {
  cells: Set<string>;
  generations: number;
} {
  let current = pointsToSet(seed);
  let generations = 0;
  const maxSteps = 256;

  while (generations < maxSteps) {
    const next = stepGameOfLife(current);
    if (areCellSetsEqual(current, next)) {
      break;
    }
    current = next;
    generations += 1;
  }

  return { cells: current, generations };
}

export const TARGET_EQUILIBRIUM = computeEquilibrium(INITIAL_SEED_POINTS);
export const INITIAL_SEED_SET: ReadonlySet<string> = pointsToSet(INITIAL_SEED_POINTS);
