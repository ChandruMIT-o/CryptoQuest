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

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .toUpperCase()
    .padStart(2, '0');
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around X
  const cy1 = p.y * Math.cos(rx) - p.z * Math.sin(rx);
  const cz1 = p.y * Math.sin(rx) + p.z * Math.cos(rx);
  // Rotate around Y
  const cx2 = p.x * Math.cos(ry) + cz1 * Math.sin(ry);
  const cz2 = -p.x * Math.sin(ry) + cz1 * Math.cos(ry);
  // Rotate around Z
  const cx3 = cx2 * Math.cos(rz) - cy1 * Math.sin(rz);
  const cy3 = cx2 * Math.sin(rz) + cy1 * Math.cos(rz);

  return { x: cx3, y: cy3, z: cz2 };
}

/**
 * Generates a 3D square-based wireframe pyramid rotated obliquely inside RGB [0..255]^3
 * and deterministically shuffled so sequential swatch order conceals the geometry.
 * Plotting (R, G, B) in 3D space immediately reveals the pyramid.
 */
function buildPyramidRgbSequence(): readonly RgbSwatchPoint[] {
  const rawVertices: Vec3[] = [];

  // Normalized square pyramid: base in y = -0.68, apex at (0, +0.82, 0)
  const baseHalf = 0.78;
  const baseY = -0.64;
  const apex: Vec3 = { x: 0, y: 0.84, z: 0 };

  const corners: readonly Vec3[] = [
    { x: -baseHalf, y: baseY, z: -baseHalf },
    { x: baseHalf, y: baseY, z: -baseHalf },
    { x: baseHalf, y: baseY, z: baseHalf },
    { x: -baseHalf, y: baseY, z: baseHalf },
  ];

  // 8 primary edges (4 base perimeter edges + 4 lateral edges to apex)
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
    // Exclude endpoints here; add exact vertices separately to avoid duplicates
    for (let i = 1; i <= samplesPerEdge; i++) {
      const t = i / (samplesPerEdge + 1);
      rawVertices.push({
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t,
        z: start.z + (end.z - start.z) * t,
      });
    }
  }

  // Add the 5 exact corner/apex vertices + 2 base diagonals (light cross-bracing so base is unmistakable)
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
  // Total: 8 * 19 + 5 + 8 = 165 points (clean 15 x 11 swatch matrix!)

  // Oblique 3D rotation so no single 2D axis pair aligns trivially with the base
  const rx = 0.51; // ~29 deg
  const ry = 0.66; // ~38 deg
  const rz = 0.33; // ~19 deg
  const scale = 88;
  const center = 128;

  const mapped = rawVertices.map((v) => {
    const rot = rotatePoint(v, rx, ry, rz);
    const r = Math.max(16, Math.min(240, Math.round(center + rot.x * scale)));
    const g = Math.max(16, Math.min(240, Math.round(center + rot.y * scale)));
    const b = Math.max(16, Math.min(240, Math.round(center + rot.z * scale)));
    return { r, g, b };
  });

  // Deterministic Fisher-Yates shuffle (LCG seed)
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

export const RGB_SWATCH_SEQUENCE: readonly RgbSwatchPoint[] = buildPyramidRgbSequence();

export const CANONICAL_3D_PASSWORD = 'PYRAMID';

export function isValidPlot3DAnswer(input: string): boolean {
  const normalized = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return normalized === 'PYRAMID' || normalized === 'SQUAREPYRAMID';
}
