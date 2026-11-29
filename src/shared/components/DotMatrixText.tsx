import { useMemo } from 'react';
import { GLYPHS_5X7 } from './dotMatrixGlyphs';

export interface DotMatrixTextProps {
  text: string;
  /** Center-to-center spacing of dots in SVG units */
  pitch?: number;
  /** Base dot radius ratio relative to pitch (default 0.37) */
  dotRatio?: number;
  /** Appends a tapering variable-radius halftone dissipation wing on the right */
  withHalftoneWing?: boolean;
  className?: string;
  ariaLabel?: string;
}

interface DotSpec {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
}

export function DotMatrixText({
  text,
  pitch = 6,
  dotRatio = 0.38,
  withHalftoneWing = false,
  className = '',
  ariaLabel,
}: DotMatrixTextProps) {
  const { dots, svgWidth, svgHeight } = useMemo(() => {
    const upper = text.toUpperCase();
    const computedDots: DotSpec[] = [];
    const baseR = pitch * dotRatio;
    const charCols = 5;
    const gapCols = 2;

    let cursorCol = 0;
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      if (ch === ' ') {
        cursorCol += 4;
        continue;
      }
      const rows = GLYPHS_5X7[ch] ?? GLYPHS_5X7['-'];
      for (let r = 0; r < 7; r++) {
        const mask = rows[r];
        for (let c = 0; c < charCols; c++) {
          if ((mask >> (charCols - 1 - c)) & 1) {
            computedDots.push({
              cx: (cursorCol + c + 0.5) * pitch,
              cy: (r + 0.5) * pitch,
              r: baseR,
              opacity: 1,
            });
          }
        }
      }
      cursorCol += charCols + (i < upper.length - 1 ? gapCols : 0);
    }

    // Iconic tapering halftone wedge homage (like the 007 gun-barrel halftone fade)
    if (withHalftoneWing) {
      const wingStartCol = cursorCol + 2;
      const wingCols = 11;
      for (let wc = 0; wc < wingCols; wc++) {
        // Taper height as columns move right
        const maxRowsForCol = Math.max(1, Math.ceil(6 - wc * 0.52));
        for (let wr = 0; wr < maxRowsForCol; wr++) {
          const progressX = wc / (wingCols - 1);
          const progressY = wr / 6;
          const falloff = Math.max(0.2, 1 - progressX * 0.62 - progressY * 0.32);
          computedDots.push({
            cx: (wingStartCol + wc * 1.35 + 0.5) * pitch,
            cy: (wr * 1.12 + 0.5) * pitch,
            r: baseR * falloff,
            opacity: Math.max(0.35, falloff),
          });
        }
      }
      cursorCol = wingStartCol + Math.ceil(wingCols * 1.35);
    }

    return {
      dots: computedDots,
      svgWidth: Math.max(pitch, cursorCol * pitch),
      svgHeight: 7 * pitch,
    };
  }, [text, pitch, dotRatio, withHalftoneWing]);

  return (
    <svg
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      width={svgWidth}
      height={svgHeight}
      role="img"
      aria-label={ariaLabel ?? text}
      className={`block overflow-visible fill-[var(--cq-ink-pure)] ${className}`}
    >
      {dots.map((d, idx) => (
        <circle
          key={idx}
          cx={d.cx}
          cy={d.cy}
          r={d.r}
          fillOpacity={d.opacity}
        />
      ))}
    </svg>
  );
}
