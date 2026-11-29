import { useEffect, useMemo, useState } from 'react';
import { GAUNTLET_CHAMBERS } from '../../shared';

export interface LiveLeaderboardProps {
  /** Signed-in player's callsign, if authenticated */
  userCallsign?: string;
  /** Whether the local user has signed in and started the gauntlet */
  isUserSignedIn?: boolean;
  /** Current chamber (1..10) the signed-in user is actively working on */
  userCurrentLevel?: number;
  /** Count of chambers completed by the signed-in user */
  userCompletedCount?: number;
  /** Elapsed seconds since the signed-in user started */
  userElapsedSec?: number;
}

interface RivalOperative {
  id: string;
  handle: string;
  currentLevel: number; // 1..10
  completedCount: number; // 0..10
  elapsedSec: number;
  lastFlashNonce: number;
}

const INITIAL_RIVALS: readonly RivalOperative[] = [
  { id: 'r1', handle: 'VANGUARD_X', currentLevel: 8, completedCount: 7, elapsedSec: 4612, lastFlashNonce: 0 },
  { id: 'r2', handle: 'KESTREL_09', currentLevel: 7, completedCount: 6, elapsedSec: 3890, lastFlashNonce: 0 },
  { id: 'r3', handle: 'CIPHER_NINE', currentLevel: 6, completedCount: 5, elapsedSec: 3145, lastFlashNonce: 0 },
  { id: 'r4', handle: 'NULL_VEC', currentLevel: 5, completedCount: 4, elapsedSec: 2418, lastFlashNonce: 0 },
  { id: 'r5', handle: 'SABLE_07', currentLevel: 4, completedCount: 3, elapsedSec: 1852, lastFlashNonce: 0 },
  { id: 'r6', handle: 'MANTIS_K', currentLevel: 3, completedCount: 2, elapsedSec: 1310, lastFlashNonce: 0 },
  { id: 'r7', handle: 'LYRA_ZERO', currentLevel: 2, completedCount: 1, elapsedSec: 744, lastFlashNonce: 0 },
  { id: 'r8', handle: 'ORION_X', currentLevel: 1, completedCount: 0, elapsedSec: 251, lastFlashNonce: 0 },
];

