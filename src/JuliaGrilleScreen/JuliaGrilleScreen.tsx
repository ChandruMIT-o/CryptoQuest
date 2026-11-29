import { useCallback, useState, type FormEvent } from 'react';
import {
  ChamberFeedbackOverlay,
  CipherScrambleText,
  DifficultyIndicator,
  DotMatrixText,
  HalftoneCanvas,
  InvertedVaultCard,
  TacticalButton,
  TacticalInput,
  type FeedbackEvent,
  type HalftoneFocusMode,
} from '../shared';
import {
  ComplexOrbitPlane,
  type FlyTargetRequest,
} from './components/ComplexOrbitPlane';
import { JuliaOpticalGrille } from './components/JuliaOpticalGrille';
import {
  isExtractedMovesAttempt,
  isValidJuliaAnswer,
  JULIA_ANSWER,
  JULIA_TARGETS,
} from './juliaEngine';

export interface JuliaGrilleScreenProps {
  callsign: string;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: () => void;
}

export function JuliaGrilleScreen({
  callsign,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: JuliaGrilleScreenProps) {
  const [cPos, setCPos] = useState({ re: -0.18, im: 0.22 });
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'incomplete_ply' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);

  const [devOpen, setDevOpen] = useState(false);
  const [showMandelbrot, setShowMandelbrot] = useState(false);
  const [flyRequest, setFlyRequest] = useState<FlyTargetRequest | null>(null);

  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleCChange = useCallback((re: number, im: number) => {
    setCPos({ re, im });
  }, []);

  const snapToTarget = (idx: number) => {
    const t = JULIA_TARGETS[idx];
    if (!t) return;
    setFlyRequest((prev) => ({
      nonce: (prev?.nonce ?? 0) + 1,
      re: t.c.re,
      im: t.c.im,
      zoom: t.snapZoom,
    }));
    triggerPulse();
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerPulse();

    if (isValidJuliaAnswer(answer)) {
      setStatus('solved');
      setShowMandelbrot(true);
      setFocusMode('authenticated');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '09',
        passkey: JULIA_ANSWER,
      }));
    } else if (isExtractedMovesAttempt(answer)) {
      setStatus('incomplete_ply');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '09',
        errorLabel: 'SEQUENCE UNFINISHED',
      }));
    } else {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '09',
        errorLabel: 'INVALID CIPHER',
      }));
    }
  };

  const handleDevSolve = () => {
    setAnswer(JULIA_ANSWER);
    setStatus('solved');
    setShowMandelbrot(true);
    setFocusMode('authenticated');
    onSolve?.();
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '09',
      passkey: JULIA_ANSWER,
    }));
    triggerPulse();
  };

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <ChamberFeedbackOverlay event={feedback} />

      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        {/* Subtle Ambient Halftone Field */}
        <HalftoneCanvas
          variant="ambient"
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full opacity-75"
        />

        {/* Minimal Top Header */}
        <header className="relative z-10 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <DotMatrixText
              text="09"
              pitch={6}
              dotRatio={0.39}
              withHalftoneWing
              ariaLabel="Level 09 — The Aperture"
              className="h-auto w-[clamp(145px,18vw,225px)]"
            />

            <div className="flex flex-col items-end gap-2 text-right">
              <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
                <span>{callsign || 'OPR_DEV'}</span>
                <span className="text-[var(--cq-ink-faint)]">/</span>
                <span>09 OF 10</span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDevOpen((v) => !v);
                    triggerPulse();
                  }}
                  className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                >
                  {devOpen ? '[DEV: HIDE]' : '[DEV: INSPECTOR]'}
                </button>
                {status !== 'solved' && (
                  <button
                    type="button"
                    onClick={handleDevSolve}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    [DEV: SOLVE]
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
          </div>

          {/* Collapsible Minimal Dev Inspector Bar */}
          {devOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-[var(--cq-border-mid)] bg-[var(--cq-bg-panel)] px-3.5 py-2">
              <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase">
                F2F3 · E7E5 · G2G4 → MATE:{' '}
                <strong className="text-[var(--cq-ink-pure)]">D8H4</strong> (QH4#)
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {JULIA_TARGETS.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => snapToTarget(idx)}
                    className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-void)] px-2 py-1 text-[length:var(--cq-text-micro)] text-[var(--cq-ink-bright)] uppercase hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    SNAP {t.id}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowMandelbrot((m) => !m)}
                  className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-void)] px-2 py-1 text-[length:var(--cq-text-micro)] text-[var(--cq-ink-mid)] uppercase hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                >
                  MAP: {showMandelbrot ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Core Two-Column Fractal Instrument + Integrated Inverted Lock */}
        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1140px] grid-cols-1 items-start gap-8 lg:my-3 lg:grid-cols-[1.12fr_minmax(340px,420px)] lg:gap-10">
          {/* Left: Blind Complex Plane & Halftone Trail */}
          <ComplexOrbitPlane
            showMandelbrotOverlay={showMandelbrot}
            flyRequest={flyRequest}
            onCChange={handleCChange}
          />

          {/* Right: 21x21 Optical Grille + 3 Silhouettes + Stark Inverted Door Lock */}
          <div className="flex flex-col gap-3.5">
            <JuliaOpticalGrille cRe={cPos.re} cIm={cPos.im} />

            <InvertedVaultCard
              feedback={feedback}
              isSolved={status === 'solved'}
              className="mx-auto w-full max-w-[400px]"
            >
              {status === 'solved' ? (
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex items-center justify-between border-b border-black/15 pb-2">
                    <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] font-bold tracking-[var(--cq-tracking-label)] text-black/60 uppercase">
                      DOOR 09 // UNLOCKED
                    </span>
                    <span className="cq-mono-slashed text-base font-bold text-black">
                      <CipherScrambleText
                        text={JULIA_ANSWER}
                        triggerKey={feedback?.nonce}
                      />
                    </span>
                  </div>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="10"
                  >
                    → TO THE OUROBOROS
                  </TacticalButton>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex flex-col gap-3 p-4"
                >
                  <TacticalInput
                    inverted
                    indexTag="09"
                    label="Door Passkey"
                    placeholder="CONCLUDE SEQUENCE"
                    autoComplete="off"
                    value={answer}
                    error={
                      status === 'incomplete_ply'
                        ? 'SEQUENCE UNFINISHED — CONCLUDE IT'
                        : status === 'wrong'
                          ? 'INVALID CIPHER'
                          : undefined
                    }
                    onFocus={() => setFocusMode('cipher')}
                    onBlur={() => setFocusMode('idle')}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      if (status !== 'idle') setStatus('idle');
                      triggerPulse();
                    }}
                  />
                  <TacticalButton type="submit" inverted rightBadge="UNLOCK →">
                    SUBMIT PASSWORD
                  </TacticalButton>
                </form>
              )}
            </InvertedVaultCard>
          </div>
        </div>

        {/* Minimal Footer */}
        <footer className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <DotMatrixText
            text="THE APERTURE"
            pitch={3.9}
            dotRatio={0.37}
            ariaLabel="THE APERTURE"
            className="h-auto w-[clamp(175px,22vw,270px)] opacity-90"
          />

          <DifficultyIndicator level={9} />
        </footer>
      </section>
    </main>
  );
}
