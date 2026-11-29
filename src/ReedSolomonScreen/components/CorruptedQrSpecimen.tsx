import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import { getStegoQrArtifact, QR_QUIET_ZONE } from '../qrStegoEngine';

type Polarity = 'obsidian' | 'paper';

/**
 * Renders the scannable Version 12-H Corrupted QR Code strictly in circular halftone dots!
 * Includes subtle idle halftone breathing + cursor proximity lens (stabilizing when hovered
 * for instant smartphone camera scanning), polarity switch, PNG export, and 0/1 JSON copy.
 */
export function CorruptedQrSpecimen() {
  const artifact = useMemo(() => getStegoQrArtifact(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [polarity, setPolarity] = useState<Polarity>('obsidian');
  const [hovered, setHovered] = useState<{ r: number; c: number } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const polarityRef = useRef<Polarity>(polarity);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  useEffect(() => {
    polarityRef.current = polarity;
  }, [polarity]);

  const totalModules = artifact.outerSize + QR_QUIET_ZONE * 2; // 73 x 73 with quiet zone

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let sizePx = 440;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizePx = Math.max(280, rect.width);
      canvas.width = Math.round(sizePx * dpr);
      canvas.height = Math.round(sizePx * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

    const render = (nowMs: number) => {
      const t = nowMs * 0.001;
      const isPaper = polarityRef.current === 'paper';
      const step = sizePx / totalModules;
      const ptr = pointerRef.current;

      // Ground fill (4-module quiet zone around the 65x65 halftone grid)
      ctx.fillStyle = isPaper ? '#FFFFFF' : '#000000';
      ctx.fillRect(0, 0, sizePx, sizePx);

      for (let r = 0; r < artifact.outerSize; r++) {
        const py = (r + QR_QUIET_ZONE + 0.5) * step;

        for (let c = 0; c < artifact.outerSize; c++) {
          const px = (c + QR_QUIET_ZONE + 0.5) * step;
          const bit = artifact.corruptedMatrix[r][c];
          const isFunc = artifact.outerFuncMask[r][c];

          if (bit === 1) {
            // Subtle halftone breathing wave when idle; locks rock-steady when hovered for scanning
            const ambientWave = ptr.active
              ? 0
              : Math.sin(r * 0.21 + c * 0.19 - t * 1.6) * 0.032;

            // Cursor lens subtly crisps nearby halftone dots
            let lensBoost = 0;
            if (ptr.active) {
              const dist = Math.hypot(px - ptr.x, py - ptr.y);
              if (dist < 72) {
                lensBoost = (1 - dist / 72) * 0.04;
              }
            }

            // Functional finders/alignments have crisp 0.47 radius so camera locks immediately
            const baseRatio = isFunc ? 0.475 : 0.435;
            const radius = Math.max(
              0.8,
              step * Math.min(0.49, baseRatio + ambientWave + lensBoost),
            );

            if (isPaper) {
              ctx.fillStyle = '#000000';
            } else {
              const alpha = isFunc ? 0.99 : 0.91 + lensBoost * 2;
              ctx.fillStyle = `rgba(${pureR}, ${pureG}, ${pureB}, ${Math.min(1, alpha).toFixed(3)})`;
            }

            ctx.beginPath();
            ctx.arc(px, py, radius, 0, Math.PI * 2);
            ctx.fill();
          } else if (!isPaper) {
            // Ultra-faint halftone registration pinpoints in dark mode
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.beginPath();
            ctx.arc(px, py, step * 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [artifact, totalModules]);

  const handleDownloadPng = () => {
    // Export a high-resolution halftone dot PNG
    const offscreen = document.createElement('canvas');
    const step = 12;
    const dim = totalModules * step;
    offscreen.width = dim;
    offscreen.height = dim;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const isPaper = polarity === 'paper';
    ctx.fillStyle = isPaper ? '#FFFFFF' : '#000000';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = isPaper ? '#000000' : '#FFFFFF';

    for (let r = 0; r < artifact.outerSize; r++) {
      for (let c = 0; c < artifact.outerSize; c++) {
        if (artifact.corruptedMatrix[r][c] === 1) {
          const isFunc = artifact.outerFuncMask[r][c];
          ctx.beginPath();
          ctx.arc(
            (c + QR_QUIET_ZONE + 0.5) * step,
            (r + QR_QUIET_ZONE + 0.5) * step,
            step * (isFunc ? 0.475 : 0.44),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }

    const url = offscreen.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'artifact_07_halftone_qr.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopyMatrix = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(artifact.corruptedMatrix),
      );
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-3 select-none">
      {/* Top Specimen Toolbar */}
      <div className="flex w-full max-w-[460px] flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          SPECIMEN // 65×65
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setPolarity((p) => (p === 'obsidian' ? 'paper' : 'obsidian'))
            }
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
            title="Switch halftone contrast polarity if needed for camera scanner"
          >
            {polarity === 'obsidian' ? 'INK: LIGHT' : 'INK: DARK'}
          </button>
          <button
            type="button"
            onClick={handleCopyMatrix}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
          >
            {copiedJson ? 'COPIED 0/1' : 'COPY MATRIX'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-2.5 py-1 text-[length:var(--cq-text-micro)] font-semibold tracking-[var(--cq-tracking-mono)] text-[var(--cq-bg-void)] uppercase transition-colors hover:bg-transparent hover:text-[var(--cq-ink-pure)]"
          >
            ↓ PNG
          </button>
        </div>
      </div>

      {/* Framed Halftone QR Specimen */}
      <div className="relative w-full max-w-[460px] border border-[var(--cq-border-mid)] bg-black p-3 sm:p-4">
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

        <canvas
          ref={canvasRef}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            pointerRef.current = { x: px, y: py, active: true };

            const mx =
              Math.floor((px / rect.width) * totalModules) - QR_QUIET_ZONE;
            const my =
              Math.floor((py / rect.height) * totalModules) - QR_QUIET_ZONE;
            if (
              mx >= 0 &&
              mx < artifact.outerSize &&
              my >= 0 &&
              my < artifact.outerSize
            ) {
              setHovered({ r: my, c: mx });
            } else {
              setHovered(null);
            }
          }}
          onPointerLeave={() => {
            pointerRef.current.active = false;
            setHovered(null);
          }}
          className="aspect-square w-full cursor-crosshair"
        />
      </div>

      {/* Bottom Module Telemetry */}
      <div className="flex w-full max-w-[460px] items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {hovered
            ? `MOD (${hovered.c.toString().padStart(2, '0')}, ${hovered.r.toString().padStart(2, '0')}) // BIT:${artifact.corruptedMatrix[hovered.r][hovered.c]}`
            : 'HALFTONE MATRIX // 65×65'}
        </span>
      </div>
    </div>
  );
}
