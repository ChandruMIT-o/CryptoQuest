import { useState } from 'react';
import { RGB_SWATCH_SEQUENCE, type RgbSwatchPoint } from '../rgbShapeData';

/**
 * Precision 15x11 (165-cell) color sequence specimen matrix.
 * Displays only HEX telemetry by default; clicking the `[HEX]` segment of the
 * `[[COPY][HEX]]` control acts as a stealth toggle that switches to `RGB` export.
 */
export function ColorSequenceMatrix() {
  const [hovered, setHovered] = useState<RgbSwatchPoint | null>(null);
  const [format, setFormat] = useState<'hex' | 'rgb'>('hex');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const payload =
      format === 'hex'
        ? JSON.stringify(RGB_SWATCH_SEQUENCE.map((s) => s.hex))
        : JSON.stringify(RGB_SWATCH_SEQUENCE.map((s) => [s.r, s.g, s.b]));
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const active = hovered ?? RGB_SWATCH_SEQUENCE[0];

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      {/* Top Specimen Bar with Joined [[COPY][HEX]] Control */}
      <div className="flex items-center justify-between gap-2">
        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase">
          SEQUENCE // {RGB_SWATCH_SEQUENCE.length} SAMPLES
        </span>

        <div className="inline-flex items-stretch border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] transition-colors hover:border-[var(--cq-border-mid)]">
          <button
            type="button"
            onClick={handleCopy}
            className="cq-mono-slashed cursor-pointer px-2.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
          >
            {copied ? 'COPIED' : 'COPY'}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormat((prev) => (prev === 'hex' ? 'rgb' : 'hex'));
              setCopied(false);
            }}
            className="cq-mono-slashed cursor-default border-l border-[var(--cq-border-subtle)] px-2 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-mid)] focus:outline-none"
          >
            {format.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Framed 15x11 Swatch Grid */}
      <div
        onPointerLeave={() => setHovered(null)}
        className="relative border border-[var(--cq-border-mid)] bg-black p-3 sm:p-3.5"
      >
        {/* Corner Crosshairs */}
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

        <div className="grid grid-cols-11 gap-1.5 sm:grid-cols-15">
          {RGB_SWATCH_SEQUENCE.map((swatch) => {
            const isSelected = hovered?.index === swatch.index;
            return (
              <button
                key={swatch.index}
                type="button"
                aria-label={`Sample ${swatch.index}: ${swatch.hex}`}
                onPointerEnter={() => setHovered(swatch)}
                onFocus={() => setHovered(swatch)}
                className={`group relative aspect-square w-full cursor-crosshair border transition-transform duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--cq-ink-pure)] ${
                  isSelected
                    ? 'z-10 scale-125 border-[var(--cq-ink-pure)] shadow-[0_0_12px_rgba(0,0,0,0.85)]'
                    : 'border-white/15'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Live Telemetry Bar (Shows HEX only unless stealth RGB toggle is active) */}
      <div className="flex items-center justify-between border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-3 py-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 border border-[var(--cq-border-mid)]"
            style={{ backgroundColor: active.hex }}
          />
          <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
            #{active.index.toString().padStart(3, '0')}
          </span>
        </div>

        <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] font-medium tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-pure)]">
          {format === 'rgb'
            ? `${active.r.toString().padStart(3, '0')}, ${active.g.toString().padStart(3, '0')}, ${active.b.toString().padStart(3, '0')}`
            : active.hex}
        </span>
      </div>
    </div>
  );
}
