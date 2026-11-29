import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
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
import { BouncingBallStage } from './components/BouncingBallStage';
import { MorseDevMatrix } from './components/MorseDevMatrix';
import {
  CURSOR_DATA_URIS,
  type CompiledTimeline,
  type MorseChannelSpec,
  type MorseSymbol,
} from './morseConfig';

export interface MorseScreenProps {
  callsign: string;
  isAdmin?: boolean;
  onSolve?: (completedLevels?: number[], currentLevel?: number) => void;
  onExitToLogin: () => void;
  onProceedNext: () => void;
}

interface MorsePostSolveData {
  channels: MorseChannelSpec[];
}

interface MorseDevData {
  passkey: string;
  channels: MorseChannelSpec[];
}

const DEFAULT_DOC_TITLE = 'CRYPTOQUEST // № 001 — ACCESS TERMINAL';
const IDLE_LEVEL_TITLE = 'CRYPTOQUEST // № 01';

function safeReplaceUrl(url: string) {
  try {
    window.history.replaceState(null, '', url);
  } catch {
    // Guard against WebKit replaceState rate limits on long-running tabs
  }
}

export function MorseScreen({
  callsign,
  isAdmin = false,
  onSolve,
  onExitToLogin,
  onProceedNext,
}: MorseScreenProps) {
  const [timeline, setTimeline] = useState<CompiledTimeline | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [solvedPasskey, setSolvedPasskey] = useState('');
  const [channels, setChannels] = useState<MorseChannelSpec[] | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'wrong' | 'solved'
  >('idle');
  const [feedback, setFeedback] = useState<FeedbackEvent | null>(null);
  const [showDecoder, setShowDecoder] = useState(false);

  const [isTransmitting, setIsTransmitting] = useState(false);
  const [txNonce, setTxNonce] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 0.7>(1);

  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const [activeSymbolIndex, setActiveSymbolIndex] = useState<number | null>(
    null,
  );
  const [pageBlinkSymbol, setPageBlinkSymbol] = useState<MorseSymbol | null>(
    null,
  );
  const [cursorSymbol, setCursorSymbol] = useState<MorseSymbol | null>(null);
  const [ballBounceState, setBallBounceState] = useState<{
    symbol: MorseSymbol;
    progress: number;
  } | null>(null);

  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const beepGainRef = useRef<GainNode | null>(null);
  const isBeepingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetchChamberData<CompiledTimeline, MorseDevData>(1)
      .then((res) => {
        if (cancelled) return;
        setTimeline(res.data);
        if (res.alreadySolved && res.postSolveData) {
          setStatus('solved');
          setSolvedPasskey(res.postSolveData.passkey);
          setChannels(res.postSolveData.channels);
          setFocusMode('authenticated');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : 'FAILED TO LOAD CHAMBER 01',
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerPulse = useCallback(() => {
    setPulseCount((c) => c + 1);
  }, []);

  const ensureAudioUnlocked = useCallback(() => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 740;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audioCtxRef.current = ctx;
      beepGainRef.current = gain;
    } else if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
  }, []);

  const setAudioTone = useCallback((shouldBeep: boolean) => {
    if (isBeepingRef.current === shouldBeep) return;
    isBeepingRef.current = shouldBeep;
    const ctx = audioCtxRef.current;
    const gain = beepGainRef.current;
    if (!ctx || !gain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(shouldBeep ? 0.16 : 0, now, 0.008);
  }, []);

  const clearBrowserSideEffects = useCallback(() => {
    setAudioTone(false);
    document.title = IDLE_LEVEL_TITLE;
    if (window.location.hash) {
      safeReplaceUrl(window.location.pathname + window.location.search);
    }
  }, [setAudioTone]);

  const resetAllChannelOutputs = useCallback(() => {
    clearBrowserSideEffects();
    setActiveSlotIndex(null);
    setActiveSymbolIndex(null);
    setPageBlinkSymbol(null);
    setCursorSymbol(null);
    setBallBounceState(null);
  }, [clearBrowserSideEffects]);

  useEffect(() => {
    document.title = IDLE_LEVEL_TITLE;
    return () => {
      document.title = DEFAULT_DOC_TITLE;
      if (window.location.hash) {
        safeReplaceUrl(window.location.pathname + window.location.search);
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    if (!isTransmitting || !timeline) {
      clearBrowserSideEffects();
      return;
    }

    let rafId = 0;
    const originMs = performance.now();
    let lastHash = '';
    let lastDocTitle = '';

    const tick = (nowMs: number) => {
      const scaledElapsed = (nowMs - originMs) * speedMultiplier;

      if (scaledElapsed >= timeline.totalDurationMs) {
        setIsTransmitting(false);
        resetAllChannelOutputs();
        return;
      }

      let currentSlot: number | null = null;
      for (let i = 0; i < timeline.slotRanges.length; i++) {
        const r = timeline.slotRanges[i];
        if (scaledElapsed >= r.startMs - 80 && scaledElapsed <= r.endMs + 180) {
          currentSlot = i;
          break;
        }
      }

      let activeEvent = null;
      for (let i = 0; i < timeline.events.length; i++) {
        const ev = timeline.events[i];
        if (scaledElapsed >= ev.startMs && scaledElapsed <= ev.endMs) {
          activeEvent = ev;
          break;
        }
      }

      setActiveSlotIndex(currentSlot);
      setActiveSymbolIndex(activeEvent ? activeEvent.symbolIndex : null);

      setPageBlinkSymbol(
        activeEvent?.modality === 'page_blink' ? activeEvent.symbol : null,
      );

      setCursorSymbol(
        activeEvent?.modality === 'cursor_morph' ? activeEvent.symbol : null,
      );

      setAudioTone(activeEvent?.modality === 'audio_beep');

      const nextTitle =
        activeEvent?.modality === 'doc_title'
          ? activeEvent.symbol === '.'
            ? '[ ● ]'
            : '[ ━━━ ]'
          : IDLE_LEVEL_TITLE;
      if (nextTitle !== lastDocTitle) {
        lastDocTitle = nextTitle;
        document.title = nextTitle;
      }

      if (activeEvent?.modality === 'ball_bounce') {
        const progress =
          (scaledElapsed - activeEvent.startMs) /
          Math.max(1, activeEvent.endMs - activeEvent.startMs);
        setBallBounceState({ symbol: activeEvent.symbol, progress });
      } else {
        setBallBounceState(null);
      }

      if (activeEvent?.modality === 'url_hash') {
        const targetHash = activeEvent.symbol === '.' ? '#[dot]' : '#[dash]';
        if (lastHash !== targetHash) {
          lastHash = targetHash;
          safeReplaceUrl(targetHash);
        }
      } else if (lastHash !== '') {
        lastHash = '';
        safeReplaceUrl(window.location.pathname + window.location.search);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      setAudioTone(false);
    };
  }, [
    isTransmitting,
    txNonce,
    speedMultiplier,
    timeline,
    setAudioTone,
    clearBrowserSideEffects,
    resetAllChannelOutputs,
  ]);

  const handleToggleTransmit = () => {
    if (!timeline) return;
    ensureAudioUnlocked();
    if (isTransmitting) {
      setIsTransmitting(false);
      resetAllChannelOutputs();
    } else {
      setTxNonce((n) => n + 1);
      setIsTransmitting(true);
    }
    triggerPulse();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'submitting') return;
    ensureAudioUnlocked();
    triggerPulse();
    setStatus('submitting');

    try {
      const res = await submitChamberAnswer<MorsePostSolveData>(1, { answer });
      if (res.solved && res.passkey) {
        setStatus('solved');
        setSolvedPasskey(res.passkey);
        if (res.postSolveData?.channels) {
          setChannels(res.postSolveData.channels);
        }
        setShowDecoder(true);
        setFocusMode('authenticated');
        onSolve?.(res.completedLevels, res.currentLevel);
        setFeedback((prev) => ({
          kind: 'success',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '01',
          passkey: res.passkey!,
        }));
      } else {
        setStatus('wrong');
        setFeedback((prev) => ({
          kind: 'error',
          nonce: (prev?.nonce ?? 0) + 1,
          doorNumber: '01',
          errorLabel: res.errorLabel ?? 'INVALID CIPHER',
        }));
      }
    } catch {
      setStatus('wrong');
      setFeedback((prev) => ({
        kind: 'error',
        nonce: (prev?.nonce ?? 0) + 1,
        doorNumber: '01',
        errorLabel: 'TRANSMISSION ERROR',
      }));
    }
  };

  const handleToggleDevDecoder = async () => {
    ensureAudioUnlocked();
    triggerPulse();
    if (!showDecoder && !channels) {
      const res = await adminFetchDevData<MorseDevData>(1);
      setChannels(res.devData.channels);
    }
    setShowDecoder((v) => !v);
  };

  const handleDevSolve = async () => {
    ensureAudioUnlocked();
    triggerPulse();
    const res = await adminDevSolve<MorseDevData>(1);
    setAnswer(res.devData.passkey);
    setSolvedPasskey(res.devData.passkey);
    setChannels(res.devData.channels);
    setStatus('solved');
    setShowDecoder(true);
    setFocusMode('authenticated');
    onSolve?.(res.completedLevels, res.currentLevel);
    setFeedback((prev) => ({
      kind: 'success',
      nonce: (prev?.nonce ?? 0) + 1,
      doorNumber: '01',
      passkey: res.devData.passkey,
    }));
  };

  const isInCursorSlot = isTransmitting && activeSlotIndex === 1;
  const stageCursor =
    cursorSymbol === '.'
      ? CURSOR_DATA_URIS.dot
      : cursorSymbol === '-'
        ? CURSOR_DATA_URIS.dash
        : CURSOR_DATA_URIS.idle;

  const cursorVars = {
    '--cq-morse-cursor': stageCursor,
    cursor: stageCursor,
  } as CSSProperties;

  return (
    <main
      onPointerDown={ensureAudioUnlocked}
      className={`min-h-dvh w-full bg-[var(--cq-bg-void)] ${
        isInCursorSlot || cursorSymbol !== null
          ? 'cq-morse-cursor-override'
          : ''
      }`}
      style={cursorVars}
    >
      <ChamberFeedbackOverlay event={feedback} />

      <section
        className={`relative flex min-h-dvh w-full flex-col justify-between overflow-hidden p-[var(--cq-dossier-pad)] transition-colors duration-75 ${
          pageBlinkSymbol === '-'
            ? 'bg-[#1c1c1c]'
            : pageBlinkSymbol === '.'
              ? 'bg-[#121212]'
              : 'bg-[var(--cq-bg-stage)]'
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 bg-[var(--cq-ink-pure)] transition-opacity duration-75 ${
            pageBlinkSymbol ? 'opacity-[0.1]' : 'opacity-0'
          }`}
        />

        <HalftoneCanvas
          variant="ambient"
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full opacity-80"
        />

        <header className="relative z-10 flex items-start justify-between gap-4">
          <DotMatrixText
            text="01"
            pitch={6}
            dotRatio={0.39}
            withHalftoneWing
            ariaLabel="Level 01 — The Cliche"
            className="h-auto w-[clamp(145px,18vw,225px)]"
          />

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed flex items-center gap-3 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
              <span>{callsign || 'OPERATIVE'}</span>
              <span className="text-[var(--cq-ink-faint)]">/</span>
              <span>01 OF 10</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleDevDecoder()}
                    className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
                  >
                    {showDecoder ? '[DEV: HIDE MATRIX]' : '[DEV: DECODER]'}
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

        <div className="relative z-10 mx-auto my-6 grid w-full max-w-[980px] grid-cols-1 items-center gap-8 lg:my-4 lg:grid-cols-[1.38fr_minmax(300px,360px)] lg:gap-10">
          <div className="flex flex-col gap-3">
            {loadError ? (
              <div className="cq-mono-slashed border border-white/40 bg-black p-6 text-xs tracking-[0.16em] text-white uppercase">
                // {loadError}
              </div>
            ) : (
              <BouncingBallStage
                isTransmitting={isTransmitting}
                ballBounceState={ballBounceState}
                speedMultiplier={speedMultiplier}
                onToggleTransmit={handleToggleTransmit}
                onToggleSpeed={() =>
                  setSpeedMultiplier((s) => (s === 1 ? 0.7 : 1))
                }
              />
            )}

            {showDecoder && channels && (
              <MorseDevMatrix
                channels={channels}
                activeSlotIndex={isTransmitting ? activeSlotIndex : null}
                activeSymbolIndex={isTransmitting ? activeSymbolIndex : null}
              />
            )}
          </div>

          <InvertedVaultCard feedback={feedback} isSolved={status === 'solved'}>
            {status === 'solved' ? (
              <div className="flex flex-col gap-4 p-6">
                <div className="border-b border-black/15 pb-3">
                  <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-wide)] text-black/55 uppercase">
                    DOOR 01 // UNLOCKED
                  </div>
                  <div className="cq-mono-slashed mt-1 text-[length:var(--cq-text-lg)] font-bold tracking-[var(--cq-tracking-mono)] text-black uppercase">
                    <CipherScrambleText
                      text={solvedPasskey}
                      triggerKey={feedback?.nonce}
                    />
                  </div>
                </div>

                {channels && (
                  <TacticalButton
                    type="button"
                    variant="ghost"
                    inverted
                    onClick={() => setShowDecoder((v) => !v)}
                  >
                    {showDecoder ? 'HIDE CHANNEL MATRIX' : 'VIEW CHANNEL MATRIX'}
                  </TacticalButton>
                )}

                <TacticalButton
                  type="button"
                  variant="proceed"
                  onClick={onProceedNext}
                  rightBadge="02"
                >
                  → TO THE COLONY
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
                  indexTag="01"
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
            text="THE CLICHE"
            pitch={4.1}
            dotRatio={0.37}
            ariaLabel="THE CLICHE"
            className="h-auto w-[clamp(160px,21vw,255px)] opacity-90"
          />

          <DifficultyIndicator level={1} />
        </footer>
      </section>
    </main>
  );
}
