/**
 * Central TypeScript design tokens mirroring `src/shared/styles/tokens.css`.
 * Pure black (#000000) & pure white (#FFFFFF) monochrome halftone system.
 */

export const THEME_TOKENS = {
  colors: {
    bgVoid: '#000000',
    bgStage: '#000000',
    bgPanel: 'rgba(5, 5, 5, 0.92)',
    bgPanelElevated: '#0A0A0A',
    inkPure: '#FFFFFF',
    inkBright: '#E5E5E5',
    inkMid: '#999999',
    inkMuted: '#666666',
    inkFaint: '#333333',
    inkGhost: '#141414',
    signalAlert: '#FFFFFF',
  },
  rgb: {
    inkPure: [255, 255, 255] as const,
    inkMid: [153, 153, 153] as const,
    inkFaint: [51, 51, 51] as const,
    bgStage: [0, 0, 0] as const,
  },
  halftone: {
    gridStep: 9,
    maxDotRadiusRatio: 0.47,
    minVisibleLuminance: 0.045,
    cursorInfluenceRadius: 155,
    rippleSpeed: 290,
    rippleDecay: 1.65,
  },
  fonts: {
    sans: "'Inter', system-ui, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, monospace",
  },
} as const;

export type ThemeTokens = typeof THEME_TOKENS;
