import { DotMatrixText } from '../../shared';

export function DossierFooter() {
  return (
    <footer className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
      {/* Bottom-Left: Four-Stage Directive + Dot-Matrix Wordmark */}
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col gap-0.5 text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          <li>OBSERVE</li>
          <li>TRACK</li>
          <li>DECODE</li>
          <li>ASCEND</li>
        </ul>

        <DotMatrixText
          text="CRYPTOQUEST"
          pitch={4.5}
          dotRatio={0.37}
          ariaLabel="CRYPTOQUEST"
          className="h-auto w-[clamp(210px,28vw,345px)]"
        />
      </div>

      {/* Bottom-Right: Stacked Gauntlet Ratio + Dossier Colophon */}
      <div className="flex flex-row items-end justify-between gap-6 sm:flex-col sm:items-end">
        <div className="cq-mono-slashed flex flex-col leading-[1.12] text-[length:var(--cq-text-xl)] font-light tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
          <span>01</span>
          <span>10</span>
        </div>

        <div className="flex flex-col items-end gap-0.5 text-right text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          <span>CRYPTOQUEST, GAUNTLET I</span>
          <span>TEN SEQUENTIAL PUZZLES</span>
          <span>LIVE MULTI-OPERATIVE RACE</span>
        </div>
      </div>
    </footer>
  );
}
