import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminScreen } from './AdminScreen';
import {
  fetchOperativeProfile,
  signOutOperative,
  type OperativeProfile,
} from './firebase/api';
import { auth } from './firebase/config';
import { GenomeScreen } from './GenomeScreen';
import { HomeScreen } from './HomeScreen';
import { JuliaGrilleScreen } from './JuliaGrilleScreen';
import { Level1Screen } from './Level1Screen';
import { LightConeScreen } from './LightConeScreen';
import { LoginScreen } from './LoginScreen';
import { MorseScreen } from './MorseScreen';
import { OuroborosScreen } from './OuroborosScreen';
import { Plot3DScreen } from './Plot3DScreen';
import { PoemScreen } from './PoemScreen';
import { ReedSolomonScreen } from './ReedSolomonScreen';
import { HalftoneTransition, type ChamberScreenKey } from './shared';
import { SpectrogramScreen } from './SpectrogramScreen';

type ActiveScreen = 'login' | 'home' | 'admin' | ChamberScreenKey;

const CHAMBER_META: Record<
  ActiveScreen,
  { number: string; name: string }
> = {
  login: { number: '001', name: 'CRYPTOQUEST' },
  home: { number: '001', name: 'COMMAND HUB' },
  admin: { number: 'ADM', name: 'ADMIN CONSOLE' },
  morse: { number: '01', name: 'THE CLICHE' },
  level1: { number: '02', name: 'THE COLONY' },
  poem: { number: '03', name: 'THE UNSPOKEN' },
  plot3d: { number: '04', name: 'THE PRISM' },
  spectrogram: { number: '05', name: 'THE DISSONANCE' },
  genome: { number: '06', name: 'THE CODE' },
  reedsolomon: { number: '07', name: 'THE PALIMPSEST' },
  lightcone: { number: '08', name: 'THE AFTERGLOW' },
  julia: { number: '09', name: 'THE APERTURE' },
  ouroboros: { number: '10', name: 'THE OUROBOROS' },
};

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<OperativeProfile | null>(null);
  const [screen, setScreen] = useState<ActiveScreen>('login');

  const hydrateProfile = useCallback(async () => {
    try {
      const prof = await fetchOperativeProfile();
      setProfile(prof);
      setScreen((prev) => (prev === 'login' ? 'home' : prev));
    } catch {
      await signOutOperative().catch(() => undefined);
      setProfile(null);
      setScreen('login');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setProfile(null);
        setScreen('login');
        setAuthReady(true);
        return;
      }
      await hydrateProfile();
      setAuthReady(true);
    });
    return () => unsub();
  }, [hydrateProfile]);

  const completedLevels = useMemo(
    () => new Set<number>(profile?.completedLevels ?? []),
    [profile],
  );

  const currentLevel = useMemo(() => {
    for (let lvl = 1; lvl <= 10; lvl += 1) {
      if (!completedLevels.has(lvl)) return lvl;
    }
    return 10;
  }, [completedLevels]);

  const isAdmin = profile?.role === 'admin';
  const operativeCallsign = profile?.displayName.toUpperCase() ?? '';

  const applyBackendProgress = useCallback(
    (levelSolved: number, nextCompleted?: number[], nextCurrent?: number) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const nextSet = new Set(nextCompleted ?? prev.completedLevels);
        nextSet.add(levelSolved);
        const sorted = Array.from(nextSet).sort((a, b) => a - b);
        const computedCurrent =
          nextCurrent ??
          (() => {
            for (let lvl = 1; lvl <= 10; lvl += 1) {
              if (!nextSet.has(lvl)) return lvl;
            }
            return 10;
          })();
        return {
          ...prev,
          completedLevels: sorted,
          currentLevel: computedCurrent,
        };
      });
    },
    [],
  );

  const [transitionId, setTransitionId] = useState(0);
  const [transitionMeta, setTransitionMeta] = useState<{
    number: string;
    name: string;
  }>(CHAMBER_META.morse);
  const pendingScreenRef = useRef<ActiveScreen | null>(null);

  const navigateWithTransition = useCallback((nextScreen: ActiveScreen) => {
    pendingScreenRef.current = nextScreen;
    setTransitionMeta(CHAMBER_META[nextScreen]);
    setTransitionId((id) => id + 1);
  }, []);

  const handleMidpointSwap = useCallback(() => {
    if (pendingScreenRef.current !== null) {
      setScreen(pendingScreenRef.current);
      pendingScreenRef.current = null;
    }
  }, []);

  const handleTransitionComplete = useCallback(() => {
    setTransitionId(0);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutOperative();
    setProfile(null);
    setScreen('login');
  }, []);

  if (!authReady) {
    return (
      <main className="flex min-h-dvh w-full items-center justify-center bg-[var(--cq-bg-void)]">
        <div className="cq-mono-slashed text-xs tracking-[0.2em] text-[var(--cq-ink-muted)] uppercase">
          SYNCHRONIZING CLEARANCE...
        </div>
      </main>
    );
  }

  const renderActiveScreen = () => {
    if (!profile) {
      return <LoginScreen onAuthenticate={hydrateProfile} />;
    }

    if (screen === 'admin' && isAdmin) {
      return (
        <AdminScreen
          callsign={operativeCallsign}
          onBackToHub={() => navigateWithTransition('home')}
          onSignOut={handleSignOut}
        />
      );
    }

    if (screen === 'morse') {
      return (
        <MorseScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(1, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('level1')}
        />
      );
    }

    if (screen === 'level1') {
      return (
        <Level1Screen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(2, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('poem')}
        />
      );
    }

    if (screen === 'poem') {
      return (
        <PoemScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(3, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('plot3d')}
        />
      );
    }

    if (screen === 'plot3d') {
      return (
        <Plot3DScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(4, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('spectrogram')}
        />
      );
    }

    if (screen === 'spectrogram') {
      return (
        <SpectrogramScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(5, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('genome')}
        />
      );
    }

    if (screen === 'genome') {
      return (
        <GenomeScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(6, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('reedsolomon')}
        />
      );
    }

    if (screen === 'reedsolomon') {
      return (
        <ReedSolomonScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(7, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('lightcone')}
        />
      );
    }

    if (screen === 'lightcone') {
      return (
        <LightConeScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(8, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('julia')}
        />
      );
    }

    if (screen === 'julia') {
      return (
        <JuliaGrilleScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(9, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('ouroboros')}
        />
      );
    }

    if (screen === 'ouroboros') {
      return (
        <OuroborosScreen
          callsign={operativeCallsign}
          isAdmin={isAdmin}
          onSolve={(c, cur) => applyBackendProgress(10, c, cur)}
          onExitToLogin={() => navigateWithTransition('home')}
        />
      );
    }

    return (
      <HomeScreen
        uid={profile.uid}
        callsign={operativeCallsign}
        isAdmin={isAdmin}
        completedLevels={completedLevels}
        currentLevel={currentLevel}
        startedAtMs={profile.startedAtMs}
        completedAtMs={profile.completedAtMs}
        onSignOut={handleSignOut}
        onOpenAdmin={
          isAdmin ? () => navigateWithTransition('admin') : undefined
        }
        onSelectChamber={(screenKey) => navigateWithTransition(screenKey)}
      />
    );
  };

  return (
    <>
      {renderActiveScreen()}
      <HalftoneTransition
        transitionId={transitionId}
        targetNumber={transitionMeta.number}
        targetName={transitionMeta.name}
        onMidpointSwap={handleMidpointSwap}
        onComplete={handleTransitionComplete}
      />
    </>
  );
}

export default App;
