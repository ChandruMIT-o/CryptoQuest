import {type PuzzleHandler, type VerifyResult} from "./types.js";

export interface ComplexPoint {
  readonly re: number;
  readonly im: number;
}

export interface JuliaTargetSpec {
  readonly id: "I" | "II" | "III";
  readonly index: number;
  readonly name: string;
  readonly chunk: string;
  readonly c: Readonly<ComplexPoint>;
  readonly snapZoom: number;
}

const JULIA_TARGETS: readonly JuliaTargetSpec[] = [
  {
    id: "I",
    index: 0,
    name: "DOUADY RABBIT",
    chunk: "F2F3",
    c: {re: -0.123, im: 0.745},
    snapZoom: 2.0,
  },
  {
    id: "II",
    index: 1,
    name: "SEAHORSE SPIRAL",
    chunk: "E7E5",
    c: {re: -0.745, im: 0.113},
    snapZoom: 5.5,
  },
  {
    id: "III",
    index: 2,
    name: "CANTOR DUST",
    chunk: "G2G4",
    c: {re: 0.285, im: 0.013},
    snapZoom: 8.0,
  },
];

const JULIA_EXTRACTED_MOVES = "F2F3E7E5G2G4";
const JULIA_ANSWER = "D8H4";
const ACCEPTED_CHECKMATE_ANSWERS = new Set(["D8H4", "QD8H4", "QH4", "QDH4"]);

function isExtractedMovesAttempt(input: string): boolean {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return cleaned === JULIA_EXTRACTED_MOVES;
}

function isValidJuliaAnswer(input: string): boolean {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return ACCEPTED_CHECKMATE_ANSWERS.has(cleaned);
}

const GRILLE_GRID_SIZE = 21;
const JULIA_EXTENT = 1.5;
const CELL_STEP = (2 * JULIA_EXTENT) / GRILLE_GRID_SIZE;
const SUB_OFFSET = CELL_STEP * 0.38;
const MAX_JULIA_ITER = 72;
const ESCAPE_RADIUS_SQ = 4.0;
const THUMBNAIL_SIZE = 96;

interface GrilleCellCoord {
  readonly re: number;
  readonly im: number;
  readonly r: number;
  readonly col: number;
}

function mulberry32(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computePointResonance(
  zRe: number,
  zIm: number,
  cRe: number,
  cIm: number,
): number {
  let zr = zRe;
  let zi = zIm;
  let minR2 = 1e9;

  for (let i = 1; i <= MAX_JULIA_ITER; i++) {
    const nextRe = zr * zr - zi * zi + cRe;
    const nextIm = 2 * zr * zi + cIm;
    zr = nextRe;
    zi = nextIm;
    const r2 = zr * zr + zi * zi;

    if (i <= 7 && r2 < minR2) {
      minR2 = r2;
    }

    if (r2 > ESCAPE_RADIUS_SQ) {
      const logZn = Math.log(r2) * 0.5;
      const nu = i + 1 - Math.log(logZn / Math.LN2) / Math.LN2;
      const norm = Math.max(0, Math.min(1, nu / MAX_JULIA_ITER));
      return Math.pow(norm, 1.75) * 0.96;
    }
  }

  return 0.36 + 0.64 * Math.exp(-8.0 * minR2);
}

function computeCellResonance(
  re: number,
  im: number,
  cRe: number,
  cIm: number,
): number {
  const c0 = computePointResonance(re, im, cRe, cIm);
  const c1 = computePointResonance(re + SUB_OFFSET, im, cRe, cIm);
  const c2 = computePointResonance(re - SUB_OFFSET, im, cRe, cIm);
  const c3 = computePointResonance(re, im + SUB_OFFSET, cRe, cIm);
  const c4 = computePointResonance(re, im - SUB_OFFSET, cRe, cIm);
  return (c0 * 1.4 + c1 + c2 + c3 + c4) / 5.4;
}

function pickTopIndices(
  coords: readonly GrilleCellCoord[],
  cRe: number,
  cIm: number,
): number[] {
  const total = coords.length;
  const scores = new Float32Array(total);
  let maxScore = 0;

  for (let i = 0; i < total; i++) {
    const s = computeCellResonance(coords[i].re, coords[i].im, cRe, cIm);
    scores[i] = s;
    if (scores[i] > maxScore) maxScore = scores[i];
  }

  const plateauFloor = Math.max(0.18, maxScore * 0.72);
  const ranked: Array<{idx: number; r: number; col: number; score: number}> =
    [];

  for (let i = 0; i < total; i++) {
    const {r, col} = coords[i];
    if (r === 10 && col === 10) continue;
    if (scores[i] >= plateauFloor) {
      ranked.push({idx: i, r, col, score: scores[i]});
    }
  }
  ranked.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));

  const pickedIndices: number[] = [];
  if (maxScore > 0.19) {
    const picked: Array<{idx: number; r: number; col: number}> = [];
    for (let i = 0; i < ranked.length && picked.length < 4; i++) {
      const cand = ranked[i];
      const tooClose = picked.some(
        (p) => Math.abs(p.r - cand.r) + Math.abs(p.col - cand.col) < 3,
      );
      if (!tooClose) {
        picked.push(cand);
        pickedIndices.push(cand.idx);
      }
    }
  }

  return pickedIndices;
}

