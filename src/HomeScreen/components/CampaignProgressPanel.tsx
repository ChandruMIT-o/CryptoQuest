import { useState } from 'react';
import {
  GAUNTLET_CHAMBERS,
  type ChamberScreenKey,
} from '../../shared';

export interface CampaignProgressPanelProps {
  callsign: string;
  completedLevels: ReadonlySet<number>;
  currentLevel: number; // 1..10
  onSelectChamber: (screenKey: ChamberScreenKey) => void;
  onSignOut: () => void;
}

/**
 * Signed-In Operative Campaign Hub & Beaming Progress Enclosure.
 * Displays the operative's active chamber, completed chambers, and all 10 named
 * chamber buttons inside a luminous progress conduit with continuous beaming pulses.
 */
export function CampaignProgressPanel({
  callsign,
  completedLevels,
  currentLevel,
  onSelectChamber,
  onSignOut,
}: CampaignProgressPanelProps) {
  const [devUnlockAll, setDevUnlockAll] = useState(false);

  const completedCount = completedLevels.size;
  const progressPct = Math.round((completedCount / 10) * 100);
  const currentSpec =
    GAUNTLET_CHAMBERS[Math.max(0, Math.min(9, currentLevel - 1))];

  // Conduit fill height reaches from Chamber 01 down to the active chamber node
  const conduitReachPct = Math.min(
    100,
    Math.max(6, ((currentLevel - 0.5) / 10) * 100),
  );

  return (
    <div className="relative z-10 flex w-full max-w-[445px] flex-col justify-self-center lg:justify-self-end select-none">
      {/* Top Dossier Header */}
      <div className="mb-2 flex items-end justify-between">
        <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          OPERATIVE // <strong className="text-white">{callsign}</strong>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDevUnlockAll((v) => !v)}
            className="cq-mono-slashed cursor-pointer border border-dashed border-white/25 px-1.5 py-0.5 text-[9px] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-white hover:text-white"
            title="Developer toggle to unlock all 10 chambers"
          >
            {devUnlockAll ? '[DEV: LOCKED]' : '[DEV: UNLOCK ALL]'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="cq-mono-slashed cursor-pointer text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-white"
          >
            SIGN OUT ×
          </button>
        </div>
      </div>

      {/* Outer Beaming Progress Enclosure */}
      <div
        style={{ animation: 'cq-enclosure-border-pulse 3.6s ease-in-out infinite' }}
        className="relative border border-white/50 bg-[var(--cq-bg-panel)] backdrop-blur-md"
      >
        {/* Crisp White Corner Brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-t-2 border-l-2 border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] z-20 h-2.5 w-2.5 border-t-2 border-r-2 border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-b-2 border-l-2 border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-20 h-2.5 w-2.5 border-r-2 border-b-2 border-white"
        />

        {/* Top Active-Level Summary & Beaming Horizontal Progress Bar */}
        <div className="border-b border-[var(--cq-border-subtle)] bg-black px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="cq-mono-slashed text-[9px] tracking-[0.2em] text-[var(--cq-ink-muted)] uppercase">
                {completedCount >= 10 ? 'GAUNTLET STATUS' : 'ACTIVE ASSIGNMENT'}
              </div>
              <div className="cq-mono-slashed mt-0.5 text-sm font-semibold tracking-[0.14em] text-white uppercase">
                {completedCount >= 10
                  ? 'ALL 10 CHAMBERS CONQUERED'
                  : `${currentSpec.numberTag} // ${currentSpec.name}`}
              </div>
            </div>

            <div className="cq-mono-slashed border border-white/40 bg-white/[0.06] px-2.5 py-1 text-right">
              <div className="text-[11px] font-bold tracking-[0.14em] text-white">
                {completedCount.toString().padStart(2, '0')} / 10
              </div>
              <div className="text-[8px] tracking-[0.16em] text-[var(--cq-ink-muted)] uppercase">
                CLEARED
              </div>
            </div>
          </div>

          {/* Horizontal Progress Conduit with Travelling Light-Beam Pulse */}
          <div className="relative mt-2.5 h-1.5 w-full overflow-hidden bg-white/12">
            <div
              style={{ width: `${Math.max(8, progressPct)}%` }}
              className="relative h-full overflow-hidden bg-white transition-[width] duration-500"
            >
              <span
                aria-hidden="true"
                style={{
                  animation: 'cq-beam-horizontal 2.1s cubic-bezier(0.4, 0, 0.2, 1) infinite',
                }}
                className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-black/35 to-transparent"
              />
            </div>
            {/* Beaming sweep across full bar indicating active uplink */}
            <span
              aria-hidden="true"
              style={{
                animation: 'cq-beam-horizontal 2.8s linear infinite',
              }}
              className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/75 to-transparent"
            />
          </div>
        </div>

        {/* 10-Chamber Button List Inside Beaming Vertical Conduit Enclosure */}
        <div className="relative max-h-[385px] overflow-y-auto px-4 py-3">
          <div className="relative flex flex-col gap-1.5 pl-6">
            {/* Background Dim Conduit Spine */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 bottom-3 left-[7px] w-[2px] bg-white/14"
            />

            {/* Active Illuminated Conduit Spine + Dual Shooting Beaming Pulses! */}
            <div
              aria-hidden="true"
              style={{ height: `${conduitReachPct}%` }}
              className="pointer-events-none absolute top-3 left-[7px] w-[2px] overflow-hidden bg-white/45 transition-[height] duration-500"
            >
              <span
                style={{ animation: 'cq-beam-vertical 1.9s linear infinite' }}
                className="absolute left-0 h-14 w-full bg-gradient-to-b from-transparent via-white to-transparent shadow-[0_0_10px_#ffffff]"
              />
              <span
                style={{
                  animation: 'cq-beam-vertical 1.9s linear 0.95s infinite',
                }}
                className="absolute left-0 h-10 w-full bg-gradient-to-b from-transparent via-white to-transparent"
              />
            </div>

            {GAUNTLET_CHAMBERS.map((chamber) => {
              const isCompleted = completedLevels.has(chamber.level);
              const isCurrent =
                completedCount < 10 && chamber.level === currentLevel;
              const isUnlocked =
                devUnlockAll ||
                isCompleted ||
                isCurrent ||
                chamber.level <= currentLevel;

              return (
                <div key={chamber.level} className="relative flex items-center">
                  {/* Left Conduit Node + Beaming Sonar Pulse Ring on Current Chamber */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-[22px] flex h-4 w-4 items-center justify-center"
                  >
                    {isCurrent && (
                      <>
                        <span
                          style={{
                            animation: 'cq-node-sonar 1.7s ease-out infinite',
                          }}
                          className="absolute h-3.5 w-3.5 rounded-full border border-white"
                        />
                        <span
                          style={{
                            animation:
                              'cq-node-sonar 1.7s ease-out 0.85s infinite',
                          }}
                          className="absolute h-3.5 w-3.5 rounded-full border border-white/70"
                        />
                      </>
                    )}
                    <span
                      className={`relative z-10 rounded-full transition-all duration-300 ${
                        isCurrent
                          ? 'h-3 w-3 bg-white shadow-[0_0_12px_#ffffff]'
                          : isCompleted
                            ? 'h-2.5 w-2.5 bg-white'
                            : 'h-2 w-2 border border-white/30 bg-black'
                      }`}
                    />
                  </div>

                  {/* Named Chamber Button */}
                  <button
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => onSelectChamber(chamber.screenKey)}
                    className={`group relative flex w-full items-center justify-between overflow-hidden border px-3 py-2 text-left transition-all duration-200 ${
                      isCurrent
                        ? 'cursor-pointer border-white bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.28)] hover:scale-[1.01]'
                        : isCompleted
                          ? 'cursor-pointer border-white/40 bg-white/[0.06] text-white hover:border-white hover:bg-white/[0.12]'
                          : isUnlocked
                            ? 'cursor-pointer border-white/25 bg-black/80 text-white/85 hover:border-white hover:text-white'
                            : 'cursor-not-allowed border-white/10 bg-black/50 text-white/30'
                    }`}
                  >
                    {/* Sweeping Beaming Pulse Inside Active & Completed Buttons */}
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        style={{
                          animation:
                            'cq-beam-horizontal 2.2s cubic-bezier(0.4, 0, 0.2, 1) infinite',
                        }}
                        className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-black/15 to-transparent"
                      />
                    )}
                    {isCompleted && (
                      <span
                        aria-hidden="true"
                        style={{
                          animation: 'cq-beam-horizontal 3.6s linear infinite',
                        }}
                        className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/12 to-transparent"
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-2.5">
                      <span
                        className={`cq-mono-slashed text-[10px] font-bold tracking-[0.12em] ${
                          isCurrent
                            ? 'text-black/60'
                            : isCompleted
                              ? 'text-white/70'
                              : 'text-current opacity-60'
                        }`}
                      >
                        {chamber.numberTag}
                      </span>
                      <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] font-semibold tracking-[0.14em] uppercase">
                        {chamber.name}
                      </span>
                    </div>

                    <span
                      className={`cq-mono-slashed relative z-10 text-[9px] font-bold tracking-[0.16em] uppercase ${
                        isCurrent
                          ? 'bg-black px-2 py-0.5 text-white transition-transform group-hover:translate-x-0.5'
                          : isCompleted
                            ? 'text-white'
                            : isUnlocked
                              ? 'text-white/65'
                              : 'text-white/25'
                      }`}
                    >
                      {isCurrent
                        ? 'ENTER →'
                        : isCompleted
                          ? '✓ DONE'
                          : isUnlocked
                            ? 'OPEN →'
                            : 'LOCKED'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
