import { useState } from 'react';
import {
  deriveVaultKeyFromNine,
  GAUNTLET_NINE_KEYS,
  OUROBOROS_FINAL_ANSWER,
} from '../ouroborosConfig';

/**
 * Developer / Post-Solve Polyglot Inspector showing the 3-face byte structure
 * (.png + .html + .zip), live 9-Key Machine simulator, and derived 16-char ZIP key.
 */
export function PolyglotAnatomyInspector() {
  const [slots, setSlots] = useState<string[]>(() =>
    GAUNTLET_NINE_KEYS.map((s) => s.canonicalKey),
  );
  const [copiedKey, setCopiedKey] = useState(false);

  const derivedKey = deriveVaultKeyFromNine(slots);

  const handleCopyKey = async () => {
    if (!derivedKey) return;
    try {
      await navigator.clipboard.writeText(derivedKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex w-full flex-col gap-3 select-none">
      {/* 3-Face Byte Architecture Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-2.5">
          <div className="cq-mono-slashed text-[10px] font-semibold text-[var(--cq-ink-pure)]">
            01 // .PNG
          </div>
          <div className="cq-mono-slashed mt-0.5 text-[9px] text-[var(--cq-ink-muted)]">
            HALFTONE VESSEL + 09 EMBLEMS
          </div>
        </div>
        <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-2.5">
          <div className="cq-mono-slashed text-[10px] font-semibold text-[var(--cq-ink-pure)]">
            02 // .HTML
          </div>
          <div className="cq-mono-slashed mt-0.5 text-[9px] text-[var(--cq-ink-muted)]">
            OFFLINE 9-KEY SHA-256 ENGINE
          </div>
        </div>
        <div className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] p-2.5">
          <div className="cq-mono-slashed text-[10px] font-semibold text-[var(--cq-ink-pure)]">
            03 // .ZIP
          </div>
          <div className="cq-mono-slashed mt-0.5 text-[9px] text-[var(--cq-ink-muted)]">
            ENCRYPTED CROWN.TXT ({OUROBOROS_FINAL_ANSWER})
          </div>
        </div>
      </div>

      {/* Embedded 9-Key Machine Preview */}
      <div className="border border-[var(--cq-ink-pure)] bg-black p-4">
        <div className="cq-mono-slashed mb-3 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] uppercase">
          <span className="text-[var(--cq-ink-pure)]">
            FACE II PREVIEW // 9-KEY MACHINE
          </span>
          <button
            type="button"
            onClick={() =>
              setSlots(GAUNTLET_NINE_KEYS.map((s) => s.canonicalKey))
            }
            className="cursor-pointer text-[var(--cq-ink-mid)] hover:text-[var(--cq-ink-pure)]"
          >
            [FILL CANONICAL]
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {GAUNTLET_NINE_KEYS.map((stage, idx) => (
            <div
              key={stage.door}
              className="border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-void)] p-2"
            >
              <div className="cq-mono-slashed mb-1 text-[9px] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
                [{stage.door}] {stage.title}
              </div>
              <input
                type="text"
                value={slots[idx]}
                onChange={(e) => {
                  const next = [...slots];
                  next[idx] = e.target.value;
                  setSlots(next);
                }}
                className="cq-mono-slashed w-full border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-panel)] px-2 py-1 text-[11px] text-[var(--cq-ink-pure)] uppercase focus:border-[var(--cq-ink-pure)] focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cq-border-subtle)] pt-3">
          <div>
            <div className="cq-mono-slashed text-[9px] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
              DERIVED .ZIP VAULT KEY
            </div>
            <div className="cq-mono-slashed text-[length:var(--cq-text-sm)] font-semibold tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)]">
              {derivedKey ?? 'AWAITING ALL 09 KEYS...'}
            </div>
          </div>

          {derivedKey && (
            <button
              type="button"
              onClick={handleCopyKey}
              className="cq-mono-slashed cursor-pointer border border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] px-3 py-1.5 text-[length:var(--cq-text-micro)] font-semibold text-[var(--cq-bg-void)] uppercase transition-colors hover:bg-transparent hover:text-[var(--cq-ink-pure)]"
            >
              {copiedKey ? 'COPIED' : 'COPY ZIP KEY'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
