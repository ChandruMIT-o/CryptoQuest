export type ChamberScreenKey =
  | 'morse'
  | 'level1'
  | 'poem'
  | 'plot3d'
  | 'spectrogram'
  | 'genome'
  | 'reedsolomon'
  | 'lightcone'
  | 'julia'
  | 'ouroboros';

export interface GauntletChamberSpec {
  readonly level: number; // 1..10
  readonly numberTag: string; // '01'..'10'
  readonly screenKey: ChamberScreenKey;
  readonly name: string;
}

export const GAUNTLET_CHAMBERS: readonly GauntletChamberSpec[] = [
  { level: 1, numberTag: '01', screenKey: 'morse', name: 'THE CLICHE' },
  { level: 2, numberTag: '02', screenKey: 'level1', name: 'THE COLONY' },
  { level: 3, numberTag: '03', screenKey: 'poem', name: 'THE UNSPOKEN' },
  { level: 4, numberTag: '04', screenKey: 'plot3d', name: 'THE PRISM' },
  { level: 5, numberTag: '05', screenKey: 'spectrogram', name: 'THE DISSONANCE' },
  { level: 6, numberTag: '06', screenKey: 'genome', name: 'THE CODE' },
  { level: 7, numberTag: '07', screenKey: 'reedsolomon', name: 'THE PALIMPSEST' },
  { level: 8, numberTag: '08', screenKey: 'lightcone', name: 'THE AFTERGLOW' },
  { level: 9, numberTag: '09', screenKey: 'julia', name: 'THE APERTURE' },
  { level: 10, numberTag: '10', screenKey: 'ouroboros', name: 'THE OUROBOROS' },
];
