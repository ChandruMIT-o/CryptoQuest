import { useCallback, useState } from 'react';
import {
  ChamberFeedbackOverlay,
  CipherScrambleText,
  DifficultyIndicator,
  DotMatrixText,
  HalftoneCanvas,
  InvertedVaultCard,
  TacticalButton,
  type FeedbackEvent,
  type HalftoneFocusMode,
} from '../shared';
import { HalftoneGridLock } from './components/HalftoneGridLock';
import { SeedManifest } from './components/SeedManifest';
import {
  areCellSetsEqual,
  INITIAL_SEED_SET,
  pointKey,
  TARGET_EQUILIBRIUM,
} from './gameOfLife';

export interface Level1ScreenProps {
  callsign: string;
  onSolve?: () => void;
  onExitToLogin: () => void;
  onProceedNext: () => void;
}

export function Level1Screen({
  callsign,
  onSolve,
  onExitToLogin,
  onProceedNext,
}: Level1ScreenProps) {
  const [activeCells, setActiveCells] = useState<Set<string>>(
    () => new Set(INITIAL_SEED_SET),
  );
  const [showSeedGhost, setShowSeedGhost] = useState(true);
  const [status, setStatus] = useState<'idle' | 'mismatch' | 'solved'>('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleToggleCell = useCallback(
    (x: number, y: number, forceState?: boolean) => {
      const key = pointKey(x, y);
      setActiveCells((prev) => {
        const next = new Set(prev);
        const shouldActivate = forceState ?? !next.has(key);
        if (shouldActivate) {
          next.add(key);
        } else {
          next.delete(key);
        }
        return next;
      });
      setStatus((prev) => (prev === 'mismatch' ? 'idle' : prev));
      triggerPulse();
    },
    [triggerPulse],
  );

  const handleResetSeed = () => {
    setActiveCells(new Set(INITIAL_SEED_SET));
    setStatus('idle');
    triggerPulse();
  };

  const handleClearGrid = () => {
    setActiveCells(new Set());
    setStatus('idle');
    triggerPulse();
  };

  const handleVerify = () => {
    triggerPulse();
    if (areCellSetsEqual(activeCells, TARGET_EQUILIBRIUM.cells)) {
      setStatus('solved');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '02',
        passkey: 'EQUILIBRIUM',
      }));
    } else {
      setStatus('mismatch');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '02',
        errorLabel: 'PATTERN MISMATCH',
      }));
    }
  };

  const handleDevAutoSolve = () => {
    setActiveCells(new Set(TARGET_EQUILIBRIUM.cells));
    setStatus('idle');
    triggerPulse();
  };

  const focusMode: HalftoneFocusMode =
    status === 'solved' ? 'authenticated' : 'idle';

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <ChamberFeedbackOverlay event={feedback} />

      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        {/* Subtle Ambient Halftone Field */}
        <HalftoneCanvas
          variant="ambient"
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full opacity-80"
        />

        {/* Minimal Top Header */}
        <header className="relative z-10 flex items-start justify-between gap-4">
          <DotMatrixText
            text="02"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 02 — The Colony"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPR_DEV'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>02 OF 10</span>
            </div>

            <div className="flex items-center gap-2">
              {status !== 'solved' && (
                <button
                  type="button"
                  onClick={handleDevAutoSolve}
                  className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  title="Temporary developer shortcut to load equilibrium solution"
                >
                  [DEV: PLOT t=∞]
                </button>
              )}
              <button
                type="button"
                onClick={onExitToLogin}
                className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
              >
                ← EXIT
              </button>
            </div>
          </div>
        </header>

        {/* Core Puzzle Workspace */}
        <div className="relative z-10 mx-auto my-6 flex w-full max-w-[880px] flex-col items-center justify-center gap-8 lg:my-4 lg:flex-row lg:items-start lg:gap-10">
          {/* Left: t=0 Seed Coordinates */}
          <SeedManifest
            showSeedGhost={showSeedGhost}
            onToggleSeedGhost={() => setShowSeedGhost((v) => !v)}
          />

          {/* Right: 16x16 Halftone Matrix + Stark Inverted Lock Controls */}
          <div className="flex w-full max-w-[460px] flex-col gap-4">
            <HalftoneGridLock
              activeCells={activeCells}
              seedCells={INITIAL_SEED_SET}
              showSeedGhost={showSeedGhost}
              isSolved={status === 'solved'}
              hasError={status === 'mismatch'}
              onToggleCell={handleToggleCell}
            />

            <div className="pl-8">
              <InvertedVaultCard
                feedback={feedback}
                isSolved={status === 'solved'}
              >
                {status === 'solved' ? (
                  <div className="flex flex-col gap-3.5 p-4">
                    <div className="border-b border-black/15 pb-2.5">
                      <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                        DOOR 02 // UNLOCKED (t = {TARGET_EQUILIBRIUM.generations})
                      </div>
                      <div className="cq-mono-slashed mt-0.5 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                        <CipherScrambleText
                          text="EQUILIBRIUM"
                          triggerKey={feedback?.nonce}
                        />
                      </div>
                    </div>
                    <TacticalButton
                      type="button"
                      variant="proceed"
                      onClick={onProceedNext}
                      rightBadge="03"
                    >
                      → TO THE UNSPOKEN
                    </TacticalButton>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 p-4">
                    <div className="cq-mono-slashed flex items-center justify-between text-[length:var(--cq-text-xs)] font-semibold tracking-[var(--cq-tracking-label)] text-black/80 uppercase">
                      <span>[02] DOOR PATTERN LOCK</span>
                      <span className="text-[10px] text-black/50">
                        {activeCells.size.toString().padStart(2, '0')} CELLS
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <TacticalButton
                        variant="ghost"
                        inverted
                        onClick={handleResetSeed}
                      >
                        RESET t = 0
                      </TacticalButton>
                      <TacticalButton
                        variant="ghost"
                        inverted
                        onClick={handleClearGrid}
                        disabled={activeCells.size === 0}
                      >
                        CLEAR
                      </TacticalButton>
                    </div>

                    <TacticalButton
                      type="button"
                      inverted
                      onClick={handleVerify}
                      rightBadge="UNLOCK →"
                    >
                      SUBMIT PATTERN
                    </TacticalButton>

                    {status === 'mismatch' && (
                      <p
                        role="alert"
                        className="cq-mono-slashed bg-black px-2 py-1 text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-mono)] text-white uppercase"
                      >
                        ✕ PATTERN MISMATCH
                      </p>
                    )}
                  </div>
                )}
              </InvertedVaultCard>
            </div>
          </div>
        </div>

        {/* Minimal Footer */}
        <footer className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <DotMatrixText
            text="THE COLONY"
            pitch={4.1}
            dotRatio={0.37}
            ariaLabel="THE COLONY"
            className="h-auto w-[clamp(160px,21vw,255px)] opacity-90"
          />

          <DifficultyIndicator level={2} />
        </footer>
      </section>
    </main>
  );
}
