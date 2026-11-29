import { useEffect, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import {
  buildCatalogJsonString,
  LOOP_DURATION_SEC,
  STAR_RECORDS,
  type InternalStarRecord,
} from '../starCatalog';

/**
 * Interactive 3D Night-Sky Observatory over a 20.0s loop.
 * - Dragging shifts observer parallax laterally so nearby vs deep-field stars reveal 3D depth.
 * - Stars flash asynchronously at their observed timestamps t_obs,k in crisp halftone flares.
 * - Exports catalog.json for external light-cone delay reversal.
 */
export function StarfieldSkyCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeSec, setTimeSec] = useState(0);
  const [hoveredStar, setHoveredStar] = useState<InternalStarRecord | null>(
    null,
  );
  const [copiedJson, setCopiedJson] = useState(false);

  const isPlayingRef = useRef(isPlaying);
  const timeSecRef = useRef(0);
  const camOffsetRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const projectedCacheRef = useRef<
    Array<{ sx: number; sy: number; star: InternalStarRecord }>
  >([]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 520;
    let height = 300;
    let rafId = 0;
    let lastMs = performance.now();
    let lastUiSyncMs = 0;

    let dragging = false;
    let dragStart = { x: 0, y: 0, camX: 0, camY: 0 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(260, rect.width);
      height = Math.max(180, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      dragStart = {
        x: e.clientX,
        y: e.clientY,
        camX: camOffsetRef.current.targetX,
        camY: camOffsetRef.current.targetY,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (dragging) {
        const dx = (e.clientX - dragStart.x) / Math.max(1, width);
        const dy = (e.clientY - dragStart.y) / Math.max(1, height);
        camOffsetRef.current.targetX = Math.max(
          -1.15,
          Math.min(1.15, dragStart.camX - dx * 2.2),
        );
        camOffsetRef.current.targetY = Math.max(
          -0.85,
          Math.min(0.85, dragStart.camY + dy * 1.6),
        );
      } else {
        // Hit-test closest projected star for hover telemetry
        let best: InternalStarRecord | null = null;
        let bestDist = 14;
        for (const item of projectedCacheRef.current) {
          const d = Math.hypot(px - item.sx, py - item.sy);
          if (d < bestDist) {
            bestDist = d;
            best = item.star;
          }
        }
        setHoveredStar(best);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

    const render = (nowMs: number) => {
      const dt = Math.min(0.08, (nowMs - lastMs) / 1000);
      lastMs = nowMs;

      if (isPlayingRef.current) {
        timeSecRef.current = (timeSecRef.current + dt) % LOOP_DURATION_SEC;
      }

      if (nowMs - lastUiSyncMs > 65) {
        lastUiSyncMs = nowMs;
        setTimeSec(timeSecRef.current);
      }

      // Smooth camera parallax interpolation
      const cam = camOffsetRef.current;
      cam.x += (cam.targetX - cam.x) * 0.12;
      cam.y += (cam.targetY - cam.y) * 0.12;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      // Subtle celestial RA / Dec graticule reticle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 1; gx < 6; gx++) {
        const x = (width * gx) / 6;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let gy = 1; gy < 4; gy++) {
        const y = (height * gy) / 4;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Center optical crosshair
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(width * 0.5 - 8, height * 0.5);
      ctx.lineTo(width * 0.5 + 8, height * 0.5);
      ctx.moveTo(width * 0.5, height * 0.5 - 8);
      ctx.lineTo(width * 0.5, height * 0.5 + 8);
      ctx.stroke();

      const curT = timeSecRef.current;
      const fovScaleX = width * 0.84;
      const fovScaleY = height * 1.32;

      const nextCache: Array<{
        sx: number;
        sy: number;
        star: InternalStarRecord;
      }> = [];

      for (let i = 0; i < STAR_RECORDS.length; i++) {
        const st = STAR_RECORDS[i];
        const u = (st.x_ls - cam.x) / st.z_ls;
        const v = (st.y_ls - cam.y) / st.z_ls;
        const sx = width * 0.5 + u * fovScaleX;
        const sy = height * 0.5 - v * fovScaleY;

        nextCache.push({ sx, sy, star: st });
        if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16)
          continue;

        // Compute cyclic flash delta since t_obs_s
        let delta = curT - st.t_obs_s;
        if (delta < -LOOP_DURATION_SEC * 0.5) delta += LOOP_DURATION_SEC;
        if (delta > LOOP_DURATION_SEC * 0.5) delta -= LOOP_DURATION_SEC;

        // Sharp attack (30ms), smooth 1.1s cooling ember trail across 1,680 stars
        let flash = 0;
        if (delta >= -0.03 && delta <= 1.15) {
          flash =
            delta < 0
              ? (delta + 0.03) / 0.03
              : Math.exp(-delta * 4.2);
        }

        // Keep un-flashed stars whisper-faint so only active optical transients dominate the sky
        const depthFactor = Math.max(0.2, 1 - (st.z_ls - 3.2) / 15.5);
        const baseR = 0.65 + depthFactor * 0.4;
        const radius = baseR + flash * 3.1;
        const alpha = Math.min(1, 0.055 + depthFactor * 0.055 + flash * 0.9);

        // Expanding halftone shock ring on transient peak
        if (flash > 0.45) {
          const ringR = 3 + (1 - flash) * 9;
          ctx.strokeStyle = `rgba(${pureR}, ${pureG}, ${pureB}, ${(flash * 0.38).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp 4-point diffraction spike
          const spike = 3 + flash * 5.5;
          ctx.beginPath();
          ctx.moveTo(sx - spike, sy);
          ctx.lineTo(sx + spike, sy);
          ctx.moveTo(sx, sy - spike);
          ctx.lineTo(sx, sy + spike);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${pureR}, ${pureG}, ${pureB}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      projectedCacheRef.current = nextCache;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const handleDownloadCatalog = () => {
    const blob = new Blob([buildCatalogJsonString()], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(buildCatalogJsonString());
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="flex w-full flex-col gap-3 select-none">
      {/* Top Specimen Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          DEEP-FIELD // {STAR_RECORDS.length} STARS (LS)
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyJson}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
          >
            {copiedJson ? 'COPIED JSON' : 'COPY JSON'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCatalog}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-3 py-1 text-[length:var(--cq-text-micro)] font-semibold tracking-[var(--cq-tracking-label)] text-[var(--cq-bg-void)] uppercase transition-colors hover:bg-transparent hover:text-[var(--cq-ink-pure)]"
          >
            ↓ CATALOG.JSON
          </button>
        </div>
      </div>

      {/* Framed 3D Sky Viewport (Expanded Deep-Field Observatory) */}
      <div className="relative h-[clamp(320px,54dvh,620px)] w-full border border-[var(--cq-border-mid)] bg-black">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] z-10 h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] z-10 h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-10 h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-10 h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
        />

        <canvas
          ref={canvasRef}
          onPointerLeave={() => setHoveredStar(null)}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />

        <span className="cq-mono-slashed pointer-events-none absolute right-3 bottom-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-faint)] uppercase">
          DRAG: 3D PARALLAX
        </span>
      </div>

      {/* Custom Observatory Chronometer Scrubber & Telemetry */}
      <div className="flex flex-col gap-2.5 border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3.5">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`cq-mono-slashed shrink-0 cursor-pointer border px-3.5 py-1.5 text-[length:var(--cq-text-xs)] font-semibold tracking-[var(--cq-tracking-label)] uppercase transition-colors ${
              isPlaying
                ? 'border-white bg-white text-black hover:bg-transparent hover:text-white'
                : 'border-[var(--cq-ink-pure)] text-[var(--cq-ink-pure)] hover:bg-[var(--cq-ink-pure)] hover:text-[var(--cq-bg-void)]'
            }`}
          >
            {isPlaying ? '❚❚ PAUSE' : '▶ PLAY'}
          </button>

          {/* Bespoke Vernier Chronometer Timeline Scrubber */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Observation timestamp"
            aria-valuemin={0}
            aria-valuemax={LOOP_DURATION_SEC}
            aria-valuenow={Number(timeSec.toFixed(2))}
            onPointerDown={(e) => {
              const track = e.currentTarget;
              track.setPointerCapture(e.pointerId);
              const updateFromClientX = (clientX: number) => {
                const rect = track.getBoundingClientRect();
                const ratio = Math.max(
                  0,
                  Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)),
                );
                const nextT = ratio * LOOP_DURATION_SEC;
                timeSecRef.current = nextT;
                setTimeSec(nextT);
              };
              updateFromClientX(e.clientX);

              const onMove = (ev: PointerEvent) => {
                if (ev.pointerId === e.pointerId) {
                  updateFromClientX(ev.clientX);
                }
              };
              const onUp = (ev: PointerEvent) => {
                if (ev.pointerId === e.pointerId) {
                  track.removeEventListener('pointermove', onMove);
                  track.removeEventListener('pointerup', onUp);
                  track.removeEventListener('pointercancel', onUp);
                }
              };
              track.addEventListener('pointermove', onMove);
              track.addEventListener('pointerup', onUp);
              track.addEventListener('pointercancel', onUp);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const step = e.shiftKey ? 0.05 : 0.25;
                const delta = e.key === 'ArrowRight' ? step : -step;
                const nextT = Math.max(
                  0,
                  Math.min(LOOP_DURATION_SEC, timeSecRef.current + delta),
                );
                timeSecRef.current = nextT;
                setTimeSec(nextT);
              }
            }}
            className="group relative flex h-10 flex-1 cursor-ew-resize touch-none items-center border border-[var(--cq-border-mid)] bg-black px-2.5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white"
          >
            {/* Inner Track Area */}
            <div className="relative h-full w-full">
              {/* Etched Vernier Ruler Graduations (40 ticks = every 0.5s; major every 2.0s) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-end justify-between pb-1"
              >
                {Array.from({ length: 41 }, (_, idx) => {
                  const isMajor = idx % 4 === 0;
                  const isMid = idx % 2 === 0;
                  const tickRatio = idx / 40;
                  const isPassed =
                    tickRatio <= timeSec / LOOP_DURATION_SEC;
                  return (
                    <span
                      key={idx}
                      className={`w-[1px] transition-colors duration-75 ${
                        isMajor
                          ? 'h-3'
                          : isMid
                            ? 'h-2'
                            : 'h-1'
                      } ${
                        isPassed
                          ? isMajor
                            ? 'bg-white/85'
                            : 'bg-white/45'
                          : isMajor
                            ? 'bg-white/30'
                            : 'bg-white/14'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Major Second Scale Markers along Top Edge */}
              <div
                aria-hidden="true"
                className="cq-mono-slashed pointer-events-none absolute inset-x-0 top-1 flex justify-between text-[8px] leading-none text-white/35"
              >
                <span>00S</span>
                <span>05S</span>
                <span>10S</span>
                <span>15S</span>
                <span>20S</span>
              </div>

              {/* Center Baseline Axis + Swept Luminous Progress Bar */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-white/14"
              />
              <div
                aria-hidden="true"
                style={{
                  width: `${Math.min(100, Math.max(0, (timeSec / LOOP_DURATION_SEC) * 100)).toFixed(2)}%`,
                }}
                className="pointer-events-none absolute top-1/2 left-0 h-[2px] -translate-y-1/2 bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]"
              />

              {/* Precision Optical Vernier Reticle Thumb */}
              <div
                aria-hidden="true"
                style={{
                  left: `${Math.min(100, Math.max(0, (timeSec / LOOP_DURATION_SEC) * 100)).toFixed(2)}%`,
                }}
                className="pointer-events-none absolute inset-y-0 -translate-x-1/2 flex flex-col items-center justify-between"
              >
                <span className="h-1.5 w-2.5 bg-white" />
                <span className="h-full w-[1.5px] bg-white shadow-[0_0_10px_#ffffff]" />
                <span className="h-2.5 w-2.5 rotate-45 border border-black bg-white transition-transform duration-150 group-hover:scale-125" />
                <span className="h-1.5 w-2.5 bg-white" />
              </div>
            </div>
          </div>

          <div className="cq-mono-slashed shrink-0 border border-[var(--cq-border-subtle)] bg-black px-2.5 py-1.5 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-pure)]">
            t = {timeSec.toFixed(2).padStart(5, '0')}s{' '}
            <span className="text-[var(--cq-ink-muted)]">/ 20.00s</span>
          </div>
        </div>

        <div className="cq-mono-slashed flex items-center justify-between border-t border-[var(--cq-border-subtle)] pt-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {hoveredStar ? (
            <>
              <span className="text-[var(--cq-ink-pure)]">
                {hoveredStar.id} // ({hoveredStar.x_ls.toFixed(2)},{' '}
                {hoveredStar.y_ls.toFixed(2)}, {hoveredStar.z_ls.toFixed(2)}) LS
              </span>
              <span>t_obs = {hoveredStar.t_obs_s.toFixed(3)}s</span>
            </>
          ) : (
            <>
              <span>OBSERVER ORIGIN (0, 0, 0)</span>
              <span>HOVER STAR FOR TELEMETRY</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
