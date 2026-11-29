import { useCallback, useState } from 'react';
import { formatOperativeHandle } from '../firebase/nameUtils';
import { HalftoneCanvas, type HalftoneFocusMode } from '../shared';
import { AuthPanel } from './components/AuthPanel';
import { DossierFooter } from './components/DossierFooter';
import { DossierHeader } from './components/DossierHeader';

export interface LoginScreenProps {
  onAuthenticate: () => Promise<void> | void;
}

/**
 * CryptoQuest Pre-Login Gateway (First Screen).
 * Displays the interactive chiaroscuro halftone monolith and the First/Last Name + Password Auth Terminal.
 */
export function LoginScreen({ onAuthenticate }: LoginScreenProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [focusMode, setFocusMode] = useState<HalftoneFocusMode>('idle');
  const [pulseCount, setPulseCount] = useState(0);

  const triggerPulse = useCallback(() => {
    setPulseCount((prev) => prev + 1);
  }, []);

  const seedText = formatOperativeHandle(firstName, lastName);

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
        <DossierHeader seedText={seedText} focusMode={focusMode} />

        {/* Center Gateway: Open Sculpture Stage on Left + Access Terminal on Right */}
        <div className="relative z-10 mx-auto my-5 grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 lg:my-3 lg:grid-cols-[1fr_minmax(360px,425px)]">
          <div aria-hidden="true" className="hidden lg:block" />

          <AuthPanel
            firstName={firstName}
            lastName={lastName}
            onFirstNameChange={setFirstName}
            onLastNameChange={setLastName}
            onFocusModeChange={setFocusMode}
            onKeystrokePulse={triggerPulse}
            onAuthenticated={onAuthenticate}
          />
        </div>

        {/* Bottom Editorial & Dot-Matrix Signature */}
        <DossierFooter />
      </section>
    </main>
  );
}
