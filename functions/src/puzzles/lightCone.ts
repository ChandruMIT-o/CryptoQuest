import {type PuzzleHandler, type VerifyResult} from "./types.js";

const LIGHT_CONE_ANSWER = "ZENITH";
const LOOP_DURATION_SEC = 20.0;
const TRUE_EMISSION_EPOCH_SEC = 3.5;
const SPEED_OF_LIGHT_LS_PER_SEC = 1.0;

function isValidLightConeAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "") === LIGHT_CONE_ANSWER
  );
}

export interface StarCatalogEntry {
  readonly id: string;
  readonly x_ls: number;
  readonly y_ls: number;
  readonly z_ls: number;
  readonly t_obs_s: number;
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

function buildSkyData() {
  const rng = mulberry32(0x20260202);
  const word = LIGHT_CONE_ANSWER;

  const letterW = 0.098;
  const letterH = 0.185;
  const gapW = 0.044;
  const totalW = word.length * letterW + (word.length - 1) * gapW;
  const startU = -totalW * 0.5;
  const startV = -letterH * 0.5;

  const signalUV: Array<{u: number; v: number}> = [];
  const strokes: ConstellationStroke[] = [];

  const addUniqueUV = (u: number, v: number) => {
    const duplicate = signalUV.some(
      (p) => Math.hypot(p.u - u, p.v - v) < 0.011,
    );
    if (!duplicate) {
      signalUV.push({u, v});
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
      strokes.push({u1, v1, u2, v2});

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

  const cols = 45;
  const rows = 24;
  const uMin = -0.56;
  const uSpan = 1.12;
  const vMin = -0.34;
  const vSpan = 0.68;

  const backgroundPool: Array<{u: number; v: number; replaced: boolean}> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = uMin + ((c + rng()) / cols) * uSpan;
      const v = vMin + ((r + rng()) / rows) * vSpan;
      backgroundPool.push({u, v, replaced: false});
    }
  }
  for (let extra = 0; extra < 600; extra++) {
    const u = (rng() - 0.5) * 0.94;
    const v = ((rng() + rng() - 1) * 0.5) * 0.34;
    backgroundPool.push({u, v, replaced: false});
  }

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

  for (const {u, v} of signalUV) {
    const z = Number((3.4 + rng() * 12.2).toFixed(4));
    const x = Number((u * z).toFixed(4));
    const y = Number((v * z).toFixed(4));
    const d = Math.hypot(x, y, z);
    const tObs = Number((TRUE_EMISSION_EPOCH_SEC + d).toFixed(4));
    drafts.push({x, y, z, tObs, isSignal: true});
  }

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

    drafts.push({x, y, z, tObs, isSignal: false});
  }

  for (let i = drafts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = drafts[i];
    drafts[i] = drafts[j];
    drafts[j] = tmp;
  }

  const publicStars: StarCatalogEntry[] = [];
  const signalStarIds: string[] = [];

  drafts.forEach((st, idx) => {
    const id = `HYG-${(10001 + idx).toString()}`;
    publicStars.push({
      id,
      x_ls: st.x,
      y_ls: st.y,
      z_ls: st.z,
      t_obs_s: st.tObs,
    });
    if (st.isSignal) {
      signalStarIds.push(id);
    }
  });

  return {
    publicStars,
    signalStarIds,
    constellationStrokes: strokes,
  };
}

const SKY_DATA = buildSkyData();

export const lightConePuzzle: PuzzleHandler = {
  level: 8,
  getPublicData() {
    return {
      loopDurationSec: LOOP_DURATION_SEC,
      speedOfLightLsPerSec: SPEED_OF_LIGHT_LS_PER_SEC,
      stars: SKY_DATA.publicStars,
    };
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const answer =
      typeof payload === "object" &&
      payload !== null &&
      "answer" in payload &&
      typeof (payload as {answer: unknown}).answer === "string"
        ? (payload as {answer: string}).answer
        : "";

    if (isValidLightConeAnswer(answer)) {
      return {
        solved: true,
        passkey: LIGHT_CONE_ANSWER,
        postSolveData: {
          trueEmissionEpochSec: TRUE_EMISSION_EPOCH_SEC,
          signalStarIds: SKY_DATA.signalStarIds,
          constellationStrokes: SKY_DATA.constellationStrokes,
        },
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CIPHER",
    };
  },
  getDevData() {
    return {
      passkey: LIGHT_CONE_ANSWER,
      trueEmissionEpochSec: TRUE_EMISSION_EPOCH_SEC,
      signalStarIds: SKY_DATA.signalStarIds,
      constellationStrokes: SKY_DATA.constellationStrokes,
    };
  },
};