const ROW_HEIGHT_PX = 56;

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `${h.toString().padStart(2, '0')}:${remM.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Live Animating Multi-Operative Leaderboard on the Home Screen.
 * Shows every operative who has started the game, their live chamber number & name,
 * 10-door progress pips, ticking elapsed clocks, and smooth vertical FLIP row gliding
 * whenever an operative breaches a door and climbs the rankings.
 */
export function LiveLeaderboard({
  userCallsign = '',
  isUserSignedIn = false,
  userCurrentLevel = 1,
  userCompletedCount = 0,
  userElapsedSec = 0,
}: LiveLeaderboardProps) {
  const [raceState, setRaceState] = useState<{
    rivals: RivalOperative[];
    feedText: string;
    flashId: string | null;
  }>(() => ({
    rivals: [...INITIAL_RIVALS],
    feedText: 'LIVE TELEMETRY // TRACKING ACTIVE GAUNTLET RUNNERS',
    flashId: null,
  }));

  const { rivals, feedText, flashId } = raceState;

  // 1-second live race clock tick
  useEffect(() => {
    const clock = window.setInterval(() => {
      setRaceState((prev) => ({
        ...prev,
        rivals: prev.rivals.map((op) => ({
          ...op,
          elapsedSec: op.elapsedSec + 1,
        })),
      }));
    }, 1000);
    return () => window.clearInterval(clock);
  }, []);

  // Periodic live rival chamber breaches so rankings visibly animate & glide
  useEffect(() => {
    let step = 0;
    const sim = window.setInterval(() => {
      step += 1;
      setRaceState((prev) => {
        // Pick a lower/mid-ranked rival to advance one chamber (capped at Lv 9 so Lv 10 stays rare)
        const candidates = prev.rivals.filter((r) => r.currentLevel < 9);
        if (candidates.length === 0) return prev;
        const pick = candidates[(step * 3 + 1) % candidates.length];
        const nextLevel = Math.min(9, pick.currentLevel + 1);
        const nextChamber = GAUNTLET_CHAMBERS[nextLevel - 1];

        return {
          flashId: `${pick.id}-${step}`,
          feedText: `⚡ ${pick.handle} ENTERED ${nextChamber.numberTag} · ${nextChamber.name}`,
          rivals: prev.rivals.map((r) =>
            r.id === pick.id
              ? {
                  ...r,
                  completedCount: Math.max(r.completedCount, pick.currentLevel),
                  currentLevel: nextLevel,
                  lastFlashNonce: step,
                }
              : r,
          ),
        };
      });
    }, 6200);

    return () => window.clearInterval(sim);
  }, []);

  // Merge signed-in player into the live sorted roster
  const rankedEntries = useMemo(() => {
    const combined: Array<{
      id: string;
      handle: string;
      currentLevel: number;
      completedCount: number;
      elapsedSec: number;
      isYou: boolean;
      flashKey: string;
    }> = rivals.map((r) => ({
      id: r.id,
      handle: r.handle,
      currentLevel: r.currentLevel,
      completedCount: r.completedCount,
      elapsedSec: r.elapsedSec,
      isYou: false,
      flashKey: `${r.id}-${r.lastFlashNonce}`,
    }));

    if (isUserSignedIn && userCallsign.trim()) {
      combined.push({
        id: 'local-user',
        handle: userCallsign.trim().toUpperCase(),
        currentLevel: userCurrentLevel,
        completedCount: userCompletedCount,
        elapsedSec: userElapsedSec,
        isYou: true,
        flashKey: `you-${userCompletedCount}`,
      });
    }

    // Sort descending by completedCount, then currentLevel, then fastest elapsed time
    const sorted = [...combined].sort((a, b) => {
      if (b.completedCount !== a.completedCount) {
        return b.completedCount - a.completedCount;
      }
      if (b.currentLevel !== a.currentLevel) {
        return b.currentLevel - a.currentLevel;
      }
      return a.elapsedSec - b.elapsedSec;
    });

    return sorted.map((item, rankIdx) => ({
      ...item,
      rank: rankIdx + 1,
    }));
  }, [
    rivals,
    isUserSignedIn,
    userCallsign,
    userCurrentLevel,
    userCompletedCount,
    userElapsedSec,
  ]);

  // Keep stable DOM order by ID while translating Y smoothly according to `rank`!
  const stableOrder = useMemo(() => {
    return [...rankedEntries].sort((a, b) => a.id.localeCompare(b.id));
  }, [rankedEntries]);

  const totalHeight = rankedEntries.length * ROW_HEIGHT_PX;

  return (
    <aside
      aria-label="Live gauntlet leaderboard"
      className="relative z-10 flex w-full max-w-[430px] flex-col justify-self-center lg:justify-self-start"
    >
      {/* Top Annotation Header */}
      <div className="mb-2 flex items-end justify-between">
        <div className="cq-mono-slashed flex items-center gap-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-white"
            style={{ animation: 'cq-blink 1.4s infinite' }}
          />
          <span>LIVE GAUNTLET LEADERBOARD</span>
        </div>

        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {rankedEntries.length.toString().padStart(2, '0')} STARTED
        </span>
      </div>

      {/* Framed Leaderboard Enclosure */}
      <div className="relative border border-[var(--cq-border-mid)] bg-[var(--cq-bg-panel)] backdrop-blur-md">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-t border-l border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] z-20 h-2.5 w-2.5 border-t border-r border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-20 h-2.5 w-2.5 border-b border-l border-white"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-20 h-2.5 w-2.5 border-r border-b border-white"
        />

        {/* Column Legend Strip */}
        <div className="cq-mono-slashed flex items-center justify-between border-b border-[var(--cq-border-subtle)] bg-black px-3.5 py-2 text-[9px] tracking-[0.16em] text-[var(--cq-ink-muted)] uppercase">
          <span>RNK // OPERATIVE</span>
          <span>CURRENT CHAMBER</span>
        </div>

        {/* Scrollable Smooth-Gliding Rank Stage */}
        <div className="max-h-[392px] overflow-y-auto overflow-x-hidden">
          <div
            className="relative w-full transition-[height] duration-300"
            style={{ height: `${totalHeight}px` }}
          >
            {stableOrder.map((entry) => {
              const chamber =
                GAUNTLET_CHAMBERS[
                  Math.max(0, Math.min(9, entry.currentLevel - 1))
                ];
              const isConquered = entry.completedCount >= 10;
              const isFlashing = flashId === entry.flashKey;

              return (
                <div
                  key={entry.id}
                  style={{
                    height: `${ROW_HEIGHT_PX}px`,
                    transform: `translate3d(0, ${(entry.rank - 1) * ROW_HEIGHT_PX}px, 0)`,
                    transition: 'transform 720ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className={`absolute inset-x-0 top-0 flex flex-col justify-center border-b border-[var(--cq-border-subtle)] px-3.5 will-change-transform ${
                    entry.isYou
                      ? 'border-l-[3px] border-l-white bg-white/[0.09]'
                      : 'bg-black/65 hover:bg-white/[0.03]'
                  }`}
                >
                  {/* Brief white flash veil when a rival advances */}
                  {isFlashing && (
                    <div
                      aria-hidden="true"
                      style={{ animation: 'cq-row-flash 1200ms ease-out forwards' }}
                      className="pointer-events-none absolute inset-0"
                    />
                  )}

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`cq-mono-slashed inline-flex h-5 w-6 shrink-0 items-center justify-center border text-[10px] font-bold ${
                          entry.rank === 1
                            ? 'border-white bg-white text-black'
                            : entry.isYou
                              ? 'border-white text-white'
                              : 'border-white/20 text-[var(--cq-ink-muted)]'
                        }`}
                      >
                        {entry.rank.toString().padStart(2, '0')}
                      </span>

                      <span className="cq-mono-slashed truncate text-[length:var(--cq-text-xs)] font-semibold tracking-[var(--cq-tracking-mono)] text-white">
                        {entry.handle}
                      </span>

                      {entry.isYou && (
                        <span className="cq-mono-slashed shrink-0 bg-white px-1.5 py-0.5 text-[8px] font-bold tracking-[0.14em] text-black">
                          YOU
                        </span>
                      )}
                    </div>

                    <div className="cq-mono-slashed shrink-0 text-right text-[10px] tracking-[0.1em] uppercase">
                      {isConquered ? (
                        <span className="bg-white px-1.5 py-0.5 font-bold text-black">
                          CROWNED · 10/10
                        </span>
                      ) : (
                        <span className="text-[var(--cq-ink-bright)]">
                          <span className="font-bold text-white">
                            {chamber.numberTag}
                          </span>{' '}
                          · {chamber.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: 10-Chamber Micro Progress Pips + Elapsed Clock */}
                  <div className="relative z-10 mt-1.5 flex items-center justify-between gap-3">
                    <div className="grid flex-1 grid-cols-10 gap-1 max-w-[190px]">
                      {GAUNTLET_CHAMBERS.map((st) => {
                        const done = st.level <= entry.completedCount;
                        const active =
                          !isConquered && st.level === entry.currentLevel;
                        return (
                          <span
                            key={st.level}
                            className={`h-[3px] transition-all duration-300 ${
                              done
                                ? 'bg-white'
                                : active
                                  ? 'bg-white/75 animate-pulse'
                                  : 'bg-white/14'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <span className="cq-mono-slashed text-[9px] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)]">
                      T+{formatElapsed(entry.elapsedSec)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Telemetry Activity Ticker */}
        <div className="cq-mono-slashed flex items-center justify-between gap-2 border-t border-[var(--cq-border-subtle)] bg-black px-3.5 py-2 text-[9px] tracking-[0.12em] text-[var(--cq-ink-mid)] uppercase">
          <span className="truncate">{feedText}</span>
        </div>
      </div>
    </aside>
  );
}
