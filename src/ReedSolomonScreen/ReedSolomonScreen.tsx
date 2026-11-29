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
import { CorruptedQrSpecimen } from './components/CorruptedQrSpecimen';
import { QrXorInspector } from './components/QrXorInspector';
import {
  isValidReedSolomonAnswer,
  REED_SOLOMON_ANSWER,
} from './qrStegoEngine';

export interface ReedSolomonScreenProps {
  callsign: string;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: () => void;
}

export function ReedSolomonScreen({
  callsign,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: ReedSolomonScreenProps) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'solved'>('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'specimen' | 'xor'>('specimen');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerPulse();

    if (isValidReedSolomonAnswer(answer)) {
      setStatus('solved');
      setViewMode('xor');
      setFocusMode('authenticated');
      onSolve?.();
      setFeedback((prev) => ({
        kind: 'success',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '07',
        passkey: REED_SOLOMON_ANSWER,
      }));
    } else {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '07',
        errorLabel: 'INVALID CIPHER',
      }));
    }
  };

  const handleDevSolve = () => {
    setAnswer(REED_SOLOMON_ANSWER);
    setStatus('solved');
    setViewMode('xor');
    setFocusMode('authenticated');
    onSolve?.();
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '07',
      passkey: REED_SOLOMON_ANSWER,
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
            text="07"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 07 — The Palimpsest"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPR_DEV'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>07 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode((v) => (v === 'specimen' ? 'xor' : 'specimen'));
                  triggerPulse();
                }}
                className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
              >
                {viewMode === 'specimen' ? '[DEV: XOR LAB]' : '[DEV: QR SCAN]'}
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
        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[940px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.24fr_minmax(300px,360px)] lg:gap-10">
          {/* Left: Scannable Halftone QR Specimen or Interactive Nested QR XOR Lab */}
          {viewMode === 'xor' ? <QrXorInspector /> : <CorruptedQrSpecimen />}

          {/* Right: Stark Inverted Door Passkey Vault */}
          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 07 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={REED_SOLOMON_ANSWER}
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
                        v === 'xor' ? 'specimen' : 'xor',
                      )
                    }
                    className="w-full"
                  >
                    {viewMode === 'xor'
                      ? 'VIEW OUTER QR'
                      : 'VIEW INNER QR (XOR)'}
                  </TacticalButton>
                  <TacticalButton
                    type="button"
                    variant="proceed"
                    onClick={onProceedNext}
                    rightBadge="08"
                  >
                    → TO THE AFTERGLOW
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
                  indexTag="07"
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
            text="THE PALIMPSEST"
            pitch={3.7}
            dotRatio={0.37}
            ariaLabel="THE PALIMPSEST"
            className="h-auto w-[clamp(185px,24vw,295px)] opacity-90"
          />

          <DifficultyIndicator level={7} />
        </footer>
      </section>
    </main>
  );
}
