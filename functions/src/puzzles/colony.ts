import {type PuzzleHandler, type VerifyResult} from "./types.js";

export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

const LEVEL1_GRID_SIZE = 16;
const PASSKEY = "EQUILIBRIUM";

const INITIAL_SEED_POINTS: readonly GridPoint[] = [
  {x: 8, y: 5},
  {x: 9, y: 5},
  {x: 7, y: 6},
  {x: 8, y: 6},
  {x: 9, y: 6},
  {x: 6, y: 7},
  {x: 7, y: 7},
  {x: 9, y: 7},
  {x: 9, y: 8},
  {x: 7, y: 9},
];

function pointKey(x: number, y: number): string {
  return `${x},${y}`;
}

function pointsToSet(points: readonly GridPoint[]): Set<string> {
  const s = new Set<string>();
  for (const p of points) {
    s.add(pointKey(p.x, p.y));
  }
  return s;
}

function stepGameOfLife(
  liveCells: ReadonlySet<string>,
  size = LEVEL1_GRID_SIZE,
): Set<string> {
  const neighborCounts = new Map<string, number>();

  for (const key of liveCells) {
    const [cx, cy] = key.split(",").map(Number);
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

function areCellSetsEqual(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

function computeEquilibrium(seed: readonly GridPoint[]): {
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

  return {cells: current, generations};
}

const TARGET_EQUILIBRIUM = computeEquilibrium(INITIAL_SEED_POINTS);
const TARGET_CELLS_SORTED = Array.from(TARGET_EQUILIBRIUM.cells).sort();

function parseSubmittedCells(payload: unknown): Set<string> | null {
  if (typeof payload !== "object" || payload === null || !("cells" in payload)) {
    return null;
  }
  const raw = (payload as {cells: unknown}).cells;
  if (!Array.isArray(raw)) return null;

  const set = new Set<string>();
  for (const item of raw) {
    if (typeof item === "string") {
      const m = /^(\d{1,2}),(\d{1,2})$/.exec(item.trim());
      if (!m) return null;
      const x = Number(m[1]);
      const y = Number(m[2]);
      if (x < 0 || x >= LEVEL1_GRID_SIZE || y < 0 || y >= LEVEL1_GRID_SIZE) {
        return null;
      }
      set.add(pointKey(x, y));
    } else if (
      Array.isArray(item) &&
      item.length === 2 &&
      typeof item[0] === "number" &&
      typeof item[1] === "number"
    ) {
      const x = Math.floor(item[0]);
      const y = Math.floor(item[1]);
      if (x < 0 || x >= LEVEL1_GRID_SIZE || y < 0 || y >= LEVEL1_GRID_SIZE) {
        return null;
      }
      set.add(pointKey(x, y));
    } else if (
      typeof item === "object" &&
      item !== null &&
      "x" in item &&
      "y" in item &&
      typeof (item as {x: unknown}).x === "number" &&
      typeof (item as {y: unknown}).y === "number"
    ) {
      const x = Math.floor((item as {x: number}).x);
      const y = Math.floor((item as {y: number}).y);
      if (x < 0 || x >= LEVEL1_GRID_SIZE || y < 0 || y >= LEVEL1_GRID_SIZE) {
        return null;
      }
      set.add(pointKey(x, y));
    } else {
      return null;
    }
  }
  return set;
}

export const colonyPuzzle: PuzzleHandler = {
  level: 2,
  getPublicData() {
    return {
      gridSize: LEVEL1_GRID_SIZE,
      initialSeedPoints: INITIAL_SEED_POINTS,
    };
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const submitted = parseSubmittedCells(payload);
    if (submitted && areCellSetsEqual(submitted, TARGET_EQUILIBRIUM.cells)) {
      return {
        solved: true,
        passkey: PASSKEY,
        postSolveData: {
          generations: TARGET_EQUILIBRIUM.generations,
          targetCells: TARGET_CELLS_SORTED,
        },
      };
    }

    return {
      solved: false,
      errorLabel: "UNSTABLE COLONY",
    };
  },
  getDevData() {
    return {
      passkey: PASSKEY,
      generations: TARGET_EQUILIBRIUM.generations,
      targetCells: TARGET_CELLS_SORTED,
    };
  },
};
