import {type PuzzleHandler, type VerifyResult} from "./types.js";

const OUTER_QR_VERSION = 12;
const OUTER_QR_SIZE = 65;
const INNER_QR_SIZE = 21;
const INNER_OFFSET_ROW = 35;
const INNER_OFFSET_COL = 35;

const DECOY_QR_TEXT =
  "DECOY_SIGNAL_07__THIS_IS_NOT_THE_PASSWORD__XOR_WITH_CLEAN_QR_TO_UNMASK_INNER_BEACON__REED_SOLOMON_ECC_LEVEL_H_30_PERCENT_TOLERANCE_ACTIVE_0007";

const REED_SOLOMON_ANSWER = "VAULT";

function isValidReedSolomonAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "") === REED_SOLOMON_ANSWER
  );
}

export interface StegoQrArtifact {
  readonly outerSize: number;
  readonly innerSize: number;
  readonly outerMask: number;
  readonly innerMask: number;
  readonly cleanOuterMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly innerQrMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly errorMask: ReadonlyArray<ReadonlyArray<number>>;
  readonly corruptedMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly outerFuncMask: ReadonlyArray<ReadonlyArray<boolean>>;
  readonly flippedModulesCount: number;
  readonly rsBlockErrors: readonly number[];
  readonly maxBytesPerBlock: number;
  readonly innerOffsetRow: number;
  readonly innerOffsetCol: number;
}

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let v = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = v;
    GF_LOG[v] = i;
    v <<= 1;
    if (v & 0x100) v ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: readonly number[], ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function encodeByteModeData(
  text: string,
  totalDataBytes: number,
  lengthBitCount: 8 | 16,
): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(text.length, lengthBitCount);
  for (let i = 0; i < text.length; i++) {
    pushBits(text.charCodeAt(i) & 0xff, 8);
  }

  const capacityBits = totalDataBytes * 8;
  pushBits(0, Math.min(4, capacityBits - bits.length));
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i + j];
    }
    dataBytes.push(b);
  }

  let padIdx = 0;
  while (dataBytes.length < totalDataBytes) {
    dataBytes.push(padIdx % 2 === 0 ? 0xec : 0x11);
    padIdx += 1;
  }
  return dataBytes;
}

function buildOuterV12HCodewords(text: string): {
  codewords: number[];
  cwToBlock: number[];
} {
  const dataBytes = encodeByteModeData(text, 158, 16);
  const ecLen = 28;
  const dataBlocks: number[][] = [];
  const ecBlocks: Uint8Array[] = [];

  let offset = 0;
  for (let b = 0; b < 11; b++) {
    const blockLen = b < 7 ? 14 : 15;
    const slice = dataBytes.slice(offset, offset + blockLen);
    offset += blockLen;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeRemainder(slice, ecLen));
  }

  const codewords: number[] = [];
  const cwToBlock: number[] = [];

  for (let i = 0; i < 15; i++) {
    for (let b = 0; b < 11; b++) {
      if (i < dataBlocks[b].length) {
        codewords.push(dataBlocks[b][i]);
        cwToBlock.push(b);
      }
    }
  }

  for (let i = 0; i < ecLen; i++) {
    for (let b = 0; b < 11; b++) {
      codewords.push(ecBlocks[b][i]);
      cwToBlock.push(b);
    }
  }

  return {codewords, cwToBlock};
}

function buildInnerV1MCodewords(text: string): number[] {
  const dataBytes = encodeByteModeData(text, 16, 8);
  const ec = rsComputeRemainder(dataBytes, 10);
  return [...dataBytes, ...Array.from(ec)];
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
  case 0:
    return (r + c) % 2 === 0;
  case 1:
    return r % 2 === 0;
  case 2:
    return c % 3 === 0;
  case 3:
    return (r + c) % 3 === 0;
  case 4:
    return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
  case 5:
    return ((r * c) % 2) + ((r * c) % 3) === 0;
  case 6:
    return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
  case 7:
    return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  default:
    return false;
  }
}

function writeFormatBits(
  matrix: number[][],
  isFunc: boolean[][],
  size: number,
  ecFormatIndicator: number,
  mask: number,
) {
  const data5 = (ecFormatIndicator << 3) | mask;
  let rem = data5 << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= 0x537 << (bit - 10);
    }
  }
  const format15 = ((data5 << 10) | rem) ^ 0x5412;
  const getBit = (i: number) => (format15 >> i) & 1;

  const tlCoords: ReadonlyArray<readonly [number, number]> = [
    [0, 8],
    [1, 8],
    [2, 8],
    [3, 8],
    [4, 8],
    [5, 8],
    [7, 8],
    [8, 8],
    [8, 7],
    [8, 5],
    [8, 4],
    [8, 3],
    [8, 2],
    [8, 1],
    [8, 0],
  ];
  for (let i = 0; i < 15; i++) {
    const [r, c] = tlCoords[i];
    matrix[r][c] = getBit(i);
    isFunc[r][c] = true;
  }

  for (let i = 0; i <= 7; i++) {
    const c = size - 1 - i;
    matrix[8][c] = getBit(i);
    isFunc[8][c] = true;
  }
  for (let i = 8; i <= 14; i++) {
    const r = size - 15 + i;
    matrix[r][8] = getBit(i);
    isFunc[r][8] = true;
  }
}

