import { useMemo } from 'react';
import {
  ALPHABET_CHARS,
  getStanzaLetterSet,
  POEM_STANZAS,
} from '../poemData';

/**
 * Post-solve / [DEV: LEXICON] 6x26 Halftone Absence Matrix.
 * Visually proves that each stanza contains 25/26 letters and omits exactly one.
 */
export function LipogramAuditMatrix() {
  const rows = useMemo(
    () =>
      POEM_STANZAS.map((stanza) => ({
        stanza,
        present: getStanzaLetterSet(stanza),
      })),
    [],
  );

  return (
    <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3.5 select-none">
      <div className="cq-mono-slashed mb-2.5 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
        <span>LEXICON AUDIT // 25 OF 26 PER STANZA</span>
        <span className="text-[var(--cq-ink-pure)]">A · B · S · E · N · T</span>
      </div>

      <div className="flex flex-col gap-1.5 overflow-x-auto">
        {rows.map(({ stanza, present }) => (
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
              [{stanza.omittedLetter}]
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
