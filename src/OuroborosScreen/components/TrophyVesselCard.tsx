/**
 * Displays the live `/trophy.png` 3-way polyglot artifact and provides
 * one-click download so players can inspect, open as .html, and unlock as .zip.
 */
export function TrophyVesselCard() {
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = '/trophy.png';
    a.download = 'trophy.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="flex w-full flex-col items-center gap-3 select-none">
      {/* Top Specimen Bar */}
      <div className="flex w-full max-w-[440px] items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          ARTIFACT // TROPHY.PNG
        </span>

        <button
          type="button"
          onClick={handleDownload}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-3 py-1 text-[length:var(--cq-text-micro)] font-semibold tracking-[var(--cq-tracking-label)] text-[var(--cq-bg-void)] uppercase transition-colors hover:bg-transparent hover:text-[var(--cq-ink-pure)]"
        >
          ↓ DOWNLOAD TROPHY.PNG
        </button>
      </div>

      {/* Framed Polyglot PNG Specimen */}
      <div className="relative aspect-square w-full max-w-[440px] border border-[var(--cq-border-mid)] bg-black p-3">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] z-10 h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] z-10 h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] z-10 h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] z-10 h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
        />

        <img
          src="/trophy.png"
          alt="The Ouroboros Trophy — One vessel, three faces. The key to the vault is the road you walked."
          className="h-full w-full object-contain"
        />
      </div>

      {/* Subtle Epigraph */}
      <div className="flex w-full max-w-[440px] items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          ONE VESSEL, THREE FACES
        </span>
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-faint)] uppercase">
          PNG · HTML · ZIP
        </span>
      </div>
    </div>
  );
}
