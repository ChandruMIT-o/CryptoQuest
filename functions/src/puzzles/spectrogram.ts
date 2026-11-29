import {type PuzzleHandler, type VerifyResult} from "./types.js";

const SPECTROGRAM_ANSWER = "PHANTOM";

function isValidSpectrogramAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "") === SPECTROGRAM_ANSWER
  );
}

const BRAILLE_CELLS: Record<
  string,
  readonly [number, number, number, number, number, number]
> = {
  P: [1, 1, 1, 0, 1, 0],
  H: [1, 0, 1, 1, 0, 0],
  A: [1, 0, 0, 0, 0, 0],
  N: [1, 1, 0, 1, 1, 0],
  T: [0, 1, 1, 1, 1, 0],
  O: [1, 0, 0, 1, 1, 0],
  M: [1, 1, 0, 0, 1, 0],
};

function hashNoise(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hashNoise(ix, iy);
  const b = hashNoise(ix + 1, iy);
  const c = hashNoise(ix, iy + 1);
  const d = hashNoise(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function buildBrailleMask(
  word: string,
  timeCols: number,
  freqRows: number,
): Float32Array {
  const mask = new Float32Array(timeCols * freqRows);
  const intraColSpacing = 5;
  const cellStride = 14;
  const totalSpan = (word.length - 1) * cellStride + intraColSpacing;
  const startCol = Math.floor((timeCols - totalSpan) * 0.5);
  const rowFreqBins = [25, 17, 9] as const;

  const stampOrb = (
    tcCenter: number,
    frCenter: number,
    peak: number,
    isRaised: boolean,
  ) => {
    if (!isRaised) {
      if (
        tcCenter >= 0 &&
        tcCenter < timeCols &&
        frCenter >= 0 &&
        frCenter < freqRows
      ) {
        const idx = frCenter * timeCols + tcCenter;
        mask[idx] = Math.max(mask[idx], peak);
      }
      return;
    }

    for (let dfr = -1; dfr <= 1; dfr++) {
      for (let dtc = -1; dtc <= 1; dtc++) {
        const tc = tcCenter + dtc;
        const fr = frCenter + dfr;
        if (tc < 0 || tc >= timeCols || fr < 0 || fr >= freqRows) continue;
        const dist = Math.hypot(dtc * 0.85, dfr * 0.85);
        const weight = dist === 0 ? 1.0 : dist < 1.0 ? 0.82 : 0.48;
        const idx = fr * timeCols + tc;
        mask[idx] = Math.max(mask[idx], peak * weight);
      }
    }
  };

  for (let chIdx = 0; chIdx < word.length; chIdx++) {
    const cell = BRAILLE_CELLS[word[chIdx]];
    if (!cell) continue;
    const baseCol = startCol + chIdx * cellStride;

    for (let r = 0; r < 3; r++) {
      const fr = rowFreqBins[r];
      for (let c = 0; c < 2; c++) {
        const tc = baseCol + c * intraColSpacing;
        const isRaised = cell[r * 2 + c] === 1;
        stampOrb(tc, fr, isRaised ? 1.0 : 0.25, isRaised);
      }
    }
  }

  return mask;
}

function buildCommonModeDecoyPips(
  timeCols: number,
  freqRows: number,
): Float32Array {
  const decoy = new Float32Array(timeCols * freqRows);
  for (let i = 0; i < 92; i++) {
    const tc = 4 + Math.floor(hashNoise(i, 17.3) * (timeCols - 8));
    const fr = 3 + Math.floor(hashNoise(i, 53.9) * (freqRows - 6));
    const strength = 0.22 + hashNoise(i, 88.1) * 0.34;
    for (let dfr = -1; dfr <= 1; dfr++) {
      for (let dtc = -1; dtc <= 1; dtc++) {
        const x = tc + dtc;
        const y = fr + dfr;
        if (x < 0 || x >= timeCols || y < 0 || y >= freqRows) continue;
        const w =
          dtc === 0 && dfr === 0
            ? 1
            : Math.abs(dtc) + Math.abs(dfr) === 1
              ? 0.72
              : 0.35;
        const idx = y * timeCols + x;
        decoy[idx] = Math.max(decoy[idx], strength * w);
      }
    }
  }
  return decoy;
}

function encodeStereoWavBase64(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): string {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataByteLength = numSamples * numChannels * bytesPerSample;
  const buf = Buffer.allocUnsafe(44 + dataByteLength);

  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataByteLength, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buf.writeUInt16LE(numChannels * bytesPerSample, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataByteLength, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sL = Math.max(-1, Math.min(1, left[i]));
    const sR = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(sL < 0 ? sL * 0x8000 : sL * 0x7fff), offset);
    buf.writeInt16LE(
      Math.round(sR < 0 ? sR * 0x8000 : sR * 0x7fff),
      offset + 2,
    );
    offset += 4;
  }

  return buf.toString("base64");
}

interface SpectrogramPublicPayload {
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly wavBase64: string;
  readonly stereoPeaks: readonly number[];
}

let cachedPayload: SpectrogramPublicPayload | null = null;

function getSynthesizedPayload(): SpectrogramPublicPayload {
  if (cachedPayload) return cachedPayload;

  const sampleRate = 16000;
  const timeCols = 112;
  const samplesPerCol = 640;
  const totalSamples = timeCols * samplesPerCol;
  const durationSec = totalSamples / sampleRate;
  const freqRows = 35;

  const brailleMask = buildBrailleMask(SPECTROGRAM_ANSWER, timeCols, freqRows);
  const decoyPips = buildCommonModeDecoyPips(timeCols, freqRows);

  const ampL = new Float32Array(timeCols * freqRows);
  const ampR = new Float32Array(timeCols * freqRows);

  for (let fr = 0; fr < freqRows; fr++) {
    for (let tc = 0; tc < timeCols; tc++) {
      const idx = fr * timeCols + tc;
      const cloud =
        smoothNoise(tc * 0.24, fr * 0.32) * 0.65 +
        smoothNoise(tc * 0.55 + 11.3, fr * 0.61 + 4.7) * 0.35;
      const chirp1 = Math.exp(
        -Math.pow((fr - (17 + 12 * Math.sin(tc * 0.11))) / 2.6, 2),
      );
      const chirp2 = Math.exp(
        -Math.pow((fr - (16 - 10 * Math.cos(tc * 0.085))) / 2.2, 2),
      );

      const sig = brailleMask[idx];
      if (sig > 0) {
        const base =
          0.34 +
          Math.min(1, cloud * 0.72 + chirp1 * 0.22 + decoyPips[idx] * 0.35) *
            0.32;
        const delta = 0.26 * sig;
        ampL[idx] = base + delta;
        ampR[idx] = base - delta;
      } else {
        const clutter = Math.min(
          0.95,
          0.08 + cloud * 0.56 + (chirp1 + chirp2) * 0.28 + decoyPips[idx],
        );
        ampL[idx] = clutter;
        ampR[idx] = clutter;
      }
    }
  }

  const LUT_SIZE = 4096;
  const LUT_MASK = LUT_SIZE - 1;
  const sinLut = new Float32Array(LUT_SIZE);
  for (let i = 0; i < LUT_SIZE; i++) {
    sinLut[i] = Math.sin((i / LUT_SIZE) * Math.PI * 2);
  }

  const leftPcm = new Float32Array(totalSamples);
  const rightPcm = new Float32Array(totalSamples);

  const phaseStep = new Float32Array(freqRows);
  const phases = new Float32Array(freqRows);
  for (let fr = 0; fr < freqRows; fr++) {
    const freqHz = 960 + fr * 160;
    phaseStep[fr] = (freqHz / sampleRate) * LUT_SIZE;
    phases[fr] = hashNoise(fr, 91.7) * LUT_SIZE;
  }

  for (let tc = 0; tc < timeCols; tc++) {
    const nextTc = Math.min(timeCols - 1, tc + 1);
    const sampleOffset = tc * samplesPerCol;

    for (let s = 0; s < samplesPerCol; s++) {
      const blend =
        s < samplesPerCol * 0.75
          ? 0
          : 0.5 -
            0.5 *
              Math.cos(
                ((s - samplesPerCol * 0.75) / (samplesPerCol * 0.25)) * Math.PI,
              );

      let sumL = 0;
      let sumR = 0;

      for (let fr = 0; fr < freqRows; fr++) {
        const idx0 = fr * timeCols + tc;
        const idx1 = fr * timeCols + nextTc;
        const aL = ampL[idx0] + (ampL[idx1] - ampL[idx0]) * blend;
        const aR = ampR[idx0] + (ampR[idx1] - ampR[idx0]) * blend;

        const p = phases[fr];
        const osc = sinLut[p & LUT_MASK];
        sumL += aL * osc;
        sumR += aR * osc;

        let nextP = p + phaseStep[fr];
        if (nextP >= LUT_SIZE) nextP -= LUT_SIZE;
        phases[fr] = nextP;
      }

      leftPcm[sampleOffset + s] = sumL;
      rightPcm[sampleOffset + s] = sumR;
    }
  }

  let maxAbs = 0.001;
  for (let i = 0; i < totalSamples; i++) {
    const m = Math.max(Math.abs(leftPcm[i]), Math.abs(rightPcm[i]));
    if (m > maxAbs) maxAbs = m;
  }
  const normGain = 0.88 / maxAbs;
  const fadeSamples = Math.floor(sampleRate * 0.025);

  for (let i = 0; i < totalSamples; i++) {
    let env = normGain;
    if (i < fadeSamples) env *= i / fadeSamples;
    else if (i > totalSamples - fadeSamples) {
      env *= (totalSamples - i) / fadeSamples;
    }
    leftPcm[i] *= env;
    rightPcm[i] *= env;
  }

  const barCount = 76;
  const samplesPerBar = Math.floor(totalSamples / barCount);
  const stereoPeaks: number[] = [];
  for (let b = 0; b < barCount; b++) {
    let pk = 0;
    const start = b * samplesPerBar;
    for (let i = 0; i < samplesPerBar; i++) {
      const mid =
        (Math.abs(leftPcm[start + i]) + Math.abs(rightPcm[start + i])) * 0.5;
      pk = Math.max(pk, mid);
    }
    stereoPeaks.push(Math.min(1, pk / 0.82));
  }

  const wavBase64 = encodeStereoWavBase64(leftPcm, rightPcm, sampleRate);

  cachedPayload = {
    sampleRate,
    durationSec,
    wavBase64,
    stereoPeaks,
  };
  return cachedPayload;
}

export const spectrogramPuzzle: PuzzleHandler = {
  level: 5,
  getPublicData(): SpectrogramPublicPayload {
    return getSynthesizedPayload();
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const answer =
      typeof payload === "object" &&
      payload !== null &&
      "answer" in payload &&
      typeof (payload as {answer: unknown}).answer === "string"
        ? (payload as {answer: string}).answer
        : "";

    if (isValidSpectrogramAnswer(answer)) {
      return {
        solved: true,
        passkey: SPECTROGRAM_ANSWER,
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CIPHER",
    };
  },
  getDevData() {
    return {
      passkey: SPECTROGRAM_ANSWER,
    };
  },
};
