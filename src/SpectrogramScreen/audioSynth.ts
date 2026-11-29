export interface SpectrogramPublicPayload {
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly wavBase64: string;
  readonly stereoPeaks: readonly number[];
}

export interface DecodedWavAudio {
  readonly sampleRate: number;
  readonly durationSec: number;
  readonly leftPcm: Float32Array;
  readonly rightPcm: Float32Array;
  readonly wavBytes: Uint8Array<ArrayBuffer>;
}

export interface SpectrogramGrid {
  readonly timeCols: number;
  readonly freqRows: number;
  readonly leftMag: Float32Array;
  readonly rightMag: Float32Array;
  readonly diffMag: Float32Array;
}

export function decodeBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = window.atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function decodeStereoWavBase64(
  wavBase64: string,
  sampleRate: number,
  durationSec: number,
): DecodedWavAudio {
  const wavBytes = decodeBase64ToBytes(wavBase64);
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  const dataByteLen = Math.max(0, wavBytes.byteLength - 44);
  const numSamples = Math.floor(dataByteLen / 4);
  const leftPcm = new Float32Array(numSamples);
  const rightPcm = new Float32Array(numSamples);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const lInt = view.getInt16(offset, true);
    const rInt = view.getInt16(offset + 2, true);
    leftPcm[i] = lInt < 0 ? lInt / 0x8000 : lInt / 0x7fff;
    rightPcm[i] = rInt < 0 ? rInt / 0x8000 : rInt / 0x7fff;
    offset += 4;
  }

  return {
    sampleRate,
    durationSec,
    leftPcm,
    rightPcm,
    wavBytes,
  };
}

/**
 * Pure client-side Hann-windowed STFT magnitude analyzer on fetched stereo PCM.
 */
export function computeSpectrogramFromPcm(
  leftPcm: Float32Array,
  rightPcm: Float32Array,
  sampleRate: number,
): SpectrogramGrid {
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

  return {
    timeCols,
    freqRows,
    leftMag,
    rightMag,
    diffMag,
  };
}
