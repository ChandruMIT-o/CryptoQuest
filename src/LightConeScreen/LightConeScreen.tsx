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
import { RelativityInspector } from './components/RelativityInspector';
import { StarfieldSkyCanvas } from './components/StarfieldSkyCanvas';
import { type ConstellationStroke, type StarCatalogEntry } from './starCatalog';

export interface LightConeScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface LightConePublicData {
  loopDurationSec: number;
  speedOfLightLsPerSec: number;
  stars: StarCatalogEntry[];
}

interface LightConePostSolveData {
  trueEmissionEpochSec: number;
  signalStarIds: string[];
  constellationStrokes: ConstellationStroke[];
}

interface LightConeDevData extends LightConePostSolveData {
  passkey: string;
}

export function LightConeScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: LightConeScreenProps) {
  const [stars, setStars] = useState<StarCatalogEntry[]>([]);
  const [postSolve, setPostSolve] = useState<LightConePostSolveData | null>(
    null,
  );
  const [solvedPasskey, setSolvedPasskey] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'sky' | 'lightcone'>('sky');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<LightConePublicData, LightConeDevData>(8)
      .then((res) => {
        if (cancelled) return;
        setStars(res.data.stars);
        if (res.alreadySolved && res.postSolveData) {
          setStatus('solved');
          setSolvedPasskey(res.postSolveData.passkey);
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
      const res = await submitChamberAnswer<LightConePostSolveData>(8, {
        answer,
      });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        if (res.postSolveData) {
          setPostSolve(res.postSolveData);
          setViewMode('lightcone');
        }
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '08',
          passkey: res.passkey!,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '08',
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '08',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleToggleDevLightCone = async () => {
    triggerPulse();
    if (viewMode === 'sky' && !postSolve) {
      const res = await adminFetchDevData<LightConeDevData>(8);
      setPostSolve(res.devData);
    }
    setViewMode((v) => (v === 'sky' ? 'lightcone' : 'sky'));
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<LightConeDevData>(8);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setPostSolve(res.devData);
    setStatus('solved');
    setViewMode('lightcone');
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '08',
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
            text="08"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 08 — The Afterglow"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>08 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleDevLightCone()}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {viewMode === 'sky'
                      ? '[DEV: LIGHT-CONE]'
                      : '[DEV: SKY LOOP]'}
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

        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1720px] grid-cols-1 items-center gap-7 lg:my-3 lg:grid-cols-[minmax(0,3.25fr)_minmax(285px,1fr)] lg:gap-8">
          {viewMode === 'lightcone' && postSolve ? (
            <RelativityInspector
              stars={stars}
              trueEmissionEpochSec={postSolve.trueEmissionEpochSec}
              signalStarIds={postSolve.signalStarIds}
              constellationStrokes={postSolve.constellationStrokes}
            />
          ) : (
            <StarfieldSkyCanvas stars={stars} />
          )}

          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 08 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={solvedPasskey}
                      triggerKey={feedback?.nonce}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  {postSolve && (
                    <TacticalButton
                      type="button"
                      variant="ghost"
                      inverted
                      onClick={() =>
                        setViewMode((v) =>
                          v === 'lightcone' ? 'sky' : 'lightcone',
                        )
                      }
                      className="w-full"
                    >
                      {viewMode === 'lightcone'
                        ? 'VIEW 20S SKY LOOP'
                        : 'VIEW T* PROJECTION'}
                    </TacticalButton>
                  )}
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="09"
                  >
                    → TO THE APERTURE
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
                  indexTag="08"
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
            text="THE AFTERGLOW"
            pitch={3.8}
            dotRatio={0.37}
            ariaLabel="THE AFTERGLOW"
            className="h-auto w-[clamp(180px,23vw,285px)] opacity-90"
          />

          <DifficultyIndicator level={8} />
        </footer>
      </section>
    </main>
  );
}
