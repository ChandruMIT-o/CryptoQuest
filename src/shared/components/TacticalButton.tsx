import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface TacticalButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'proceed';
  /** Renders black-on-white / white-card inverted palette for high-prominence passkey vaults */
  inverted?: boolean;
  isLoading?: boolean;
  rightBadge?: ReactNode;
}

/**
 * High-contrast monochrome dossier action button with subtle halftone matrix reveal on hover,
 * plus an iridescent pink/purple shimmering `proceed` variant for unlocked chamber transitions.
 */
export function TacticalButton({
  variant = 'primary',
  inverted = false,
  isLoading = false,
  rightBadge,
  children,
  className = '',
  disabled,
  ...rest
}: TacticalButtonProps) {
  const isDisabled = disabled || isLoading;

  if (variant === 'ghost') {
    const ghostPolarity = inverted
      ? 'border-black/25 bg-transparent text-black/75 hover:border-black hover:bg-black/5 hover:text-black focus-visible:outline-black'
      : 'border-[var(--cq-border-subtle)] bg-transparent text-[var(--cq-ink-mid)] hover:border-[var(--cq-border-mid)] hover:text-[var(--cq-ink-pure)] focus-visible:outline-[var(--cq-ink-pure)]';

    return (
      <button
        type="button"
        disabled={isDisabled}
        className={`cq-mono-slashed inline-flex cursor-pointer items-center justify-center gap-2 border px-4 py-2.5 text-[length:var(--cq-text-xs)] font-medium tracking-[var(--cq-tracking-label)] uppercase transition-all duration-200 focus-visible:outline focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-45 ${ghostPolarity} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }

  if (variant === 'proceed') {
    const isArrowOnly = !children;

    return (
      <button
        disabled={isDisabled}
        className={`group cq-btn-proceed cq-mono-slashed relative inline-flex w-full cursor-pointer items-center ${
          isArrowOnly ? 'justify-center py-3' : 'justify-between py-3.5'
        } overflow-hidden border border-fuchsia-300/70 px-4 text-[length:var(--cq-text-sm)] font-bold tracking-[var(--cq-tracking-label)] text-white uppercase transition-transform duration-200 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        {...rest}
      >
        {/* Subtle halftone dot matrix texture */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-300 group-hover:opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255,255,255,0.85) 1px, transparent 1.2px)',
            backgroundSize: '6px 6px',
          }}
        />

        {/* Captivating sweeping specular pink/white shimmer beam */}
        <span
          aria-hidden="true"
          className="cq-btn-proceed-sheen pointer-events-none absolute inset-y-0 left-0 w-[55%]"
        />

        {isArrowOnly ? (
          <span className="relative z-10 inline-flex items-center justify-center text-xl leading-none font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:translate-x-1.5">
            →
          </span>
        ) : (
          <>
            <span className="relative z-10 flex items-center gap-2.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 animate-pulse rounded-full bg-white shadow-[0_0_8px_#ffffff]"
              />
              <span>{children}</span>
            </span>

            <span className="relative z-10 flex items-center gap-1.5 text-[length:var(--cq-text-xs)] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:translate-x-1">
              {rightBadge ?? '→'}
            </span>
          </>
        )}
      </button>
    );
  }

  const primaryPolarity = inverted
    ? 'border-black bg-black text-white hover:bg-white hover:text-black focus-visible:outline-black'
    : 'border-[var(--cq-ink-pure)] bg-[var(--cq-ink-pure)] text-[var(--cq-bg-void)] hover:bg-[var(--cq-bg-void)] hover:text-[var(--cq-ink-pure)] focus-visible:outline-[var(--cq-ink-pure)]';

  return (
    <button
      disabled={isDisabled}
      className={`group cq-mono-slashed relative inline-flex w-full cursor-pointer items-center justify-between overflow-hidden border px-4 py-3.5 text-[length:var(--cq-text-sm)] font-semibold tracking-[var(--cq-tracking-label)] uppercase transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${primaryPolarity} ${className}`}
      {...rest}
    >
      {/* Subtle halftone dot texture overlay appearing on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle, currentColor 1px, transparent 1.2px)',
          backgroundSize: '6px 6px',
        }}
      />

      <span className="relative z-10 flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`inline-block h-1.5 w-1.5 rounded-full bg-current ${
            isLoading ? 'animate-ping' : ''
          }`}
        />
        <span>{children}</span>
      </span>

      <span className="relative z-10 flex items-center gap-1.5 text-[length:var(--cq-text-xs)] opacity-85 transition-transform duration-300 group-hover:translate-x-0.5">
        {rightBadge ?? '→'}
      </span>
    </button>
  );
}
