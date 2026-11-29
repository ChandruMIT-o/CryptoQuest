import { useEffect, useRef, useState } from 'react';
import { THEME_TOKENS } from '../../shared';
import {
  computeOrbitAnalysis,
  DEFAULT_PLANE_BOUNDS,
  ESCAPE_RADIUS,
  evaluateMandelbrotPoint,
  type JuliaTargetSpec,
  type TrailSample,
} from '../juliaEngine';

export interface FlyTargetRequest {
  readonly nonce: number;
  readonly re: number;
  readonly im: number;
  readonly zoom: number;
}

export interface BookmarkPin {
  readonly id: number;
  readonly re: number;
  readonly im: number;
  readonly zoom: number;
}

export interface ComplexOrbitPlaneProps {
  showMandelbrotOverlay: boolean;
  targets?: readonly JuliaTargetSpec[];
  flyRequest: FlyTargetRequest | null;
  onCChange: (re: number, im: number) => void;
}

const MAX_TRAIL_POINTS = 6500;

/**
 * Blind Complex Plane & Critical Orbit Radar rendered in monochrome halftone.
 * Supports zero-hitbox trackpad/mouse dragging, Shift 10% fine mode, WASD/Arrow nudging,
 * c-locked scroll/pinch zoom, and Spacebar bookmark pins.
 */
