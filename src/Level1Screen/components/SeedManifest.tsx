import { useState } from 'react';
import { type GridPoint } from '../gameOfLife';

export interface SeedManifestProps {
  seedPoints: readonly GridPoint[];
  showSeedGhost: boolean;
  onToggleSeedGhost: () => void;
}

/**
 * Minimalist t=0 coordinate manifest with one-click copy for puzzle solvers.
 */
export function SeedManifest({
  seedPoints,
  showSeedGhost,
  onToggleSeedGhost,
}: SeedManifestProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const formatted = JSON.stringify(seedPoints.map((p) => [p.x, p.y]));
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  return (
    <aside className="flex w-full flex-col gap-4 border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-5 backdrop-blur-md lg:max-w-[250px]">
      <div className="flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-3">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
          SEED // t = 0
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] px-2 py-0.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
        >
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>

      <div className="cq-mono-slashed grid grid-cols-2 gap-x-4 gap-y-1.5 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
        {seedPoints.map((pt) => (
          <div
            key={`${pt.x}-${pt.y}`}
            className="flex items-center justify-between border-b border-[var(--cq-border-subtle)]/50 pb-1"
          >
            <span className="text-[var(--cq-ink-faint)]">•</span>
            <span>
              ({pt.x.toString().padStart(2, '0')},{' '}
              {pt.y.toString().padStart(2, '0')})
            </span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onToggleSeedGhost}
        className="cq-mono-slashed mt-1 flex cursor-pointer items-center justify-between border-t border-[var(--cq-border-subtle)] pt-3 text-left text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
      >
        <span>t = 0 OVERLAY</span>
        <span className="text-[var(--cq-ink-bright)]">
          {showSeedGhost ? 'ON' : 'OFF'}
        </span>
      </button>
    </aside>
  );
}
