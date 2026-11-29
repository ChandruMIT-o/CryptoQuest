/**
 * Deterministic stereo WAV synthesizer & STFT spectrogram analyzer for Level 05 (The Dissonance).
 *
 * Encodes 'PHANTOM' in Grade-1 English Braille (`⠏ ⠓ ⠁ ⠝ ⠞ ⠕ ⠍`) across 35 carrier frequencies:
 * - Left channel spectrogram alone looks like dense shortwave radar clouds & scattered pips
 * - Right channel spectrogram alone looks like dense shortwave radar clouds & scattered pips
 * - Subtracting Left and Right (`L - R` or `|STFT(L)| - |STFT(R)|`) cancels all clouds and
 *   common-mode decoy pips to zero, unveiling the 7 crisp 2x3 Braille cells spelling 'PHANTOM'.
 */

export const SPECTROGRAM_ANSWER = 'PHANTOM';

export function isValidSpectrogramAnswer(input: string): boolean {
  return (
    input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') === SPECTROGRAM_ANSWER
  );
}

/**
 * Standard Grade-1 English Braille (2 columns x 3 rows per cell).
 * Each entry is [row0_col0, row0_col1, row1_col0, row1_col1, row2_col0, row2_col1]
 * corresponding to standard Braille dots [1, 4, 2, 5, 3, 6].
 */
const BRAILLE_CELLS: Record<
  string,
  readonly [number, number, number, number, number, number]
> = {
  // P = dots 1,2,3,4 (⠏)
  P: [1, 1, 1, 0, 1, 0],
  // H = dots 1,2,5 (⠓)
  H: [1, 0, 1, 1, 0, 0],
  // A = dot 1 (⠁)
  A: [1, 0, 0, 0, 0, 0],
  // N = dots 1,3,4,5 (⠝)
  N: [1, 1, 0, 1, 1, 0],
  // T = dots 2,3,4,5 (⠞)
  T: [0, 1, 1, 1, 1, 0],
  // O = dots 1,3,5 (⠕)
  O: [1, 0, 0, 1, 1, 0],
  // M = dots 1,3,4 (⠍)
  M: [1, 1, 0, 0, 1, 0],
};

export interface SynthesizedIntercept {
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly leftPcm: Float32Array;
  readonly rightPcm: Float32Array;
  readonly wavBlob: Blob;
  /** Unified stereo envelope peaks [0..1] for the singular UI audio player */
  readonly stereoPeaks: readonly number[];
}

export interface SpectrogramGrid {
  readonly timeCols: number;
  readonly freqRows: number;
  /** Normalized [0..1] row-major (freqRow 0 = lowest freq, freqRow-1 = highest freq) */
  readonly leftMag: Float32Array;
  readonly rightMag: Float32Array;
  readonly diffMag: Float32Array;
}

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

/**
 * Rasterizes `word` as 7 crisp 2x3 Braille cells onto a floating-point [0..1] differential mask.
 * Raised Braille dots are circular 3x3 spectral orbs (peak 1.0); unraised cell slots carry a subtle
 * 1x1 registration pinpoint (0.25) so cell alignment is 100% unambiguous even on sparse letters ('A').
 */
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

  // Top, middle, and bottom Braille row frequency bins (row 0 = highest frequency)
  const rowFreqBins = [25, 17, 9] as const;

  const stampOrb = (tcCenter: number, frCenter: number, peak: number, isRaised: boolean) => {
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

/**
 * Generates ~90 deterministic common-mode decoy radar pips (identical in L and R!).
 * In L or R alone, these pips blend indistinguishably with the Braille dots so no pattern
 * can be read from a single channel; in (L - R), every decoy pip cancels to exact 0!
 */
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
        const w = dtc === 0 && dfr === 0 ? 1 : Math.abs(dtc) + Math.abs(dfr) === 1 ? 0.72 : 0.35;
        const idx = y * timeCols + x;
        decoy[idx] = Math.max(decoy[idx], strength * w);
      }
    }
  }
  return decoy;
}

function encodeStereoWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Blob {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataByteLength = numSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sL = Math.max(-1, Math.min(1, left[i]));
    const sR = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, sL < 0 ? sL * 0x8000 : sL * 0x7fff, true);
    view.setInt16(offset + 2, sR < 0 ? sR * 0x8000 : sR * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

let cachedIntercept: SynthesizedIntercept | null = null;
let cachedSpectrogram: SpectrogramGrid | null = null;

export function getSynthesizedIntercept(): SynthesizedIntercept {
  if (cachedIntercept) return cachedIntercept;

  const sampleRate = 16000;
  const timeCols = 112;
  const samplesPerCol = 640; // 40ms per column -> 4.48s total
  const totalSamples = timeCols * samplesPerCol;
  const durationSec = totalSamples / sampleRate;
  const freqRows = 35;

  const brailleMask = buildBrailleMask(SPECTROGRAM_ANSWER, timeCols, freqRows);
  const decoyPips = buildCommonModeDecoyPips(timeCols, freqRows);

  // Build L and R amplitude grids [freqRows x timeCols]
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
        // Keep base camouflage comfortably inside [0.34..0.66] so L (+0.26*sig) and R (-0.26*sig)
        // never clip and blend seamlessly into the surrounding radar clutter + decoy pips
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

  // Fast 4096-entry sine lookup table
  const LUT_SIZE = 4096;
  const LUT_MASK = LUT_SIZE - 1;
  const sinLut = new Float32Array(LUT_SIZE);
  for (let i = 0; i < LUT_SIZE; i++) {
    sinLut[i] = Math.sin((i / LUT_SIZE) * Math.PI * 2);
  }

  const leftPcm = new Float32Array(totalSamples);
  const rightPcm = new Float32Array(totalSamples);

  // Carrier frequencies spaced cleanly from 960 Hz to 6400 Hz (160 Hz spacing)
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
    else if (i > totalSamples - fadeSamples)
      env *= (totalSamples - i) / fadeSamples;
    leftPcm[i] *= env;
    rightPcm[i] *= env;
  }

  // Compute 76-bar unified stereo waveform envelope peaks for the singular UI deck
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

  const wavBlob = encodeStereoWav(leftPcm, rightPcm, sampleRate);

  cachedIntercept = {
    sampleRate,
    durationSec,
    leftPcm,
    rightPcm,
    wavBlob,
    stereoPeaks,
  };
  return cachedIntercept;
}

/**
 * Computes real Hann-windowed STFT magnitudes directly from the synthesized stereo PCM
 * at the 35 carrier frequencies so the post-solve / dev inspector reflects true DSP output.
 */
export function getComputedSpectrograms(): SpectrogramGrid {
  if (cachedSpectrogram) return cachedSpectrogram;

  const { leftPcm, rightPcm, sampleRate } = getSynthesizedIntercept();
  const timeCols = 112;
  const freqRows = 35;
  const windowSize = 512;
  const hop = 640;

  const hann = new Float32Array(windowSize);
  for (let n = 0; n < windowSize; n++) {
    hann[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (windowSize - 1)));
  }

  const leftMag = new Float32Array(timeCols * freqRows);
  const rightMag = new Float32Array(timeCols * freqRows);
  const diffMag = new Float32Array(timeCols * freqRows);

  let maxChannel = 0.0001;
  let maxDiff = 0.0001;

  for (let fr = 0; fr < freqRows; fr++) {
    const freqHz = 960 + fr * 160;
    const omega = (2 * Math.PI * freqHz) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    const sinW = Math.sin(omega);
    const cosW = Math.cos(omega);

    for (let tc = 0; tc < timeCols; tc++) {
      const start = tc * hop + 64;
      let s1L = 0;
      let s2L = 0;
      let s1R = 0;
      let s2R = 0;

      for (let n = 0; n < windowSize; n++) {
        const idx = Math.min(leftPcm.length - 1, start + n);
        const w = hann[n];
        const s0L = leftPcm[idx] * w + coeff * s1L - s2L;
        s2L = s1L;
        s1L = s0L;

        const s0R = rightPcm[idx] * w + coeff * s1R - s2R;
        s2R = s1R;
        s1R = s0R;
      }

      const reL = s1L - s2L * cosW;
      const imL = s2L * sinW;
      const magL = Math.hypot(reL, imL);

      const reR = s1R - s2R * cosW;
      const imR = s2R * sinW;
      const magR = Math.hypot(reR, imR);

      const outIdx = fr * timeCols + tc;
      leftMag[outIdx] = magL;
      rightMag[outIdx] = magR;
      const d = Math.max(0, magL - magR);
      diffMag[outIdx] = d;

      if (magL > maxChannel) maxChannel = magL;
      if (magR > maxChannel) maxChannel = magR;
      if (d > maxDiff) maxDiff = d;
    }
  }

  for (let i = 0; i < leftMag.length; i++) {
    leftMag[i] /= maxChannel;
    rightMag[i] /= maxChannel;
    diffMag[i] /= maxDiff;
  }

  cachedSpectrogram = {
    timeCols,
    freqRows,
    leftMag,
    rightMag,
    diffMag,
  };
  return cachedSpectrogram;
}
