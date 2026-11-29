/**
 * Level 09 — The Julia Grille: Optical Fractal Cipher Engine.
 *
 * Pure z_{n+1} = z_n^2 + c complex dynamics driving a 21x21 (441-glyph) alphanumeric
 * optical grille (A-Z + 0-9). Steering parameter c onto the three target Julia
 * silhouettes illuminates 4 resonant glyphs per stage in reading order:
 *   I:   c = -0.123 + 0.745i (Douady Rabbit)   -> 'F2F3' (looks like hex...)
 *   II:  c = -0.745 + 0.113i (Seahorse Spiral) -> 'E7E5' (still looks like hex...)
 *   III: c =  0.285 + 0.013i (Cantor Dust)     -> 'G2G4' ('G' breaks hex -> UCI chess!)
 *
 * Playing 1. f2f3 e7e5 2. g2g4 leaves one immediate forced checkmate: D8H4 (Qh4#).
 */

export interface ComplexPoint {
  re: number;
  im: number;
}

export interface JuliaTargetSpec {
  readonly id: 'I' | 'II' | 'III';
  readonly index: number;
  readonly name: string;
  readonly chunk: string;
  readonly c: Readonly<ComplexPoint>;
  readonly snapZoom: number;
}

export const JULIA_TARGETS: readonly JuliaTargetSpec[] = [
  {
    id: 'I',
    index: 0,
    name: 'DOUADY RABBIT',
    chunk: 'F2F3',
    c: { re: -0.123, im: 0.745 },
    snapZoom: 2.0,
  },
  {
    id: 'II',
    index: 1,
    name: 'SEAHORSE SPIRAL',
    chunk: 'E7E5',
    c: { re: -0.745, im: 0.113 },
    snapZoom: 5.5,
  },
  {
    id: 'III',
    index: 2,
    name: 'CANTOR DUST',
    chunk: 'G2G4',
    c: { re: 0.285, im: 0.013 },
    snapZoom: 8.0,
  },
];

export const JULIA_EXTRACTED_MOVES = 'F2F3E7E5G2G4';
export const JULIA_ANSWER = 'D8H4';

const ACCEPTED_CHECKMATE_ANSWERS = new Set([
  'D8H4',
  'QD8H4',
  'QH4',
  'QDH4',
]);

export function isExtractedMovesAttempt(input: string): boolean {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned === JULIA_EXTRACTED_MOVERS_KEY;
}

const JULIA_EXTRACTED_MOVERS_KEY = 'F2F3E7E5G2G4';

export function isValidJuliaAnswer(input: string): boolean {
  // Strip spaces, hyphens, arrows, 'x' captures, '+' check, '#' mate symbols
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return ACCEPTED_CHECKMATE_ANSWERS.has(cleaned);
}

export const DEFAULT_PLANE_BOUNDS = {
  reMin: -2.2,
  reMax: 1.0,
  imMin: -1.4,
  imMax: 1.4,
  centerRe: -0.6,
  centerIm: 0.0,
} as const;

export const GRILLE_GRID_SIZE = 21;
export const JULIA_EXTENT = 1.5;
const CELL_STEP = (2 * JULIA_EXTENT) / GRILLE_GRID_SIZE;
const SUB_OFFSET = CELL_STEP * 0.38;
export const MAX_JULIA_ITER = 72;
export const MAX_ORBIT_ITER = 160;
export const ESCAPE_RADIUS = 2.0;
const ESCAPE_RADIUS_SQ = 4.0;

/** Forgiving resonance capture envelope radii in the complex c-plane */
const RESONANCE_LOCK_RADIUS = 0.042;
const RESONANCE_OUTER_RADIUS = 0.095;

export interface GrilleCellCoord {
  readonly re: number;
  readonly im: number;
  readonly r: number;
  readonly col: number;
}

export interface BakedCipherGrille {
  readonly letters: readonly string[];
  readonly coords: readonly GrilleCellCoord[];
  readonly targetCellIndices: ReadonlyArray<readonly number[]>;
}

export interface OrbitAnalysis {
  readonly escaped: boolean;
  readonly escapeIter: number;
  readonly period: number;
  readonly points: readonly ComplexPoint[];
}

