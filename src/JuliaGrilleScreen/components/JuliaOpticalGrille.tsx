import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import {
  evaluateGrilleIllumination,
  getBakedCipherGrille,
  GRILLE_GRID_SIZE,
  JULIA_TARGETS,
  renderMonochromeJulia,
  smoothstep,
  type JuliaTargetSpec,
} from '../juliaEngine';

export interface JuliaOpticalGrilleProps {
  cRe: number;
  cIm: number;
}

const JULIA_RES = 220;

/**
 * 21x21 Optical Cipher Grille layered over the live monochrome Julia Set,
 * with temporal brightness smoothing so letters transition fluidly without flicker.
 */
export function JuliaOpticalGrille({ cRe, cIm }: JuliaOpticalGrilleProps) {
  const grille = useMemo(() => getBakedCipherGrille(), []);
  const juliaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lettersCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const juliaImgDataRef = useRef<ImageData | null>(null);

  const cRef = useRef({ re: cRe, im: cIm });
  const targetScoresRef = useRef<Float32Array>(
    new Float32Array(GRILLE_GRID_SIZE * GRILLE_GRID_SIZE),
  );
  const targetBoostRef = useRef<Float32Array>(
    new Float32Array(GRILLE_GRID_SIZE * GRILLE_GRID_SIZE),
  );
  const smoothBoostRef = useRef<Float32Array>(
    new Float32Array(GRILLE_GRID_SIZE * GRILLE_GRID_SIZE),
  );
  const smoothScoresRef = useRef<Float32Array>(
    new Float32Array(GRILLE_GRID_SIZE * GRILLE_GRID_SIZE),
  );

  const thumbRefs = useRef<Array<HTMLCanvasElement | null>>([null, null, null]);
  const inspectCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inspectedTarget, setInspectedTarget] =
    useState<JuliaTargetSpec | null>(null);

  // Render the 3 static target silhouette thumbnails once on mount
  useEffect(() => {
    JULIA_TARGETS.forEach((t, idx) => {
      const cnv = thumbRefs.current[idx];
      if (!cnv) return;
      const ctx = cnv.getContext('2d');
      if (!ctx) return;
      renderMonochromeJulia(ctx, cnv.width, t.c.re, t.c.im, true);
    });
  }, []);

  // Render enlarged target silhouette when inspecting
  useEffect(() => {
    if (!inspectedTarget) return;
    const cnv = inspectCanvasRef.current;
    if (!cnv) return;
    const ctx = cnv.getContext('2d');
    if (!ctx) return;
    renderMonochromeJulia(
      ctx,
      cnv.width,
      inspectedTarget.c.re,
      inspectedTarget.c.im,
      true,
    );
  }, [inspectedTarget]);

  // Update background Julia canvas & target illumination weights when c changes
  useEffect(() => {
    cRef.current = { re: cRe, im: cIm };
    const jCanvas = juliaCanvasRef.current;
    if (jCanvas) {
      const jCtx = jCanvas.getContext('2d');
      if (jCtx) {
        if (!juliaImgDataRef.current) {
          juliaImgDataRef.current = jCtx.createImageData(JULIA_RES, JULIA_RES);
        }
        renderMonochromeJulia(
          jCtx,
          JULIA_RES,
          cRe,
          cIm,
          false,
          juliaImgDataRef.current,
        );
      }
    }

    const { scores, peakBoost } = evaluateGrilleIllumination(cRe, cIm);
    targetScoresRef.current = scores;
    targetBoostRef.current = peakBoost;
  }, [cRe, cIm]);

  // Smooth 60fps optical letter interpolation loop (eliminates swift flickering)
  useEffect(() => {
    const lCanvas = lettersCanvasRef.current;
    if (!lCanvas) return;
    const lCtx = lCanvas.getContext('2d');
    if (!lCtx) return;

    let size = 360;
    const resize = () => {
      const rect = lCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = Math.max(220, rect.width);
      lCanvas.width = Math.round(size * dpr);
      lCanvas.height = Math.round(size * dpr);
      lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(lCanvas);

    let rafId = 0;
    const total = grille.letters.length;

    const renderLoop = () => {
      const sBoost = smoothBoostRef.current;
      const tBoost = targetBoostRef.current;
      const sScores = smoothScoresRef.current;
      const tScores = targetScoresRef.current;

      // Damped temporal smoothing (~140ms optical persistence)
      for (let i = 0; i < total; i++) {
        sBoost[i] += (tBoost[i] - sBoost[i]) * 0.16;
        sScores[i] += (tScores[i] - sScores[i]) * 0.2;
      }

      lCtx.clearRect(0, 0, size, size);

      const pad = 6;
      const step = (size - pad * 2) / GRILLE_GRID_SIZE;
      const baseFontPx = Math.max(9.5, Math.min(13.5, step * 0.62));

      lCtx.textAlign = 'center';
      lCtx.textBaseline = 'middle';

      for (let i = 0; i < total; i++) {
        const { r, col } = grille.coords[i];
        const cx = pad + (col + 0.5) * step;
        const cy = pad + (r + 0.5) * step;
        const ch = grille.letters[i];
        const s = sScores[i];
        const pb = sBoost[i];

        if (pb > 0.12) {
          const alpha = 0.28 + pb * 0.72;
          const fontPx = baseFontPx * (1.05 + pb * 0.3);
          lCtx.save();
          lCtx.font = `700 ${fontPx.toFixed(1)}px ${THEME_TOKENS.fonts.mono}`;
          if (pb > 0.35) {
            lCtx.shadowColor = 'rgba(255, 255, 255, 0.95)';
            lCtx.shadowBlur = 6 + pb * 11;
          }
          lCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha).toFixed(3)})`;
          lCtx.fillText(ch, cx, cy);
          lCtx.restore();
        } else {
          const bodyHint = smoothstep(0.38, 0.85, s) * 0.15;
          const alpha = 0.06 + bodyHint;
          lCtx.font = `500 ${baseFontPx.toFixed(1)}px ${THEME_TOKENS.fonts.mono}`;
          lCtx.fillStyle = `rgba(229, 229, 229, ${alpha.toFixed(3)})`;
          lCtx.fillText(ch, cx, cy);
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [grille]);

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          OPTICAL GRILLE // 21×21 CIPHER
        </span>
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)]">
          z ∈ [−1.5, 1.5]²
        </span>
      </div>

      {/* 1:1 Optical Grille Stage */}
      <div className="relative mx-auto aspect-square w-full max-w-[400px] border border-[var(--cq-border-mid)] bg-black">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] z-20 h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-20 h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
        />

        <canvas
          ref={juliaCanvasRef}
          width={JULIA_RES}
          height={JULIA_RES}
          className="absolute inset-0 h-full w-full"
        />
        <canvas
          ref={lettersCanvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Inline Target Silhouette Inspection Overlay */}
        {inspectedTarget && (
          <div
            onClick={() => setInspectedTarget(null)}
            className="absolute inset-0 z-30 flex cursor-pointer flex-col justify-between bg-[rgba(5,5,5,0.94)] p-3"
          >
            <div className="cq-mono-slashed flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-1.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] uppercase">
              <span className="text-[var(--cq-ink-pure)]">
                TARGET {inspectedTarget.id} // {inspectedTarget.name}
              </span>
              <span className="text-[var(--cq-ink-muted)]">[CLOSE ✕]</span>
            </div>
            <canvas
              ref={inspectCanvasRef}
              width={280}
              height={280}
              className="mx-auto aspect-square h-[82%] w-auto border border-[var(--cq-border-subtle)]"
            />
            <span className="cq-mono-slashed text-center text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
              MATCH SILHOUETTE → READ 04 LIT GLYPHS
            </span>
          </div>
        )}
      </div>

      {/* Three Target Silhouette Strip */}
      <div className="mx-auto grid w-full max-w-[400px] grid-cols-3 gap-2">
        {JULIA_TARGETS.map((target, idx) => {
          const isInspected = inspectedTarget?.id === target.id;
          return (
            <button
              key={target.id}
              type="button"
              onClick={() =>
                setInspectedTarget((prev) =>
                  prev?.id === target.id ? null : target,
                )
              }
              className={`group flex cursor-pointer items-center gap-2 border p-1.5 text-left transition-colors ${
                isInspected
                  ? 'border-[var(--cq-ink-pure)] bg-[rgba(244,244,242,0.08)]'
                  : 'border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] hover:border-[var(--cq-border-mid)]'
              }`}
            >
              <canvas
                ref={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                width={72}
                height={72}
                className="h-10 w-10 shrink-0 border border-[var(--cq-border-subtle)] bg-black"
              />
              <div className="min-w-0">
                <div className="cq-mono-slashed text-[10px] font-semibold tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-pure)]">
                  STAGE {target.id}
                </div>
                <div className="cq-mono-slashed truncate text-[9px] text-[var(--cq-ink-muted)]">
                  04 CHARS
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
