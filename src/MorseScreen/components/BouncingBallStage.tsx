import { useEffect, useRef } from 'react';
import { THEME_TOKENS } from '../../shared';
import type { MorseSymbol } from '../morseConfig';

export interface BouncingBallStageProps {
  isTransmitting: boolean;
  /** Progress [0..1] of current ball bounce when the kinetic channel pulses, or null */
  ballBounceState: { symbol: MorseSymbol; progress: number } | null;
  speedMultiplier: 1 | 0.7;
  onToggleTransmit: () => void;
  onToggleSpeed: () => void;
}

interface FloorRipple {
  bornMs: number;
  strength: number;
}

interface GhostSample {
  y: number;
  rx: number;
  ry: number;
  alpha: number;
}

/**
 * Central kinetic chamber for Level 01 (The Cliche).
 * Renders a 3D rotating halftone sphere with realistic ballistic gravity,
 * launch/landing squash-and-stretch, stroboscopic motion trails, and
 * expanding perspective floor shockwaves—with zero border strobing on Step 6.
 */
export function BouncingBallStage({
  isTransmitting,
  ballBounceState,
  speedMultiplier,
  onToggleTransmit,
  onToggleSpeed,
}: BouncingBallStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bounceRef = useRef(ballBounceState);

  useEffect(() => {
    bounceRef.current = ballBounceState;
  }, [ballBounceState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let rafId = 0;
    let lastMs = performance.now();
    let spinPhase = 0;
    let wasBouncing = false;
    let lastBounceSymbol: MorseSymbol = '.';
    let postLandCompressMs = 0;

    const ripples: FloorRipple[] = [];
    const ghosts: GhostSample[] = [];
    let lastGhostMs = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;
    const [midR, midG, midB] = THEME_TOKENS.rgb.inkMid;

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;

      ctx.clearRect(0, 0, width, height);

      const floorY = height * 0.81;
      const centerX = width * 0.5;
      const ballRadius = Math.min(width, height) * 0.105;

      // Perspective floor stage grid & horizon line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width * 0.1, floorY);
      ctx.lineTo(width * 0.9, floorY);
      ctx.stroke();

      // Subtle perspective floor depth ticks beneath the drop zone
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      for (let i = -4; i <= 4; i++) {
        const topX = centerX + i * (width * 0.055);
        const botX = centerX + i * (width * 0.088);
        ctx.moveTo(topX, floorY);
        ctx.lineTo(botX, Math.min(height - 4, floorY + height * 0.13));
      }
      ctx.stroke();

      const bounce = bounceRef.current;

      // Detect launch & touchdown transitions to spawn expanding floor shockwaves
      if (bounce && !wasBouncing) {
        lastBounceSymbol = bounce.symbol;
        ripples.push({
          bornMs: nowMs,
          strength: bounce.symbol === '-' ? 0.9 : 0.5,
        });
      } else if (!bounce && wasBouncing) {
        // Touchdown impact shockwave + elastic post-landing compression
        ripples.push({
          bornMs: nowMs,
          strength: lastBounceSymbol === '-' ? 1.0 : 0.62,
        });
        postLandCompressMs = nowMs;
      }
      wasBouncing = Boolean(bounce);

      // Compute vertical ballistic trajectory & elastic squash-and-stretch
      let jumpOffset = 0;
      let squashX = 1;
      let squashY = 1;
      let normalizedSpeed = 0;

      if (bounce) {
        const p = Math.max(0, Math.min(1, bounce.progress));
        const isDah = bounce.symbol === '-';
        const peakHeight = isDah ? height * 0.57 : height * 0.19;

        // Crisp Launch crouch (0..0.07) -> True Gravity Parabola (0.07..0.94) -> Touchdown cushion (0.94..1)
        if (p < 0.07) {
          const c = Math.sin((p / 0.07) * Math.PI);
          const compress = isDah ? 0.24 : 0.15;
          squashX = 1 + c * compress;
          squashY = 1 - c * compress * 0.85;
          jumpOffset = 0;
        } else if (p > 0.94) {
          const c = Math.sin(((p - 0.94) / 0.06) * Math.PI * 0.5);
          const compress = isDah ? 0.24 : 0.14;
          squashX = 1 + c * compress;
          squashY = 1 - c * compress * 0.85;
          jumpOffset = 0;
        } else {
          const fp = (p - 0.07) / 0.87; // normalized flight [0..1]
          // Exact Newtonian gravity parabola: 4 * t * (1 - t)
          const parabola = 4 * fp * (1 - fp);
          jumpOffset = parabola * peakHeight;

          // Instantaneous vertical speed |1 - 2*fp|: fastest near ground, weightless 0 at apex!
          normalizedSpeed = Math.abs(1 - 2 * fp);
          const stretchAmt = normalizedSpeed * (isDah ? 0.18 : 0.09);
          squashX = 1 - stretchAmt * 0.58;
          squashY = 1 + stretchAmt;
        }

        spinPhase += dt * (isDah ? 3.2 : 1.9);
      } else {
        // Elastic post-touchdown damped settle bounce on the floor (160ms)
        const sinceLand = nowMs - postLandCompressMs;
        if (postLandCompressMs > 0 && sinceLand < 180) {
          const u = sinceLand / 180;
          const damp = Math.exp(-u * 5.5) * Math.sin(u * Math.PI * 2);
          const amp = lastBounceSymbol === '-' ? 0.22 : 0.13;
          squashX = 1 + damp * amp;
          squashY = 1 - damp * amp * 0.82;
        }
        spinPhase += dt * 0.48;
      }

      const rx = ballRadius * squashX;
      const ry = ballRadius * squashY;
      const centerY = floorY - ry - jumpOffset;

      // Record stroboscopic motion-trail ghosts while airborne
      if (bounce && jumpOffset > 4 && nowMs - lastGhostMs > 28) {
        lastGhostMs = nowMs;
        ghosts.push({
          y: centerY,
          rx,
          ry,
          alpha: 0.14 + normalizedSpeed * 0.16,
        });
        if (ghosts.length > 5) ghosts.shift();
      } else if (!bounce && ghosts.length > 0) {
        for (let i = ghosts.length - 1; i >= 0; i--) {
          ghosts[i].alpha *= 0.8;
          if (ghosts[i].alpha < 0.02) ghosts.splice(i, 1);
        }
      }

      // 1. Render Expanding Floor Impact Shockwave Ellipses
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ageSec = (nowMs - ripples[i].bornMs) / 1000;
        if (ageSec > 0.58) {
          ripples.splice(i, 1);
          continue;
        }
        const progress = ageSec / 0.58;
        const ease = 1 - Math.pow(1 - progress, 2.4);
        const rX = ballRadius * (0.85 + ease * 2.8 * ripples[i].strength);
        const rY = Math.max(2.5, rX * 0.16);
        const alpha = (1 - progress) * 0.52 * ripples[i].strength;

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.ellipse(centerX, floorY + 2, rX, rY, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2. Ground Contact Shadow (tightens on contact, shrinks & softens with altitude)
      const heightRatio = Math.min(1, jumpOffset / Math.max(1, height * 0.57));
      const shadowRx = ballRadius * squashX * (1.06 - heightRatio * 0.62);
      const shadowAlpha = 0.48 * (1 - heightRatio * 0.78);
      ctx.fillStyle = `rgba(255, 255, 255, ${shadowAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        floorY + 2,
        Math.max(3, shadowRx),
        Math.max(1.5, 3.2 * (1 - heightRatio * 0.5)),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // 3. Render Stroboscopic Motion-Trail Ghosts behind the airborne sphere
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        const ageWeight = (i + 1) / (ghosts.length + 1);
        const a = g.alpha * ageWeight;
        if (a < 0.025) continue;
        ctx.strokeStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.ellipse(centerX, g.y, g.rx * 0.92, g.ry * 0.92, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 4. Render 3D Rotating Chiaroscuro Halftone Sphere
      const dotStep = 5.2;
      const gridHalfX = Math.ceil((rx * 1.15) / dotStep);
      const gridHalfY = Math.ceil((ry * 1.15) / dotStep);
      const cosSpin = Math.cos(spinPhase);
      const sinSpin = Math.sin(spinPhase);

      for (let gy = -gridHalfY; gy <= gridHalfY; gy++) {
        for (let gx = -gridHalfX; gx <= gridHalfX; gx++) {
          const lx = (gx * dotStep) / Math.max(1, rx);
          const ly = (gy * dotStep) / Math.max(1, ry);
          const r2 = lx * lx + ly * ly;
          if (r2 > 1) continue;

          const lz = Math.sqrt(1 - r2);

          // Subtle rotating latitude/longitude seam shading so 3D rotation is palpable
          const rotX = lx * cosSpin + lz * sinSpin;
          const rotZ = -lx * sinSpin + lz * cosSpin;
          const lonBand = Math.sin(Math.atan2(rotX, rotZ) * 6) * 0.06;

          // Raking top-left key light + crisp grazing Fresnel rim light
          const ndotl = Math.max(0, lx * -0.46 + ly * -0.58 + lz * 0.67);
          const rim = Math.pow(1 - lz, 2.5) * 0.52;
          const kineticGlow = bounce ? 0.1 + normalizedSpeed * 0.08 : 0;
          const lum = Math.max(
            0,
            Math.min(
              1,
              Math.pow(ndotl, 1.12) * 0.96 + rim + lonBand + kineticGlow,
            ),
          );

          if (lum < 0.07) continue;
          const dotR = dotStep * 0.47 * Math.pow(lum, 0.78);
          const mix = Math.min(1, lum * 1.12);
          const cr = Math.round(midR + (pureR - midR) * mix);
          const cg = Math.round(midG + (pureG - midG) * mix);
          const cb = Math.round(midB + (pureB - midB) * mix);

          ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.42 + lum * 0.58).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(
            centerX + gx * dotStep,
            centerY + gy * dotStep,
            dotR,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="flex w-full flex-col gap-3 select-none">
      {/* Central Chamber Canvas (Static border — never flashes on Step 6!) */}
      <div className="relative aspect-[16/9] w-full border border-[var(--cq-border-mid)] bg-black">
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

        <div
          aria-hidden="true"
          className="cq-halftone-strip h-2 w-full border-b border-[var(--cq-border-subtle)] opacity-35"
        />

        <canvas ref={canvasRef} className="h-[calc(100%-8px)] w-full" />
      </div>

      {/* Bottom Transport Controls (Manual Single-Shot Transmit) */}
      <div className="flex items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3.5 py-2.5">
        <button
          type="button"
          onClick={onToggleTransmit}
          className={`cq-mono-slashed cursor-pointer border px-4 py-1.5 text-[length:var(--cq-text-xs)] font-semibold tracking-[var(--cq-tracking-label)] uppercase transition-colors ${
            isTransmitting
              ? 'border-white bg-white text-black hover:bg-transparent hover:text-white'
              : 'border-[var(--cq-ink-pure)] text-[var(--cq-ink-pure)] hover:bg-[var(--cq-ink-pure)] hover:text-[var(--cq-bg-void)]'
          }`}
        >
          {isTransmitting ? '■ ABORT SIGNAL' : '▶ TRANSMIT'}
        </button>

        <button
          type="button"
          onClick={onToggleSpeed}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
        >
          RATE: {speedMultiplier === 1 ? '1.0×' : '0.7×'}
        </button>
      </div>
    </div>
  );
}
