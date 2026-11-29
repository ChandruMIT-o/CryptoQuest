import {type PuzzleHandler, type VerifyResult} from "./types.js";

export interface RgbSwatchPoint {
  readonly index: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly hex: string;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const CANONICAL_3D_PASSWORD = "PYRAMID";

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .toUpperCase()
    .padStart(2, "0");
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cy1 = p.y * Math.cos(rx) - p.z * Math.sin(rx);
  const cz1 = p.y * Math.sin(rx) + p.z * Math.cos(rx);
  const cx2 = p.x * Math.cos(ry) + cz1 * Math.sin(ry);
  const cz2 = -p.x * Math.sin(ry) + cz1 * Math.cos(ry);
  const cx3 = cx2 * Math.cos(rz) - cy1 * Math.sin(rz);
  const cy3 = cx2 * Math.sin(rz) + cy1 * Math.cos(rz);

  return {x: cx3, y: cy3, z: cz2};
}

function buildPyramidRgbSequence(): readonly RgbSwatchPoint[] {
  const rawVertices: Vec3[] = [];
  const baseHalf = 0.78;
  const baseY = -0.64;
  const apex: Vec3 = {x: 0, y: 0.84, z: 0};

  const corners: readonly Vec3[] = [
    {x: -baseHalf, y: baseY, z: -baseHalf},
    {x: baseHalf, y: baseY, z: -baseHalf},
    {x: baseHalf, y: baseY, z: baseHalf},
    {x: -baseHalf, y: baseY, z: baseHalf},
  ];

  const edges: ReadonlyArray<readonly [Vec3, Vec3]> = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[2], corners[3]],
    [corners[3], corners[0]],
    [corners[0], apex],
    [corners[1], apex],
    [corners[2], apex],
    [corners[3], apex],
  ];

  const samplesPerEdge = 19;
  for (const [start, end] of edges) {
    for (let i = 1; i <= samplesPerEdge; i++) {
      const t = i / (samplesPerEdge + 1);
      rawVertices.push({
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t,
        z: start.z + (end.z - start.z) * t,
      });
    }
  }

  rawVertices.push(...corners, apex);
  const diagSamples = 4;
  for (let i = 1; i <= diagSamples; i++) {
    const t = i / (diagSamples + 1);
    rawVertices.push({
      x: corners[0].x + (corners[2].x - corners[0].x) * t,
      y: baseY,
      z: corners[0].z + (corners[2].z - corners[0].z) * t,
    });
    rawVertices.push({
      x: corners[1].x + (corners[3].x - corners[1].x) * t,
      y: baseY,
      z: corners[1].z + (corners[3].z - corners[1].z) * t,
    });
  }

  const rx = 0.51;
  const ry = 0.66;
  const rz = 0.33;
  const scale = 88;
  const center = 128;

  const mapped = rawVertices.map((v) => {
    const rot = rotatePoint(v, rx, ry, rz);
    const r = Math.max(16, Math.min(240, Math.round(center + rot.x * scale)));
    const g = Math.max(16, Math.min(240, Math.round(center + rot.y * scale)));
    const b = Math.max(16, Math.min(240, Math.round(center + rot.z * scale)));
    return {r, g, b};
  });

  let seed = 0x5f3759df;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = mapped.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = mapped[i];
    mapped[i] = mapped[j];
    mapped[j] = tmp;
  }

  return mapped.map((pt, idx) => ({
    index: idx,
    r: pt.r,
    g: pt.g,
    b: pt.b,
    hex: `#${toHexByte(pt.r)}${toHexByte(pt.g)}${toHexByte(pt.b)}`,
  }));
}

const RGB_SWATCH_SEQUENCE = buildPyramidRgbSequence();

function isValidPlot3DAnswer(input: string): boolean {
  const normalized = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return normalized === "PYRAMID" || normalized === "SQUAREPYRAMID";
}

export const prismPuzzle: PuzzleHandler = {
  level: 4,
  getPublicData() {
    return {
      points: RGB_SWATCH_SEQUENCE,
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

    if (isValidPlot3DAnswer(answer)) {
      return {
        solved: true,
        passkey: CANONICAL_3D_PASSWORD,
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID SHAPE",
    };
  },
  getDevData() {
    return {
      passkey: CANONICAL_3D_PASSWORD,
    };
  },
};
