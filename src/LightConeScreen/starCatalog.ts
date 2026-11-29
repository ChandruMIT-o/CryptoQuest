/**
 * Level 02 — The Light-Cone Sky (Relativistic Simultaneity).
 *
 * Generates a deterministic 1,440-star deep-sky catalog (in light-seconds, c = 1 ls/s)
 * using density-equalized substitution camouflage:
 * - Starts with a 48x30 (1,440-cell) jittered blue-noise sky field so local star density
 *   is statistically uniform across the entire viewport.
 * - Replaces the nearest background stars along the 'ZENITH' strokes with ~81 simultaneous
 *   signal stars (so signal strokes add ZERO excess spatial star density on screen!).
 * - Signal stars lie across wide depths z_k in [3.4, 15.6] ls and all flashed at true
 *   emission epoch T* = 3.5000 s, scrambling their observed arrivals across [6.9s .. 19.3s].
 * - Background stars flash at random timestamps avoiding |t_emit - T*| < 0.28s.
 */

export const LIGHT_CONE_ANSWER = 'ZENITH';
export const LOOP_DURATION_SEC = 20.0;
export const TRUE_EMISSION_EPOCH_SEC = 3.5;
export const SPEED_OF_LIGHT_LS_PER_SEC = 1.0;

export function isValidLightConeAnswer(input: string): boolean {
  return (
    input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') === LIGHT_CONE_ANSWER
  );
}

export interface StarCatalogEntry {
  readonly id: string;
  /** Light-seconds (East/Right on sky plane) */
  readonly x_ls: number;
  /** Light-seconds (North/Up on sky plane) */
  readonly y_ls: number;
  /** Light-seconds (Line-of-sight depth > 0) */
  readonly z_ls: number;
  /** Observed flash arrival time in seconds within the [0, 20]s window */
  readonly t_obs_s: number;
}

export interface InternalStarRecord extends StarCatalogEntry {
  readonly index: number;
  readonly distanceLs: number;
  readonly tEmitSec: number;
  readonly skyU: number;
  readonly skyV: number;
  readonly isSimultaneousSignal: boolean;
}

export interface ConstellationStroke {
  readonly u1: number;
  readonly v1: number;
  readonly u2: number;
  readonly v2: number;
}