function writeVersionBits(
  matrix: number[][],
  isFunc: boolean[][],
  version: number,
  size: number,
) {
  if (version < 7) return;
  let rem = version << 12;
  for (let bit = 17; bit >= 12; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= 0x1f25 << (bit - 12);
    }
  }
  const v18 = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const bit = (v18 >> i) & 1;
    const a = Math.floor(i / 3);
    const b = (i % 3) + (size - 11);
    matrix[b][a] = bit;
    isFunc[b][a] = true;
    matrix[a][b] = bit;
    isFunc[a][b] = true;
  }
}

function computePenaltyScore(matrix: number[][]): number {
  const n = matrix.length;
  let penalty = 0;

  for (let r = 0; r < n; r++) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < n; c++) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = matrix[r][c];
      if (
        v === matrix[r][c + 1] &&
        v === matrix[r + 1][c] &&
        v === matrix[r + 1][c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  const matchesFinder = (line: number[], idx: number) => {
    const core =
      line[idx] === 1 &&
      line[idx + 1] === 0 &&
      line[idx + 2] === 1 &&
      line[idx + 3] === 1 &&
      line[idx + 4] === 1 &&
      line[idx + 5] === 0 &&
      line[idx + 6] === 1;
    if (!core) return false;
    const leftLight =
      idx >= 4 &&
      line[idx - 1] === 0 &&
      line[idx - 2] === 0 &&
      line[idx - 3] === 0 &&
      line[idx - 4] === 0;
    const rightLight =
      idx + 10 < line.length &&
      line[idx + 7] === 0 &&
      line[idx + 8] === 0 &&
      line[idx + 9] === 0 &&
      line[idx + 10] === 0;
    return leftLight || rightLight;
  };

  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 7; c++) {
      if (matchesFinder(matrix[r], c)) penalty += 40;
    }
  }
  for (let c = 0; c < n; c++) {
    const colArr = Array.from({length: n}, (_, r) => matrix[r][c]);
    for (let r = 0; r <= n - 7; r++) {
      if (matchesFinder(colArr, r)) penalty += 40;
    }
  }

  let darkCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      darkCount += matrix[r][c];
    }
  }
  const total = n * n;
  const k = Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1;
  if (k > 0) penalty += k * 10;

  return penalty;
}

function buildQrMatrix(
  version: number,
  size: number,
  alignmentCoords: readonly number[],
  ecFormatIndicator: number,
  codewords: readonly number[],
  mask: number,
) {
  const matrix = Array.from({length: size}, () =>
    new Array<number>(size).fill(0),
  );
  const isFunc = Array.from({length: size}, () =>
    new Array<boolean>(size).fill(false),
  );
  const cellToCodeword = Array.from({length: size}, () =>
    new Array<number>(size).fill(-1),
  );

  const placeFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        matrix[r][c] = inOuter && (onRing || inCenter) ? 1 : 0;
        isFunc[r][c] = true;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (const ar of alignmentCoords) {
    for (const ac of alignmentCoords) {
      const overlapsFinder =
        (ar === 6 && ac === 6) ||
        (ar === 6 && ac === size - 7) ||
        (ar === size - 7 && ac === 6);
      if (overlapsFinder) continue;

      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          matrix[ar + dr][ac + dc] = dist === 2 || dist === 0 ? 1 : 0;
          isFunc[ar + dr][ac + dc] = true;
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    const v = i % 2 === 0 ? 1 : 0;
    if (!isFunc[6][i]) {
      matrix[6][i] = v;
      isFunc[6][i] = true;
    }
    if (!isFunc[i][6]) {
      matrix[i][6] = v;
      isFunc[i][6] = true;
    }
  }

  matrix[size - 8][8] = 1;
  isFunc[size - 8][8] = true;
  writeFormatBits(matrix, isFunc, size, ecFormatIndicator, mask);
  writeVersionBits(matrix, isFunc, version, size);

  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;

        let bit = 0;
        if (bitIndex < totalBits) {
          const cwIdx = Math.floor(bitIndex / 8);
          bit = (codewords[cwIdx] >> (7 - (bitIndex % 8))) & 1;
          cellToCodeword[r][c] = cwIdx;
        }
        if (maskBit(mask, r, c)) {
          bit ^= 1;
        }
        matrix[r][c] = bit;
        bitIndex += 1;
      }
    }
    upward = !upward;
  }

  writeFormatBits(matrix, isFunc, size, ecFormatIndicator, mask);
  return {matrix, isFunc, cellToCodeword};
}

