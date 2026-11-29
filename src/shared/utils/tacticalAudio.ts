/**
 * Synthesizes crisp, zero-asset procedural Web Audio feedback cues
 * for dramatic chamber breach unlocks and cipher rejection slams.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedCtx) {
      sharedCtx = new AudioContext();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/** Heavy mechanical lock-jam & dissonant dual-sawtooth rejection thud */
export function playRejectSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Sub-bass impact thud
  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = 'triangle';
  subOsc.frequency.setValueAtTime(125, now);
  subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
  subGain.gain.setValueAtTime(0.24, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  subOsc.connect(subGain);
  subGain.connect(ctx.destination);
  subOsc.start(now);
  subOsc.stop(now + 0.31);

  // 2. Dissonant double-buzz rejection pulse
  [0, 0.11].forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(idx === 0 ? 155 : 132, now + offset);
    gain.gain.setValueAtTime(0.09, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.1);
  });
}

/** Cinematic vault bolt release + rising crystalline harmonic triad */
export function playBreachSound(isFinale = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Crisp mechanical bolt click + deep sub-drop
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(180, now);
  sub.frequency.exponentialRampToValueAtTime(46, now + 0.45);
  subGain.gain.setValueAtTime(0.26, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  sub.connect(subGain);
  subGain.connect(ctx.destination);
  sub.start(now);
  sub.stop(now + 0.5);

  // 2. Ascending cryptographic lock-unseal arpeggio
  const freqs = isFinale
    ? [330, 440, 554.37, 659.25, 880, 1108.73]
    : [330, 493.88, 659.25, 987.77];

  freqs.forEach((hz, i) => {
    const start = now + i * 0.065;
    const dur = isFinale ? 0.65 : 0.45;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  });
}
