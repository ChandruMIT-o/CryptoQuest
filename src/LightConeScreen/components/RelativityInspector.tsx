import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import {
  CONSTELLATION_STROKES,
  STAR_RECORDS,
  TRUE_EMISSION_EPOCH_SEC,
} from '../starCatalog';

/**
 * Post-solve / [DEV: LIGHT-CONE] Relativistic Simultaneity Reconstructor.
 * 1. Displays the t_emit = t_obs - d/c histogram with its towering spike at T* = 3.50s.
 * 2. Projects only the simultaneous T* stars onto the sky plane (x/z, y/z) to reveal 'ZENITH'.
 */
export function RelativityInspector() {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [filterSimultaneous, setFilterSimultaneous] = useState(true);
  const [showLines, setShowLines] = useState(true);

  // Compute 96-bin high-resolution histogram of t_emit across [-15s .. +17s]
  const histogram = useMemo(() => {
    const minT = -15;
    const maxT = 17;
    const binCount = 96;
    const bins = new Array<number>(binCount).fill(0);
    let peakCount = 1;
    let spikeBin = 0;

    for (const st of STAR_RECORDS) {
      const ratio = (st.tEmitSec - minT) / (maxT - minT);
      const b = Math.max(0, Math.min(binCount - 1, Math.floor(ratio * binCount)));
      bins[b] += 1;
      if (bins[b] > peakCount) {
        peakCount = bins[b];
        spikeBin = b;
      }
    }
    return { bins, peakCount, spikeBin };
  }, []);

  const signalCount = useMemo(
    () => STAR_RECORDS.filter((s) => s.isSimultaneousSignal).length,
    [],
  );

  useEffect(() => {
    const canvas = skyCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(260, rect.width);
      const height = Math.max(150, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      const scaleX = width * 0.86;
      const scaleY = height * 1.38;
      const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

      // Optional constellation guide lines connecting simultaneous T* rays
      if (filterSimultaneous && showLines) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (const seg of CONSTELLATION_STROKES) {
          ctx.moveTo(width * 0.5 + seg.u1 * scaleX, height * 0.5 - seg.v1 * scaleY);
          ctx.lineTo(width * 0.5 + seg.u2 * scaleX, height * 0.5 - seg.v2 * scaleY);
        }
        ctx.stroke();
      }

      for (const st of STAR_RECORDS) {
        const isSig =
          Math.abs(st.tEmitSec - TRUE_EMISSION_EPOCH_SEC) < 0.05;
        if (filterSimultaneous && !isSig) continue;

        const sx = width * 0.5 + st.skyU * scaleX;
        const sy = height * 0.5 - st.skyV * scaleY;

        ctx.beginPath();
        if (isSig && filterSimultaneous) {
          ctx.fillStyle = `rgb(${pureR}, ${pureG}, ${pureB})`;
          ctx.arc(sx, sy, 2.9, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = 'rgba(220, 220, 216, 0.55)';
          ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [filterSimultaneous, showLines]);

  return (
    <div className="flex w-full flex-col gap-3 select-none">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
          t_emit = t_obs − d/c // T* = {TRUE_EMISSION_EPOCH_SEC.toFixed(2)}S
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterSimultaneous((v) => !v)}
            className={`cq-mono-slashed cursor-pointer border px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] uppercase transition-colors ${
              filterSimultaneous
                ? 'border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] font-semibold text-[var(--cq-bg-void)]'
                : 'border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
            }`}
          >
            {filterSimultaneous
              ? `ISOLATE T* (${signalCount})`
              : `ALL ${STAR_RECORDS.length} STARS`}
          </button>
          {filterSimultaneous && (
            <button
              type="button"
              onClick={() => setShowLines((v) => !v)}
              className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
            >
              {showLines ? 'LINES: ON' : 'LINES: OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Sky Tangent Plane (x/z, y/z) Projection */}
      <div className="relative h-[clamp(260px,42dvh,480px)] w-full border border-[var(--cq-ink-pure)] bg-black">
        <canvas ref={skyCanvasRef} className="h-full w-full" />
        <span className="cq-mono-slashed pointer-events-none absolute right-3 bottom-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          SKY PROJECTION (x/z, y/z)
        </span>
      </div>

      {/* Emission Epoch Histogram */}
      <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3">
        <div className="cq-mono-slashed mb-2 flex items-center justify-between text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          <span>EMISSION HISTOGRAM N(t_emit)</span>
          <span className="text-[var(--cq-ink-pure)]">
            SPIKE @ T* = +3.50S ({signalCount} STARS)
          </span>
        </div>

        <div
          className="grid h-14 items-end gap-[2px]"
          style={{
            gridTemplateColumns: `repeat(${histogram.bins.length}, minmax(0, 1fr))`,
          }}
        >
          {histogram.bins.map((count, idx) => {
            const hPct = Math.max(4, Math.round((count / histogram.peakCount) * 100));
            const isSpike = idx === histogram.spikeBin;
            return (
              <div
                key={idx}
                style={{ height: `${hPct}%` }}
                className={
                  isSpike
                    ? 'bg-[var(--cq-ink-pure)] shadow-[0_0_8px_rgba(244,244,242,0.7)]'
                    : 'bg-[var(--cq-ink-faint)] opacity-65'
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
