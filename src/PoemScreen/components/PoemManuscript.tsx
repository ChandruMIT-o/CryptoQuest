import { useState } from 'react';
import { getPlainPoemText, type PoemStanza } from '../poemData';

export interface PoemManuscriptProps {
  stanzas: readonly PoemStanza[];
  omittedLetters: readonly string[] | null;
  revealAudit: boolean;
}

/**
 * Editorial 6-stanza dossier manuscript with wide unbroken verse lines
 * and one-click text copy.
 */
export function PoemManuscript({
  stanzas,
  omittedLetters,
  revealAudit,
}: PoemManuscriptProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getPlainPoemText(stanzas));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 select-none">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          MANUSCRIPT // {stanzas.length.toString().padStart(2, '0')} STANZAS
        </span>

        <button
          type="button"
          onClick={handleCopy}
          className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
        >
          {copied ? 'COPIED TEXT' : 'COPY TEXT'}
        </button>
      </div>

      <div className="relative border border-[var(--cq-border-mid)] bg-black p-4 sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -left-[1px] h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] -right-[1px] h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[1px] -bottom-[1px] h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
        />

        <div className="grid grid-cols-1 gap-4 min-[1360px]:grid-cols-2 min-[1360px]:gap-x-6 min-[1360px]:gap-y-4">
          {stanzas.map((stanza, idx) => (
            <article
              key={stanza.index}
              className="border border-[var(--cq-border-subtle)] bg-[#070707] px-4 py-3.5"
            >
              <div className="cq-mono-slashed mb-2.5 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-1.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase select-none">
                <span>
                  0{stanza.index} // {stanza.numeral}
                </span>

                {revealAudit && omittedLetters && omittedLetters[idx] && (
                  <span className="border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-1.5 font-semibold text-[var(--cq-bg-void)]">
                    OMITS: {omittedLetters[idx]}
                  </span>
                )}
              </div>

              <div
                style={{ fontFamily: 'var(--cq-font-serif)' }}
                className="space-y-1.5 text-[17.5px] font-medium italic leading-[1.52] tracking-[0.01em] text-[var(--cq-ink-pure)]/92"
              >
                {stanza.lines.map((line, lIdx) => (
                  <p key={lIdx} className="sm:whitespace-nowrap">
                    {line}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
