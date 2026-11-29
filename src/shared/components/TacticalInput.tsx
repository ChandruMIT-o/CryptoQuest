import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface TacticalInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  indexTag?: string;
  hint?: string;
  error?: string;
  rightSlot?: ReactNode;
  /** Renders stark black-on-white inverted input styling inside inverted passkey vaults */
  inverted?: boolean;
}

/**
 * Architectural dossier input field with crosshair corner ticks,
 * slashed-zero index badge, and crisp luminance focus bar.
 */
export function TacticalInput({
  label,
  indexTag,
  hint,
  error,
  rightSlot,
  inverted = false,
  className = '',
  id,
  ...rest
}: TacticalInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-msg`;

  const labelTone = inverted
    ? 'text-black/80 group-focus-within:text-black'
    : 'text-[var(--cq-ink-mid)] group-focus-within:text-[var(--cq-ink-pure)]';

  const indexTone = inverted
    ? 'text-black/50 group-focus-within:text-black font-semibold'
    : 'text-[var(--cq-ink-muted)] group-focus-within:text-[var(--cq-ink-bright)]';

  const hintTone = inverted ? 'text-black/55' : 'text-[var(--cq-ink-muted)]';

  const tickTone = inverted
    ? 'border-black/45 group-focus-within:border-black'
    : 'border-[var(--cq-border-mid)] group-focus-within:border-[var(--cq-ink-pure)]';

  const inputPolarity = inverted
    ? `bg-[#f4f4f4] text-black placeholder:text-black/35 focus:bg-white ${
        error
          ? 'border-2 border-black bg-white'
          : 'border border-black/30 hover:border-black/65 focus:border-black'
      }`
    : `border bg-[var(--cq-bg-input)] text-[var(--cq-ink-pure)] placeholder:text-[var(--cq-ink-faint)] focus:bg-[var(--cq-bg-input-focus)] ${
        error
          ? 'border-[var(--cq-signal-alert)]'
          : 'border-[var(--cq-border-subtle)] hover:border-[var(--cq-border-mid)] focus:border-[var(--cq-border-strong)]'
      }`;

  return (
    <div className={`group flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={inputId}
          className={`cq-mono-slashed flex items-center gap-2 text-[length:var(--cq-text-xs)] font-semibold tracking-[var(--cq-tracking-label)] uppercase transition-colors duration-200 ${labelTone}`}
        >
          {indexTag && <span className={indexTone}>[{indexTag}]</span>}
          <span>{label}</span>
        </label>
        {hint && !error && (
          <span
            className={`cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] uppercase ${hintTone}`}
          >
            {hint}
          </span>
        )}
      </div>

      <div className="relative">
        {/* Precision corner ticks */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-[1px] -left-[1px] z-10 h-2 w-2 border-t border-l transition-colors duration-200 ${tickTone}`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-[1px] -right-[1px] z-10 h-2 w-2 border-t border-r transition-colors duration-200 ${tickTone}`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-[1px] -left-[1px] z-10 h-2 w-2 border-b border-l transition-colors duration-200 ${tickTone}`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -right-[1px] -bottom-[1px] z-10 h-2 w-2 border-r border-b transition-colors duration-200 ${tickTone}`}
        />

        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? messageId : undefined}
          className={`cq-mono-slashed w-full px-3.5 py-3 text-[length:var(--cq-text-base)] font-medium tracking-[var(--cq-tracking-mono)] focus:outline-none transition-all duration-200 ${
            rightSlot ? 'pr-16' : ''
          } ${inputPolarity}`}
          {...rest}
        />

        {rightSlot && (
          <div className="absolute inset-y-0 right-2.5 flex items-center">
            {rightSlot}
          </div>
        )}
      </div>

      {error && (
        <p
          id={messageId}
          role="alert"
          className={`cq-mono-slashed text-[length:var(--cq-text-micro)] font-bold tracking-[var(--cq-tracking-mono)] uppercase ${
            inverted
              ? 'bg-black px-2 py-1 text-white'
              : 'text-[var(--cq-signal-alert)]'
          }`}
        >
          ✕ {error}
        </p>
      )}
    </div>
  );
}
