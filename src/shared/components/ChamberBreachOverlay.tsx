import { useEffect, useState, type ReactNode } from 'react';
import { playBreachSound, playRejectSound } from '../utils/tacticalAudio';

export interface FeedbackEvent {
  readonly kind: 'success' | 'error';
  /** Incrementing nonce so consecutive wrong attempts re-trigger the full dramatic spectacle */
  readonly nonce: number;
  readonly doorNumber: string;
  readonly passkey?: string;
  readonly errorLabel?: string;
  readonly isFinale?: boolean;
}

const SCRAMBLE_GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=/\\[]';

/**
 * Decodes `targetText` from rapid cryptographic noise into the locked plaintext.
 */
export function CipherScrambleText({
  text,
  triggerKey,
  className = '',
}: {
  text: string;
  triggerKey?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 22;
    const timer = window.setInterval(() => {
      frame += 1;
      if (frame >= totalFrames) {
        setDisplay(text);
        window.clearInterval(timer);
        return;
      }
      const lockedCount = Math.floor((frame / totalFrames) * text.length);
      let next = '';
      for (let i = 0; i < text.length; i++) {
        if (text[i] === ' ') {
          next += ' ';
        } else if (i < lockedCount) {
          next += text[i];
        } else {
          next +=
            SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
        }
      }
      setDisplay(next);
    }, 32);

    return () => window.clearInterval(timer);
  }, [text, triggerKey]);

  return <span className={className}>{display}</span>;
}

/**
 * Full-screen non-blocking dramatic HUD spectacle for Chamber Breach (Success)
 * and Cipher Rejection (Failure).
 */
export function ChamberFeedbackOverlay({
  event,
}: {
  event: FeedbackEvent | null;
}) {
  const [dismissedNonce, setDismissedNonce] = useState<number>(-1);

  useEffect(() => {
    if (!event) return;

    if (event.kind === 'success') {
      playBreachSound(event.isFinale);
    } else {
      playRejectSound();
    }

    const durationMs = event.kind === 'success' ? 1650 : 920;
    const targetNonce = event.nonce;
    const timer = window.setTimeout(() => {
      setDismissedNonce(targetNonce);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [event]);

  const visibleEvent =
    event && event.nonce !== dismissedNonce ? event : null;

  if (!visibleEvent) return null;

  if (visibleEvent.kind === 'error') {
    return (
      <div
        key={`err-${visibleEvent.nonce}`}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      >
        {/* Stark Perimeter Hazard Strobe & Scanlines */}
        <div
          className="absolute inset-0 border-[6px] border-white"
          style={{
            animation: 'cq-reject-flash 880ms ease-out forwards',
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.09) 0 2px, transparent 2px 6px)',
          }}
        />

        {/* Center Slam Rejection Stamp */}
        <div
          style={{
            animation:
              'cq-reject-banner 900ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
          className="relative border-2 border-white bg-black px-7 py-4 shadow-[0_0_60px_rgba(255,255,255,0.35)]"
        >
          {/* Diagonal hazard top/bottom bars */}
          <div
            className="mb-2.5 h-2 w-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #ffffff 0 5px, #000000 5px 10px)',
            }}
          />
          <div className="cq-mono-slashed flex items-center gap-3 text-xs tracking-[0.26em] text-white/70 uppercase">
            <span>DOOR {visibleEvent.doorNumber}</span>
            <span>//</span>
            <span>SECURITY LOCKDOWN</span>
          </div>
          <div className="cq-mono-slashed mt-1 text-xl font-bold tracking-[0.2em] text-white uppercase sm:text-2xl">
            ✕ {visibleEvent.errorLabel ?? 'BREACH REJECTED'}
          </div>
          <div
            className="mt-2.5 h-2 w-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #ffffff 0 5px, #000000 5px 10px)',
            }}
          />
        </div>
      </div>
    );
  }

  // SUCCESS: Full-Screen Chiaroscuro Exposure Flash + Dual Shockwaves + Shutter Banner
  return (
    <div
      key={`ok-${visibleEvent.nonce}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Chiaroscuro Pure-White Exposure Flash */}
      <div
        className="absolute inset-0 bg-white"
        style={{ animation: 'cq-breach-flash 540ms ease-out forwards' }}
      />

      {/* Dual Concentric Shockwave Rings */}
      <div
        className="absolute top-1/2 left-1/2 h-[340px] w-[340px] rounded-full border border-white"
        style={{
          animation:
            'cq-shockwave-ring 1150ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      />
      <div
        className="absolute top-1/2 left-1/2 h-[220px] w-[220px] border border-white"
        style={{
          animation:
            'cq-shockwave-ring 1350ms cubic-bezier(0.16, 1, 0.3, 1) 90ms forwards',
        }}
      />

      {/* Inverted Pure-White Breach Takeover Banner */}
      <div
        style={{
          animation:
            'cq-breach-banner 1620ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
        className="relative border-2 border-black bg-white px-8 py-5 text-black shadow-[0_0_90px_rgba(255,255,255,0.65)]"
      >
        <div className="cq-halftone-strip-inverted mb-3 h-2 w-full border-b border-black/20" />
        <div className="cq-mono-slashed flex items-center justify-between gap-6 text-[11px] font-bold tracking-[0.24em] text-black/65 uppercase">
          <span>
            {visibleEvent.isFinale
              ? 'GAUNTLET I // CROWN UNSEALED'
              : `CHAMBER ${visibleEvent.doorNumber} // BREACHED`}
          </span>
          <span className="bg-black px-2 py-0.5 text-[10px] text-white">
            VERIFIED ✓
          </span>
        </div>

        {visibleEvent.passkey && (
          <div className="cq-mono-slashed mt-1.5 text-2xl font-bold tracking-[0.24em] text-black uppercase sm:text-3xl">
            <CipherScrambleText
              text={visibleEvent.passkey}
              triggerKey={visibleEvent.nonce}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Stark Inverted Passkey / Lock Container (Pure #FFFFFF Surface with #000000 Ink).
 * Automatically shakes violently on rejection and pops with luminance on breach.
 */
export function InvertedVaultCard({
  feedback,
  isSolved = false,
  children,
  className = '',
}: {
  feedback: FeedbackEvent | null;
  isSolved?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const recoilKeyframe =
    feedback && feedback.nonce % 2 === 0
      ? 'cq-vault-recoil'
      : 'cq-vault-recoil-alt';

  const animStyle =
    feedback?.kind === 'error'
      ? {
          animation: `${recoilKeyframe} 460ms cubic-bezier(0.36, 0.07, 0.19, 0.97)`,
        }
      : isSolved
        ? {
            animation: `cq-vault-unlock-pop 620ms cubic-bezier(0.16, 1, 0.3, 1)`,
          }
        : undefined;

  return (
    <div
      style={animStyle}
      className={`relative border-2 border-white bg-white text-black shadow-[0_0_42px_rgba(255,255,255,0.14)] ${className}`}
    >
      {/* Precision Outer Black Inset Frame Hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1 h-2.5 w-2.5 border-t-2 border-l-2 border-black"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 right-1 h-2.5 w-2.5 border-t-2 border-r-2 border-black"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 h-2.5 w-2.5 border-b-2 border-l-2 border-black"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-1 bottom-1 h-2.5 w-2.5 border-r-2 border-b-2 border-black"
      />

      {/* Top Inverted Black-on-White Halftone Strip */}
      <div className="cq-halftone-strip-inverted h-2.5 w-full border-b border-black/20" />

      {children}
    </div>
  );
}