function rasterizeJuliaThumbnailBase64(
  cRe: number,
  cIm: number,
  size: number,
): string {
  const pixels = Buffer.allocUnsafe(size * size);

  for (let py = 0; py < size; py++) {
    const zIm0 = JULIA_EXTENT - ((py + 0.5) / size) * (2 * JULIA_EXTENT);
    for (let px = 0; px < size; px++) {
      const zRe0 = -JULIA_EXTENT + ((px + 0.5) / size) * (2 * JULIA_EXTENT);

      let zr = zRe0;
      let zi = zIm0;
      let iter = 0;
      let minR2 = 1e9;

      while (iter < MAX_JULIA_ITER) {
        const nextRe = zr * zr - zi * zi + cRe;
        const nextIm = 2 * zr * zi + cIm;
        zr = nextRe;
        zi = nextIm;
        const r2 = zr * zr + zi * zi;
        if (iter < 7 && r2 < minR2) minR2 = r2;
        if (r2 > ESCAPE_RADIUS_SQ) break;
        iter += 1;
      }

      const screenDot = px % 3 === 1 && py % 3 === 1 ? 1.08 : 0.92;
      let lum: number;
      if (iter === MAX_JULIA_ITER) {
        const core = Math.exp(-7.0 * minR2);
        lum = 0.28 + core * 0.72;
      } else {
        const r2 = zr * zr + zi * zi;
        const nu =
          iter +
          1 -
          Math.log((Math.log(Math.max(r2, 4.0001)) * 0.5) / Math.LN2) /
            Math.LN2;
        const t = Math.max(0, Math.min(1, nu / MAX_JULIA_ITER));
        const glow = Math.pow(t, 0.74);
        lum = 0.03 + glow * 0.62 + Math.pow(t, 2.2) * 0.35;
      }

      const v = Math.max(0, Math.min(255, Math.round(lum * screenDot * 255)));
      pixels[py * size + px] = v;
    }
  }

  return pixels.toString("base64");
}

function buildJuliaAssets() {
  const total = GRILLE_GRID_SIZE * GRILLE_GRID_SIZE;
  const coords: GrilleCellCoord[] = new Array(total);
  const letters: string[] = new Array(total);

  for (let r = 0; r < GRILLE_GRID_SIZE; r++) {
    const im =
      JULIA_EXTENT - ((r + 0.5) / GRILLE_GRID_SIZE) * (2 * JULIA_EXTENT);
    for (let col = 0; col < GRILLE_GRID_SIZE; col++) {
      const re =
        -JULIA_EXTENT + ((col + 0.5) / GRILLE_GRID_SIZE) * (2 * JULIA_EXTENT);
      coords[r * GRILLE_GRID_SIZE + col] = {re, im, r, col};
    }
  }

  const weightedAlphanumeric =
    "ABCDEFGHABCDEFGHABCDEF012345678901234567892345678IJKLMNOPQRSTUVWXYZ";
  const rng = mulberry32(9021099);
  for (let i = 0; i < total; i++) {
    letters[i] =
      weightedAlphanumeric[Math.floor(rng() * weightedAlphanumeric.length)];
  }

  const usedCellIndices = new Set<number>();
  for (const target of JULIA_TARGETS) {
    const pickedIndices = pickTopIndices(coords, target.c.re, target.c.im);
    const chosen = pickedIndices
      .filter((idx) => !usedCellIndices.has(idx))
      .map((idx) => ({
        idx,
        r: coords[idx].r,
        col: coords[idx].col,
      }));
    chosen.sort((a, b) => (a.r !== b.r ? a.r - b.r : a.col - b.col));

    chosen.forEach((cell, k) => {
      letters[cell.idx] = target.chunk[k];
      usedCellIndices.add(cell.idx);
    });
  }

  const targetThumbnails = JULIA_TARGETS.map((t) => ({
    id: t.id,
    index: t.index,
    name: t.name,
    size: THUMBNAIL_SIZE,
    pixelsBase64: rasterizeJuliaThumbnailBase64(t.c.re, t.c.im, THUMBNAIL_SIZE),
  }));

  return {
    letters,
    targetThumbnails,
  };
}

const CACHED_JULIA_ASSETS = buildJuliaAssets();

export const juliaPuzzle: PuzzleHandler = {
  level: 9,
  getPublicData() {
    return CACHED_JULIA_ASSETS;
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const answer =
      typeof payload === "object" &&
      payload !== null &&
      "answer" in payload &&
      typeof (payload as {answer: unknown}).answer === "string"
        ? (payload as {answer: string}).answer
        : "";

    if (isExtractedMovesAttempt(answer)) {
      return {
        solved: false,
        code: "INCOMPLETE_PLY",
        errorLabel: "SEQUENCE UNFINISHED — CONCLUDE IT",
      };
    }

    if (isValidJuliaAnswer(answer)) {
      return {
        solved: true,
        passkey: JULIA_ANSWER,
        postSolveData: {
          targets: JULIA_TARGETS,
          extractedMoves: "F2F3 · E7E5 · G2G4",
        },
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID MOVE",
    };
  },
  getDevData() {
    return {
      passkey: JULIA_ANSWER,
      targets: JULIA_TARGETS,
      extractedMoves: "F2F3 · E7E5 · G2G4",
    };
  },
};
