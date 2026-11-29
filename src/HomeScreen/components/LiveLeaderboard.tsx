import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { GAUNTLET_CHAMBERS } from '../../shared';

export interface LiveLeaderboardProps {
  userUid?: string;
  userCallsign?: string;
  isAdmin?: boolean;
  userCurrentLevel?: number;
  userCompletedCount?: number;
  userStartedAtMs?: number | null;
  userCompletedAtMs?: number | null;
}

interface FirestoreLeaderboardEntry {
  uid: string;
  displayName: string;
  currentLevel: number;
  completedCount: number;
  startedAtMs: number;
  completedAtMs: number | null;
  lastEventText: string | null;
  updatedAtMs: number;
}

const ROW_HEIGHT_PX = 56;

function formatElapsed(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `${h.toString().padStart(2, '0')}:${remM.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Live Multi-Operative Leaderboard backed by real-time Firestore `leaderboard` snapshots.
 */
export function LiveLeaderboard({
  userUid = '',
  userCallsign = '',
  isAdmin = false,
  userCurrentLevel = 1,
  userCompletedCount = 0,
  userStartedAtMs = null,
  userCompletedAtMs = null,
}: LiveLeaderboardProps) {
  const [entries, setEntries] = useState<FirestoreLeaderboardEntry[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const clock = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'leaderboard'),
      (snap) => {
        const list: FirestoreLeaderboardEntry[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<FirestoreLeaderboardEntry>;
          if (!data.displayName) return;
          list.push({
            uid: data.uid ?? docSnap.id,
            displayName: data.displayName,
            currentLevel: data.currentLevel ?? 1,
            completedCount: data.completedCount ?? 0,
            startedAtMs: data.startedAtMs ?? Date.now(),
            completedAtMs: data.completedAtMs ?? null,
            lastEventText: data.lastEventText ?? null,
            updatedAtMs: data.updatedAtMs ?? 0,
          });
        });
        setEntries(list);
      },
      () => {
        // Ignore transient snapshot permission/network errors
      },
    );
    return () => unsub();
  }, []);

  const feedText = useMemo(() => {
    if (entries.length === 0) {
      return 'LIVE TELEMETRY // AWAITING OPERATIVE SIGNALS';
    }
    const latest = [...entries].sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];
    return latest?.lastEventText
      ? `⚡ ${latest.lastEventText}`
      : 'LIVE TELEMETRY // TRACKING ACTIVE GAUNTLET RUNNERS';
  }, [entries]);

  const rankedEntries = useMemo(() => {
    const byUid = new Map<string, FirestoreLeaderboardEntry>();
    for (const item of entries) {
      byUid.set(item.uid, item);
    }

    if (!isAdmin && userUid && userCallsign.trim() && !byUid.has(userUid)) {
      byUid.set(userUid, {
        uid: userUid,
        displayName: userCallsign.trim().toUpperCase(),
        currentLevel: userCurrentLevel,
        completedCount: userCompletedCount,
        startedAtMs: userStartedAtMs ?? nowMs,
        completedAtMs: userCompletedAtMs,
        lastEventText: null,
        updatedAtMs: nowMs,
      });
    }

    const computed = Array.from(byUid.values()).map((r) => {
      const endMs = r.completedAtMs ?? nowMs;
      const elapsedSec = Math.max(0, Math.floor((endMs - r.startedAtMs) / 1000));
      return {
        id: r.uid,
        handle: r.displayName.toUpperCase(),
        currentLevel: r.currentLevel,
        completedCount: r.completedCount,
        elapsedSec,
        isYou: Boolean(userUid && r.uid === userUid),
      };
    });

    computed.sort((a, b) => {
      if (b.completedCount !== a.completedCount) {
        return b.completedCount - a.completedCount;
      }
      if (b.currentLevel !== a.currentLevel) {
        return b.currentLevel - a.currentLevel;
      }
      return a.elapsedSec - b.elapsedSec;
    });

    return computed.map((item, rankIdx) => ({
      ...item,
      rank: rankIdx + 1,
    }));
  }, [
    entries,
    isAdmin,
    userUid,
    userCallsign,
    userCurrentLevel,
    userCompletedCount,
    userStartedAtMs,
    userCompletedAtMs,
    nowMs,
  ]);

  const stableOrder = useMemo(() => {
    return [...rankedEntries].sort((a, b) => a.id.localeCompare(b.id));
  }, [rankedEntries]);

  const totalHeight = Math.max(ROW_HEIGHT_PX, rankedEntries.length * ROW_HEIGHT_PX);

  return (
    <aside
      aria-label="Live gauntlet leaderboard"
      className="relative z-10 flex w-full max-w-[430px] flex-col justify-self-center lg:justify-self-start"
    >
      <div className="mb-2 flex items-end justify-between">
        <div className="cq-mono-slashed flex items-center gap-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-white"
            style={{ animation: 'cq-blink 1.4s infinite' }}
          />
          <span>LIVE GAUNTLET LEADERBOARD</span>
        </div>

        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {rankedEntries.length.toString().padStart(2, '0')} OPERATIVES
        </span>
      </div>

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

        <div className="cq-mono-slashed flex items-center justify-between border-b border-[var(--cq-border-subtle)] bg-black px-3.5 py-2 text-[9px] tracking-[0.16em] text-[var(--cq-ink-muted)] uppercase">
          <span>RNK // OPERATIVE</span>
          <span>CURRENT CHAMBER</span>
        </div>

        <div className="max-h-[392px] overflow-y-auto overflow-x-hidden">
          {rankedEntries.length === 0 ? (
            <div className="cq-mono-slashed flex h-[112px] items-center justify-center px-4 text-center text-[10px] tracking-[0.16em] text-[var(--cq-ink-muted)] uppercase">
              NO APPROVED OPERATIVES IN RACE YET
            </div>
          ) : (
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
          )}
        </div>

        <div className="cq-mono-slashed flex items-center justify-between gap-2 border-t border-[var(--cq-border-subtle)] bg-black px-3.5 py-2 text-[9px] tracking-[0.12em] text-[var(--cq-ink-mid)] uppercase">
          <span className="truncate">{feedText}</span>
        </div>
      </div>
    </aside>
  );
}
