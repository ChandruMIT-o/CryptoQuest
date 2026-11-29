/**
 * Multi-Modal Morse Code configuration & timeline compiler for Level 01 (The Cliche).
 *
 * Target word: 'PULSAR' (6 channels, 1 letter per browser modality):
 * 01: P (.--.)  -> Page Luminance Blink
 * 02: U (..-)   -> Cursor SVG Morph
 * 03: L (.-..)  -> CW 740Hz Audio Beep
 * 04: S (...)   -> document.title Ticker
 * 05: A (.-)    -> Bouncing Halftone Sphere (low hop = '.', high arc = '-')
 * 06: R (.-.)   -> URL Hash Pulse
 */

export type MorseSymbol = '.' | '-';

export type MorseModality =
  | 'page_blink'
  | 'cursor_morph'
  | 'audio_beep'
  | 'doc_title'
  | 'ball_bounce'
  | 'url_hash';

export interface MorseChannelSpec {
  readonly slot: number; // 1..6
  readonly letter: string;
  readonly code: readonly MorseSymbol[];
  readonly modality: MorseModality;
  readonly modalityLabel: string;
}

export const MORSE_ANSWER = 'PULSAR';

export function isValidMorseAnswer(input: string): boolean {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') === MORSE_ANSWER;
}

export const MORSE_CHANNELS: readonly MorseChannelSpec[] = [
  {
    slot: 1,
    letter: 'P',
    code: ['.', '-', '-', '.'],
    modality: 'page_blink',
    modalityLabel: 'PAGE LUMINANCE',
  },
  {
    slot: 2,
    letter: 'U',
    code: ['.', '.', '-'],
    modality: 'cursor_morph',
    modalityLabel: 'CURSOR STATE',
  },
  {
    slot: 3,
    letter: 'L',
    code: ['.', '-', '.', '.'],
    modality: 'audio_beep',
    modalityLabel: 'CW 740HZ TONE',
  },
  {
    slot: 4,
    letter: 'S',
    code: ['.', '.', '.'],
    modality: 'doc_title',
    modalityLabel: 'DOCUMENT.TITLE',
  },
  {
    slot: 5,
    letter: 'A',
    code: ['.', '-'],
    modality: 'ball_bounce',
    modalityLabel: 'BALL PARABOLA',
  },
  {
    slot: 6,
    letter: 'R',
    code: ['.', '-', '.'],
    modality: 'url_hash',
    modalityLabel: 'URL ADDRESS',
  },
];

export interface TimelinePulseEvent {
  readonly slotIndex: number; // 0..5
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

const DIT_MS = 220;
const DAH_MS = 640;
const INTRA_GAP_MS = 220;
const INTER_SLOT_GAP_MS = 780;
const LOOP_TAIL_GAP_MS = 650;

/**
 * Compiles all 6 channels sequentially into a deterministic single-pass millisecond timeline.
 */
export function compileMorseTimeline(
  soloSlotIndex: number | null = null,
): CompiledTimeline {
  const events: TimelinePulseEvent[] = [];
  const slotRanges: Array<{ startMs: number; endMs: number }> =
    MORSE_CHANNELS.map(() => ({
      startMs: 0,
      endMs: 0,
    }));

  let cursorMs = 260;

  const indices =
    soloSlotIndex !== null
      ? [soloSlotIndex]
      : MORSE_CHANNELS.map((_, idx) => idx);

  for (let i = 0; i < indices.length; i++) {
    const slotIdx = indices[i];
    const ch = MORSE_CHANNELS[slotIdx];
    const slotStart = cursorMs;

    for (let s = 0; s < ch.code.length; s++) {
      const sym = ch.code[s];
      const baseDur = sym === '.' ? DIT_MS : DAH_MS;
      // Crisp ballistic hang-time so low hop ('.') vs high gravity arc ('-') feels unmistakably physical
      const dur =
        ch.modality === 'ball_bounce' ? (sym === '.' ? 430 : 940) : baseDur;

      events.push({
        slotIndex: slotIdx,
        symbolIndex: s,
        symbol: sym,
        modality: ch.modality,
        startMs: cursorMs,
        endMs: cursorMs + dur,
      });

      cursorMs += dur;
      if (s < ch.code.length - 1) {
        cursorMs += ch.modality === 'ball_bounce' ? 270 : INTRA_GAP_MS;
      }
    }

    slotRanges[slotIdx] = { startMs: slotStart, endMs: cursorMs };
    cursorMs += i < indices.length - 1 ? INTER_SLOT_GAP_MS : LOOP_TAIL_GAP_MS;
  }

  return {
    events,
    slotRanges,
    totalDurationMs: cursorMs,
  };
}

/**
 * High-contrast dual-halo SVG cursors for Channel 02 (Cursor State Morph).
 * Designed with both white and black concentric borders so they stay 100% visible
 * whether hovering over pure #000000 void OR over pure #FFFFFF buttons/inputs!
 */
export const CURSOR_DATA_URIS = {
  idle: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Cpath d='M14 5v18M5 14h18' stroke='%23000000' stroke-width='3.2'/%3E%3Cpath d='M14 5v18M5 14h18' stroke='%23FFFFFF' stroke-width='1.4'/%3E%3C/svg%3E") 14 14, crosshair`,
  dot: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='11' fill='none' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Ccircle cx='16' cy='16' r='9' fill='%23FFFFFF' stroke='%23000000' stroke-width='3'/%3E%3Ccircle cx='16' cy='16' r='2.5' fill='%23000000'/%3E%3C/svg%3E") 16 16, crosshair`,
  dash: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='28' viewBox='0 0 44 28'%3E%3Crect x='2' y='6' width='40' height='16' rx='3' fill='none' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='4' y='8' width='36' height='12' rx='2' fill='%23FFFFFF' stroke='%23000000' stroke-width='3'/%3E%3Crect x='12' y='13' width='20' height='2' fill='%23000000'/%3E%3C/svg%3E") 22 14, crosshair`,
} as const;
