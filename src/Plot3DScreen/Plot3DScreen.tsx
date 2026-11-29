import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  adminDevSolve,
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
import { ColorSequenceMatrix } from './components/ColorSequenceMatrix';
import { RgbPointCloud3D } from './components/RgbPointCloud3D';
import { type RgbSwatchPoint } from './rgbShapeData';

export interface Plot3DScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface PrismPublicData {
  points: RgbSwatchPoint[];
}

interface PrismDevData {
  passkey: string;
}

export function Plot3DScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: Plot3DScreenProps) {
  const [points, setPoints] = useState<RgbSwatchPoint[]>([]);
  const [solvedPasskey, setSolvedPasskey] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'swatches' | 'cloud'>('swatches');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<PrismPublicData, PrismDevData>(4)
      .then((res) => {
        if (cancelled) return;
        setPoints(res.data.points);
        if (res.alreadySolved && res.postSolveData) {
          setStatus('solved');
          setSolvedPasskey(res.postSolveData.passkey);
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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'submitting') return;
    triggerPulse();
    setStatus('submitting');

    try {
      const res = await submitChamberAnswer(4, { answer });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        setViewMode('cloud');
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '04',
          passkey: res.passkey!,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '04',
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '04',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<PrismDevData>(4);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setStatus('solved');
    setViewMode('cloud');
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '04',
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
          className="absolute inset-0 h-full w-full opacity-80"
        />

        <header className="relative z-10 flex items-start justify-between gap-4">
          <DotMatrixText
            text="04"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 04 — The Prism"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>04 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode((v) =>
                        v === 'swatches' ? 'cloud' : 'swatches',
                      );
                      triggerPulse();
                    }}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {viewMode === 'swatches'
                      ? '[DEV: 3D VIEW]'
                      : '[DEV: SWATCHES]'}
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
        </header>

        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[960px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.35fr_minmax(300px,360px)] lg:gap-10">
          {viewMode === 'cloud' ? (
            <RgbPointCloud3D points={points} />
          ) : (
            <ColorSequenceMatrix points={points} />
          )}

          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 04 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={solvedPasskey}
                      triggerKey={feedback?.nonce}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <TacticalButton
                    type="button"
                    variant="ghost"
                    inverted
                    onClick={() =>
                      setViewMode((v) =>
                        v === 'cloud' ? 'swatches' : 'cloud',
                      )
                    }
                    className="w-full"
                  >
                    {viewMode === 'cloud'
                      ? 'VIEW COLOR SWATCHES'
                      : 'VIEW 3D PROJECTION'}
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="05"
                  >
                    → TO THE DISSONANCE
                  </TacticalButton>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col gap-4 p-6"
              >
                <TacticalInput
                  inverted
                  indexTag="04"
                  label="Door Passkey"
                  placeholder="ENTER PASSKEY"
                  autoComplete="off"
                  value={answer}
                  error={status === 'wrong' ? 'INVALID CIPHER' : undefined}
                  onFocus={() => setFocusMode('cipher')}
                  onBlur={() => setFocusMode('idle')}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    if (status === 'wrong') setStatus('idle');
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

        <footer className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <DotMatrixText
            text="THE PRISM"
            pitch={4.1}
            dotRatio={0.37}
            ariaLabel="THE PRISM"
            className="h-auto w-[clamp(150px,20vw,240px)] opacity-90"
          />

          <DifficultyIndicator level={4} />
        </footer>
      </section>
    </main>
  );
}
