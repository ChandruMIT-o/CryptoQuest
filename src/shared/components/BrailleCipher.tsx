import { useMemo } from 'react';

export interface BrailleCipherProps {
  /** Live string encoded into a 2-row tactile dot cipher (easter egg for puzzle players) */
  seedText: string;
  columns?: number;
  className?: string;
}

/**
 * Renders the 2-row binary/Braille dot telemetry cluster seen in the top-right
 * surveillance dossier block. Dynamically encodes the operative's input handle!
 */
export function BrailleCipher({
  seedText,
  columns = 8,
  className = '',
}: BrailleCipherProps) {
  const cells = useMemo(() => {
    const normalized = (seedText.trim().toUpperCase() || 'CQ-0010').padEnd(columns, '0');
    const result: Array<{ top: boolean; bottom: boolean }> = [];

    for (let i = 0; i < columns; i++) {
      const code = normalized.charCodeAt(i % normalized.length);
      const top = ((code >> (i % 3)) & 1) === 1;
      const bottom = (((code >> ((i + 1) % 4)) ^ i) & 1) === 1;
      // Ensure not every column is empty so rhythm matches reference
      result.push({
        top: top || (!bottom && i % 2 === 0),
        bottom,
      });
    }
    return result;
  }, [seedText, columns]);

  return (
    <div
      className={`inline-grid grid-rows-2 gap-x-[7px] gap-y-[6px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      title="LIVE TELEMETRY CIPHER"
      aria-hidden="true"
    >
      {cells.map((cell, idx) => (
        <span
          key={`t-${idx}`}
          className={`h-[5px] w-[5px] rounded-full transition-all duration-300 ${
            cell.top
              ? 'scale-100 bg-[var(--cq-ink-pure)] opacity-95'
              : 'scale-50 bg-[var(--cq-ink-faint)] opacity-25'
          }`}
        />
      ))}
      {cells.map((cell, idx) => (
        <span
          key={`b-${idx}`}
          className={`h-[5px] w-[5px] rounded-full transition-all duration-300 ${
            cell.bottom
              ? 'scale-100 bg-[var(--cq-ink-pure)] opacity-95'
              : 'scale-50 bg-[var(--cq-ink-faint)] opacity-25'
          }`}
        />
      ))}
    </div>
  );
}
