import { useCallback, useState } from 'react';
import {
  BrailleCipher,
  DotMatrixText,
  HalftoneCanvas,
  type ChamberScreenKey,
} from '../shared';
import { CampaignProgressPanel } from './components/CampaignProgressPanel';
import { LiveLeaderboard } from './components/LiveLeaderboard';

export interface HomeScreenProps {
  uid: string;
  callsign: string;
  isAdmin: boolean;
  completedLevels: ReadonlySet<number>;
  currentLevel: number;
  startedAtMs: number | null;
  completedAtMs: number | null;
  onSignOut: () => void;
  onOpenAdmin?: () => void;
  onSelectChamber: (screenKey: ChamberScreenKey) => void;
}

/**
 * Post-Login Home & Command Hub (Second Screen).
 */
export function HomeScreen({
  uid,
  callsign,
  isAdmin,
  completedLevels,
  currentLevel,
  startedAtMs,
  completedAtMs,
  onSignOut,
  onOpenAdmin,
  onSelectChamber,
}: HomeScreenProps) {
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((prev) => prev + 1);
  }, []);

  const activeHandle = callsign.trim().toUpperCase() || 'OPERATIVE';

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        {/* Interactive Chiaroscuro Halftone Field */}
        <HalftoneCanvas
          focusMode="authenticated"
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full"
        />

        {/* Top Command Header */}
        <header className="relative z-10 flex items-start justify-between gap-6">
          <div className="flex flex-col gap-3">
            <DotMatrixText
              text="001"
              pitch={6.6}
              dotRatio={0.39}
              withHalftoneWing
              ariaLabel="CryptoQuest Command Hub"
              className="h-auto w-[clamp(185px,24vw,300px)]"
            />
            <div className="cq-mono-slashed flex items-center gap-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-wide)] text-[var(--cq-ink-muted)] uppercase">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-white" />
              <span>COMMAND HUB // LIVE RACE & CAMPAIGN DOSSIER</span>
            </div>
          </div>

          <div className="flex flex-col items-end text-right">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-white uppercase">
                {activeHandle}
                {isAdmin ? ' [ADMIN]' : ''}
              </span>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    triggerPulse();
                    onOpenAdmin();
                  }}
                  className="cq-mono-slashed cursor-pointer border border-white bg-white px-2.5 py-1 text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-label)] text-black uppercase transition-opacity hover:opacity-85"
                >
                  ADMIN CONSOLE
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  triggerPulse();
                  onSignOut();
                }}
                className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-black/80 px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-white hover:text-white"
              >
                SIGN OUT ×
              </button>
            </div>

            <ul className="flex flex-col gap-0.5 text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
              <li className="text-white">CLEARANCE VERIFIED</li>
              <li>LIVE TELEMETRY LINKED</li>
            </ul>

            <div className="mt-3">
              <BrailleCipher seedText={activeHandle} columns={8} />
            </div>
          </div>
        </header>

        {/* Center Post-Login Hub */}
        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1680px] grid-cols-1 items-center gap-8 lg:my-3 lg:grid-cols-[minmax(330px,430px)_minmax(30px,1fr)_minmax(360px,445px)]">
          <LiveLeaderboard
            userUid={uid}
            userCallsign={activeHandle}
            isAdmin={isAdmin}
            userCurrentLevel={currentLevel}
            userCompletedCount={completedLevels.size}
            userStartedAtMs={startedAtMs}
            userCompletedAtMs={completedAtMs}
          />

          <div aria-hidden="true" className="hidden lg:block" />

          <CampaignProgressPanel
            callsign={activeHandle}
            isAdmin={isAdmin}
            completedLevels={completedLevels}
            currentLevel={currentLevel}
            onSelectChamber={(screenKey) => onSelectChamber(screenKey)}
            onSignOut={() => {
              triggerPulse();
              onSignOut();
            }}
          />
        </div>

        {/* Bottom Editorial & Dot-Matrix Signature */}
        <footer className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-5">
            <ul className="flex flex-col gap-0.5 text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
              <li>OBSERVE</li>
              <li>TRACK</li>
              <li>DECODE</li>
              <li>ASCEND</li>
            </ul>

            <DotMatrixText
              text="CRYPTOQUEST"
              pitch={4.5}
              dotRatio={0.37}
              ariaLabel="CRYPTOQUEST"
              className="h-auto w-[clamp(210px,28vw,345px)]"
            />
          </div>

          <div className="flex flex-row items-end justify-between gap-6 sm:flex-col sm:items-end">
            <div className="cq-mono-slashed flex flex-col leading-[1.12] text-[length:var(--cq-text-xl)] font-light tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
              <span>{completedLevels.size.toString().padStart(2, '0')}</span>
              <span>10</span>
            </div>

            <div className="flex flex-col items-end gap-0.5 text-right text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
              <span>CRYPTOQUEST, GAUNTLET I</span>
              <span>TEN SEQUENTIAL PUZZLES</span>
              <span>LIVE MULTI-OPERATIVE RACE</span>
            </div>
          </div>
        </footer>
      </section>
    </main>
  );
}
