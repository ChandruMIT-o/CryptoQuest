import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  adminApproveUsers,
  adminFetchUsers,
  adminRejectUsers,
  type AdminUserSummary,
  type ApprovalStatus,
} from '../firebase/api';
import { DotMatrixText, HalftoneCanvas, TacticalButton } from '../shared';

export interface AdminScreenProps {
  callsign: string;
  onBackToHub: () => void;
  onSignOut: () => void;
}

type StatusFilter = 'all' | ApprovalStatus;

export function AdminScreen({
  callsign,
  onBackToHub,
  onSignOut,
}: AdminScreenProps) {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [filter, setFilter] = useState<StatusFilter>('pending');
  const [selectedUids, setSelectedUids] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminFetchUsers(filter === 'all' ? undefined : filter);
      setUsers(list);
      setSelectedUids(new Set());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'FAILED TO FETCH OPERATIVE QUEUE',
      );
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    let cancelled = false;
    adminFetchUsers(filter === 'all' ? undefined : filter)
      .then((list) => {
        if (cancelled) return;
        setUsers(list);
        setSelectedUids(new Set());
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'FAILED TO FETCH OPERATIVE QUEUE',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filter]);

  const selectableUsers = useMemo(
    () => users.filter((u) => u.role !== 'admin'),
    [users],
  );

  const pendingSelectableUids = useMemo(
    () =>
      selectableUsers
        .filter((u) => u.status === 'pending')
        .map((u) => u.uid),
    [selectableUsers],
  );

  const toggleSelect = (uid: string) => {
    setSelectedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const selectAllVisible = () => {
    if (selectedUids.size === selectableUsers.length) {
      setSelectedUids(new Set());
    } else {
      setSelectedUids(new Set(selectableUsers.map((u) => u.uid)));
    }
  };

  const selectAllPending = () => {
    setSelectedUids(new Set(pendingSelectableUids));
  };

  const handleAction = async (
    uids: string[],
    action: 'approve' | 'reject',
  ) => {
    if (uids.length === 0) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res =
        action === 'approve'
          ? await adminApproveUsers(uids)
          : await adminRejectUsers(uids);
      setBanner(
        `// ${res.updatedCount} OPERATIVE(S) ${
          action === 'approve' ? 'APPROVED' : 'REJECTED'
        }`,
      );
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'AUTHORIZATION UPDATE FAILED',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        <HalftoneCanvas
          variant="ambient"
          focusMode="authenticated"
          className="absolute inset-0 h-full w-full opacity-75"
        />

        <header className="relative z-10 flex items-start justify-between gap-6">
          <div className="flex flex-col gap-3">
            <DotMatrixText
              text="ADM"
              pitch={6.2}
              dotRatio={0.39}
              withHalftoneWing
              ariaLabel="CryptoQuest Admin Console"
              className="h-auto w-[clamp(170px,22vw,265px)]"
            />
            <div className="cq-mono-slashed flex items-center gap-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-wide)] text-[var(--cq-ink-muted)] uppercase">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-white" />
              <span>ADMINISTRATION // CLEARANCE APPROVAL QUEUE</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 text-right">
            <div className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-white uppercase">
              {callsign} // ADMIN
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackToHub}
                className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-mid)] bg-black/85 px-3 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-white uppercase transition-colors hover:border-white hover:bg-white hover:text-black"
              >
                ← COMMAND HUB
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-black/85 px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-white hover:text-white"
              >
                SIGN OUT ×
              </button>
            </div>
          </div>
        </header>

        <div className="relative z-10 mx-auto my-6 w-full max-w-[1120px]">
          <div className="border border-[var(--cq-border-mid)] bg-[var(--cq-bg-panel)] backdrop-blur-md">
            <div className="cq-halftone-strip h-2.5 w-full border-b border-[var(--cq-border-subtle)]" />

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cq-border-subtle)] bg-black/80 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['pending', 'approved', 'rejected', 'all'] as const).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setLoading(true);
                        setFilter(tab);
                      }}
                      className={`cq-mono-slashed cursor-pointer border px-3 py-1 text-[10px] tracking-[0.16em] uppercase transition-colors ${
                        filter === tab
                          ? 'border-white bg-white font-bold text-black'
                          : 'border-[var(--cq-border-subtle)] text-[var(--cq-ink-muted)] hover:border-white/50 hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ),
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pendingSelectableUids.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={selectAllPending}
                    className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-mid)] px-2.5 py-1 text-[10px] tracking-[0.14em] text-[var(--cq-ink-bright)] uppercase hover:border-white hover:text-white disabled:opacity-40"
                  >
                    SELECT PENDING ({pendingSelectableUids.length})
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy || selectedUids.size === 0}
                  onClick={() =>
                    void handleAction(Array.from(selectedUids), 'approve')
                  }
                  className="cq-mono-slashed cursor-pointer border border-white bg-white px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-black uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  BULK ACCEPT ({selectedUids.size})
                </button>

                <button
                  type="button"
                  disabled={busy || selectedUids.size === 0}
                  onClick={() =>
                    void handleAction(Array.from(selectedUids), 'reject')
                  }
                  className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-mid)] bg-black px-3 py-1 text-[10px] tracking-[0.14em] text-[var(--cq-ink-mid)] uppercase hover:border-white hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  BULK REJECT ({selectedUids.size})
                </button>

                <button
                  type="button"
                  disabled={loading || busy}
                  onClick={() => void loadUsers()}
                  className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] px-2.5 py-1 text-[10px] tracking-[0.14em] text-[var(--cq-ink-muted)] uppercase hover:border-white hover:text-white"
                >
                  REFRESH
                </button>
              </div>
            </div>

            {banner && (
              <div className="cq-mono-slashed border-b border-[var(--cq-border-subtle)] bg-white/[0.06] px-5 py-2 text-[11px] tracking-[0.12em] text-white uppercase">
                {banner}
              </div>
            )}

            {error && (
              <div className="cq-mono-slashed border-b border-[var(--cq-border-subtle)] bg-white/10 px-5 py-2 text-[11px] tracking-[0.12em] text-white uppercase">
                // ERROR: {error}
              </div>
            )}

            {/* Table */}
            <div className="max-h-[460px] overflow-y-auto">
              {loading ? (
                <div className="cq-mono-slashed p-8 text-center text-xs tracking-[0.18em] text-[var(--cq-ink-muted)] uppercase">
                  LOADING OPERATIVE REGISTRY...
                </div>
              ) : users.length === 0 ? (
                <div className="cq-mono-slashed p-8 text-center text-xs tracking-[0.18em] text-[var(--cq-ink-muted)] uppercase">
                  NO OPERATIVES MATCH FILTER [{filter}]
                </div>
              ) : (
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="cq-mono-slashed border-b border-[var(--cq-border-subtle)] bg-black/60 text-[10px] tracking-[0.16em] text-[var(--cq-ink-muted)] uppercase">
                      <th className="w-10 px-4 py-2.5">
                        <input
                          type="checkbox"
                          aria-label="Select all"
                          checked={
                            selectableUsers.length > 0 &&
                            selectedUids.size === selectableUsers.length
                          }
                          onChange={selectAllVisible}
                          className="cursor-pointer accent-white"
                        />
                      </th>
                      <th className="px-3 py-2.5">OPERATIVE</th>
                      <th className="px-3 py-2.5">ROLE</th>
                      <th className="px-3 py-2.5">STATUS</th>
                      <th className="px-3 py-2.5">PROGRESS</th>
                      <th className="px-3 py-2.5">REGISTERED</th>
                      <th className="px-4 py-2.5 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isAdminRow = u.role === 'admin';
                      const checked = selectedUids.has(u.uid);
                      return (
                        <tr
                          key={u.uid}
                          className="cq-mono-slashed border-b border-[var(--cq-border-subtle)] text-xs transition-colors hover:bg-white/[0.04]"
                        >
                          <td className="px-4 py-3">
                            {!isAdminRow && (
                              <input
                                type="checkbox"
                                aria-label={`Select ${u.displayName}`}
                                checked={checked}
                                onChange={() => toggleSelect(u.uid)}
                                className="cursor-pointer accent-white"
                              />
                            )}
                          </td>
                          <td className="px-3 py-3 font-semibold tracking-[0.12em] text-white uppercase">
                            {u.firstName} {u.lastName}
                          </td>
                          <td className="px-3 py-3 text-[10px] tracking-[0.14em] text-[var(--cq-ink-muted)] uppercase">
                            {u.role}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block border px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] uppercase ${
                                u.status === 'approved'
                                  ? 'border-white bg-white text-black'
                                  : u.status === 'pending'
                                    ? 'border-white/50 text-white'
                                    : 'border-white/20 text-[var(--cq-ink-muted)]'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-[11px] text-[var(--cq-ink-mid)]">
                            {u.completedLevels.length}/10 · LV{' '}
                            {u.currentLevel.toString().padStart(2, '0')}
                          </td>
                          <td className="px-3 py-3 text-[10px] text-[var(--cq-ink-muted)]">
                            {new Date(u.createdAtMs).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {!isAdminRow ? (
                              <div className="inline-flex items-center gap-1.5">
                                {u.status !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleAction([u.uid], 'approve')
                                    }
                                    className="cursor-pointer border border-white bg-white px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-black uppercase hover:opacity-85 disabled:opacity-40"
                                  >
                                    ACCEPT
                                  </button>
                                )}
                                {u.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleAction([u.uid], 'reject')
                                    }
                                    className="cursor-pointer border border-[var(--cq-border-mid)] px-2.5 py-1 text-[10px] tracking-[0.14em] text-[var(--cq-ink-muted)] uppercase hover:border-white hover:text-white disabled:opacity-40"
                                  >
                                    REJECT
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-[var(--cq-ink-muted)]">
                                PROTECTED
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {pendingSelectableUids.length > 0 && (
              <div className="border-t border-[var(--cq-border-subtle)] bg-black/75 px-5 py-3">
                <TacticalButton
                  type="button"
                  isLoading={busy}
                  onClick={() =>
                    void handleAction(pendingSelectableUids, 'approve')
                  }
                  rightBadge={`${pendingSelectableUids.length}`}
                >
                  ACCEPT ALL PENDING REQUESTS
                </TacticalButton>
              </div>
            )}
          </div>
        </div>

        <footer className="relative z-10 flex items-end justify-between text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          <span>CRYPTOQUEST // ADMIN APPROVAL TERMINAL</span>
          <span>FIRESTORE AUTH BACKED</span>
        </footer>
      </section>
    </main>
  );
}
