import { useEffect, useRef } from 'react';
import { THEME_TOKENS } from '../theme/tokens';

export type HalftoneFocusMode = 'idle' | 'handle' | 'cipher' | 'authenticating' | 'authenticated';

export interface HalftoneCanvasProps {
  focusMode?: HalftoneFocusMode;
  /** 'sculpture' renders the 3D cryptex monolith; 'ambient' renders subtle peripheral halftone field */
  variant?: 'sculpture' | 'ambient';
  /** Incrementing pulse counter triggered on keystrokes or interactions */
  pulseTrigger?: number;
  className?: string;
}

interface RippleWave {
  /** Normalized 0..1 coordinates relative to stage */
  nx: number;
  ny: number;
  bornAt: number;
  strength: number;
}

/** Fast deterministic hash in [0, 1) for stable signal-noise micro-clusters */
function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Procedural chiaroscuro halftone engine.
 * Renders an interlocking 3D cryptographic sphere with a carved keyhole aperture,
 * counter-rotating vault bands, orbital ring, peripheral signal-noise bursts,
 * cursor scanner physics, and keystroke shockwaves onto a strict dot grid.
 */
export function HalftoneCanvas({
  focusMode = 'idle',
  variant = 'sculpture',
  pulseTrigger = 0,
  className = '',
}: HalftoneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const focusModeRef = useRef<HalftoneFocusMode>(focusMode);
  const variantRef = useRef<'sculpture' | 'ambient'>(variant);
  const ripplesRef = useRef<RippleWave[]>([]);
  const prevPulseRef = useRef<number>(pulseTrigger);

  useEffect(() => {
    focusModeRef.current = focusMode;
  }, [focusMode]);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    if (pulseTrigger !== prevPulseRef.current) {
      prevPulseRef.current = pulseTrigger;
      // Emit a subtle shockwave originating from the sculpture core
      ripplesRef.current.push({
        nx: 0.37,
        ny: 0.52,
        bornAt: performance.now() * 0.001,
        strength: focusModeRef.current === 'authenticating' ? 0.55 : 0.24,
      });
      if (ripplesRef.current.length > 6) {
        ripplesRef.current.shift();
      }
    }
  }, [pulseTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let cellBuffer = new Float32Array(0);
    let rafId = 0;

    // Smoothed pointer state
    const pointer = {
      x: -9999,
      y: -9999,
      smoothX: 0,
      smoothY: 0,
      active: false,
      presence: 0,
    };

    // Smoothed mode blend weights
    const modeWeights = {
      cipherAlign: 0,
      authLock: 0,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const step = THEME_TOKENS.halftone.gridStep;
      cols = Math.ceil(width / step) + 1;
      rows = Math.ceil(height / step) + 1;
      cellBuffer = new Float32Array(cols * rows);

      if (!pointer.active) {
        pointer.smoothX = width * 0.38;
        pointer.smoothY = height * 0.5;
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 && pointer.x <= rect.width && pointer.y >= 0 && pointer.y <= rect.height;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px >= 0 && px <= rect.width && py >= 0 && py <= rect.height) {
        ripplesRef.current.push({
          nx: px / Math.max(1, rect.width),
          ny: py / Math.max(1, rect.height),
          bornAt: performance.now() * 0.001,
          strength: 0.36,
        });
        if (ripplesRef.current.length > 6) {
          ripplesRef.current.shift();
        }
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    const step = THEME_TOKENS.halftone.gridStep;
    const maxRadius = step * THEME_TOKENS.halftone.maxDotRadiusRatio;
    const [pureR, pureG, pureB] = THEME_TOKENS.rgb.inkPure;
    const [midR, midG, midB] = THEME_TOKENS.rgb.inkMid;

    const render = (nowMs: number) => {
      const t = prefersReducedMotion ? 12.5 : nowMs * 0.001;
      const mode = focusModeRef.current;
      const isSculpture = variantRef.current === 'sculpture';

      // Smooth pointer tracking
      const targetX = pointer.active ? pointer.x : width * (0.38 + Math.sin(t * 0.35) * 0.04);
      const targetY = pointer.active ? pointer.y : height * (0.48 + Math.cos(t * 0.27) * 0.04);
      pointer.smoothX += (targetX - pointer.smoothX) * 0.075;
      pointer.smoothY += (targetY - pointer.smoothY) * 0.075;
      pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * 0.06;

      // Smooth state interpolation
      const wantCipher = mode === 'cipher' || mode === 'authenticating' || mode === 'authenticated' ? 1 : 0;
      const wantAuth = mode === 'authenticating' || mode === 'authenticated' ? 1 : 0;
      modeWeights.cipherAlign += (wantCipher - modeWeights.cipherAlign) * 0.06;
      modeWeights.authLock += (wantAuth - modeWeights.authLock) * 0.08;

      ctx.clearRect(0, 0, width, height);

      // Sculpture anchor: left-of-center on wide viewports so the right terminal breathes cleanly
      const isCompact = width < 900;
      const centerX = isCompact ? width * 0.5 : width * 0.385;
      const centerY = isCompact ? height * 0.38 : height * 0.52;
      const sphereRadius = Math.min(width * (isCompact ? 0.33 : 0.235), height * 0.34, 245);
      const invSphereR = 1 / Math.max(1, sphereRadius);

      // Dynamic key light steered gently by cursor & cipher alignment
      const normPtrX = (pointer.smoothX / Math.max(1, width) - 0.5) * 2;
      const normPtrY = (pointer.smoothY / Math.max(1, height) - 0.5) * 2;

      let lx = -0.56 + normPtrX * 0.22 + modeWeights.cipherAlign * 0.18;
      let ly = -0.6 + normPtrY * 0.18 - modeWeights.cipherAlign * 0.1;
      let lz = 0.58 + modeWeights.authLock * 0.22;
      const lLen = Math.hypot(lx, ly, lz) || 1;
      lx /= lLen;
      ly /= lLen;
      lz /= lLen;

      // Sculptural rotation angles
      const yaw =
        -0.34 +
        Math.sin(t * 0.28) * 0.14 * (1 - modeWeights.cipherAlign * 0.75) +
        normPtrX * 0.16;
      const pitch =
        0.16 +
        Math.cos(t * 0.22) * 0.07 * (1 - modeWeights.cipherAlign * 0.75) +
        normPtrY * 0.1;

      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);

      // Tilted orbital surveillance ring plane normal
      const ringTilt = -0.38 + modeWeights.cipherAlign * 0.16 + Math.sin(t * 0.19) * 0.04;
      const cosRing = Math.cos(ringTilt);
      const sinRing = Math.sin(ringTilt);

      // Prune expired ripples
      const activeRipples = ripplesRef.current;
      for (let i = activeRipples.length - 1; i >= 0; i--) {
        if (t - activeRipples[i].bornAt > 2.6) {
          activeRipples.splice(i, 1);
        }
      }

      // Authentication vertical scanline wave
      const authScanY = mode === 'authenticating' ? ((t * 0.65) % 1.3) - 0.15 : -1;

      const cursorR = THEME_TOKENS.halftone.cursorInfluenceRadius;
      const cursorR2 = cursorR * cursorR;

      for (let row = 0; row < rows; row++) {
        const py = row * step + step * 0.5;
        const dy = py - centerY;
        const nyStage = py / Math.max(1, height);

        for (let col = 0; col < cols; col++) {
          const px = col * step + step * 0.5;
          const dx = px - centerX;
          const nxStage = px / Math.max(1, width);

          // Normalized coords in sculpture space
          const ux = dx * invSphereR;
          const uy = dy * invSphereR;
          const r2 = ux * ux + uy * uy;

          let lum = 0;

          // 1. Primary 3D Chiaroscuro Cryptex Monolith + Keyhole Void
          if (isSculpture && r2 <= 1.0) {
            const uz = Math.sqrt(1.0 - r2);

            // Rotate surface point into object space to carve cryptex grooves & keyhole
            const ox1 = ux * cosYaw + uz * sinYaw;
            const oz1 = -ux * sinYaw + uz * cosYaw;
            const oy1 = uy * cosPitch - oz1 * sinPitch;
            const oz2 = uy * sinPitch + oz1 * cosPitch;

            // Keyhole silhouette cut into front hemisphere (oz2 > 0)
            const keyHeadDist = Math.hypot(ox1, oy1 + 0.11);
            const inKeyHead = oz2 > 0.15 && keyHeadDist < 0.175;
            const inKeySlot =
              oz2 > 0.15 &&
              oy1 >= -0.05 &&
              oy1 <= 0.36 &&
              Math.abs(ox1) < 0.075 + (oy1 + 0.05) * 0.095;

            if (inKeyHead || inKeySlot) {
              // Inner recessed chamber glow when cipher/auth is active, pitch void otherwise
              const innerRim =
                keyHeadDist < 0.21 || Math.abs(Math.abs(ox1) - (0.08 + (oy1 + 0.05) * 0.095)) < 0.035
                  ? 0.22
                  : 0.0;
              lum = innerRim + modeWeights.authLock * 0.58 * Math.max(0, 1 - keyHeadDist * 2.4);
            } else {
              // Counter-rotating latitude vault grooves
              const latAngle = Math.asin(Math.max(-1, Math.min(1, oy1)));
              const lonAngle = Math.atan2(ox1, oz2);
              const bandIndex = Math.floor((latAngle + Math.PI * 0.5) * 3.8);
              const bandSpin = (bandIndex % 2 === 0 ? 1 : -1) * t * 0.24 * (1 - modeWeights.authLock * 0.8);
              const notch = Math.sin((lonAngle + bandSpin) * 12);
              const grooveSeam = Math.abs(((latAngle + Math.PI * 0.5) * 3.8) % 1 - 0.5);

              // Perturb normal slightly along architectural seams for crisp chiaroscuro facets
              const seamShade = grooveSeam > 0.43 ? 0.62 : 1.0;
              const notchBump = grooveSeam > 0.34 && notch > 0.65 ? 0.14 : 0.0;

              // Lambertian key light + dramatic grazing Fresnel rim light
              const ndotl = Math.max(0, ux * lx + uy * ly + uz * lz);
              const fresnel = Math.pow(1.0 - uz, 3.1) * (ux > 0.05 ? 0.68 : 0.22);
              const bounce = Math.max(0, -ux * 0.3 + uy * 0.45 - uz * 0.2) * 0.12;

              lum = (Math.pow(ndotl, 1.25) * 0.96 + fresnel + bounce + notchBump) * seamShade;
            }
          }

          // 2. Tilted 3D Orbital Surveillance Ring (with front/back sphere occlusion)
          if (isSculpture) {
            const rx = ux * cosRing - uy * sinRing;
            const ry = ux * sinRing + uy * cosRing;
            // Project onto tilted disc (foreshortened Y = depth axis)
            const ringPerspective = 3.1;
            const ringPlaneY = ry * ringPerspective;
            const ringRadius = Math.hypot(rx, ringPlaneY);
            if (ringRadius > 1.24 && ringRadius < 1.56) {
              // Determine whether this part of the ring is in front of or behind the sphere
              const isFrontArc = ry > 0;
              if (isFrontArc || r2 > 1.03) {
                const bandProfile = 1.0 - Math.abs(ringRadius - 1.4) / 0.16;
                const arcAngle = Math.atan2(ringPlaneY, rx) - t * 0.35;
                const tickDash = Math.sin(arcAngle * 18) > -0.35 ? 1.0 : 0.35;
                const arcLight = 0.38 + 0.52 * Math.max(0, -rx * 0.65 - ry * 0.75 + 0.35);
                const ringLum = bandProfile * arcLight * tickDash;
                lum = isFrontArc ? Math.max(lum, ringLum) : Math.max(lum, ringLum * 0.65);
              }
            }

            // 3. Lower Secondary Pedestal / Shoulder Silhouette (anchoring bottom frame like image.png)
            const pedY = uy - 1.22;
            if (pedY > -0.18 && r2 > 1.02) {
              const pedWidth = 0.55 + Math.max(0, pedY) * 1.35;
              const pedDist = Math.abs(ux + 0.12) / Math.max(0.2, pedWidth);
              if (pedDist < 1.0) {
                const pedProfile = Math.cos(pedDist * Math.PI * 0.5);
                const pedRim = Math.exp(-Math.pow((pedDist - 0.72) * 5.5, 2)) * 0.26;
                const pedShade = (pedProfile * 0.34 + pedRim) * Math.min(1, (pedY + 0.18) * 3.2);
                lum = Math.max(lum, pedShade);
              }
            }
          }

          // 4. Peripheral Surveillance Signal-Noise Streaks & Micro-Clusters (homage to image.png)
          const clusterCellX = Math.floor(col / 4);
          const clusterCellY = Math.floor(row / 3);
          const clusterSeed = hash2D(clusterCellX, clusterCellY);
          if (clusterSeed > 0.968 && (!isSculpture || nxStage < 0.72)) {
            const subSeed = hash2D(col, row);
            const pulse = 0.5 + 0.5 * Math.sin(t * (1.2 + clusterSeed * 2.1) + clusterSeed * 30);
            if (subSeed > 0.38) {
              lum = Math.max(lum, pulse * 0.28 * (1 - modeWeights.authLock * 0.5));
            }
          }

          // Horizontal horizon telemetry band (mid-left streak in reference)
          if (
            !isCompact &&
            nxStage > 0.08 &&
            nxStage < 0.27 &&
            Math.abs(nyStage - 0.55) < 0.024
          ) {
            const streakEnvelope =
              Math.sin(((nxStage - 0.08) / 0.19) * Math.PI) *
              (1 - Math.abs(nyStage - 0.55) / 0.024);
            const scanMod = 0.55 + 0.45 * Math.sin(col * 0.45 - t * 2.4);
            lum = Math.max(lum, streakEnvelope * scanMod * 0.36);
          }

          // 5. Subtle Idle Diagonal Surveillance Wave
          const ambientWave = Math.sin(col * 0.09 + row * 0.07 - t * 0.85) * 0.035;
          if (lum > 0.03) {
            lum += ambientWave;
          }

          // 6. Interactive Cursor Scanner Field
          if (pointer.presence > 0.01) {
            const cdx = px - pointer.smoothX;
            const cdy = py - pointer.smoothY;
            const dist2 = cdx * cdx + cdy * cdy;
            if (dist2 < cursorR2) {
              const dist = Math.sqrt(dist2);
              const falloff = 1 - dist / cursorR;
              const ringHarmonic = 0.65 + 0.35 * Math.cos(dist * 0.11 - t * 4.2);
              // Reveals latent grid ghosting in dark areas + amplifies lit sculpture dots
              const boost = falloff * falloff * ringHarmonic * pointer.presence;
              lum = Math.min(1, lum + boost * (lum > 0.05 ? 0.28 : 0.15));
            }
          }

          // 7. Expanding Keystroke & Click Shockwaves
          for (let r = 0; r < activeRipples.length; r++) {
            const rw = activeRipples[r];
            const age = t - rw.bornAt;
            const rdx = px - rw.nx * width;
            const rdy = py - rw.ny * height;
            const dist = Math.hypot(rdx, rdy);
            const waveFront = age * THEME_TOKENS.halftone.rippleSpeed;
            const bandDelta = Math.abs(dist - waveFront);
            if (bandDelta < 42) {
              const env =
                (1 - bandDelta / 42) *
                Math.exp(-age * THEME_TOKENS.halftone.rippleDecay) *
                rw.strength;
              lum = Math.min(1, lum + env);
            }
          }

          // 8. Authentication Scanline Sweep
          if (authScanY >= 0) {
            const scanDist = Math.abs(nyStage - authScanY);
            if (scanDist < 0.055) {
              lum = Math.min(1, lum + (1 - scanDist / 0.055) * 0.38);
            }
          }

          // Temporal spring inertia per halftone dot cell
          const cellIdx = row * cols + col;
          const prevLum = cellBuffer[cellIdx];
          const nextLum = prevLum + (Math.max(0, Math.min(1, lum)) - prevLum) * 0.22;
          cellBuffer[cellIdx] = nextLum;

          if (nextLum > THEME_TOKENS.halftone.minVisibleLuminance) {
            // Nonlinear halftone curve for crisp print contrast
            const radius = maxRadius * Math.pow(nextLum, 0.86);
            if (radius >= 0.45) {
              // Blend from cool silver-ash midtones to stark bone white highlights
              const highlightMix = Math.min(1, Math.max(0, (nextLum - 0.35) / 0.55));
              const cr = Math.round(midR + (pureR - midR) * highlightMix);
              const cg = Math.round(midG + (pureG - midG) * highlightMix);
              const cb = Math.round(midB + (pureB - midB) * highlightMix);
              const alpha = Math.min(1, 0.32 + nextLum * 0.78);

              ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(px, py, radius, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