function generateOptimalQr(
  version: number,
  size: number,
  alignmentCoords: readonly number[],
  ecFormatIndicator: number,
  codewords: readonly number[],
) {
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestResult = buildQrMatrix(
    version,
    size,
    alignmentCoords,
    ecFormatIndicator,
    codewords,
    0,
  );

  for (let m = 0; m < 8; m++) {
    const candidate = buildQrMatrix(
      version,
      size,
      alignmentCoords,
      ecFormatIndicator,
      codewords,
      m,
    );
    const score = computePenaltyScore(candidate.matrix);
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestResult = candidate;
    }
  }

  return {mask: bestMask, ...bestResult};
}

let cachedArtifact: StegoQrArtifact | null = null;

function getStegoQrArtifact(): StegoQrArtifact {
  if (cachedArtifact) return cachedArtifact;

  const outer = buildOuterV12HCodewords(DECOY_QR_TEXT);
  const outerQr = generateOptimalQr(
    OUTER_QR_VERSION,
    OUTER_QR_SIZE,
    [6, 32, 58],
    0b10,
    outer.codewords,
  );

  const innerCodewords = buildInnerV1MCodewords(REED_SOLOMON_ANSWER);
  const innerQr = generateOptimalQr(1, INNER_QR_SIZE, [], 0b00, innerCodewords);

  const errorMask = Array.from({length: OUTER_QR_SIZE}, () =>
    new Array<number>(OUTER_QR_SIZE).fill(0),
  );
  const corruptedMatrix = outerQr.matrix.map((row) => [...row]);
  const corruptedCws = new Set<number>();
  let flippedModulesCount = 0;

  for (let ir = 0; ir < INNER_QR_SIZE; ir++) {
    for (let ic = 0; ic < INNER_QR_SIZE; ic++) {
      if (innerQr.matrix[ir][ic] === 1) {
        const r = INNER_OFFSET_ROW + ir;
        const c = INNER_OFFSET_COL + ic;
        errorMask[r][c] = 1;
        corruptedMatrix[r][c] ^= 1;
        flippedModulesCount += 1;

        const cw = outerQr.cellToCodeword[r][c];
        if (cw >= 0) {
          corruptedCws.add(cw);
        }
      }
    }
  }

  const rsBlockErrors = new Array<number>(11).fill(0);
  for (const cw of corruptedCws) {
    rsBlockErrors[outer.cwToBlock[cw]] += 1;
  }

  cachedArtifact = {
    outerSize: OUTER_QR_SIZE,
    innerSize: INNER_QR_SIZE,
    outerMask: outerQr.mask,
    innerMask: innerQr.mask,
    cleanOuterMatrix: outerQr.matrix,
    innerQrMatrix: innerQr.matrix,
    errorMask,
    corruptedMatrix,
    outerFuncMask: outerQr.isFunc,
    flippedModulesCount,
    rsBlockErrors,
    maxBytesPerBlock: 14,
    innerOffsetRow: INNER_OFFSET_ROW,
    innerOffsetCol: INNER_OFFSET_COL,
  };

  return cachedArtifact;
}

function getPostSolvePayload(artifact: StegoQrArtifact) {
  return {
    outerSize: artifact.outerSize,
    innerSize: artifact.innerSize,
    outerMask: artifact.outerMask,
    innerMask: artifact.innerMask,
    cleanOuterMatrix: artifact.cleanOuterMatrix,
    innerQrMatrix: artifact.innerQrMatrix,
    errorMask: artifact.errorMask,
    flippedModulesCount: artifact.flippedModulesCount,
    rsBlockErrors: artifact.rsBlockErrors,
    maxBytesPerBlock: artifact.maxBytesPerBlock,
    innerOffsetRow: artifact.innerOffsetRow,
    innerOffsetCol: artifact.innerOffsetCol,
  };
}

export const reedSolomonPuzzle: PuzzleHandler = {
  level: 7,
  getPublicData() {
    const artifact = getStegoQrArtifact();
    return {
      outerSize: artifact.outerSize,
      corruptedMatrix: artifact.corruptedMatrix,
      outerFuncMask: artifact.outerFuncMask,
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

    if (isValidReedSolomonAnswer(answer)) {
      const artifact = getStegoQrArtifact();
      return {
        solved: true,
        passkey: REED_SOLOMON_ANSWER,
        postSolveData: getPostSolvePayload(artifact),
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CIPHER",
    };
  },
  getDevData() {
    const artifact = getStegoQrArtifact();
    return {
      passkey: REED_SOLOMON_ANSWER,
      ...getPostSolvePayload(artifact),
    };
  },
};
