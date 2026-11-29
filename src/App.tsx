import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

type ActiveScreen = 'login' | 'home' | ChamberScreenKey;

const SESSION_STORAGE_KEY = 'cq_gauntlet_session_v1';

interface StoredGauntletSession {
  isSignedIn: boolean;
  callsign: string;
  completedLevels: number[];
  elapsedSec: number;
}

function loadInitialSession(): StoredGauntletSession {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return {
        isSignedIn: false,
        callsign: '',
        completedLevels: [],
        elapsedSec: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredGauntletSession>;
    return {
      isSignedIn: Boolean(parsed.isSignedIn && parsed.callsign),
      callsign: typeof parsed.callsign === 'string' ? parsed.callsign : '',
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter(
            (n): n is number => typeof n === 'number' && n >= 1 && n <= 10,
          )
        : [],
      elapsedSec:
        typeof parsed.elapsedSec === 'number' && parsed.elapsedSec >= 0
          ? Math.floor(parsed.elapsedSec)
          : 0,
    };
  } catch {
    return {
      isSignedIn: false,
      callsign: '',
      completedLevels: [],
      elapsedSec: 0,
    };
  }
}

const CHAMBER_META: Record<
  ActiveScreen,
  { number: string; name: string }
> = {
  login: { number: '001', name: 'CRYPTOQUEST' },
  home: { number: '001', name: 'COMMAND HUB' },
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
  const [initialSession] = useState<StoredGauntletSession>(loadInitialSession);

  const [screen, setScreen] = useState<ActiveScreen>('login');
  const [isSignedIn, setIsSignedIn] = useState<boolean>(
    initialSession.isSignedIn,
  );
  const [operativeCallsign, setOperativeCallsign] = useState<string>(
    initialSession.callsign,
  );
  const [completedLevels, setCompletedLevels] = useState<Set<number>>(
    () => new Set(initialSession.completedLevels),
  );
  const [userElapsedSec, setUserElapsedSec] = useState<number>(
    initialSession.elapsedSec,
  );

  // Sync session state to localStorage
  useEffect(() => {
    try {
      const payload: StoredGauntletSession = {
        isSignedIn,
        callsign: operativeCallsign,
        completedLevels: Array.from(completedLevels).sort((a, b) => a - b),
        elapsedSec: userElapsedSec,
      };
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [isSignedIn, operativeCallsign, completedLevels, userElapsedSec]);

  // Live operative elapsed timer once signed in
  useEffect(() => {
    if (!isSignedIn) return;
    const timer = window.setInterval(() => {
      setUserElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSignedIn]);

  // First unsolved chamber 1..10 (or 10 once all 10 are conquered)
  const currentLevel = useMemo(() => {
    for (let lvl = 1; lvl <= 10; lvl += 1) {
      if (!completedLevels.has(lvl)) return lvl;
    }
    return 10;
  }, [completedLevels]);

  const markLevelSolved = useCallback((levelNumber: number) => {
    setCompletedLevels((prev) => {
      if (prev.has(levelNumber)) return prev;
      const next = new Set(prev);
      next.add(levelNumber);
      return next;
    });
  }, []);

  // 8-second slow cinematic halftone transition state
  const [transitionId, setTransitionId] = useState(0);
  const [transitionMeta, setTransitionMeta] = useState<{
    number: string;
    name: string;
  }>(CHAMBER_META.morse);
  const pendingScreenRef = useRef<ActiveScreen | null>(null);
  const pendingCallsignRef = useRef<string | undefined>(undefined);

  const navigateWithTransition = useCallback(
    (nextScreen: ActiveScreen, nextCallsign?: string) => {
      pendingScreenRef.current = nextScreen;
      pendingCallsignRef.current = nextCallsign;
      setTransitionMeta(CHAMBER_META[nextScreen]);
      setTransitionId((id) => id + 1);
    },
    [],
  );

  const handleMidpointSwap = useCallback(() => {
    if (pendingCallsignRef.current !== undefined) {
      setOperativeCallsign(pendingCallsignRef.current);
      pendingCallsignRef.current = undefined;
    }
    if (pendingScreenRef.current !== null) {
      setScreen(pendingScreenRef.current);
      pendingScreenRef.current = null;
    }
  }, []);

  const handleTransitionComplete = useCallback(() => {
    setTransitionId(0);
  }, []);

  const handleAuthenticate = useCallback((handle: string) => {
    setOperativeCallsign(handle);
    setIsSignedIn(true);
    setScreen('home');
  }, []);

  const handleDevSkipLogin = useCallback((handle: string) => {
    setOperativeCallsign(handle);
    setIsSignedIn(true);
    setScreen('home');
  }, []);

  const handleSignOut = useCallback(() => {
    setIsSignedIn(false);
    setScreen('login');
  }, []);

  const renderActiveScreen = () => {
    // 01 — The Cliche (Multi-Modal Morse Code)
    if (screen === 'morse') {
      return (
        <MorseScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(1)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('level1')}
        />
      );
    }

    // 02 — The Colony (Game of Life)
    if (screen === 'level1') {
      return (
        <Level1Screen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(2)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('poem')}
        />
      );
    }

    // 03 — The Unspoken (Poem)
    if (screen === 'poem') {
      return (
        <PoemScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(3)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('plot3d')}
        />
      );
    }

    // 04 — The Prism (3D Plot RGB)
    if (screen === 'plot3d') {
      return (
        <Plot3DScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(4)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('spectrogram')}
        />
      );
    }

    // 05 — The Dissonance (Audio Spectrogram Subtraction)
    if (screen === 'spectrogram') {
      return (
        <SpectrogramScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(5)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('genome')}
        />
      );
    }

    // 06 — The Code (Molecular Biology: Spliced Genome)
    if (screen === 'genome') {
      return (
        <GenomeScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(6)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('reedsolomon')}
        />
      );
    }

    // 07 — The Palimpsest (Reed-Solomon Steganography)
    if (screen === 'reedsolomon') {
      return (
        <ReedSolomonScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(7)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('lightcone')}
        />
      );
    }

    // 08 — The Afterglow (The Light-Cone Sky)
    if (screen === 'lightcone') {
      return (
        <LightConeScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(8)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('julia')}
        />
      );
    }

    // 09 — The Aperture (The Julia Grille)
    if (screen === 'julia') {
      return (
        <JuliaGrilleScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(9)}
          onExitToLogin={() => navigateWithTransition('home')}
          onProceedNext={() => navigateWithTransition('ouroboros')}
        />
      );
    }

    // 10 — The Ouroboros (Three-Way Polyglot Finale)
    if (screen === 'ouroboros') {
      return (
        <OuroborosScreen
          callsign={operativeCallsign}
          onSolve={() => markLevelSolved(10)}
          onExitToLogin={() => navigateWithTransition('home')}
        />
      );
    }

    // Post-Login Second Screen — Live Leaderboard (left) + Beaming Campaign Progress Hub (right)
    if (screen === 'home') {
      return (
        <HomeScreen
          callsign={operativeCallsign}
          completedLevels={completedLevels}
          currentLevel={currentLevel}
          userElapsedSec={userElapsedSec}
          onSignOut={handleSignOut}
          onSelectChamber={(screenKey) => navigateWithTransition(screenKey)}
        />
      );
    }

    // First Screen — Pre-Login Gateway
    return (
      <LoginScreen
        initialCallsign={operativeCallsign}
        onAuthenticate={handleAuthenticate}
        onDevSkipLogin={handleDevSkipLogin}
        onQuickSelectChamber={(screenKey, callsignOverride) => {
          setIsSignedIn(true);
          navigateWithTransition(screenKey, callsignOverride);
        }}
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
