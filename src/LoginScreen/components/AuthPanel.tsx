import { useState, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  checkOperativeLoginStatus,
  signInOperative,
  signUpOperative,
} from '../../firebase/api';
import { normalizeNamePart } from '../../firebase/nameUtils';
import {
  TacticalButton,
  TacticalInput,
  type HalftoneFocusMode,
} from '../../shared';

export type AuthTab = 'login' | 'signup';

export interface AuthPanelProps {
  firstName: string;
  lastName: string;
  onFirstNameChange: (value: string) => void;
  onLastNameChange: (value: string) => void;
  onFocusModeChange: (mode: HalftoneFocusMode) => void;
  onKeystrokePulse: () => void;
  onAuthenticated: () => Promise<void> | void;
}

export function AuthPanel({
  firstName,
  lastName,
  onFirstNameChange,
  onLastNameChange,
  onFocusModeChange,
  onKeystrokePulse,
  onAuthenticated,
}: AuthPanelProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    password?: string;
    form?: string;
  }>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'pending_signup'>(
    'idle',
  );

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setErrors({});
    setStatus('idle');
    onKeystrokePulse();
  };

  const validate = (): boolean => {
    const nextErrors: {
      firstName?: string;
      lastName?: string;
      password?: string;
    } = {};

    if (!normalizeNamePart(firstName)) {
      nextErrors.firstName = 'FIRST NAME REQUIRED';
    }
    if (!normalizeNamePart(lastName)) {
      nextErrors.lastName = 'LAST NAME REQUIRED';
    }
    if (!password) {
      nextErrors.password = 'PASSWORD REQUIRED';
    } else if (password.length < 6) {
      nextErrors.password = 'MINIMUM 06 CHARACTERS';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onKeystrokePulse();

    if (!validate()) {
      return;
    }

    setStatus('submitting');
    setErrors({});
    onFocusModeChange('authenticating');

    try {
      if (tab === 'signup') {
        await signUpOperative({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          password,
        });
        setPassword('');
        setStatus('pending_signup');
        onFocusModeChange('idle');
      } else {
        await signInOperative({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          password,
        });
        onFocusModeChange('authenticated');
        await onAuthenticated();
        setStatus('idle');
      }
      onKeystrokePulse();
    } catch (err) {
      onFocusModeChange('idle');
      setStatus('idle');

      if (err instanceof FirebaseError) {
        if (err.code === 'auth/user-disabled') {
          try {
            const check = await checkOperativeLoginStatus({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
            });
            if (check.status === 'rejected') {
              setErrors({
                form: 'ACCESS REJECTED BY ADMINISTRATOR.',
              });
              return;
            }
          } catch {
            // Fall through to pending message
          }
          setErrors({
            form: 'CLEARANCE PENDING ADMIN APPROVAL.',
          });
          return;
        }

        if (
          err.code === 'auth/invalid-credential' ||
          err.code === 'auth/user-not-found' ||
          err.code === 'auth/wrong-password'
        ) {
          try {
            const check = await checkOperativeLoginStatus({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
            });
            if (check.status === 'pending') {
              setErrors({
                form: 'CLEARANCE PENDING ADMIN APPROVAL.',
              });
              return;
            }
            if (check.status === 'rejected') {
              setErrors({
                form: 'ACCESS REJECTED BY ADMINISTRATOR.',
              });
              return;
            }
          } catch {
            // Ignore status lookup failure
          }
          setErrors({
            form: 'INVALID NAME OR PASSWORD.',
          });
          return;
        }

        if (err.code === 'functions/already-exists') {
          setErrors({
            form: 'OPERATIVE NAME ALREADY REGISTERED.',
          });
          return;
        }

        setErrors({
          form: err.message.toUpperCase(),
        });
        return;
      }

      setErrors({
        form:
          err instanceof Error
            ? err.message.toUpperCase()
            : 'AUTHENTICATION FAILED.',
      });
    }
  };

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
              aria-selected={tab === 'signup'}
              onClick={() => switchTab('signup')}
              className={`cq-mono-slashed cursor-pointer py-2 text-[length:var(--cq-text-xs)] tracking-[var(--cq-tracking-label)] uppercase transition-all duration-200 ${
                tab === 'signup'
                  ? 'bg-[var(--cq-ink-pure)] font-medium text-[var(--cq-bg-void)]'
                  : 'text-[var(--cq-ink-muted)] hover:text-[var(--cq-ink-pure)]'
              }`}
            >
              02 // SIGN UP
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            <TacticalInput
              indexTag="01"
              label="First Name"
              placeholder="FIRST NAME"
              autoComplete="given-name"
              value={firstName}
              error={errors.firstName}
              onFocus={() => onFocusModeChange('handle')}
              onBlur={() => onFocusModeChange('idle')}
              onChange={(e) => {
                onFirstNameChange(e.target.value);
                onKeystrokePulse();
                if (errors.firstName || errors.form) {
                  setErrors((prev) => ({
                    ...prev,
                    firstName: undefined,
                    form: undefined,
                  }));
                }
              }}
            />

            <TacticalInput
              indexTag="02"
              label="Last Name"
              placeholder="LAST NAME"
              autoComplete="family-name"
              value={lastName}
              error={errors.lastName}
              onFocus={() => onFocusModeChange('handle')}
              onBlur={() => onFocusModeChange('idle')}
              onChange={(e) => {
                onLastNameChange(e.target.value);
                onKeystrokePulse();
                if (errors.lastName || errors.form) {
                  setErrors((prev) => ({
                    ...prev,
                    lastName: undefined,
                    form: undefined,
                  }));
                }
              }}
            />

            <TacticalInput
              indexTag="03"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••••••"
              autoComplete={
                tab === 'signup' ? 'new-password' : 'current-password'
              }
              value={password}
              error={errors.password}
              onFocus={() => onFocusModeChange('cipher')}
              onBlur={() => onFocusModeChange('idle')}
              onChange={(e) => {
                setPassword(e.target.value);
                onKeystrokePulse();
                if (errors.password || errors.form) {
                  setErrors((prev) => ({
                    ...prev,
                    password: undefined,
                    form: undefined,
                  }));
                }
              }}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="cq-mono-slashed cursor-pointer px-1.5 py-1 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase transition-colors hover:text-[var(--cq-ink-pure)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'HIDE' : 'SHOW'}
                </button>
              }
            />

            {errors.form && (
              <div
                role="alert"
                className="cq-mono-slashed border border-white/60 bg-white/[0.08] px-3.5 py-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-white uppercase"
              >
                // {errors.form}
              </div>
            )}

            {status === 'pending_signup' && tab === 'signup' && (
              <div
                role="status"
                className="cq-mono-slashed border border-[var(--cq-border-mid)] bg-[var(--cq-bg-void)] px-3.5 py-2.5 text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-bright)] uppercase"
              >
                // REQUEST SUBMITTED — AWAITING ADMIN APPROVAL.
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
                    ? 'SIGN IN'
                    : 'REQUEST ACCESS'}
              </TacticalButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