export interface TrailSample {
  readonly re: number;
  readonly im: number;
  readonly stable: boolean;
  readonly normEscape: number;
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

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computePointResonance(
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

/** 5-point sub-sampled cell resonance to eliminate 1px boundary flicker */
export function computeCellResonance(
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

function computeResonanceScores(
  coords: readonly GrilleCellCoord[],
  cRe: number,
  cIm: number,
): {
  scores: Float32Array;
  pickedIndices: number[];
  peakBoost: Float32Array;
} {
  const total = coords.length;
  const scores = new Float32Array(total);
  let maxScore = 0;

  for (let i = 0; i < total; i++) {
    const s = computeCellResonance(coords[i].re, coords[i].im, cRe, cIm);
    scores[i] = s;
    if (scores[i] > maxScore) maxScore = scores[i];
  }

  const plateauFloor = Math.max(0.18, maxScore * 0.72);
  const ranked: Array<{ idx: number; r: number; col: number; score: number }> =
    [];

  for (let i = 0; i < total; i++) {
    const { r, col } = coords[i];
    if (r === 10 && col === 10) continue;
    if (scores[i] >= plateauFloor) {
      ranked.push({ idx: i, r, col, score: scores[i] });
    }
  }
  // Deterministic tie-breaker by index when symmetric z / -z cells match in Float32
  ranked.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));

  const peakBoost = new Float32Array(total);
  const pickedIndices: number[] = [];

  if (maxScore > 0.19) {
    const picked: Array<{ idx: number; r: number; col: number }> = [];
    for (let i = 0; i < ranked.length && picked.length < 4; i++) {
      const cand = ranked[i];
      const tooClose = picked.some(
        (p) => Math.abs(p.r - cand.r) + Math.abs(p.col - cand.col) < 3,
      );
      if (!tooClose) {
        picked.push(cand);
        pickedIndices.push(cand.idx);
        const rel = cand.score / Math.max(0.001, maxScore);
        peakBoost[cand.idx] = smoothstep(0.72, 0.84, rel);
      }
    }
  }

  return { scores, pickedIndices, peakBoost };
}

let cachedGrille: BakedCipherGrille | null = null;

/** Deterministically bakes the 21x21 cipher letter matrix on first access */
export function getBakedCipherGrille(): BakedCipherGrille {
  if (cachedGrille) return cachedGrille;

  const total = GRILLE_GRID_SIZE * GRILLE_GRID_SIZE;
  const coords: GrilleCellCoord[] = new Array(total);
  const letters: string[] = new Array(total);

  for (let r = 0; r < GRILLE_GRID_SIZE; r++) {
    const im =
      JULIA_EXTENT - ((r + 0.5) / GRILLE_GRID_SIZE) * (2 * JULIA_EXTENT);
    for (let col = 0; col < GRILLE_GRID_SIZE; col++) {
      const re =
        -JULIA_EXTENT + ((col + 0.5) / GRILLE_GRID_SIZE) * (2 * JULIA_EXTENT);
      coords[r * GRILLE_GRID_SIZE + col] = { re, im, r, col };
    }
  }

  // Mix uppercase letters (A-Z) and digits (0-9) so the grille resembles a hex/coordinate matrix
  const weightedAlphanumeric =
    'ABCDEFGHABCDEFGHABCDEF012345678901234567892345678IJKLMNOPQRSTUVWXYZ';
  const rng = mulberry32(9021099);
  for (let i = 0; i < total; i++) {
    letters[i] =
      weightedAlphanumeric[Math.floor(rng() * weightedAlphanumeric.length)];
  }

  const usedCellIndices = new Set<number>();
  const targetCellIndices: number[][] = [];

  for (const target of JULIA_TARGETS) {
    // Use the exact same Float32 peak selector used during live rendering
    const { pickedIndices } = computeResonanceScores(
      coords,
      target.c.re,
      target.c.im,
    );

    const chosen = pickedIndices
      .filter((idx) => !usedCellIndices.has(idx))
      .map((idx) => ({
        idx,
        r: coords[idx].r,
        col: coords[idx].col,
      }));

    // Sort in natural reading order: top-to-bottom, left-to-right
    chosen.sort((a, b) => (a.r !== b.r ? a.r - b.r : a.col - b.col));

    const stageIndices: number[] = [];
    chosen.forEach((cell, k) => {
      letters[cell.idx] = target.chunk[k];
      usedCellIndices.add(cell.idx);
      stageIndices.push(cell.idx);
    });
    targetCellIndices.push(stageIndices);
  }

  cachedGrille = { letters, coords, targetCellIndices };
  return cachedGrille;
}

/**
 * Computes cell brightness & peak plateau weights for a given parameter c.
 * Includes a smooth magnetic resonance capture envelope around each target silhouette
 * so slight hand movements inside the silhouette's basin keep the 4 letters steadily locked!
 */
export function evaluateGrilleIllumination(
  cRe: number,
  cIm: number,
): {
  scores: Float32Array;
  peakBoost: Float32Array;
} {
  const { coords, targetCellIndices } = getBakedCipherGrille();
  const { scores, peakBoost } = computeResonanceScores(coords, cRe, cIm);

  // Check proximity to the closest target resonance basin
  let bestTargetIdx = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let t = 0; t < JULIA_TARGETS.length; t++) {
    const tc = JULIA_TARGETS[t].c;
    const d = Math.hypot(cRe - tc.re, cIm - tc.im);
    if (d < bestDist) {
      bestDist = d;
      bestTargetIdx = t;
    }
  }

  // Far from resonance, cap exploratory peaks gently (0.58) so true lock feels unmistakable
  if (bestDist >= RESONANCE_OUTER_RADIUS || bestTargetIdx < 0) {
    for (let i = 0; i < peakBoost.length; i++) {
      peakBoost[i] *= 0.58;
    }
    return { scores, peakBoost };
  }

