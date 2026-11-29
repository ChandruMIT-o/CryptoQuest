import { useEffect, useRef, useState } from 'react';

export interface DifficultyIndicatorProps {
  /** Current puzzle level from 1 (easiest) to 10 (hardest) */
  level: number;
  className?: string;
}

const DIFFICULTY_TIERS: readonly string[] = [
  'WARMUP',
  'NOVICE',
  'UNEASY',
  'TACTICAL',
  'HOSTILE',
  'SEVERE',
  'BRUTAL',
  'EXTREME',
  'NIGHTMARE',
  'IMPOSSIBLE',
];

/**
 * Prominent Brutalist Threat Tachometer & Live 60fps Seismic Oscilloscope.
 * Combines a stark inverted monochrome header stamp, a live scrolling ECG/seismic
 * stress waveform, and 10 angled ascending power blades (with hazard hatching on
 * the extreme 08–10 zone). Scrubbing across blades 01–10 previews how intense
 * the gauntlet gets.
 */
export function DifficultyIndicator({
  level,
  className = '',
}: DifficultyIndicatorProps) {
  const clampedLevel = Math.max(1, Math.min(10, Math.round(level)));
  const [previewLevel, setPreviewLevel] = useState<number | null>(null);

  const activeLevel = previewLevel ?? clampedLevel;
  const isPreviewing = previewLevel !== null && previewLevel !== clampedLevel;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeLevelRef = useRef<number>(activeLevel);

  useEffect(() => {
    activeLevelRef.current = activeLevel;
  }, [activeLevel]);

  // Live 60fps Monochrome Phosphor Seismograph / Stress Trace
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let width = 104;
    let height = 42;
    let rafId = 0;
    let phase = 0;
    let smoothLvl = activeLevelRef.current;
    let lastMs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(60, rect.width);
      height = Math.max(28, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const sampleWave = (xNorm: number, ph: number, lvl: number): number => {
      const intensity = (lvl - 1) / 9; // 0.0 (Lv 1) -> 1.0 (Lv 10)

      // Periodic P-Q-R-S cardiac / sonar spike train (accelerates with difficulty)
      const cycleFreq = 1.15 + intensity * 3.1;
      const u = ((xNorm * cycleFreq + ph) % 1 + 1) % 1;

      const mainSpike =
        Math.exp(-Math.pow((u - 0.5) / (0.055 - intensity * 0.024), 2)) *
        (0.36 + intensity * 0.62);
      const qDip =
        -Math.exp(-Math.pow((u - 0.42) / 0.032, 2)) *
        (0.14 + intensity * 0.34);
      const sDip =
        -Math.exp(-Math.pow((u - 0.58) / 0.036, 2)) *
        (0.18 + intensity * 0.42);

      // High-frequency seismic tremor harmonics that awaken on harder chambers
      const tremor =
        intensity *
        intensity *
        (Math.sin((xNorm * 29 + ph * 11) * Math.PI * 2) * 0.32 +
          Math.cos((xNorm * 47 - ph * 17) * Math.PI * 2) * 0.24);

      const raw = mainSpike + qDip + sDip + tremor;
      return Math.max(-0.94, Math.min(0.94, raw));
    };

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;

      smoothLvl += (activeLevelRef.current - smoothLvl) * 0.14;
      const speed = 0.45 + ((smoothLvl - 1) / 9) * 1.85;
      if (!prefersReducedMotion) {
        phase += dt * speed;
      }

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      // Subtle oscilloscope graticule lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.moveTo(width * 0.5, 0);
      ctx.lineTo(width * 0.5, height);
      ctx.stroke();

      // Upper & lower clipping rails when difficulty >= 8
      if (smoothLvl >= 7.5) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(width, 4);
        ctx.moveTo(0, height - 4);
        ctx.lineTo(width, height - 4);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Main crisp white phosphor trace (fades slightly at left tail, brightest at leading right head)
      const midY = height * 0.5;
      const ampY = height * 0.43;

      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.65;
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(255, 255, 255, 0.65)';
      ctx.shadowBlur = smoothLvl >= 7 ? 6 : 3;

      ctx.beginPath();
      const steps = Math.max(48, Math.floor(width));
      let headY = midY;
      for (let i = 0; i <= steps; i++) {
        const xNorm = i / steps;
        const x = xNorm * width;
        const y = midY - sampleWave(xNorm, phase, smoothLvl) * ampY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        if (i === steps) headY = y;
      }
      ctx.stroke();

      // Bright leading phosphor dot on right edge
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(width - 2.5, headY, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const tierName = DIFFICULTY_TIERS[activeLevel - 1] ?? DIFFICULTY_TIERS[0];
  const paddedActive = activeLevel.toString().padStart(2, '0');
  const isHighDanger = activeLevel >= 8;

  return (
    <div
      onPointerLeave={() => setPreviewLevel(null)}
      aria-label={`Difficulty ${clampedLevel} of 10: ${DIFFICULTY_TIERS[clampedLevel - 1]}`}
      className={`relative flex w-full flex-col border bg-black select-none sm:w-[375px] md:w-[410px] ${
        isHighDanger
          ? 'border-white shadow-[0_0_28px_rgba(255,255,255,0.14)]'
          : 'border-[rgba(255,255,255,0.42)]'
      } ${className}`}
    >
      {/* Crisp Architectural Corner Crosshairs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-[1px] -left-[1px] z-10 h-2 w-2 border-t-2 border-l-2 border-white"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-[1px] -right-[1px] z-10 h-2 w-2 border-t-2 border-r-2 border-white"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-10 h-2 w-2 border-b-2 border-l-2 border-white"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-10 h-2 w-2 border-r-2 border-b-2 border-white"
      />

      {/* High-Contrast Top Brutalist Header Strip */}
      <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.28)] bg-[#070707]">
        <span className="cq-mono-slashed bg-white px-2.5 py-1 text-[10px] font-bold tracking-[0.2em] text-black uppercase">
          {isPreviewing ? 'PREVIEW SCALE' : 'DIFFICULTY'}
        </span>

        <div className="cq-mono-slashed flex items-center gap-2.5 pr-3 text-[11px] tracking-[0.16em] uppercase">
          {isHighDanger && (
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 bg-white"
              style={{ animation: 'cq-blink 0.9s infinite' }}
            />
          )}
          <span className="font-semibold text-white">{tierName}</span>
          <span className="text-[var(--cq-ink-muted)]">//</span>
          <span className="font-bold text-white">{paddedActive}·10</span>
        </div>
      </div>

      {/* Main Tactical Gauge Deck: Left Live Seismograph + Right 10 Slanted Power Blades */}
      <div className="grid grid-cols-[98px_1fr] items-center gap-3 p-2.5 sm:grid-cols-[108px_1fr] sm:gap-3.5 sm:px-3 sm:py-2.5">
        {/* Live 60fps Seismic Oscilloscope */}
        <div className="relative h-[42px] w-full overflow-hidden border border-[rgba(255,255,255,0.32)] bg-black">
          <canvas ref={canvasRef} className="h-full w-full block" />
        </div>

        {/* 10 Angled Brutalist Tachometer Blades */}
        <div
          className="flex flex-col gap-1.5"
          title="Scrub across 01–10 to preview difficulty escalation"
        >
          <div className="grid h-[30px] grid-cols-10 items-end gap-[5px] px-1">
            {Array.from({ length: 10 }, (_, idx) => {
              const stepNum = idx + 1;
              const isLit = stepNum <= activeLevel;
              const isCurrentTrue = stepNum === clampedLevel;
              const isDangerZone = stepNum >= 8;
              // Steeply rising monolithic ramp from 42% up to 100% height
              const heightPct = Math.round(42 + (idx / 9) * 58);

              return (
                <button
                  key={stepNum}
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onPointerEnter={() => setPreviewLevel(stepNum)}
                  style={{
                    height: `${heightPct}%`,
                    backgroundImage:
                      !isLit && isDangerZone
                        ? 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.25) 0 2px, transparent 2px 5px)'
                        : undefined,
                  }}
                  className={`relative w-full -skew-x-12 cursor-crosshair border transition-all duration-150 focus:outline-none ${
                    isLit
                      ? stepNum === activeLevel
                        ? 'border-white bg-white shadow-[0_0_12px_rgba(255,255,255,0.6)]'
                        : 'border-white bg-white'
                      : isDangerZone
                        ? 'border-[rgba(255,255,255,0.45)] bg-black'
                        : 'border-[rgba(255,255,255,0.28)] bg-black hover:border-white/60'
                  }`}
                >
                  {/* True level marker notch underneath when previewing other tiers */}
                  {isPreviewing && isCurrentTrue && (
                    <span className="pointer-events-none absolute right-0 -bottom-[5px] left-0 h-[2px] bg-white" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Crisp Bottom Scale Ruler */}
          <div className="cq-mono-slashed flex items-center justify-between px-0.5 text-[9px] leading-none tracking-[0.14em] text-[var(--cq-ink-muted)] uppercase">
            <span className={activeLevel === 1 ? 'text-white' : ''}>01 · MIN</span>
            <span>······</span>
            <span className={isHighDanger ? 'font-semibold text-white' : ''}>
              10 · MAX
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
