import { useEffect, useMemo, useRef, useState } from 'react';
import { getSynthesizedIntercept } from '../audioSynth';

/**
 * Singular surveillance audio intercept player for Level 05 (The Dissonance).
 * Plays the synthesized 16kHz stereo WAV through a single unified halftone waveform
 * without exposing explicit Left / Right channel rails or solo buttons.
 */
export function AudioInterceptDeck() {
  const intercept = useMemo(() => getSynthesizedIntercept(), []);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startedAtRef = useRef<number>(0);
  const offsetSecRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  const stopPlayback = (resetOffset = false) => {
    window.cancelAnimationFrame(rafRef.current);
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try {
        sourceRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (resetOffset) {
      offsetSecRef.current = 0;
      setProgress(0);
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      if (sourceRef.current) {
        sourceRef.current.onended = null;
        try {
          sourceRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  const startPlayback = async (fromSec: number) => {
    stopPlayback(false);

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext({
        sampleRate: intercept.sampleRate,
      });
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const buffer = ctx.createBuffer(
      2,
      intercept.leftPcm.length,
      intercept.sampleRate,
    );
    buffer.getChannelData(0).set(intercept.leftPcm);
    buffer.getChannelData(1).set(intercept.rightPcm);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const clampedStart = Math.max(
      0,
      Math.min(intercept.durationSec - 0.05, fromSec),
    );
    offsetSecRef.current = clampedStart;
    startedAtRef.current = ctx.currentTime;

    source.onended = () => {
      window.cancelAnimationFrame(rafRef.current);
      offsetSecRef.current = 0;
      setProgress(0);
      setIsPlaying(false);
    };

    source.start(0, clampedStart);
    sourceRef.current = source;
    setIsPlaying(true);

    const tick = () => {
      if (!audioCtxRef.current) return;
      const elapsed =
        offsetSecRef.current +
        (audioCtxRef.current.currentTime - startedAtRef.current);
      const ratio = Math.min(1, elapsed / intercept.durationSec);
      setProgress(ratio);
      if (ratio < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (isPlaying && audioCtxRef.current) {
      offsetSecRef.current +=
        audioCtxRef.current.currentTime - startedAtRef.current;
      stopPlayback(false);
    } else {
      void startPlayback(offsetSecRef.current);
    }
  };

  const handleDownloadWav = () => {
    const url = URL.createObjectURL(intercept.wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'intercept_05_stereo.wav';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const currentSec = (progress * intercept.durationSec).toFixed(2);
  const totalSec = intercept.durationSec.toFixed(2);

  return (
    <div className="flex w-full flex-col gap-3 select-none">
      {/* Top Specimen Bar ("STEREO" remains the sole subtle clue) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          INTERCEPT_05.WAV // 16KHZ STEREO
        </span>

        <button
          type="button"
          onClick={handleDownloadWav}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-3 py-1 text-[length:var(--cq-text-micro)] font-semibold tracking-[var(--cq-tracking-label)] text-[var(--cq-bg-void)] uppercase transition-colors hover:bg-transparent hover:text-[var(--cq-ink-pure)]"
        >
          ↓ DOWNLOAD .WAV
        </button>
      </div>

      {/* Singular Unified Halftone Waveform Frame */}
      <div className="relative border border-[var(--cq-border-mid)] bg-black px-4 py-7 sm:px-6 sm:py-9">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
        />

        {/* Subtle Center Zero-Crossing Axis Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-1/2 border-t border-dashed border-white/12 sm:inset-x-6"
        />

        <div
          role="slider"
          tabIndex={0}
          aria-label="Seek audio position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(
              0,
              Math.min(1, (e.clientX - rect.left) / rect.width),
            );
            const seekSec = ratio * intercept.durationSec;
            offsetSecRef.current = seekSec;
            setProgress(ratio);
            if (isPlaying) {
              void startPlayback(seekSec);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              const delta = e.key === 'ArrowRight' ? 0.05 : -0.05;
              const nextRatio = Math.max(0, Math.min(1, progress + delta));
              offsetSecRef.current = nextRatio * intercept.durationSec;
              setProgress(nextRatio);
            }
          }}
          className="relative z-10 grid h-28 cursor-pointer items-center gap-[3px]"
          style={{
            gridTemplateColumns: `repeat(${intercept.stereoPeaks.length}, minmax(0, 1fr))`,
          }}
        >
          {intercept.stereoPeaks.map((pk, idx) => {
            const barRatio = idx / intercept.stereoPeaks.length;
            const isPast = barRatio <= progress && (isPlaying || progress > 0);
            const dotsCount = Math.max(1, Math.round(pk * 11));
            return (
              <div
                key={idx}
                className="flex h-full flex-col items-center justify-center gap-[3.5px]"
              >
                {Array.from({ length: dotsCount }, (_, d) => (
                  <span
                    key={d}
                    className={`h-[3.5px] w-[3.5px] rounded-full transition-colors duration-150 ${
                      isPast
                        ? 'bg-[var(--cq-ink-pure)]'
                        : 'bg-[var(--cq-ink-muted)] opacity-55'
                    }`}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Singular Transport Bar */}
      <div className="flex items-center justify-between gap-3 border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3.5 py-2.5">
        <button
          type="button"
          onClick={togglePlay}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] px-3.5 py-1 text-[length:var(--cq-text-xs)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase transition-colors hover:bg-[var(--cq-ink-pure)] hover:text-[var(--cq-bg-void)]"
        >
          {isPlaying ? '❚❚ PAUSE' : '▶ PLAY'}
        </button>

        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
          {currentSec}s / {totalSec}s
        </span>
      </div>
    </div>
  );
}
