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
import { PolyglotAnatomyInspector } from './components/PolyglotAnatomyInspector';
import { TrophyVesselCard } from './components/TrophyVesselCard';
import {
  GAUNTLET_NINE_KEYS,
  isValidOuroborosAnswer,
  OUROBOROS_FINAL_ANSWER,
} from './ouroborosConfig';

export interface OuroborosScreenProps {
  callsign: string;
  onExitToLogin: () => void;
  onSolve?: () => void;
}

export function OuroborosScreen({
  callsign,
  onExitToLogin,
  onSolve,
}: OuroborosScreenProps) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'crowned'>('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'vessel' | 'lab'>('vessel');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerPulse();

    if (isValidOuroborosAnswer(answer)) {
      setStatus('crowned');
      setFocusMode('authenticated');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '10',
        passkey: OUROBOROS_FINAL_ANSWER,
        isFinale: true,
      }));
    } else {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '10',
        errorLabel: 'INVALID CROWN PASSKEY',
      }));
    }
  };

  const handleDevSolve = () => {
    setAnswer(OUROBOROS_FINAL_ANSWER);
    setStatus('crowned');
    setFocusMode('authenticated');
    onSolve?.();
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '10',
      passkey: OUROBOROS_FINAL_ANSWER,
      isFinale: true,
    }));
    triggerPulse();
  };

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <ChamberFeedbackOverlay event={feedback} />

      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        {/* Ambient Halftone Field */}
        <HalftoneCanvas
          variant="ambient"
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full opacity-85"
        />

        {/* Minimal Top Header */}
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
              <span>{callsign || 'OPR_DEV'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>10 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode((v) => (v === 'vessel' ? 'lab' : 'vessel'));
                  triggerPulse();
                }}
                className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
              >
                {viewMode === 'vessel' ? '[DEV: POLYGLOT LAB]' : '[DEV: TROPHY]'}
              </button>
              {status !== 'crowned' && (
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
        </header>

        {/* Core Workspace */}
        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[980px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.32fr_minmax(320px,380px)] lg:gap-10">
          {/* Left: Polyglot Trophy Vessel or 3-Face Anatomy Lab */}
          {viewMode === 'lab' ? (
            <PolyglotAnatomyInspector />
          ) : (
            <TrophyVesselCard />
          )}

          {/* Right: Stark Inverted Final Crown Vault */}
          <InvertedVaultCard
            feedback={feedback}
            isSolved={status === 'crowned'}
          >
            {status === 'crowned' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="flex items-start justify-between border-b border-black/15 pb-3">
                  <div>
                    <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                      GAUNTLET I // CONQUERED
                    </div>
                    <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                      <CipherScrambleText
                        text={OUROBOROS_FINAL_ANSWER}
                        triggerKey={feedback?.nonce}
                      />
                    </div>
                  </div>
                  <span className="cq-mono-slashed border border-black bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                    10 / 10
                  </span>
                </div>

                {/* Full 10-Chamber Clearance Ledger (Inverted High-Contrast) */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border border-black/20 bg-[#f4f4f4] p-3">
                  {GAUNTLET_NINE_KEYS.map((st) => (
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
                    <span className="text-black">{OUROBOROS_FINAL_ANSWER}</span>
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

                <TacticalButton type="submit" inverted rightBadge="CROWN →">
                  CLAIM VICTORY
                </TacticalButton>
              </form>
            )}
          </InvertedVaultCard>
        </div>

        {/* Minimal Footer */}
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
