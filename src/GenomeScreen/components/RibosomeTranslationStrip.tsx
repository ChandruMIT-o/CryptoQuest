import { type CodonTranslation } from '../genomeData';

export interface RibosomeTranslationStripProps {
  matureCodons: readonly CodonTranslation[];
}

/**
 * Post-solve / Admin Ribosome Codon Translation strip.
 */
export function RibosomeTranslationStrip({
  matureCodons,
}: RibosomeTranslationStripProps) {
  return (
    <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3.5">
      <div className="cq-mono-slashed mb-2.5 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
        <span>SPLICED mRNA // 21 NT</span>
        <span>POLYPEPTIDE</span>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {matureCodons.map((item) => {
          const isStop = item.aminoAcid === '■';
          return (
            <div
              key={item.index}
              className={`cq-mono-slashed flex flex-col items-center border py-2 ${
                isStop
                  ? 'border-dashed border-[var(--cq-border-mid)] text-[var(--cq-ink-muted)]'
                  : 'border-[var(--cq-border-mid)] bg-[rgba(244,244,242,0.06)] text-[var(--cq-ink-pure)]'
              }`}
            >
              <span className="text-[length:var(--cq-text-micro)] text-[var(--cq-ink-muted)]">
                {item.codon}
              </span>
              <span className="mt-1 text-[length:var(--cq-text-base)] font-semibold">
                {item.aminoAcid}
              </span>
              <span className="text-[9px] text-[var(--cq-ink-faint)] uppercase">
                {item.fullName}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
