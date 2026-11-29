import { useMemo } from 'react';
import {
  ALPHABET_CHARS,
  getStanzaLetterSet,
  type PoemStanza,
} from '../poemData';

export interface LipogramAuditMatrixProps {
  stanzas: readonly PoemStanza[];
  omittedLetters: readonly string[];
}

/**
 * Post-solve / Admin 6x26 Halftone Absence Matrix.
 */
export function LipogramAuditMatrix({
  stanzas,
  omittedLetters,
}: LipogramAuditMatrixProps) {
  const rows = useMemo(
    () =>
      stanzas.map((stanza, idx) => ({
        stanza,
        omitted: omittedLetters[idx] ?? '?',
        present: getStanzaLetterSet(stanza),
      })),
    [stanzas, omittedLetters],
  );

  return (
    <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3.5 select-none">
      <div className="cq-mono-slashed mb-2.5 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
        <span>LEXICON AUDIT // 25 OF 26 PER STANZA</span>
        <span className="text-[var(--cq-ink-pure)]">
          {omittedLetters.join(' · ')}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 overflow-x-auto">
        {rows.map(({ stanza, omitted, present }) => (
          <div
            key={stanza.index}
            className="grid min-w-[480px] grid-cols-[28px_repeat(26,minmax(0,1fr))_28px] items-center gap-1"
          >
            <span className="cq-mono-slashed text-[9px] text-[var(--cq-ink-muted)]">
              0{stanza.index}
            </span>

            {ALPHABET_CHARS.map((ch) => {
              const hasChar = present.has(ch);
              return (
                <div
                  key={ch}
                  title={`Stanza 0${stanza.index} — ${ch}: ${hasChar ? 'present' : 'OMITTED'}`}
                  className="flex h-5 items-center justify-center"
                >
                  {hasChar ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--cq-ink-faint)]" />
                  ) : (
                    <span className="cq-mono-slashed flex h-5 w-full items-center justify-center border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] text-[10px] font-bold text-[var(--cq-bg-void)]">
                      {ch}
                    </span>
                  )}
                </div>
              );
            })}

            <span className="cq-mono-slashed text-right text-[10px] font-semibold text-[var(--cq-ink-pure)]">
              [{omitted}]
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
