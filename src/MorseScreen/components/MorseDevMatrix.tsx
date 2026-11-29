import { type MorseChannelSpec } from '../morseConfig';

export interface MorseDevMatrixProps {
  channels: readonly MorseChannelSpec[];
  activeSlotIndex: number | null;
  activeSymbolIndex: number | null;
}

/**
 * Admin / Post-Solve 6-Channel Multi-Modal Decoder Matrix (hydrated from backend).
 */
export function MorseDevMatrix({
  channels,
  activeSlotIndex,
  activeSymbolIndex,
}: MorseDevMatrixProps) {
  return (
    <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-3.5">
      <div className="cq-mono-slashed mb-2.5 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
        <span>CHANNEL MATRIX // 01–06</span>
        <span>DECODED</span>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {channels.map((ch, sIdx) => {
          const isSlotActive = activeSlotIndex === sIdx;
          return (
            <div
              key={ch.slot}
              className={`cq-mono-slashed flex items-center justify-between border px-2.5 py-1.5 text-[length:var(--cq-text-micro)] transition-colors ${
                isSlotActive
                  ? 'border-[var(--cq-ink-pure)] bg-white/10 text-[var(--cq-ink-pure)]'
                  : 'border-[var(--cq-border-subtle)] text-[var(--cq-ink-mid)]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[var(--cq-ink-muted)]">0{ch.slot}</span>
                <span>{ch.modalityLabel}</span>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-1">
                  {ch.code.map((sym, symIdx) => {
                    const isLit = isSlotActive && activeSymbolIndex === symIdx;
                    return (
                      <span
                        key={symIdx}
                        className={
                          isLit
                            ? 'font-bold text-[var(--cq-ink-pure)]'
                            : 'text-[var(--cq-ink-muted)]'
                        }
                      >
                        {sym === '.' ? '·' : '−'}
                      </span>
                    );
                  })}
                </span>
                <span className="font-semibold text-[var(--cq-ink-pure)]">
                  [{ch.letter}]
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
