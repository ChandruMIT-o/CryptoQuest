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
import { type SpectrogramPublicPayload } from './audioSynth';
import { AudioInterceptDeck } from './components/AudioInterceptDeck';
import { SpectrogramDiffViewer } from './components/SpectrogramDiffViewer';

export interface SpectrogramScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface SpectrogramDevData {
  passkey: string;
}

export function SpectrogramScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: SpectrogramScreenProps) {
  const [interceptData, setInterceptData] =
    useState<SpectrogramPublicPayload | null>(null);
  const [solvedPasskey, setSolvedPasskey] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'deck' | 'spectrogram'>('deck');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<SpectrogramPublicPayload, SpectrogramDevData>(5)
      .then((res) => {
        if (cancelled) return;
        setInterceptData(res.data);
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
      const res = await submitChamberAnswer(5, { answer });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        setViewMode('spectrogram');
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '05',
          passkey: res.passkey!,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '05',
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '05',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<SpectrogramDevData>(5);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setStatus('solved');
    setViewMode('spectrogram');
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '05',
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
            text="05"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 05 — The Dissonance"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>05 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode((v) =>
                        v === 'deck' ? 'spectrogram' : 'deck',
                      );
                      triggerPulse();
                    }}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {viewMode === 'deck'
                      ? '[DEV: DIFF VIEW]'
                      : '[DEV: AUDIO DECK]'}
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

        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[960px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.38fr_minmax(300px,360px)] lg:gap-10">
          {!interceptData ? (
            <div className="cq-mono-slashed border border-[var(--cq-border-mid)] bg-black p-10 text-center text-xs tracking-[0.18em] text-[var(--cq-ink-muted)] uppercase">
              SYNTHESIZING INTERCEPT WAVEFORM...
            </div>
          ) : viewMode === 'spectrogram' ? (
            <SpectrogramDiffViewer interceptData={interceptData} />
          ) : (
            <AudioInterceptDeck interceptData={interceptData} />
          )}

          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 05 // UNLOCKED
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
                        v === 'spectrogram' ? 'deck' : 'spectrogram',
                      )
                    }
                    className="w-full"
                  >
                    {viewMode === 'spectrogram'
                      ? 'VIEW AUDIO DECK'
                      : 'VIEW SPECTROGRAM DIFF'}
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="06"
                  >
                    → TO THE CODE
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
                  indexTag="05"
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
            text="THE DISSONANCE"
            pitch={3.7}
            dotRatio={0.37}
            ariaLabel="THE DISSONANCE"
            className="h-auto w-[clamp(185px,24vw,295px)] opacity-90"
          />

          <DifficultyIndicator level={5} />
        </footer>
      </section>
    </main>
  );
}
