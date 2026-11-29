import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import {
  computeSpectrogramFromPcm,
  decodeStereoWavBase64,
  type SpectrogramPublicPayload,
} from '../audioSynth';

type SpecMode = 'diff' | 'left' | 'right';

export interface SpectrogramDiffViewerProps {
  interceptData: SpectrogramPublicPayload;
}

/**
 * Real STFT halftone spectrogram analyzer computed directly from the fetched stereo WAV.
 */
export function SpectrogramDiffViewer({
  interceptData,
}: SpectrogramDiffViewerProps) {
  const spec = useMemo(() => {
    const decoded = decodeStereoWavBase64(
      interceptData.wavBase64,
      interceptData.sampleRate,
      interceptData.durationSec,
    );
    return computeSpectrogramFromPcm(
      decoded.leftPcm,
      decoded.rightPcm,
      decoded.sampleRate,
    );
  }, [interceptData]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<SpecMode>('diff');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.clearRect(0, 0, width, height);

      const padX = 16;
      const padY = 16;
      const plotW = Math.max(1, width - padX * 2);
      const plotH = Math.max(1, height - padY * 2);

      const cellW = plotW / spec.timeCols;
      const cellH = plotH / spec.freqRows;
      const maxDotR = Math.min(cellW, cellH) * 0.48;

      const data =
        mode === 'left'
          ? spec.leftMag
          : mode === 'right'
            ? spec.rightMag
            : spec.diffMag;

      const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;
      const [midR, midG, midB] = THEME_TOKENS.rgb.inkMid;

      for (let fr = 0; fr < spec.freqRows; fr++) {
        const py = padY + (spec.freqRows - 1 - fr + 0.5) * cellH;
        for (let tc = 0; tc < spec.timeCols; tc++) {
          const val = data[fr * spec.timeCols + tc];
          const threshold = mode === 'diff' ? 0.12 : 0.08;
          if (val <= threshold) continue;

          const norm = Math.min(1, (val - threshold) / (1 - threshold));
          const radius = maxDotR * Math.pow(norm, 0.78);
          if (radius < 0.4) continue;

          const px = padX + (tc + 0.5) * cellW;
          const mix = Math.min(1, norm * 1.15);
          const r = Math.round(midR + (pureR - midR) * mix);
          const g = Math.round(midG + (pureG - midG) * mix);
          const b = Math.round(midB + (pureB - midB) * mix);
          const alpha = 0.35 + norm * 0.65;

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [mode, spec]);

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
          STFT SPECTROGRAM //{' '}
          {mode === 'diff'
            ? 'S(L) − S(R)'
            : mode === 'left'
              ? 'S(LEFT)'
              : 'S(RIGHT)'}
        </span>

        <div className="flex items-center gap-1">
          {(['left', 'right', 'diff'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`cq-mono-slashed cursor-pointer border px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] uppercase transition-colors ${
                mode === m
                  ? 'border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] font-medium text-[var(--cq-bg-void)]'
                  : 'border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
              }`}
            >
              {m === 'left' ? 'CH.L' : m === 'right' ? 'CH.R' : 'L − R'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative aspect-[16/9] w-full border border-[var(--cq-ink-pure)] bg-black">
        <canvas ref={canvasRef} className="h-full w-full" />
        <span className="cq-mono-slashed pointer-events-none absolute top-2.5 left-3 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-faint)]">
          6.4 KHZ
        </span>
        <span className="cq-mono-slashed pointer-events-none absolute bottom-2.5 left-3 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-faint)]">
          0.9 KHZ
        </span>
      </div>
    </div>
  );
}
