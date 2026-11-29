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
import { GenomeSequenceMatrix } from './components/GenomeSequenceMatrix';
import { RibosomeTranslationStrip } from './components/RibosomeTranslationStrip';
import { GENOME_ANSWER, isValidGenomeAnswer } from './genomeData';

export interface GenomeScreenProps {
  callsign: string;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: () => void;
}

export function GenomeScreen({
  callsign,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: GenomeScreenProps) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'solved'>('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [revealSpliceMap, setRevealSpliceMap] = useState(false);
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerPulse();

    if (isValidGenomeAnswer(answer)) {
      setStatus('solved');
      setRevealSpliceMap(true);
      setFocusMode('authenticated');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '06',
        passkey: GENOME_ANSWER,
      }));
    } else {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '06',
        errorLabel: 'INVALID CIPHER',
      }));
    }
  };

  const handleDevSolve = () => {
    setAnswer(GENOME_ANSWER);
    setStatus('solved');
    setRevealSpliceMap(true);
    setFocusMode('authenticated');
    onSolve?.();
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '06',
      passkey: GENOME_ANSWER,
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
            text="06"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 06 — The Code"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPR_DEV'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>06 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRevealSpliceMap((v) => !v);
                  triggerPulse();
                }}
                className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
              >
                {revealSpliceMap ? '[DEV: RAW DNA]' : '[DEV: SPLICE VIEW]'}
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
        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[980px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.42fr_minmax(300px,350px)] lg:gap-10">
          {/* Left: 12x12 Nucleotide Matrix + Optional Ribosome Strip */}
          <div className="flex flex-col gap-3">
            <GenomeSequenceMatrix revealSpliceMap={revealSpliceMap} />
            {revealSpliceMap && <RibosomeTranslationStrip />}
          </div>

          {/* Right: Stark Inverted Door Passkey Vault */}
          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 06 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={GENOME_ANSWER}
                      triggerKey={feedback?.nonce}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <TacticalButton
                    type="button"
                    variant="ghost"
                    inverted
                    onClick={() => setRevealSpliceMap((v) => !v)}
                    className="w-full"
                  >
                    {revealSpliceMap ? 'VIEW RAW STRAND' : 'VIEW SPLICE MAP'}
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="07"
                  >
                    → TO THE PALIMPSEST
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
                  indexTag="06"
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
            text="THE CODE"
            pitch={4.2}
            dotRatio={0.37}
            ariaLabel="THE CODE"
            className="h-auto w-[clamp(140px,18vw,220px)] opacity-90"
          />

          <DifficultyIndicator level={6} />
        </footer>
      </section>
    </main>
  );
}
