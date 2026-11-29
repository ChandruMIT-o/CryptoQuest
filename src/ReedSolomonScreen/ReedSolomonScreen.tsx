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
import { CorruptedQrSpecimen } from './components/CorruptedQrSpecimen';
import { QrXorInspector } from './components/QrXorInspector';
import { type PostSolveQrData, type PublicQrData } from './qrStegoEngine';

export interface ReedSolomonScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onExitToLogin: () => void;
  onProceedNext: () => void;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
}

interface ReedSolomonDevData extends PostSolveQrData {
  passkey: string;
}

export function ReedSolomonScreen({
  callsign,
  isAdmin = false,
  onExitToLogin,
  onProceedNext,
  onSolve,
}: ReedSolomonScreenProps) {
  const [qrData, setQrData] = useState<PublicQrData | null>(null);
  const [postSolve, setPostSolve] = useState<PostSolveQrData | null>(null);
  const [solvedPasskey, setSolvedPasskey] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [viewMode, setViewMode] = useState<'specimen' | 'xor'>('specimen');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<PublicQrData, ReedSolomonDevData>(7)
      .then((res) => {
        if (cancelled) return;
        setQrData(res.data);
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
      const res = await submitChamberAnswer<PostSolveQrData>(7, { answer });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        if (res.postSolveData) {
          setPostSolve(res.postSolveData);
          setViewMode('xor');
        }
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '07',
          passkey: res.passkey!,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '07',
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '07',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleToggleDevXor = async () => {
    triggerPulse();
    if (viewMode === 'specimen' && !postSolve) {
      const res = await adminFetchDevData<ReedSolomonDevData>(7);
      setPostSolve(res.devData);
    }
    setViewMode((v) => (v === 'specimen' ? 'xor' : 'specimen'));
  };

  const handleDevSolve = async () => {
    triggerPulse();
    const res = await adminDevSolve<ReedSolomonDevData>(7);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setPostSolve(res.devData);
    setStatus('solved');
    setViewMode('xor');
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '07',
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
            text="07"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 07 — The Palimpsest"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>07 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleDevXor()}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {viewMode === 'specimen' ? '[DEV: XOR LAB]' : '[DEV: QR SCAN]'}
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

        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[940px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.24fr_minmax(300px,360px)] lg:gap-10">
          {!qrData ? (
            <div className="cq-mono-slashed border border-[var(--cq-border-mid)] bg-black p-10 text-center text-xs tracking-[0.18em] text-[var(--cq-ink-muted)] uppercase">
              ASSEMBLING PALIMPSEST MATRIX...
            </div>
          ) : viewMode === 'xor' && postSolve ? (
            <QrXorInspector qrData={qrData} postSolve={postSolve} />
          ) : (
            <CorruptedQrSpecimen qrData={qrData} />
          )}

          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 07 // UNLOCKED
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
                          v === 'xor' ? 'specimen' : 'xor',
                        )
                      }
                      className="w-full"
                    >
                      {viewMode === 'xor'
                        ? 'VIEW OUTER QR'
                        : 'VIEW INNER QR (XOR)'}
                    </TacticalButton>
                  )}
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
