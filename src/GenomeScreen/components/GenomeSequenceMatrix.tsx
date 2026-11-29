import { useState } from 'react';
import { getSegmentAtBase, type GenomeSegment } from '../genomeData';

export interface GenomeSequenceMatrixProps {
  sequence: string;
  segments: readonly GenomeSegment[] | null;
  revealSpliceMap: boolean;
}

/**
 * 12x12 (144-bp) tactile nucleotide matrix with GenBank-style row indices.
 */
export function GenomeSequenceMatrix({
  sequence,
  segments,
  revealSpliceMap,
}: GenomeSequenceMatrixProps) {
  const [scratched, setScratched] = useState<Set<number>>(() => new Set());
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const bases = sequence.split('');
  const colsPerRow = 12;
  const rowsCount = Math.ceil(bases.length / colsPerRow);

  const toggleScratch = (idx: number) => {
    if (revealSpliceMap) return;
    setScratched((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleCopySequence = async () => {
    try {
      await navigator.clipboard.writeText(sequence);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const inspectedIdx = hoveredIdx ?? 0;
  const inspectedSeg = segments ? getSegmentAtBase(segments, inspectedIdx) : null;

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          5&apos; STRAND // {sequence.length} BP
        </span>

        <div className="flex items-center gap-1.5">
          {!revealSpliceMap && scratched.size > 0 && (
            <button
              type="button"
              onClick={() => setScratched(new Set())}
              className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
            >
              CLEAR MARKS ({scratched.size})
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySequence}
            className="cq-mono-slashed cursor-pointer border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]"
          >
            {copied ? 'COPIED SEQ' : 'COPY SEQ'}
          </button>
        </div>
      </div>

      <div
        onPointerLeave={() => setHoveredIdx(null)}
        className="relative border border-[var(--cq-border-mid)] bg-black p-3 sm:p-4"
      >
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

        <div className="flex flex-col gap-1.5">
          {Array.from({ length: rowsCount }, (_, rowIdx) => {
            const rowStart = rowIdx * colsPerRow;
            const rowBases = bases.slice(rowStart, rowStart + colsPerRow);

            return (
              <div
                key={rowIdx}
                className="grid grid-cols-[30px_1fr] items-center gap-2.5"
              >
                <span className="cq-mono-slashed text-right text-[9px] text-[var(--cq-ink-faint)]">
                  {(rowStart + 1).toString().padStart(3, '0')}
                </span>

                <div className="grid grid-cols-12 gap-1">
                  {rowBases.map((base, colOffset) => {
                    const idx = rowStart + colOffset;
                    const seg = segments ? getSegmentAtBase(segments, idx) : null;
                    const isScratched = scratched.has(idx);
                    const isSpliceSite =
                      seg !== null &&
                      seg.kind === 'intron' &&
                      (idx < seg.startIndex + 2 || idx >= seg.endIndex - 2);

                    let cellClass =
                      'border-[var(--cq-border-subtle)] bg-[#080808] text-[var(--cq-ink-bright)] hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)]';

                    if (revealSpliceMap && seg) {
                      if (seg.kind === 'exon') {
                        cellClass =
                          'border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] font-semibold text-[var(--cq-bg-void)]';
                      } else if (isSpliceSite) {
                        cellClass =
                          'border-dashed border-[var(--cq-ink-mid)] bg-[rgba(255,255,255,0.12)] text-[var(--cq-ink-pure)]';
                      } else {
                        cellClass =
                          'border-transparent bg-transparent text-[var(--cq-ink-faint)] line-through opacity-45';
                      }
                    } else if (isScratched) {
                      cellClass =
                        'border-transparent bg-transparent text-[var(--cq-ink-faint)] line-through opacity-35';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleScratch(idx)}
                        onPointerEnter={() => setHoveredIdx(idx)}
                        onFocus={() => setHoveredIdx(idx)}
                        aria-label={`Position ${idx + 1}, base ${base}`}
                        className={`cq-mono-slashed flex h-7 w-full cursor-pointer items-center justify-center border text-[length:var(--cq-text-xs)] transition-all duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--cq-ink-pure)] sm:h-8 ${cellClass}`}
                      >
                        {base}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          BP #{(inspectedIdx + 1).toString().padStart(3, '0')} // BASE:{' '}
          <strong className="text-[var(--cq-ink-pure)]">
            {sequence[inspectedIdx] ?? '-'}
          </strong>
        </span>

        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {revealSpliceMap && inspectedSeg
            ? inspectedSeg.label
            : 'CLICK BASE TO MARK EXCISION'}
        </span>
      </div>
    </div>
  );
}
