import { useEffect, useMemo, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import { getStegoQrArtifact, QR_QUIET_ZONE } from '../qrStegoEngine';

type XorLayer = 'xor_full' | 'xor_zoom' | 'corrupted' | 'clean';

/**
 * Interactive Reed-Solomon XOR Deconstruction Viewer (post-solve & [DEV: XOR LAB]).
 * Shows how (C' XOR C) cancels the entire 65x65 decoy QR to zero, revealing a
 * second, scannable 21x21 Halftone QR Code encoding 'VAULT'!
 */
export function QrXorInspector() {
  const artifact = useMemo(() => getStegoQrArtifact(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layer, setLayer] = useState<XorLayer>('xor_full');
  const [paperMode, setPaperMode] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const sizePx = Math.max(260, Math.min(rect.width, rect.height));
      canvas.width = Math.round(sizePx * dpr);
      canvas.height = Math.round(sizePx * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = paperMode ? '#FFFFFF' : '#000000';
      ctx.fillRect(0, 0, sizePx, sizePx);

      const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

      if (layer === 'xor_zoom') {
        // Full-frame scannable 21x21 extracted halftone QR with 4-module quiet zone!
        const total = artifact.innerSize + QR_QUIET_ZONE * 2;
        const step = sizePx / total;

        for (let r = 0; r < artifact.innerSize; r++) {
          for (let c = 0; c < artifact.innerSize; c++) {
            const px = (c + QR_QUIET_ZONE + 0.5) * step;
            const py = (r + QR_QUIET_ZONE + 0.5) * step;

            if (artifact.innerQrMatrix[r][c] === 1) {
              ctx.fillStyle = paperMode
                ? '#000000'
                : `rgb(${pureR}, ${pureG}, ${pureB})`;
              ctx.beginPath();
              ctx.arc(px, py, step * 0.455, 0, Math.PI * 2);
              ctx.fill();
            } else if (!paperMode) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
              ctx.beginPath();
              ctx.arc(px, py, step * 0.1, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        return;
      }

      // 65x65 full matrix view (with 4-module quiet zone)
      const total = artifact.outerSize + QR_QUIET_ZONE * 2;
      const step = sizePx / total;

      for (let r = 0; r < artifact.outerSize; r++) {
        for (let c = 0; c < artifact.outerSize; c++) {
          const px = (c + QR_QUIET_ZONE + 0.5) * step;
          const py = (r + QR_QUIET_ZONE + 0.5) * step;

          if (layer === 'xor_full') {
            const isError = artifact.errorMask[r][c] === 1;
            if (isError) {
              ctx.fillStyle = paperMode
                ? '#000000'
                : `rgb(${pureR}, ${pureG}, ${pureB})`;
              ctx.beginPath();
              ctx.arc(px, py, step * 0.46, 0, Math.PI * 2);
              ctx.fill();
            } else if (!paperMode) {
              // Cancelled outer QR modules fade to ghost pinpoints
              ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
              ctx.beginPath();
              ctx.arc(px, py, step * 0.11, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            const bit =
              layer === 'corrupted'
                ? artifact.corruptedMatrix[r][c]
                : artifact.cleanOuterMatrix[r][c];
            if (bit === 1) {
              ctx.fillStyle = paperMode
                ? '#000000'
                : `rgba(${pureR}, ${pureG}, ${pureB}, 0.92)`;
              ctx.beginPath();
              ctx.arc(px, py, step * 0.44, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [artifact, layer, paperMode]);

  const maxErr = Math.max(...artifact.rsBlockErrors);

  return (
    <div className="flex w-full flex-col items-center gap-3 select-none">
      <div className="flex w-full max-w-[460px] flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
          {layer === 'xor_zoom'
            ? 'EXTRACTED QR // 21×21'
            : layer === 'xor_full'
              ? "RESIDUAL // C' ⊕ C"
              : layer === 'corrupted'
                ? "SPECIMEN // C'"
                : 'CLEAN DECOY // C'}
        </span>

        <div className="flex flex-wrap items-center gap-1">
          {(['corrupted', 'clean', 'xor_full', 'xor_zoom'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setLayer(m)}
              className={`cq-mono-slashed cursor-pointer border px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] uppercase transition-colors ${
                layer === m
                  ? 'border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] font-medium text-[var(--cq-bg-void)]'
                  : 'border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
              }`}
            >
              {m === 'corrupted'
                ? "C'"
                : m === 'clean'
                  ? 'C'
                  : m === 'xor_full'
                    ? "C'⊕C"
                    : '21×21'}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPaperMode((p) => !p)}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
            title="Invert halftone polarity for phone scanning"
          >
            {paperMode ? 'DARK' : 'LIGHT'}
          </button>
        </div>
      </div>

      <div className="relative aspect-square w-full max-w-[460px] border border-[var(--cq-ink-pure)] bg-black p-3 sm:p-4">
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>

      <div className="flex w-full max-w-[460px] items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          INNER V01-M QR ({artifact.flippedModulesCount} DOTS)
        </span>
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase">
          PEAK RS ERR: {maxErr} / {artifact.maxBytesPerBlock}B
        </span>
      </div>
    </div>
  );
}
