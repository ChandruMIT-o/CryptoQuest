import { useState, type FormEvent } from 'react';
import {
  GAUNTLET_CHAMBERS,
  TacticalButton,
  TacticalInput,
  type ChamberScreenKey,
  type HalftoneFocusMode,
} from '../../shared';

export type AuthTab = 'login' | 'enlist' | 'recover';

export interface AuthPanelProps {
  callsign: string;
  onCallsignChange: (value: string) => void;
  onFocusModeChange: (mode: HalftoneFocusMode) => void;
  onKeystrokePulse: () => void;
  onAuthenticated: (operativeCallsign: string) => void;
  onDevSkipLogin: () => void;
  onQuickSelectChamber: (
    screenKey: ChamberScreenKey,
    operativeCallsign: string,
  ) => void;
}

export function AuthPanel({
  callsign,
  onCallsignChange,
  onFocusModeChange,
  onKeystrokePulse,
  onAuthenticated,
  onDevSkipLogin,
  onQuickSelectChamber,
}: AuthPanelProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [cipher, setCipher] = useState('');
  const [showCipher, setShowCipher] = useState(false);
  const [persistSession, setPersistSession] = useState(true);

  const [errors, setErrors] = useState<{
    callsign?: string;
    email?: string;
    cipher?: string;
  }>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'recovery_sent'>(
    'idle',
  );

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setErrors({});
    if (status === 'recovery_sent') {
      setStatus('idle');
    }
    onKeystrokePulse();
  };

  const validate = (): boolean => {
    const nextErrors: { callsign?: string; email?: string; cipher?: string } =
      {};

    if (tab !== 'recover') {
      const trimmed = callsign.trim();
      if (!trimmed) {
        nextErrors.callsign = 'OPERATIVE CALLSIGN REQUIRED';
      } else if (trimmed.length < 3) {
        nextErrors.callsign = 'MINIMUM 03 CHARACTERS';
      }
    }

    if (tab === 'enlist' || tab === 'recover') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        nextErrors.email = 'VALID RELAY ADDRESS REQUIRED';
      }
    }

    if (tab !== 'recover') {
      if (!cipher) {
        nextErrors.cipher = 'ACCESS CIPHER REQUIRED';
      } else if (cipher.length < 6) {
        nextErrors.cipher = 'MINIMUM 06 CHARACTERS';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onKeystrokePulse();

    if (!validate()) {
      return;
    }

    setStatus('submitting');
    onFocusModeChange('authenticating');

    window.setTimeout(() => {
      if (tab === 'recover') {
        setStatus('recovery_sent');
        onFocusModeChange('idle');
      } else {
        setStatus('idle');
        onFocusModeChange('authenticated');
        onAuthenticated(callsign.trim().toUpperCase());
      }
      onKeystrokePulse();
    }, 900);
  };

  const devHandle = () => callsign.trim().toUpperCase() || 'DEV_OPR';

  return (
    <div className="relative z-10 w-full max-w-[425px] justify-self-center lg:justify-self-end">
      {/* Figure annotation header */}
      <div className="mb-2 flex items-end justify-between">
        <div className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          TERMINAL // GATEWAY-01
        </div>
        <div className="cq-mono-slashed text-right text-[length:var(--cq-text-micro)] leading-[1.35] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-muted)] uppercase">
          <div>FIG. 01</div>
          <div>OPERATOR</div>
        </div>
      </div>

      {/* Main Dossier Access Module */}
      <div className="relative border border-[var(--cq-border-mid)] bg-[var(--cq-bg-panel)] backdrop-blur-md">
        <div className="cq-halftone-strip h-2.5 w-full border-b border-[var(--cq-border-subtle)]" />

        <div className="p-6 sm:p-7">
          {tab !== 'recover' ? (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mb-6 grid grid-cols-2 border border-[var(--cq-border-subtle)] bg-[var(--cq-bg-void)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => switchTab('login')}
                className={`cq-mono-slashed cursor-pointer py-2 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] uppercase transition-all duration-200 ${
                  tab === 'login'
                    ? 'bg-[var(--cq-ink-pure)] font-medium text-[var(--cq-bg-void)]'
                    : 'text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
                }`}
              >
                01 // SIGN IN
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'enlist'}
                onClick={() => switchTab('enlist')}
                className={`cq-mono-slashed cursor-pointer py-2 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] uppercase transition-all duration-200 ${
                  tab === 'enlist'
                    ? 'bg-[var(--cq-ink-pure)] font-medium text-[var(--cq-bg-void)]'
                    : 'text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
                }`}
              >
                02 // ENLIST
              </button>
            </div>
          ) : (
            <div className="mb-6 flex items-center justify-between border-b border-[var(--cq-border-subtle)] pb-3">
              <span className="cq-mono-slashed text-[length:var(--cq-text-xs)] font-medium tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-pure)] uppercase">
                00 // CIPHER RECOVERY
              </span>
              <button
                type="button"
                onClick={() => switchTab('login')}
                className="cq-mono-slashed cursor-pointer text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase hover:text-[var(--cq-ink-pure)]"
              >
                ← RETURN
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            {tab !== 'recover' && (
              <TacticalInput
                indexTag="01"
                label="Operative Callsign"
                hint="PUBLIC IN RACE"
                placeholder="E.G. KESTREL_01"
                autoComplete="username"
                value={callsign}
                error={errors.callsign}
                onFocus={() => onFocusModeChange('handle')}
                onBlur={() => onFocusModeChange('idle')}
                onChange={(e) => {
                  onCallsignChange(e.target.value);
                  onKeystrokePulse();
                  if (errors.callsign) {
                    setErrors((prev) => ({ ...prev, callsign: undefined }));
                  }
                }}
              />
            )}

            {(tab === 'enlist' || tab === 'recover') && (
              <TacticalInput
                indexTag={tab === 'recover' ? '01' : '02'}
                label="Relay Channel"
                hint="ENCRYPTED DISPATCH"
                type="email"
                placeholder="OPERATIVE@DOMAIN.TLD"
                autoComplete="email"
                value={email}
                error={errors.email}
                onFocus={() => onFocusModeChange('handle')}
                onBlur={() => onFocusModeChange('idle')}
                onChange={(e) => {
                  setEmail(e.target.value);
                  onKeystrokePulse();
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
              />
            )}

            {tab !== 'recover' && (
              <TacticalInput
                indexTag={tab === 'enlist' ? '03' : '02'}
                label="Access Cipher"
                type={showCipher ? 'text' : 'password'}
                placeholder="••••••••••••"
                autoComplete={
                  tab === 'enlist' ? 'new-password' : 'current-password'
                }
                value={cipher}
                error={errors.cipher}
                onFocus={() => onFocusModeChange('cipher')}
                onBlur={() => onFocusModeChange('idle')}
                onChange={(e) => {
                  setCipher(e.target.value);
                  onKeystrokePulse();
                  if (errors.cipher) {
                    setErrors((prev) => ({ ...prev, cipher: undefined }));
                  }
                }}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowCipher((prev) => !prev)}
                    className="cq-mono-slashed cursor-pointer px-1.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
                    aria-label={
                      showCipher ? 'Hide access cipher' : 'Show access cipher'
                    }
                  >
                    {showCipher ? 'HIDE' : 'SHOW'}
                  </button>
                }
              />
            )}

            {tab !== 'recover' && (
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <label className="group inline-flex cursor-pointer items-center gap-2.5 select-none">
                  <input
                    type="checkbox"
                    checked={persistSession}
                    onChange={(e) => {
                      setPersistSession(e.target.checked);
                      onKeystrokePulse();
                    }}
                    className="peer sr-only"
                  />
                  <span className="flex h-3.5 w-3.5 items-center justify-center border border-[var(--cq-border-mid)] bg-[var(--cq-bg-void)] transition-colors peer-checked:border-[var(--cq-ink-pure)] peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-[var(--cq-ink-pure)]">
                    {persistSession && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--cq-ink-pure)]" />
                    )}
                  </span>
                  <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-mid)] uppercase group-hover:text-[var(--cq-ink-pure)]">
                    PERSIST CLEARANCE
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => switchTab('recover')}
                  className="cq-mono-slashed cursor-pointer text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase underline-offset-4 hover:text-[var(--cq-ink-pure)] hover:underline"
                >
                  LOST CIPHER?
                </button>
              </div>
            )}

            {status === 'recovery_sent' && tab === 'recover' && (
              <div
                role="status"
                className="cq-mono-slashed border border-[var(--cq-border-mid)] bg-[var(--cq-bg-void)] px-3.5 py-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-bright)] uppercase"
              >
                // RECOVERY PACKET DISPATCHED IF RELAY EXISTS.
              </div>
            )}

            <div className="mt-2">
              <TacticalButton
                type="submit"
                isLoading={status === 'submitting'}
                rightBadge={status === 'submitting' ? 'SYNC' : '→'}
              >
                {status === 'submitting'
                  ? 'HANDSHAKE IN PROGRESS'
                  : tab === 'login'
                    ? 'INITIATE RACE'
                    : tab === 'enlist'
                      ? 'ENLIST OPERATIVE'
                      : 'DISPATCH RECOVERY'}
              </TacticalButton>
            </div>
          </form>
        </div>
      </div>

      {/* Developer Skip Login & Chamber Quick-Jump Controls */}
      <div className="mt-2.5 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onDevSkipLogin}
          className="cq-mono-slashed flex w-full cursor-pointer items-center justify-between border border-dashed border-[var(--cq-border-mid)] bg-black/90 px-3 py-2 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-label)] text-[var(--cq-ink-mid)] uppercase transition-colors hover:border-white hover:bg-white/[0.06] hover:text-white"
        >
          <span>[DEV: SKIP LOGIN — GO TO HOME HUB]</span>
          <span>→</span>
        </button>

        <div className="grid grid-cols-5 gap-1">
          {GAUNTLET_CHAMBERS.map((ch) => (
            <button
              key={ch.level}
              type="button"
              title={`${ch.numberTag} — ${ch.name}`}
              onClick={() => onQuickSelectChamber(ch.screenKey, devHandle())}
              className="cq-mono-slashed flex cursor-pointer items-center justify-center border border-dashed border-[var(--cq-border-mid)] bg-black/90 px-1 py-1.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:border-[var(--cq-ink-pure)] hover:text-[var(--cq-ink-pure)]"
            >
              <span>
                {ch.numberTag}·{ch.name.replace(/^THE\s+/, '').slice(0, 3)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
