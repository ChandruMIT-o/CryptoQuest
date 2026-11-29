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
import { PolyglotAnatomyInspector } from './components/PolyglotAnatomyInspector';
import { TrophyVesselCard } from './components/TrophyVesselCard';
import { type GauntletStageSummary } from './ouroborosConfig';

export interface OuroborosScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface OuroborosPostSolveData {
  nineKeys: GauntletStageSummary[];
  finalAnswer: string;
}

interface OuroborosDevData extends OuroborosPostSolveData {
  passkey: string;
}

export function OuroborosScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onSolve,
}: OuroborosScreenProps) {
  const [postSolve, setPostSolve] = useState<OuroborosPostSolveData | null>(
    null,
  );
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'crowned'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'vessel' | 'lab'>('vessel');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<{ trophyUrl: string }, OuroborosDevData>(10)
      .then((res) => {
        if (cancelled) return;
        if (res.alreadySolved && res.postSolveData) {
          setStatus('crowned');
          setPostSolve(res.postSolveData);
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
      const res = await submitChamberAnswer<OuroborosPostSolveData>(10, {
        answer,
      });
      if (res.solved && res.passkey) {
        setStatus('crowned');
        if (res.postSolveData) {
          setPostSolve(res.postSolveData);
        }
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '10',
          passkey: res.passkey!,
          isFinale: true,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '10',
          errorLabel: res.errorLabel ?? 'INVALID CROWN PASSKEY',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '10',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleToggleDevLab = async () => {
    triggerPulse();
    if (viewMode === 'vessel' && !postSolve) {
      const res = await adminFetchDevData<OuroborosDevData>(10);
      setPostSolve(res.devData);
    }
    setViewMode((v) => (v === 'vessel' ? 'lab' : 'vessel'));
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<OuroborosDevData>(10);
    setAnswer(res.devData.finalAnswer);
    setPostSolve(res.devData);
    setStatus('crowned');
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '10',
      passkey: res.devData.finalAnswer,
      isFinale: true,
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
          className="absolute inset-0 h-full w-full opacity-85"
        />

        <header className="relative z-10 flex items-start justify-between gap-4">
          <DotMatrixText
            text="10"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 10 — The Ouroboros"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>10 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleDevLab()}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {viewMode === 'vessel'
                      ? '[DEV: POLYGLOT LAB]'
                      : '[DEV: TROPHY]'}
                  </button>
                  {status !== 'crowned' && (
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

        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[980px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.32fr_minmax(320px,380px)] lg:gap-10">
          {viewMode === 'lab' && postSolve ? (
            <PolyglotAnatomyInspector
              nineKeys={postSolve.nineKeys}
              finalAnswer={postSolve.finalAnswer}
            />
          ) : (
            <TrophyVesselCard />
          )}

          <InvertedVaultCard
            feedback={feedback}
            isSolved={status === 'crowned'}
          >
            {status === 'crowned' && postSolve ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="flex items-start justify-between border-b border-black/15 pb-3">
                  <div>
                    <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                      GAUNTLET I // CONQUERED
                    </div>
                    <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                      <CipherScrambleText
                        text={postSolve.finalAnswer}
                        triggerKey={feedback?.nonce}
                      />
                    </div>
                  </div>
                  <span className="cq-mono-slashed border border-black bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                    10 / 10
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border border-black/20 bg-[#f4f4f4] p-3">
                  {postSolve.nineKeys.map((st) => (
                    <div
                      key={st.door}
                      className="cq-mono-slashed flex items-center justify-between text-[10px]"
                    >
                      <span className="text-black/50">#{st.door}</span>
                      <span className="font-medium text-black">
                        {st.canonicalKey}
                      </span>
                    </div>
                  ))}
                  <div className="cq-mono-slashed flex items-center justify-between text-[10px] font-bold">
                    <span className="text-black">#10</span>
                    <span className="text-black">{postSolve.finalAnswer}</span>
                  </div>
                </div>

                <TacticalButton
                  type="button"
                  variant="proceed"
                  onClick={onExitToLogin}
                  rightBadge="COMPLETE ✓"
                >
                  RETURN TO COMMAND
                </TacticalButton>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col gap-4 p-6"
              >
                <TacticalInput
                  inverted
                  indexTag="10"
                  label="Door Passkey"
                  placeholder="FINAL VAULT SECRET"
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
                  rightBadge="CROWN →"
                >
                  CLAIM VICTORY
                </TacticalButton>
              </form>
            )}
          </InvertedVaultCard>
        </div>

        <footer className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <DotMatrixText
            text="THE OUROBOROS"
            pitch={3.8}
            dotRatio={0.37}
            ariaLabel="THE OUROBOROS"
            className="h-auto w-[clamp(180px,23vw,285px)] opacity-90"
          />

          <DifficultyIndicator level={10} />
        </footer>
      </section>
    </main>
  );
}
