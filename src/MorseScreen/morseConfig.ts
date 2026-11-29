export type MorseSymbol = '.' | '-';

export type MorseModality =
  | 'page_blink'
  | 'cursor_morph'
  | 'audio_beep'
  | 'doc_title'
  | 'ball_bounce'
  | 'url_hash';

export interface MorseChannelSpec {
  readonly slot: number;
  readonly letter: string;
  readonly code: readonly MorseSymbol[];
  readonly modality: MorseModality;
  readonly modalityLabel: string;
}

export interface TimelinePulseEvent {
  readonly slotIndex: number;
  readonly symbolIndex: number;
  readonly symbol: MorseSymbol;
  readonly modality: MorseModality;
  readonly startMs: number;
  readonly endMs: number;
}

export interface CompiledTimeline {
  readonly events: readonly TimelinePulseEvent[];
  readonly slotRanges: ReadonlyArray<{ startMs: number; endMs: number }>;
  readonly totalDurationMs: number;
}

export const CURSOR_DATA_URIS = {
  idle: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Cpath d='M14 5v18M5 14h18' stroke='%23000000' stroke-width='3.2'/%3E%3Cpath d='M14 5v18M5 14h18' stroke='%23FFFFFF' stroke-width='1.4'/%3E%3C/svg%3E") 14 14, crosshair`,
  dot: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='11' fill='none' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Ccircle cx='16' cy='16' r='9' fill='%23FFFFFF' stroke='%23000000' stroke-width='3'/%3E%3Ccircle cx='16' cy='16' r='2.5' fill='%23000000'/%3E%3C/svg%3E") 16 16, crosshair`,
  dash: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='28' viewBox='0 0 44 28'%3E%3Crect x='2' y='6' width='40' height='16' rx='3' fill='none' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='4' y='8' width='36' height='12' rx='2' fill='%23FFFFFF' stroke='%23000000' stroke-width='3'/%3E%3Crect x='12' y='13' width='20' height='2' fill='%23000000'/%3E%3C/svg%3E") 22 14, crosshair`,
} as const;