export function ComplexOrbitPlane({
  showMandelbrotOverlay,
  targets = [],
  flyRequest,
  onCChange,
}: ComplexOrbitPlaneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCChangeRef = useRef(onCChange);
  const showMandelRef = useRef(showMandelbrotOverlay);
  const targetsRef = useRef<readonly JuliaTargetSpec[]>(targets);

  const [telemetry, setTelemetry] = useState({
    coord: 'c = -0.18000 + 0.22000i',
    zoom: '1.0×',
    status: 'STABLE // P-01',
    escaped: false,
    fine: false,
  });
  const [pins, setPins] = useState<BookmarkPin[]>([]);
  const pinsRef = useRef<BookmarkPin[]>([]);
  const nextPinIdRef = useRef(1);

  // Mutable simulation controller bridged to toolbar buttons
  const controlsRef = useRef<{
    zoomBy: (factor: number) => void;
    resetView: () => void;
    clearTrail: () => void;
    dropPin: () => void;
    flyTo: (re: number, im: number, zoom: number) => void;
  } | null>(null);

  useEffect(() => {
    onCChangeRef.current = onCChange;
  }, [onCChange]);

  useEffect(() => {
    pinsRef.current = pins;
  }, [pins]);

  useEffect(() => {
    showMandelRef.current = showMandelbrotOverlay;
  }, [showMandelbrotOverlay]);

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  useEffect(() => {
    if (flyRequest && controlsRef.current) {
      controlsRef.current.flyTo(flyRequest.re, flyRequest.im, flyRequest.zoom);
    }
  }, [flyRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 460;
    let height = 400;
    let baseScale = 135;

    const view: { re: number; im: number; scale: number } = {
      re: DEFAULT_PLANE_BOUNDS.centerRe,
      im: DEFAULT_PLANE_BOUNDS.centerIm,
      scale: 135,
    };
    const cPoint = { re: -0.18, im: 0.22 };
    let trail: TrailSample[] = [evaluateMandelbrotPoint(cPoint.re, cPoint.im)];
    let orbitData = computeOrbitAnalysis(cPoint.re, cPoint.im);

    let smoothAnim: {
      startTime: number;
      duration: number;
      fromC: { re: number; im: number };
      toC: { re: number; im: number };
      fromView: { re: number; im: number; scale: number };
      toView: { re: number; im: number; scale: number };
    } | null = null;

    const heldKeys = new Set<string>();
    let shiftHeld = false;

    // Offscreen monochrome Mandelbrot cache (only rendered when Dev/Solved overlay is active)
    const mandelCanvas = document.createElement('canvas');
    const mandelCtx = mandelCanvas.getContext('2d');
    let mandelDirty = true;
    let mandelTimer = 0;

    const renderMandelbrotOffscreen = () => {
      if (!showMandelRef.current || !mandelCtx) return;
      const resScale = 0.45;
      const mw = Math.max(1, Math.floor(width * resScale));
      const mh = Math.max(1, Math.floor(height * resScale));
      mandelCanvas.width = mw;
      mandelCanvas.height = mh;

      const img = mandelCtx.createImageData(mw, mh);
      const data = img.data;
      const maxIter = Math.min(
        200,
        Math.floor(85 + Math.log2(Math.max(1, view.scale / baseScale)) * 24),
      );

      for (let py = 0; py < mh; py++) {
        const sy = py / resScale;
        const cIm = view.im - (sy - height / 2) / view.scale;
        for (let px = 0; px < mw; px++) {
          const sx = px / resScale;
          const cRe = view.re + (sx - width / 2) / view.scale;

          let zr = 0;
          let zi = 0;
          let iter = 0;
          while (zr * zr + zi * zi <= 4.0 && iter < maxIter) {
            const nr = zr * zr - zi * zi + cRe;
            zi = 2 * zr * zi + cIm;
            zr = nr;
            iter += 1;
          }

          const off = (py * mw + px) * 4;
          if (iter === maxIter) {
            data[off] = 34;
            data[off + 1] = 36;
            data[off + 2] = 35;
            data[off + 3] = 215;
          } else {
            const g = Math.pow(iter / maxIter, 0.58);
            const v = Math.floor(16 + g * 155);
            data[off] = v;
            data[off + 1] = v;
            data[off + 2] = v;
            data[off + 3] = Math.floor(g * 145);
          }
        }
      }
      mandelCtx.putImageData(img, 0, 0);
      mandelDirty = false;
    };

    const scheduleMandel = () => {
      mandelDirty = true;
      if (!showMandelRef.current) return;
      window.clearTimeout(mandelTimer);
      mandelTimer = window.setTimeout(renderMandelbrotOffscreen, 40);
    };

    const complexToScreen = (re: number, im: number) => ({
      x: width / 2 + (re - view.re) * view.scale,
      y: height / 2 - (im - view.im) * view.scale,
    });

    const screenToComplex = (x: number, y: number) => ({
      re: view.re + (x - width / 2) / view.scale,
      im: view.im - (y - height / 2) / view.scale,
    });

    const sampleTrailPoint = (re: number, im: number) => {
      if (trail.length > 0) {
        const last = trail[trail.length - 1];
        if (Math.hypot(re - last.re, im - last.im) < 2.6 / view.scale) return;
      }
      trail.push(evaluateMandelbrotPoint(re, im));
      if (trail.length > MAX_TRAIL_POINTS) {
        trail.shift();
      }
    };

    const recordTrailSegment = (
      fromRe: number,
      fromIm: number,
      toRe: number,
      toIm: number,
    ) => {
      const distPx = Math.hypot(toRe - fromRe, toIm - fromIm) * view.scale;
      const steps = Math.min(18, Math.max(1, Math.ceil(distPx / 4)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        sampleTrailPoint(
          fromRe + (toRe - fromRe) * t,
          fromIm + (toIm - fromIm) * t,
        );
      }
    };

    const pushTelemetry = () => {
      const sign = cPoint.im >= 0 ? '+' : '−';
      const coord = `c = ${cPoint.re.toFixed(5)} ${sign} ${Math.abs(cPoint.im).toFixed(5)}i`;
      const zRatio = view.scale / baseScale;
      const zoom =
        zRatio >= 100 ? `${Math.round(zRatio)}×` : `${zRatio.toFixed(1)}×`;
      const status = !orbitData.escaped
        ? orbitData.period > 0
          ? `STABLE // P-${orbitData.period.toString().padStart(2, '0')}`
          : 'STABLE // BOUNDED'
        : `ESCAPED // ${orbitData.escapeIter} ITER`;

      setTelemetry({
        coord,
        zoom,
        status,
        escaped: orbitData.escaped,
        fine: shiftHeld,
      });
    };

    const setCPos = (
      newRe: number,
      newIm: number,
      paint = true,
      allowAutoPan = true,
    ) => {
      const prevRe = cPoint.re;
      const prevIm = cPoint.im;
      cPoint.re = Math.max(-3.0, Math.min(2.2, newRe));
      cPoint.im = Math.max(-2.2, Math.min(2.2, newIm));

      if (paint) {
        recordTrailSegment(prevRe, prevIm, cPoint.re, cPoint.im);
      }

      if (allowAutoPan) {
        const cs = complexToScreen(cPoint.re, cPoint.im);
        const pad = 26;
        let panned = false;
        if (cs.x < pad) {
          view.re -= (pad - cs.x) / view.scale;
          panned = true;
        }
        if (cs.x > width - pad) {
          view.re += (cs.x - (width - pad)) / view.scale;
          panned = true;
        }
        if (cs.y < pad) {
          view.im += (pad - cs.y) / view.scale;
          panned = true;
        }
        if (cs.y > height - pad) {
          view.im -= (cs.y - (height - pad)) / view.scale;
          panned = true;
        }
        if (panned) scheduleMandel();
      }

      orbitData = computeOrbitAnalysis(cPoint.re, cPoint.im);
      onCChangeRef.current(cPoint.re, cPoint.im);
      pushTelemetry();
    };

    const zoomBy = (factor: number) => {
      smoothAnim = null;
      const newScale = Math.max(
        baseScale * 0.55,
        Math.min(baseScale * 2500, view.scale * factor),
      );
      const cScreen = complexToScreen(cPoint.re, cPoint.im);
      const inBounds =
        cScreen.x > 30 &&
        cScreen.x < width - 30 &&
        cScreen.y > 30 &&
        cScreen.y < height - 30;
      const anchorX = inBounds ? cScreen.x : width / 2;
      const anchorY = inBounds ? cScreen.y : height / 2;

      view.scale = newScale;
      view.re = cPoint.re - (anchorX - width / 2) / view.scale;
      view.im = cPoint.im + (anchorY - height / 2) / view.scale;
      scheduleMandel();
      pushTelemetry();
    };

    const dropPin = () => {
      const id = nextPinIdRef.current;
      nextPinIdRef.current += 1;
      const pin: BookmarkPin = {
        id,
        re: cPoint.re,
        im: cPoint.im,
        zoom: view.scale / baseScale,
      };
      setPins((prev) => [...prev, pin]);
    };

    const flyTo = (re: number, im: number, targetZoom: number) => {
      smoothAnim = {
        startTime: performance.now(),
        duration: 450,
        fromC: { re: cPoint.re, im: cPoint.im },
        toC: { re, im },
        fromView: { re: view.re, im: view.im, scale: view.scale },
        toView: { re, im, scale: baseScale * Math.max(1, targetZoom) },
      };
    };

    controlsRef.current = {
      zoomBy,
      resetView: () => {
        smoothAnim = null;
        view.re = DEFAULT_PLANE_BOUNDS.centerRe;
        view.im = DEFAULT_PLANE_BOUNDS.centerIm;
        view.scale = baseScale;
        scheduleMandel();
        pushTelemetry();
      },
      clearTrail: () => {
        trail = [];
      },
      dropPin,
      flyTo,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(240, rect.width);
      height = Math.max(240, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const prevBase = baseScale;
      baseScale = Math.min(width / 3.2, height / 2.8);
      view.scale = prevBase > 0 ? (view.scale / prevBase) * baseScale : baseScale;
      scheduleMandel();
      pushTelemetry();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Direct 1:1 Hold-and-Move Pointer Controller for `c`
    const pointers = new Map<number, { x: number; y: number }>();
    let lastDragPos: { x: number; y: number } | null = null;
    let grabOffset = { x: 0, y: 0 };
    let isDraggingC = false;
    let isHoveringC = false;
    let wasFineLastFrame = false;
    let pinchStartDist = 0;
    let pinchStartScale = 0;

    const getXY = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const syncCursorStyle = () => {
      canvas.style.cursor = isDraggingC
        ? 'grabbing'
        : isHoveringC
          ? 'grab'
          : 'crosshair';
    };

    const onPointerDown = (e: PointerEvent) => {
      smoothAnim = null;
      canvas.setPointerCapture(e.pointerId);
      const pos = getXY(e);
      pointers.set(e.pointerId, pos);

      if (pointers.size === 1) {
        lastDragPos = pos;
        isDraggingC = true;
        wasFineLastFrame = Boolean(e.shiftKey || shiftHeld);

        const cs = complexToScreen(cPoint.re, cPoint.im);
        const distToHandle = Math.hypot(pos.x - cs.x, pos.y - cs.y);

        if (distToHandle <= 34) {
          // Grabbed the `c` handle directly — preserve sub-pixel offset so it never jumps
          grabOffset = { x: cs.x - pos.x, y: cs.y - pos.y };
          sampleTrailPoint(cPoint.re, cPoint.im);
        } else {
          // Clicked elsewhere on the complex plane — lock `c` directly under pointer & drag 1:1
          grabOffset = { x: 0, y: 0 };
          const target = screenToComplex(pos.x, pos.y);
          setCPos(target.re, target.im, true, false);
        }
        syncCursorStyle();
      } else if (pointers.size === 2) {
        isDraggingC = false;
        lastDragPos = null;
        const pts = Array.from(pointers.values());
        pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartScale = view.scale;
        syncCursorStyle();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pos = getXY(e);

      if (!pointers.has(e.pointerId)) {
        // Update hover affordance when pointer glides near the `c` reticle
        const cs = complexToScreen(cPoint.re, cPoint.im);
        const near = Math.hypot(pos.x - cs.x, pos.y - cs.y) <= 28;
        if (near !== isHoveringC) {
          isHoveringC = near;
          syncCursorStyle();
        }
        return;
      }

      pointers.set(e.pointerId, pos);

      if (pointers.size === 1 && lastDragPos) {
        const isFine = Boolean(e.shiftKey || shiftHeld);

        if (isFine) {
          // Precision 15% vernier mode while Shift is held
          const dx = pos.x - lastDragPos.x;
          const dy = pos.y - lastDragPos.y;
          setCPos(
            cPoint.re + (dx / view.scale) * 0.15,
            cPoint.im - (dy / view.scale) * 0.15,
            true,
            false,
          );
        } else {
          // If transitioning out of Shift fine-mode mid-drag, re-anchor grabOffset cleanly
          if (wasFineLastFrame) {
            const cs = complexToScreen(cPoint.re, cPoint.im);
            grabOffset = { x: cs.x - pos.x, y: cs.y - pos.y };
          }
          // Instantaneous 1:1 direct hold-and-move tracking!
          const target = screenToComplex(
            pos.x + grabOffset.x,
            pos.y + grabOffset.y,
          );
          setCPos(target.re, target.im, true, false);
        }

        wasFineLastFrame = isFine;
        lastDragPos = pos;
      } else if (pointers.size === 2 && pinchStartDist > 10) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const targetScale = pinchStartScale * (dist / pinchStartDist);
        zoomBy(targetScale / view.scale);
      }
    };

    const endPointer = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        isDraggingC = false;
        lastDragPos = null;
        const pos = getXY(e);
        const cs = complexToScreen(cPoint.re, cPoint.im);
        isHoveringC = Math.hypot(pos.x - cs.x, pos.y - cs.y) <= 28;
        syncCursorStyle();
      } else if (pointers.size === 1) {
        lastDragPos = Array.from(pointers.values())[0];
        const cs = complexToScreen(cPoint.re, cPoint.im);
        grabOffset = {
          x: cs.x - lastDragPos.x,
          y: cs.y - lastDragPos.y,
        };
        isDraggingC = true;
        syncCursorStyle();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    };

    const isInputFocused = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeld = true;
        pushTelemetry();
      }
      if (isInputFocused(e.target)) return;

      const k = e.key.toLowerCase();
      if (
        [
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
          'w',
          'a',
          's',
          'd',
        ].includes(k)
      ) {
        e.preventDefault();
        smoothAnim = null;
        heldKeys.add(k);
      } else if (e.code === 'Space') {
        e.preventDefault();
        dropPin();
      } else if (e.key === '+' || e.key === '=') {
        zoomBy(1.4);
      } else if (e.key === '-' || e.key === '_') {
        zoomBy(1 / 1.4);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeld = false;
        pushTelemetry();
      }
      heldKeys.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      shiftHeld = false;
      heldKeys.clear();
      pushTelemetry();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // Initial emit
    onCChangeRef.current(cPoint.re, cPoint.im);
    pushTelemetry();

    let rafId = 0;
    let lastNow = performance.now();
    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (showMandelRef.current && mandelDirty) {
        renderMandelbrotOffscreen();
      }

      if (heldKeys.size > 0) {
        let dx = 0;
        let dy = 0;
        if (heldKeys.has('arrowleft') || heldKeys.has('a')) dx -= 1;
        if (heldKeys.has('arrowright') || heldKeys.has('d')) dx += 1;
        if (heldKeys.has('arrowup') || heldKeys.has('w')) dy += 1;
        if (heldKeys.has('arrowdown') || heldKeys.has('s')) dy -= 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          const pxPerSec = shiftHeld ? 8 : 55;
          const step = (pxPerSec * dt) / view.scale;
          setCPos(
            cPoint.re + (dx / len) * step,
            cPoint.im + (dy / len) * step,
            true,
          );
        }
      }

      if (smoothAnim) {
        const t = Math.min(
          1,
          (now - smoothAnim.startTime) / smoothAnim.duration,
        );
        const ease = 1 - Math.pow(1 - t, 3);
        const prevRe = cPoint.re;
        const prevIm = cPoint.im;

        cPoint.re =
          smoothAnim.fromC.re +
          (smoothAnim.toC.re - smoothAnim.fromC.re) * ease;
        cPoint.im =
          smoothAnim.fromC.im +
          (smoothAnim.toC.im - smoothAnim.fromC.im) * ease;
        view.re =
          smoothAnim.fromView.re +
          (smoothAnim.toView.re - smoothAnim.fromView.re) * ease;
        view.im =
          smoothAnim.fromView.im +
          (smoothAnim.toView.im - smoothAnim.fromView.im) * ease;
        view.scale =
          smoothAnim.fromView.scale +
          (smoothAnim.toView.scale - smoothAnim.fromView.scale) * ease;

        recordTrailSegment(prevRe, prevIm, cPoint.re, cPoint.im);
        orbitData = computeOrbitAnalysis(cPoint.re, cPoint.im);
        onCChangeRef.current(cPoint.re, cPoint.im);
        pushTelemetry();

        if (t >= 1) {
          smoothAnim = null;
          scheduleMandel();
        }
      }

      // --- Render Monochrome Halftone Complex Plane ---
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      if (showMandelRef.current && mandelCanvas.width > 0) {
        ctx.drawImage(mandelCanvas, 0, 0, width, height);
      }

      // Adaptive Cartesian grid
      const origin = complexToScreen(0, 0);
      const rawStep = 90 / view.scale;
      const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const norm = rawStep / mag;
      const gridStep = (norm < 2 ? 1 : norm < 5 ? 2 : 5) * mag;

      const topLeft = screenToComplex(0, 0);
      const botRight = screenToComplex(width, height);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const startRe = Math.floor(topLeft.re / gridStep) * gridStep;
      for (let re = startRe; re <= botRight.re; re += gridStep) {
        const sx = complexToScreen(re, 0).x;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      const startIm = Math.floor(botRight.im / gridStep) * gridStep;
      for (let im = startIm; im <= topLeft.im; im += gridStep) {
        const sy = complexToScreen(0, im).y;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();

      // Primary axes + |z| = 2 escape boundary circle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, origin.y);
      ctx.lineTo(width, origin.y);
      ctx.moveTo(origin.x, 0);
      ctx.lineTo(origin.x, height);
      ctx.stroke();

      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, ESCAPE_RADIUS * view.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Paint-as-you-go stability trail in circular halftone dots
      for (let i = 0; i < trail.length; i++) {
        const tp = trail[i];
        const sx = width / 2 + (tp.re - view.re) * view.scale;
        const sy = height / 2 - (tp.im - view.im) * view.scale;
        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

        ctx.beginPath();
        if (tp.stable) {
          ctx.fillStyle = `rgba(${pureR}, ${pureG}, ${pureB}, 0.45)`;
          ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        } else if (tp.normEscape > 0.22) {
          const a = (0.18 + tp.normEscape * 0.34).toFixed(2);
          ctx.fillStyle = `rgba(${pureR}, ${pureG}, ${pureB}, ${a})`;
          ctx.arc(sx, sy, 1.35, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = 'rgba(153, 153, 153, 0.16)';
          ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // Target markers when Admin/Victory Mandelbrot overlay is active
      if (showMandelRef.current && targetsRef.current.length > 0) {
        for (const t of targetsRef.current) {
          const pos = complexToScreen(t.c.re, t.c.im);
          ctx.save();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 10.5, 0, Math.PI * 2);
          ctx.fillStyle = '#000000';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 9px ${THEME_TOKENS.fonts.mono}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.id, pos.x, pos.y + 0.5);
          ctx.restore();
        }
      }

      // User bookmark pins
      for (const pin of pinsRef.current) {
        const pos = complexToScreen(pin.re, pin.im);
        if (pos.x < -20 || pos.x > width + 20 || pos.y < -20 || pos.y > height + 20)
          continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#E5E5E5';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 9px ${THEME_TOKENS.fonts.mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pin.id), pos.x, pos.y + 0.5);
        ctx.restore();
      }

      // Critical orbit polyline
      const pts = orbitData.points;
      if (pts.length > 1) {
        ctx.save();
        ctx.beginPath();
        const p0 = complexToScreen(pts[0].re, pts[0].im);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < pts.length; i++) {
          const pi = complexToScreen(pts[i].re, pts[i].im);
          ctx.lineTo(pi.x, pi.y);
        }
        ctx.strokeStyle = orbitData.escaped
          ? 'rgba(255, 255, 255, 0.24)'
          : 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1.2;
        if (orbitData.escaped) ctx.setLineDash([2, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = orbitData.escaped
          ? 'rgba(255, 255, 255, 0.45)'
          : 'rgba(255, 255, 255, 0.85)';
        const maxDots = Math.min(pts.length, 38);
        for (let i = 1; i < maxDots; i++) {
          const pi = complexToScreen(pts[i].re, pts[i].im);
          ctx.beginPath();
          ctx.arc(pi.x, pi.y, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Parameter c reticle handle (with tactile hover/grab feedback ring)
      const cs = complexToScreen(cPoint.re, cPoint.im);
      ctx.save();
      if (isHoveringC || isDraggingC) {
        ctx.beginPath();
        ctx.arc(cs.x, cs.y, isDraggingC ? 19 : 16.5, 0, Math.PI * 2);
        ctx.fillStyle = isDraggingC
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(255, 255, 255, 0.07)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(
        cs.x,
        cs.y,
        shiftHeld ? 16 : isDraggingC ? 13.5 : 11.5,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = orbitData.escaped ? '#999999' : '#FFFFFF';
      ctx.lineWidth = isDraggingC ? 1.8 : 1.4;
      if (shiftHeld || orbitData.escaped) ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(cs.x, cs.y, isDraggingC ? 4.6 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 11px ${THEME_TOKENS.fonts.mono}`;
      ctx.fillText('c', cs.x + 16, cs.y + 4);
      ctx.restore();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(mandelTimer);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      {/* Top Plane Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
            COMPLEX PLANE // ORBIT RADAR
          </span>
          {telemetry.fine && (
            <span className="cq-mono-slashed border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--cq-bg-void)] uppercase">
              FINE 10%
            </span>
          )}
        </div>

        <span
          className={`cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] uppercase ${
            telemetry.escaped
              ? 'text-[var(--cq-signal-alert)]'
              : 'text-[var(--cq-ink-pure)]'
          }`}
        >
          {telemetry.status}
        </span>
      </div>

      {/* Framed Radar Canvas */}
      <div className="relative aspect-[11/10] w-full border border-[var(--cq-border-mid)] bg-black">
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
          className="h-full w-full cursor-crosshair touch-none active:cursor-grabbing"
        />

        {/* Top-Left Live Coordinate Overlay */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="cq-mono-slashed border border-[var(--cq-border-subtle)] bg-[rgba(5,5,5,0.85)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-pure)]">
            {telemetry.coord}
          </span>
          <span className="cq-mono-slashed border border-[var(--cq-border-subtle)] bg-[rgba(5,5,5,0.85)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
            {telemetry.zoom}
          </span>
        </div>

        {/* Bottom Tactical Controls */}
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1 bg-[rgba(5,5,5,0.88)] p-1 border border-[var(--cq-border-subtle)]">
            <button
              type="button"
              onClick={() => controlsRef.current?.dropPin()}
              className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-bright)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
            >
              + PIN
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.clearTrail()}
              className="cq-mono-slashed cursor-pointer px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
            >
              CLEAR
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 bg-[rgba(5,5,5,0.88)] p-1 border border-[var(--cq-border-subtle)]">
            <button
              type="button"
              onClick={() => controlsRef.current?.zoomBy(1 / 1.75)}
              aria-label="Zoom out"
              className="cq-mono-slashed cursor-pointer px-2 py-1 text-[length:var(--cq-text-xs)] text-[var(--cq-ink-bright)] hover:text-[var(--cq-ink-pure)]"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.zoomBy(1.75)}
              aria-label="Zoom in"
              className="cq-mono-slashed cursor-pointer px-2 py-1 text-[length:var(--cq-text-xs)] text-[var(--cq-ink-bright)] hover:text-[var(--cq-ink-pure)]"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.resetView()}
              className="cq-mono-slashed cursor-pointer border-l border-[var(--cq-border-subtle)] pl-2 pr-1.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase hover:text-[var(--cq-ink-pure)]"
            >
              RESET
            </button>
          </div>
        </div>
      </div>

      {/* Minimal Key Hint + Saved Bookmark Pins */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        {pins.length === 0 ? (
          <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
            HOLD &amp; MOVE: DRAG c · SHIFT: FINE · SCROLL: ZOOM · SPACE: PIN
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {pins.map((pin) => {
              const sign = pin.im >= 0 ? '+' : '−';
              return (
                <div
                  key={pin.id}
                  className="cq-mono-slashed inline-flex items-center gap-1.5 border border-[var(--cq-border-mid)] bg-[var(--cq-bg-void)] px-2 py-0.5 text-[10px]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      controlsRef.current?.flyTo(pin.re, pin.im, pin.zoom)
                    }
                    className="cursor-pointer text-[var(--cq-ink-bright)] hover:text-[var(--cq-ink-pure)]"
                  >
                    #{pin.id} ({pin.re.toFixed(3)} {sign}{' '}
                    {Math.abs(pin.im).toFixed(3)}i)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPins((prev) => prev.filter((p) => p.id !== pin.id))
                    }
                    aria-label={`Remove pin ${pin.id}`}
                    className="cursor-pointer text-[var(--cq-ink-muted)] hover:text-[var(--cq-signal-alert)]"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
