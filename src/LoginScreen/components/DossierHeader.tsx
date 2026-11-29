import { BrailleCipher, DotMatrixText, type HalftoneFocusMode } from '../../shared';

export interface DossierHeaderProps {
  callsign: string;
  focusMode: HalftoneFocusMode;
  onDevSkipLogin?: () => void;
}

const STATUS_BY_MODE: Record<HalftoneFocusMode, string> = {
  idle: 'AWAITING OPERATIVE',
  handle: 'IDENTITY MATCH',
  cipher: 'CIPHER ALIGNMENT',
  authenticating: 'VERIFYING CLEARANCE',
  authenticated: 'CLEARANCE LOCKED',
};

export function DossierHeader({
  callsign,
  focusMode,
  onDevSkipLogin,
}: DossierHeaderProps) {
  return (
    <header className="relative z-10 flex items-start justify-between gap-6">
      {/* Top-Left: Iconic Dot-Matrix Insignia + Tapering Halftone Wing */}
      <div className="flex flex-col gap-3">
        <DotMatrixText
          text="001"
          pitch={6.6}
          dotRatio={0.39}
          withHalftoneWing
          ariaLabel="CryptoQuest Gauntlet 001"
          className="h-auto w-[clamp(185px,24vw,300px)]"
        />
        <div className="cq-mono-slashed flex items-center gap-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-wide)] text-[var(--cq-ink-muted)] uppercase">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--cq-ink-pure)] opacity-80" />
          <span>GAUNTLET PROTOCOL // DOOR 01–10</span>
        </div>
      </div>

      {/* Top-Right: Surveillance Dossier Classification + Dev Skip + Live Dot Cipher */}
      <div className="flex flex-col items-end text-right">
        <div className="mb-2 flex items-center gap-3">
          {onDevSkipLogin && (
            <button
              type="button"
              onClick={onDevSkipLogin}
              className="cq-mono-slashed cursor-pointer border border-dashed border-[var(--cq-border-mid)] bg-black/85 px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-white hover:text-white"
              title="Developer shortcut: skip login and enter post-login Command Hub"
            >
              [DEV: SKIP LOGIN →]
            </button>
          )}
          <div className="cq-mono-slashed text-[length:var(--cq-text-lg)] font-normal tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)]">
            № 001
          </div>
        </div>

        <ul className="flex flex-col gap-0.5 text-[length:var(--cq-text-micro)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          <li>EYES ONLY</li>
          <li>FIELD SURVEILLANCE</li>
          <li className="text-[var(--cq-ink-bright)] transition-colors duration-300">
            {STATUS_BY_MODE[focusMode]}
          </li>
          <li>SIGNAL NOISE</li>
        </ul>

        <div className="mt-3.5">
          <BrailleCipher seedText={callsign} columns={8} />
        </div>
      </div>
    </header>
  );
}
