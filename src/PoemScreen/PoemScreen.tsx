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
import { LipogramAuditMatrix } from './components/LipogramAuditMatrix';
import { PoemManuscript } from './components/PoemManuscript';
import { isValidPoemAnswer, POEM_ANSWER } from './poemData';

export interface PoemScreenProps {
  callsign: string;
  onSolve?: () => void;
  onExitToLogin: () => void;
  onProceedNext: () => void;
}

export function PoemScreen({
  callsign,
  onSolve,
  onExitToLogin,
  onProceedNext,
}: PoemScreenProps) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'solved'>('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [revealAudit, setRevealAudit] = useState(false);
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerPulse();

    if (isValidPoemAnswer(answer)) {
      setStatus('solved');
      setRevealAudit(true);
      setFocusMode('authenticated');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '03',
        passkey: POEM_ANSWER,
      }));
    } else {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '03',
        errorLabel: 'INVALID CIPHER',
      }));
    }
  };

  const handleDevSolve = () => {
    setAnswer(POEM_ANSWER);
    setStatus('solved');
    setRevealAudit(true);
    setFocusMode('authenticated');
    onSolve?.();
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '03',
      passkey: POEM_ANSWER,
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
          className="absolute inset-0 h-full w-full opacity-80"
        />

        {/* Minimal Top Header */}
        <header className="relative z-10 flex items-start justify-between gap-4">
          <DotMatrixText
            text="03"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 03 — The Unspoken"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPR_DEV'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>03 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRevealAudit((v) => !v);
                  triggerPulse();
                }}
                className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
              >
                {revealAudit ? '[DEV: HIDE AUDIT]' : '[DEV: LEXICON]'}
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
        </header>

        {/* Core Workspace */}
        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[1480px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[minmax(0,1fr)_335px] lg:gap-8">
          {/* Left: Wide 6-Stanza Manuscript + Optional 6x26 Audit Matrix */}
          <div className="flex min-w-0 flex-col gap-3">
            <PoemManuscript revealAudit={revealAudit} />
            {revealAudit && <LipogramAuditMatrix />}
          </div>

          {/* Right: Stark Inverted Door Passkey Vault */}
          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 03 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={POEM_ANSWER}
                      triggerKey={feedback?.nonce}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <TacticalButton
                    type="button"
                    variant="ghost"
                    inverted
                    onClick={() => setRevealAudit((v) => !v)}
                    className="w-full"
                  >
                    {revealAudit ? 'HIDE LEXICON AUDIT' : 'SHOW LEXICON AUDIT'}
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="04"
                  >
                    → TO THE PRISM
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
                  indexTag="03"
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

                <TacticalButton type="submit" inverted rightBadge="UNLOCK →">
                  SUBMIT PASSWORD
                </TacticalButton>
              </form>
            )}
          </InvertedVaultCard>
        </div>

        {/* Minimal Footer */}
        <footer className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <DotMatrixText
            text="THE UNSPOKEN"
            pitch={3.9}
            dotRatio={0.37}
            ariaLabel="THE UNSPOKEN"
            className="h-auto w-[clamp(175px,23vw,275px)] opacity-90"
          />

          <DifficultyIndicator level={3} />
        </footer>
      </section>
    </main>
  );
}