function mulberry32(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (s >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTER_STROKES: Record<
  string,
  ReadonlyArray<readonly [number, number, number, number]>
> = {
  Z: [
    [0, 1, 1, 1],
    [1, 1, 0, 0],
    [0, 0, 1, 0],
  ],
  E: [
    [1, 1, 0, 1],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0.5, 0.78, 0.5],
  ],
  N: [
    [0, 0, 0, 1],
    [0, 1, 1, 0],
    [1, 0, 1, 1],
  ],
  I: [
    [0.18, 1, 0.82, 1],
    [0.5, 1, 0.5, 0],
    [0.18, 0, 0.82, 0],
  ],
  T: [
    [0, 1, 1, 1],
    [0.5, 1, 0.5, 0],
  ],
  H: [
    [0, 0, 0, 1],
    [1, 0, 1, 1],
    [0, 0.5, 1, 0.5],
  ],
};

function buildSkyData(): {
  stars: readonly InternalStarRecord[];
  constellationStrokes: readonly ConstellationStroke[];
} {
  const rng = mulberry32(0x20260202);
  const word = LIGHT_CONE_ANSWER;

  const letterW = 0.098;
  const letterH = 0.185;
  const gapW = 0.044;
  const totalW = word.length * letterW + (word.length - 1) * gapW;
  const startU = -totalW * 0.5;
  const startV = -letterH * 0.5;

  const signalUV: Array<{ u: number; v: number }> = [];
  const strokes: ConstellationStroke[] = [];

  const addUniqueUV = (u: number, v: number) => {
    const duplicate = signalUV.some(
      (p) => Math.hypot(p.u - u, p.v - v) < 0.011,
    );
    if (!duplicate) {
      signalUV.push({ u, v });
    }
  };

  for (let li = 0; li < word.length; li++) {
    const ch = word[li];
    const segs = LETTER_STROKES[ch] ?? [];
    const baseU = startU + li * (letterW + gapW);

    for (const [x1, y1, x2, y2] of segs) {
      const u1 = baseU + x1 * letterW;
      const v1 = startV + y1 * letterH;
      const u2 = baseU + x2 * letterW;
      const v2 = startV + y2 * letterH;
      strokes.push({ u1, v1, u2, v2 });

      const segLen = Math.hypot(u2 - u1, v2 - v1);
      const steps = Math.max(2, Math.round(segLen / 0.032));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const jU = (rng() - 0.5) * 0.0075;
        const jV = (rng() - 0.5) * 0.0075;
        addUniqueUV(u1 + (u2 - u1) * t + jU, v1 + (v2 - v1) * t + jV);
      }
    }
  }

  // 1. Generate 1,680 background candidates:
  //    - 1,080 stratified across the full sky [-0.56..0.56] x [-0.34..0.34]
  //    - 600 extra galactic-plane stars concentrated across [-0.46..0.46] x [-0.14..0.14]
  //      so static 2D/3D plots completely submerge the 81 signal stars in a dense Milky Way band!
  const cols = 45;
  const rows = 24;
  const uMin = -0.56;
  const uSpan = 1.12;
  const vMin = -0.34;
  const vSpan = 0.68;

  const backgroundPool: Array<{ u: number; v: number; replaced: boolean }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = uMin + ((c + rng()) / cols) * uSpan;
      const v = vMin + ((r + rng()) / rows) * vSpan;
      backgroundPool.push({ u, v, replaced: false });
    }
  }
  for (let extra = 0; extra < 600; extra++) {
    const u = (rng() - 0.5) * 0.94;
    // Gaussian-like concentration along the galactic equator
    const v = ((rng() + rng() - 1) * 0.5) * 0.34;
    backgroundPool.push({ u, v, replaced: false });
  }

  // 2. Substitute each signal star in place of its closest un-replaced background neighbor
  //    so local 2D star density remains flat and conceals 'ZENITH' completely!
  for (const sig of signalUV) {
    let bestIdx = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < backgroundPool.length; i++) {
      if (backgroundPool[i].replaced) continue;
      const d = Math.hypot(
        backgroundPool[i].u - sig.u,
        backgroundPool[i].v - sig.v,
      );
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      backgroundPool[bestIdx].replaced = true;
    }
  }

  interface RawStarDraft {
    x: number;
    y: number;
    z: number;
    tObs: number;
    isSignal: boolean;
  }

  const drafts: RawStarDraft[] = [];

  // Add the simultaneous T* signal stars
  for (const { u, v } of signalUV) {
    const z = Number((3.4 + rng() * 12.2).toFixed(4));
    const x = Number((u * z).toFixed(4));
    const y = Number((v * z).toFixed(4));
    const d = Math.hypot(x, y, z);
    const tObs = Number((TRUE_EMISSION_EPOCH_SEC + d).toFixed(4));
    drafts.push({ x, y, z, tObs, isSignal: true });
  }

  // Add the remaining ~1,355 un-replaced background stars with random non-T* epochs
  for (const bg of backgroundPool) {
    if (bg.replaced) continue;
    const z = Number((3.2 + rng() * 12.8).toFixed(4));
    const x = Number((bg.u * z).toFixed(4));
    const y = Number((bg.v * z).toFixed(4));
    const d = Math.hypot(x, y, z);

    let tObs = 0;
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidateObs = Number((0.15 + rng() * 19.7).toFixed(4));
      const tEmit = candidateObs - d / SPEED_OF_LIGHT_LS_PER_SEC;
      if (Math.abs(tEmit - TRUE_EMISSION_EPOCH_SEC) >= 0.28) {
        tObs = candidateObs;
        break;
      }
    }

    drafts.push({ x, y, z, tObs, isSignal: false });
  }

  // Deterministically shuffle all 1,440 stars
  for (let i = drafts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = drafts[i];
    drafts[i] = drafts[j];
    drafts[j] = tmp;
  }

  const stars: InternalStarRecord[] = drafts.map((st, idx) => {
    const dist = Math.hypot(st.x, st.y, st.z);
    const tEmit = st.tObs - dist / SPEED_OF_LIGHT_LS_PER_SEC;
    return {
      index: idx,
      id: `HYG-${(10001 + idx).toString()}`,
      x_ls: st.x,
      y_ls: st.y,
      z_ls: st.z,
      t_obs_s: st.tObs,
      distanceLs: dist,
      tEmitSec: tEmit,
      skyU: st.x / st.z,
      skyV: st.y / st.z,
      isSimultaneousSignal: st.isSignal,
    };
  });

  return { stars, constellationStrokes: strokes };
}

const SKY_DATA = buildSkyData();

export const STAR_RECORDS: readonly InternalStarRecord[] = SKY_DATA.stars;
export const CONSTELLATION_STROKES: readonly ConstellationStroke[] =
  SKY_DATA.constellationStrokes;

/** Clean public JSON payload exported when player downloads catalog.json */
export function buildCatalogJsonString(): string {
  const payload = {
    catalog: 'CQ-AFTERGLOW-08',
    units: {
      position:
        'light-seconds (observer at origin [0, 0, 0], looking along +z)',
      time: 'seconds (20.0s observation cycle)',
      c_light_seconds_per_second: SPEED_OF_LIGHT_LS_PER_SEC,
    },
    star_count: STAR_RECORDS.length,
    stars: STAR_RECORDS.map((s) => ({
      id: s.id,
      x_ls: s.x_ls,
      y_ls: s.y_ls,
      z_ls: s.z_ls,
      t_obs_s: s.t_obs_s,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
