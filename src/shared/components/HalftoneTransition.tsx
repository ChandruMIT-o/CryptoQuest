import { useEffect, useMemo, useRef } from 'react';
import { GLYPHS_5X7 } from './dotMatrixGlyphs';

export interface HalftoneTransitionProps {
  /** Monotonically increasing transition ID; 0 means idle */
  transitionId: number;
  /** Next chamber numeral ('01'..'10') */
  targetNumber?: string;
  /** Next chamber title ('THE COLONY', etc.) */
  targetName?: string;
  /** Fired right when the curtain locks into full pitch-black occlusion */
  onMidpointSwap: () => void;
  /** Fired when the 8-second reveal dissolve finishes */
  onComplete: () => void;
}

// 8.0-Second Slow Meditative Chiaroscuro Timeline
const ENGULF_MS = 2550;
const SANCTUARY_MS = 3150;
const PART_MS = 2300;
const TOTAL_MS = ENGULF_MS + SANCTUARY_MS + PART_MS; // 8000ms (8.0s)

interface NumeralPinDot {
  x: number;
  y: number;
  baseR: number;
  normX: number;
  normY: number;
  maxAlpha: number;
}

interface TitleGlyphDot {
  /** Normalized grid column offset from horizontal center of entire title */
  relCol: number;
  /** Normalized grid row offset from vertical center (-3..+3) */
  relRow: number;
  /** Distance of parent character from middle character (0 = center, 1 = outer edge) */
  charCenterDist: number;
  /** Row fraction 0..1 within 5x7 glyph */
  normY: number;
}

function buildNumeralDots(numStr: string): NumeralPinDot[] {
  const upper = numStr.toUpperCase();
  const pitch = 9.5;
  const baseR = pitch * 0.41;
  const dots: Array<{ col: number; row: number; r: number; a: number }> = [];

  let cursorCol = 0;
  for (let i = 0; i < upper.length; i++) {
    const glyph = GLYPHS_5X7[upper[i]] ?? GLYPHS_5X7['0'];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if ((glyph[r] >> (4 - c)) & 1) {
          dots.push({ col: cursorCol + c, row: r, r: baseR, a: 1 });
        }
      }
    }
    cursorCol += 5 + (i < upper.length - 1 ? 2 : 0);
  }

  // Append signature tapering halftone wing
  const wingStart = cursorCol + 2;
  const wingCols = 10;
  for (let wc = 0; wc < wingCols; wc++) {
    const maxRows = Math.max(1, Math.ceil(6 - wc * 0.55));
    for (let wr = 0; wr < maxRows; wr++) {
      const px = wc / (wingCols - 1);
      const py = wr / 6;
      const falloff = Math.max(0.22, 1 - px * 0.62 - py * 0.32);
      dots.push({
        col: wingStart + wc * 1.32,
        row: wr * 1.12,
        r: baseR * falloff,
        a: Math.max(0.35, falloff),
      });
    }
  }

  const maxCol = wingStart + wingCols * 1.32;
  const centerCol = maxCol * 0.5;
  const centerRow = 3;

  return dots.map((d) => ({
    x: (d.col - centerCol) * pitch,
    y: (d.row - centerRow) * pitch,
    baseR: d.r,
    normX: d.col / Math.max(1, maxCol),
    normY: d.row / 6,
    maxAlpha: d.a,
  }));
}

function buildTitleGlyphDots(titleStr: string): {
  dots: TitleGlyphDot[];
  totalCols: number;
} {
  const upper = titleStr.trim().toUpperCase();
  if (!upper) return { dots: [], totalCols: 1 };

  const raw: Array<{ col: number; row: number; charIdx: number }> = [];
  const charCols = 5;
  const gapCols = 2;
  let cursorCol = 0;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if (ch === ' ') {
      cursorCol += 4;
      continue;
    }
    const glyph = GLYPHS_5X7[ch] ?? GLYPHS_5X7['-'];
    for (let r = 0; r < 7; r++) {
      const mask = glyph[r];
      for (let c = 0; c < charCols; c++) {
        if ((mask >> (4 - c)) & 1) {
          raw.push({ col: cursorCol + c, row: r, charIdx: i });
        }
      }
    }
    cursorCol += charCols + (i < upper.length - 1 ? gapCols : 0);
  }

  const totalCols = Math.max(1, cursorCol);
  const centerCol = (totalCols - 1) * 0.5;
  const midChar = (upper.length - 1) * 0.5;
  const maxCharDist = Math.max(1, midChar);

  const dots: TitleGlyphDot[] = raw.map((d) => ({
    relCol: d.col - centerCol,
    relRow: d.row - 3,
    charCenterDist: Math.abs(d.charIdx - midChar) / maxCharDist,
    normY: d.row / 6,
  }));

  return { dots, totalCols };
}

function smoothstep01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function easeOutQuart(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 4);
}

