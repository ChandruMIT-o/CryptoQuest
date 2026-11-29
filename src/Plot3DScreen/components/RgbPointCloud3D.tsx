import { useEffect, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import { RGB_SWATCH_SEQUENCE } from '../rgbShapeData';

const CUBE_CORNERS: ReadonlyArray<readonly [number, number, number]> = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

const CUBE_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

/**
 * Interactive drag-to-orbit 3D [0..255]^3 RGB point-cloud viewer.
 * Renders the 165 color coordinates in 3D halftone space so solved / dev inspection
 * reveals the 3D pyramid directly inside the dossier aesthetic.
 */
export function RgbPointCloud3D() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tintColors, setTintColors] = useState(false);
  const tintRef = useRef(tintColors);

  useEffect(() => {
    tintRef.current = tintColors;
  }, [tintColors]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let rafId = 0;

    // Orbit angles: start slightly off-axis and smoothly rotate so 3D depth is unmistakable
    const orbit = {
      yaw: -0.66,
      pitch: -0.42,
      dragging: false,
      lastX: 0,
      lastY: 0,
      autoSpin: true,
    };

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

    const onPointerDown = (e: PointerEvent) => {
      orbit.dragging = true;
      orbit.autoSpin = false;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.yaw += dx * 0.009;
      orbit.pitch = Math.max(-1.45, Math.min(1.45, orbit.pitch + dy * 0.009));
    };

    const onPointerUp = (e: PointerEvent) => {
      orbit.dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const project = (nx: number, ny: number, nz: number) => {
      const cy = Math.cos(orbit.yaw);
      const sy = Math.sin(orbit.yaw);
      const cp = Math.cos(orbit.pitch);
      const sp = Math.sin(orbit.pitch);

      const x1 = nx * cy + nz * sy;
      const z1 = -nx * sy + nz * cy;
      const y2 = ny * cp - z1 * sp;
      const z2 = ny * sp + z1 * cp;

      const fov = 3.2;
      const perspective = fov / (fov + z2 + 1.35);
      const radius = Math.min(width, height) * 0.48;

      return {
        sx: width * 0.5 + x1 * radius * perspective,
        sy: height * 0.52 - y2 * radius * perspective,
        depth: z2,
        scale: perspective,
      };
    };

    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

    const render = () => {
      if (orbit.autoSpin && !orbit.dragging) {
        orbit.yaw += 0.0065;
      }

      ctx.clearRect(0, 0, width, height);

      // Draw subtle RGB [0..255]^3 bounding wireframe cube
      const projectedCorners = CUBE_CORNERS.map(([cx, cy, cz]) =>
        project(cx, cy, cz),
      );

      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      for (const [a, b] of CUBE_EDGES) {
        const pa = projectedCorners[a];
        const pb = projectedCorners[b];
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Axis labels at R(1,-1,-1), G(-1,1,-1), B(-1,-1,1)
      ctx.font = `500 10px ${THEME_TOKENS.fonts.mono}`;
      ctx.fillStyle = THEME_TOKENS.colors.inkMuted;
      const rAxis = projectedCorners[1];
      const gAxis = projectedCorners[3];
      const bAxis = projectedCorners[4];
      ctx.fillText('R:255', rAxis.sx + 5, rAxis.sy + 3);
      ctx.fillText('G:255', gAxis.sx + 5, gAxis.sy - 4);
      ctx.fillText('B:255', bAxis.sx + 5, bAxis.sy + 3);

      // Project & depth-sort the 165 RGB points
      const projectedPoints = RGB_SWATCH_SEQUENCE.map((pt) => {
        const nx = (pt.r - 128) / 112;
        const ny = (pt.g - 128) / 112;
        const nz = (pt.b - 128) / 112;
        const proj = project(nx, ny, nz);
        return { ...proj, pt };
      }).sort((a, b) => b.depth - a.depth);

      const useColor = tintRef.current;

      for (const item of projectedPoints) {
        // Closer points render as larger, brighter halftone dots
        const depthNorm = Math.max(0, Math.min(1, (1.1 - item.depth) / 2.2));
        const dotRadius = (2.1 + depthNorm * 2.8) * item.scale * 1.18;
        const alpha = 0.35 + depthNorm * 0.65;

        if (useColor) {
          ctx.fillStyle = `rgba(${item.pt.r}, ${item.pt.g}, ${item.pt.b}, ${Math.min(1, alpha + 0.15).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(${pureR}, ${pureG}, ${pureB}, ${alpha.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(item.sx, item.sy, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }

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

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      <div className="flex items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
          ℝ³ PROJECTION // (R, G, B)
        </span>

        <button
          type="button"
          onClick={() => setTintColors((v) => !v)}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
        >
          {tintColors ? 'MODE: TRUE RGB' : 'MODE: HALFTONE'}
        </button>
      </div>

      <div className="relative aspect-[15/11] w-full border border-[var(--cq-ink-pure)] bg-black">
        <canvas
          ref={canvasRef}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
        <span className="cq-mono-slashed pointer-events-none absolute right-3 bottom-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          DRAG TO ORBIT
        </span>
      </div>
    </div>
  );
}
