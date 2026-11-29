import { useCallback, useState } from 'react';
import {
  HalftoneCanvas,
  type ChamberScreenKey,
  type HalftoneFocusMode,
} from '../shared';
import { AuthPanel } from './components/AuthPanel';
import { DossierFooter } from './components/DossierFooter';
import { DossierHeader } from './components/DossierHeader';

export interface LoginScreenProps {
  initialCallsign?: string;
  onAuthenticate: (callsign: string) => void;
  onDevSkipLogin: (callsign: string) => void;
  onQuickSelectChamber: (
    screenKey: ChamberScreenKey,
    callsignOverride: string,
  ) => void;
}

/**
 * CryptoQuest Pre-Login Gateway (First Screen).
 * Displays the interactive chiaroscuro halftone monolith and the Operative Access Terminal,
 * plus a developer shortcut to skip login directly into the post-login Command Hub.
 */
export function LoginScreen({
  initialCallsign = '',
  onAuthenticate,
  onDevSkipLogin,
  onQuickSelectChamber,
}: LoginScreenProps) {
  const [draftCallsign, setDraftCallsign] = useState(initialCallsign);
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((prev) => prev + 1);
  }, []);

  const handleSkip = useCallback(() => {
    const fallbackHandle = draftCallsign.trim().toUpperCase() || 'DEV_OPR';
    onDevSkipLogin(fallbackHandle);
  }, [draftCallsign, onDevSkipLogin]);

  return (
    <main className="min-h-dvh w-full bg-[var(--cq-bg-void)]">
      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[var(--cq-bg-stage)] p-[var(--cq-dossier-pad)]">
        {/* Interactive Chiaroscuro Halftone Field */}
        <HalftoneCanvas
          focusMode={focusMode}
          pulseTrigger={pulseCount}
          className="absolute inset-0 h-full w-full"
        />

        {/* Top Surveillance Bar */}
        <DossierHeader
          callsign={draftCallsign}
          focusMode={focusMode}
          onDevSkipLogin={handleSkip}
        />

        {/* Center Gateway: Open Sculpture Stage on Left + Access Terminal on Right */}
        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 lg:my-3 lg:grid-cols-[1fr_minmax(360px,425px)]">
          <div aria-hidden="true" className="hidden lg:block" />

          <AuthPanel
            callsign={draftCallsign}
            onCallsignChange={setDraftCallsign}
            onFocusModeChange={setFocusMode}
            onKeystrokePulse={triggerPulse}
            onAuthenticated={(handle) => {
              triggerPulse();
              onAuthenticate(handle);
            }}
            onDevSkipLogin={handleSkip}
            onQuickSelectChamber={(screenKey, handle) =>
              onQuickSelectChamber(screenKey, handle)
            }
          />
        </div>

        {/* Bottom Editorial & Dot-Matrix Signature */}
        <DossierFooter />
      </section>
    </main>
  );
}