/**
 * 8.0-Second Slow Cinematic Halftone Transition with Dual Dotted-Typography Choreography:
 * - Background: Bold 36px-pitch pure-white halftone discs rolling slowly across a rising black veil.
 * - Chamber Number (5x7 Dotted Font): Left-to-right mechanical vertical pin-drop cascade,
 *   floating upward as individual dots on exit.
 * - Chamber Title (5x7 Dotted Font): Center-outward anamorphic horizontal convergence + radial dot bloom
 *   beneath an expanding center horizon rule, drifting horizontally outward as dots contract on exit.
 */
export function HalftoneTransition({
  transitionId,
  targetNumber = '01',
  targetName = '',
  onMidpointSwap,
  onComplete,
}: HalftoneTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const swapRef = useRef(onMidpointSwap);
  const completeRef = useRef(onComplete);

  useEffect(() => {
    swapRef.current = onMidpointSwap;
    completeRef.current = onComplete;
  }, [onMidpointSwap, onComplete]);

  const numeralDots = useMemo(
    () => buildNumeralDots(targetNumber),
    [targetNumber],
  );
  const titleData = useMemo(
    () => buildTitleGlyphDots(targetName),
    [targetName],
  );

  useEffect(() => {
    if (transitionId === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = document.documentElement.clientWidth || window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = document.documentElement.clientWidth || window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let swapped = false;
    let rafId = 0;
    const startMs = performance.now();

    // Large 36px halftone grid (~31px max disc diameter) for bold graphic contrast on black UI
    const gridStep = 36;
    const maxWhiteDotRadius = gridStep * 0.435;

    const tick = (nowMs: number) => {
      const elapsed = nowMs - startMs;

      // Swap underlying screen strictly inside 100% opaque #000000 occlusion
      if (!swapped && elapsed >= ENGULF_MS + 200) {
        swapped = true;
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        swapRef.current();
      }

      if (elapsed >= TOTAL_MS) {
        ctx.clearRect(0, 0, width, height);
        completeRef.current();
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Underlying #000000 occlusion veil
      let blackVeilAlpha = 1;
      if (elapsed < ENGULF_MS) {
        blackVeilAlpha = smoothstep01((elapsed - 220) / (ENGULF_MS - 360));
      } else if (elapsed > ENGULF_MS + SANCTUARY_MS) {
        const openT = (elapsed - ENGULF_MS - SANCTUARY_MS) / PART_MS;
        blackVeilAlpha = 1 - smoothstep01((openT - 0.14) / 0.86);
      }

      if (blackVeilAlpha > 0.002) {
        ctx.fillStyle = `rgba(0, 0, 0, ${blackVeilAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Large Luminous White (#FFFFFF) Halftone Wave Matrix
      const cols = Math.ceil(width / gridStep) + 1;
      const rows = Math.ceil(height / gridStep) + 1;
      const maxDiag = Math.hypot(width * 0.5, height * 0.5) || 1;

      for (let r = 0; r < rows; r++) {
        const cy = r * gridStep + gridStep * 0.5;
        for (let c = 0; c < cols; c++) {
          const cx = c * gridStep + gridStep * 0.5;
          const distNorm =
            Math.hypot(cx - width * 0.5, cy - height * 0.5) / maxDiag;

          let dotFactor = 0;
          let dotAlpha = 0;

          if (elapsed < ENGULF_MS) {
            const p = elapsed / ENGULF_MS;
            const waveDelay = (1 - distNorm) * 0.52;
            const local = (p * 1.44 - waveDelay) / 0.92;
            if (local > 0) {
              const swell = smoothstep01(local / 0.56);
              const centerClear =
                local > 0.56
                  ? smoothstep01((local - 0.56) / 0.44) *
                    (1 - Math.pow(distNorm, 1.85) * 0.42)
                  : 0;
              dotFactor = Math.max(0, swell - centerClear * 0.9);
              dotAlpha = Math.min(1, dotFactor * 0.94);
            }
          } else if (elapsed <= ENGULF_MS + SANCTUARY_MS) {
            const sT = (elapsed - ENGULF_MS) / SANCTUARY_MS;
            const breathe =
              0.8 + 0.2 * Math.sin(sT * Math.PI * 2 + distNorm * 4.2);
            const rimWeight = smoothstep01((distNorm - 0.36) / 0.56);
            dotFactor = rimWeight * 0.46 * breathe;
            dotAlpha = rimWeight * 0.36 * breathe;
          } else {
            const p = (elapsed - ENGULF_MS - SANCTUARY_MS) / PART_MS;
            const waveFront = p * 1.46;
            const delta = waveFront - distNorm * 0.72;
            if (delta > 0 && delta < 0.82) {
              const pulse = Math.sin((delta / 0.82) * Math.PI);
              dotFactor = pulse * 0.92;
              dotAlpha = pulse * 0.86;
            }
          }

          if (dotFactor <= 0.02 || dotAlpha <= 0.015) continue;
          const radius = maxWhiteDotRadius * dotFactor;
          if (radius < 0.6) continue;

          ctx.fillStyle = `rgba(255, 255, 255, ${dotAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const centerX = width * 0.5;
      const centerY = height * 0.5;

      // 3. CHOREOGRAPHY A — LEVEL NUMBER (5x7 Dotted Font): Left-to-Right Vertical Pin-Drop Cascade
      const numEnterStart = ENGULF_MS - 320;
      const numExitStart = ENGULF_MS + SANCTUARY_MS - 380;
      const numExitEnd = ENGULF_MS + SANCTUARY_MS + 420;

      if (elapsed > numEnterStart && elapsed < numExitEnd) {
        const numAnchorY = centerY - 46;

        for (let i = 0; i < numeralDots.length; i++) {
          const d = numeralDots[i];
          const staggerMs = d.normX * 560 + d.normY * 140;
          const inT = easeOutQuart((elapsed - (numEnterStart + staggerMs)) / 620);
          const outT = smoothstep01(
            (elapsed - (numExitStart + d.normX * 320)) / 520,
          );

          const visibility = Math.max(0, inT * (1 - outT));
          if (visibility <= 0.01) continue;

          // Drops crisply from above (-32px -> 0px) on enter; floats upward (0px -> -26px) on exit
          const yOffset = (1 - inT) * -32 - outT * 26;
          const radius = d.baseR * (0.25 + 0.75 * visibility);
          const alpha = d.maxAlpha * visibility;

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(
            centerX + d.x,
            numAnchorY + d.y + yOffset,
            radius,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      // 4. CHOREOGRAPHY B — EXPANDING HORIZON RULE + DOTTED-FONT TITLE (Anamorphic Center-Out Convergence)
      const titleEnterStart = ENGULF_MS + 220;
      const titleExitStart = ENGULF_MS + SANCTUARY_MS - 260;
      const titleExitEnd = ENGULF_MS + SANCTUARY_MS + 500;

      // Center-expanding laser hairline rule
      const ruleIn = easeOutQuart((elapsed - (titleEnterStart - 180)) / 680);
      const ruleOut = smoothstep01((elapsed - titleExitStart) / 520);
      const ruleScale = Math.max(0, ruleIn * (1 - ruleOut));
      if (ruleScale > 0.005) {
        const maxRuleW = Math.min(300, Math.max(160, width * 0.26));
        const curRuleW = maxRuleW * ruleScale;
        ctx.fillStyle = `rgba(255, 255, 255, ${(ruleScale * 0.55).toFixed(3)})`;
        ctx.fillRect(centerX - curRuleW * 0.5, centerY + 12, curRuleW, 1);
      }

      // 5x7 Dotted-Font Chamber Name: Center-Outward Anamorphic Horizontal Convergence + Radial Dot Bloom
      if (
        titleData.dots.length > 0 &&
        elapsed > titleEnterStart &&
        elapsed < titleExitEnd
      ) {
        const titleAnchorY = centerY + 48;
        const maxAllowedWidth = Math.max(220, width - 64);
        const titlePitch = Math.min(
          5.4,
          maxAllowedWidth / Math.max(36, titleData.totalCols * 1.28),
        );
        const titleBaseR = titlePitch * 0.39;

        const spanProgress = Math.max(
          0,
          Math.min(
            1,
            (elapsed - titleEnterStart) / (titleExitEnd - titleEnterStart),
          ),
        );

        // Anamorphic horizontal expansion factor: starts wide (1.58x), converges to crisp 1.0x, then drifts wide (1.24x) on exit
        const converge = easeOutQuart(Math.min(1, spanProgress * 2.05));
        const exitDrift = smoothstep01(
          Math.max(0, (spanProgress - 0.66) / 0.34),
        );
        const horizontalStretch = 1.58 - converge * 0.58 + exitDrift * 0.24;

        // Subtle traveling shimmer across settled dotted letters during sanctuary hold
        const shimmerWave = spanProgress * 4.2;

        for (let i = 0; i < titleData.dots.length; i++) {
          const td = titleData.dots[i];
          // Center-outward stagger: middle glyphs ignite first, sweeping symmetrically outward!
          const charDelay = td.charCenterDist * 460 + Math.abs(td.relRow) * 28;
          const cIn = easeOutQuart(
            (elapsed - (titleEnterStart + charDelay)) / 560,
          );
          const cOut = smoothstep01(
            (elapsed - (titleExitStart + (1 - td.charCenterDist) * 260)) / 480,
          );

          const vis = Math.max(0, cIn * (1 - cOut));
          if (vis <= 0.015) continue;

          // Pure horizontal convergence + radial dot bloom (distinct from vertical numeral pin-drop)
          const dx = td.relCol * titlePitch * horizontalStretch;
          const dy = td.relRow * titlePitch;

          const waveBoost =
            1 +
            0.12 *
              Math.sin(shimmerWave * Math.PI - td.charCenterDist * 3.2) *
              smoothstep01((cIn - 0.8) / 0.2) *
              (1 - cOut);

          const r = titleBaseR * vis * waveBoost;
          if (r < 0.35) continue;

          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, vis * 0.98).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(centerX + dx, titleAnchorY + dy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [transitionId, numeralDots, titleData]);

  if (transitionId === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