  // Inside [RESONANCE_LOCK_RADIUS .. RESONANCE_OUTER_RADIUS], smoothly lock onto the 4 target cells
  const captureWeight =
    1.0 - smoothstep(RESONANCE_LOCK_RADIUS, RESONANCE_OUTER_RADIUS, bestDist);

  const lockedSet = new Set<number>(targetCellIndices[bestTargetIdx]);
  for (let i = 0; i < peakBoost.length; i++) {
    if (lockedSet.has(i)) {
      peakBoost[i] = peakBoost[i] * 0.58 * (1 - captureWeight) + 1.0 * captureWeight;
    } else {
      peakBoost[i] = peakBoost[i] * 0.58 * (1 - captureWeight);
    }
  }

  return { scores, peakBoost };
}

/**
 * Renders a monochrome chiaroscuro Julia Set into a 2D canvas context.
 * High-contrast mode is used for target thumbnails; subdued mode backs the live letter grille.
 */
export function renderMonochromeJulia(
  ctx: CanvasRenderingContext2D,
  res: number,
  cRe: number,
  cIm: number,
  highContrast: boolean,
  reuseImgData?: ImageData,
): void {
  const imgData = reuseImgData ?? ctx.createImageData(res, res);
  const data = imgData.data;

  for (let py = 0; py < res; py++) {
    const zIm0 = JULIA_EXTENT - ((py + 0.5) / res) * (2 * JULIA_EXTENT);
    for (let px = 0; px < res; px++) {
      const zRe0 = -JULIA_EXTENT + ((px + 0.5) / res) * (2 * JULIA_EXTENT);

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

      const off = (py * res + px) * 4;
      // Subtle 3px halftone screen modulation so the fractal feels printed in halftone ink
      const screenDot =
        ((px % 3 === 1 && py % 3 === 1) ? 1.08 : 0.92);

      let lum: number;
      if (iter === MAX_JULIA_ITER) {
        const core = Math.exp(-7.0 * minR2);
        lum = highContrast ? 0.28 + core * 0.72 : 0.12 + core * 0.34;
      } else {
        const r2 = zr * zr + zi * zi;
        const nu =
          iter +
          1 -
          Math.log((Math.log(Math.max(r2, 4.0001)) * 0.5) / Math.LN2) /
            Math.LN2;
        const t = Math.max(0, Math.min(1, nu / MAX_JULIA_ITER));
        const glow = Math.pow(t, 0.74);
        lum = highContrast
          ? 0.03 + glow * 0.62 + Math.pow(t, 2.2) * 0.35
          : 0.03 + glow * 0.3 + Math.pow(t, 2.2) * 0.22;
      }

      const v = Math.max(0, Math.min(255, Math.round(lum * screenDot * 255)));
      data[off] = v;
      data[off + 1] = v;
      data[off + 2] = v;
      data[off + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/** Computes live critical orbit z_0 = 0 and detects attracting cycle period */
export function computeOrbitAnalysis(cRe: number, cIm: number): OrbitAnalysis {
  const points: ComplexPoint[] = [{ re: 0, im: 0 }];
  let zr = 0;
  let zi = 0;
  let escaped = false;
  let escapeIter = 0;

  const tailRe: number[] = [];
  const tailIm: number[] = [];

  for (let i = 1; i <= MAX_ORBIT_ITER; i++) {
    const nextRe = zr * zr - zi * zi + cRe;
    const nextIm = 2 * zr * zi + cIm;
    zr = nextRe;
    zi = nextIm;

    if (i <= 84) points.push({ re: zr, im: zi });
    if (i > MAX_ORBIT_ITER - 32) {
      tailRe.push(zr);
      tailIm.push(zi);
    }

    if (zr * zr + zi * zi > ESCAPE_RADIUS_SQ) {
      escaped = true;
      escapeIter = i;
      points.push({
        re: zr * zr - zi * zi + cRe,
        im: 2 * zr * zi + cIm,
      });
      break;
    }
  }

  let period = 0;
  if (!escaped && tailRe.length >= 16) {
    const lastIdx = tailRe.length - 1;
    const lastRe = tailRe[lastIdx];
    const lastIm = tailIm[lastIdx];
    for (let p = 1; p <= 14; p++) {
      const dr = lastRe - tailRe[lastIdx - p];
      const di = lastIm - tailIm[lastIdx - p];
      if (dr * dr + di * di < 1e-4) {
        period = p;
        break;
      }
    }
  }

  return { escaped, escapeIter, period, points };
}

export function evaluateMandelbrotPoint(re: number, im: number): TrailSample {
  let zr = 0;
  let zi = 0;
  let iter = 0;
  const maxTest = 64;
  while (zr * zr + zi * zi <= ESCAPE_RADIUS_SQ && iter < maxTest) {
    const nr = zr * zr - zi * zi + re;
    zi = 2 * zr * zi + im;
    zr = nr;
    iter += 1;
  }
  return {
    re,
    im,
    stable: iter === maxTest,
    normEscape: iter / maxTest,
  };
}
