import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  adminDevSolve,
  adminFetchDevData,
  fetchChamberData,
  submitChamberAnswer,
} from '../firebase/api';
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
import { type JuliaTargetSpec, type JuliaThumbnail } from './juliaEngine';

export interface JuliaGrilleScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface JuliaPublicData {
  letters: string[];
  targetThumbnails: JuliaThumbnail[];
}

interface JuliaPostSolveData {
  targets: JuliaTargetSpec[];
  extractedMoves: string;
}

interface JuliaDevData extends JuliaPostSolveData {
  passkey: string;
}

export function JuliaGrilleScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: JuliaGrilleScreenProps) {
  const [letters, setLetters] = useState<string[]>([]);
  const [targetThumbnails, setTargetThumbnails] = useState<JuliaThumbnail[]>(
    [],
  );
  const [devTargets, setDevTargets] = useState<JuliaTargetSpec[]>([]);
  const [extractedMovesHint, setExtractedMovesHint] = useState('');
  const [solvedPasskey, setSolvedPasskey] = useState('');

  const [cPos, setCPos] = useState({ re: -0.18, im: 0.22 });
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'incomplete_ply' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);

  const [devOpen, setDevOpen] = useState(false);
  const [showMandelbrot, setShowMandelbrot] = useState(false);
  const [flyRequest, setFlyRequest] = useState<FlyTargetRequest | null>(null);

  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<JuliaPublicData, JuliaDevData>(9)
      .then((res) => {
        if (cancelled) return;
        setLetters(res.data.letters);
        setTargetThumbnails(res.data.targetThumbnails);
        if (res.alreadySolved && res.postSolveData) {
          setStatus('solved');
          setSolvedPasskey(res.postSolveData.passkey);
          setDevTargets(res.postSolveData.targets);
          setExtractedMovesHint(res.postSolveData.extractedMoves);
          setShowMandelbrot(true);
          setFocusMode('authenticated');
        }
      })
      .catch(() => {
        // Handled cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleCChange = useCallback((re: number, im: number) => {
    setCPos({ re, im });
  }, []);

  const snapToTarget = (idx: number) => {
    const t = devTargets[idx];
    if (!t) return;
    setFlyRequest((prev) => ({
      nonce: (prev?.nonce ?? 0) + 1,
      re: t.c.re,
      im: t.c.im,
      zoom: t.snapZoom,
    }));
    triggerPulse();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'submitting') return;
    triggerPulse();
    setStatus('submitting');

    try {
      const res = await submitChamberAnswer<JuliaPostSolveData>(9, { answer });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        if (res.postSolveData) {
          setDevTargets(res.postSolveData.targets);
          setExtractedMovesHint(res.postSolveData.extractedMoves);
        }
        setShowMandelbrot(true);
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '09',
          passkey: res.passkey!,
        }));
      } else if (res.code === 'INCOMPLETE_PLY') {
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
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '09',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleToggleDevInspector = async () => {
    triggerPulse();
    if (!devOpen && devTargets.length === 0) {
      const res = await adminFetchDevData<JuliaDevData>(9);
      setDevTargets(res.devData.targets);
      setExtractedMovesHint(res.devData.extractedMoves);
      setSolvedPasskey((prev) => prev || res.devData.passkey);
    }
    setDevOpen((v) => !v);
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<JuliaDevData>(9);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setDevTargets(res.devData.targets);
    setExtractedMovesHint(res.devData.extractedMoves);
    setStatus('solved');
    setShowMandelbrot(true);
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '09',
      passkey: res.devData.passkey,
    }));
  };

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <ChamberFeedbackOverlay event={feedback} />

      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        <HalftoneCanvas
          variant="ambient"
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full opacity-75"
        />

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
                <span>{callsign || 'OPERATIVE'}</span>
                <span className="text-[var(--cq-ink-faint)]">/</span>
                <span>09 OF 10</span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleToggleDevInspector()}
                      className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                    >
                      {devOpen ? '[DEV: HIDE]' : '[DEV: INSPECTOR]'}
                    </button>
                    {status !== 'solved' && (
                      <button
                        type="button"
                        onClick={() => void handleDevSolve()}
                        className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                      >
                        [DEV: SOLVE]
                      </button>
                    )}
                  </>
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

          {isAdmin && devOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-[var(--cq-border-mid)] bg-[var(--cq-bg-panel)] px-3.5 py-2">
              <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase">
                {extractedMovesHint} → MATE:{' '}
                <strong className="text-[var(--cq-ink-pure)]">
                  {solvedPasskey}
                </strong>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {devTargets.map((t, idx) => (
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

        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1140px] grid-cols-1 items-start gap-8 lg:my-3 lg:grid-cols-[1.12fr_minmax(340px,420px)] lg:gap-10">
          <ComplexOrbitPlane
            showMandelbrotOverlay={showMandelbrot}
            targets={devTargets}
            flyRequest={flyRequest}
            onCChange={handleCChange}
          />

          <div className="flex flex-col gap-3.5">
            <JuliaOpticalGrille
              cRe={cPos.re}
              cIm={cPos.im}
              letters={letters}
              targetThumbnails={targetThumbnails}
            />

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
                        text={solvedPasskey}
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
                  <TacticalButton
                    type="submit"
                    inverted
                    isLoading={status === 'submitting'}
                    rightBadge="UNLOCK →"
                  >
                    SUBMIT PASSWORD
                  </TacticalButton>
                </form>
              )}
            </InvertedVaultCard>
          </div>
        </div>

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
