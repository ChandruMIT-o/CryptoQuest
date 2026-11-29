import {type PuzzleHandler, type VerifyResult} from "./types.js";

export type MorseSymbol = "." | "-";

export type MorseModality =
  | "page_blink"
  | "cursor_morph"
  | "audio_beep"
  | "doc_title"
  | "ball_bounce"
  | "url_hash";

export interface MorseChannelSpec {
  readonly slot: number;
  readonly letter: string;
  readonly code: readonly MorseSymbol[];
  readonly modality: MorseModality;
  readonly modalityLabel: string;
}

const MORSE_ANSWER = "PULSAR";

const MORSE_CHANNELS: readonly MorseChannelSpec[] = [
  {
    slot: 1,
    letter: "P",
    code: [".", "-", "-", "."],
    modality: "page_blink",
    modalityLabel: "PAGE LUMINANCE",
  },
  {
    slot: 2,
    letter: "U",
    code: [".", ".", "-"],
    modality: "cursor_morph",
    modalityLabel: "CURSOR STATE",
  },
  {
    slot: 3,
    letter: "L",
    code: [".", "-", ".", "."],
    modality: "audio_beep",
    modalityLabel: "CW 740HZ TONE",
  },
  {
    slot: 4,
    letter: "S",
    code: [".", ".", "."],
    modality: "doc_title",
    modalityLabel: "DOCUMENT.TITLE",
  },
  {
    slot: 5,
    letter: "A",
    code: [".", "-"],
    modality: "ball_bounce",
    modalityLabel: "BALL PARABOLA",
  },
  {
    slot: 6,
    letter: "R",
    code: [".", "-", "."],
    modality: "url_hash",
    modalityLabel: "URL ADDRESS",
  },
];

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
  readonly slotRanges: ReadonlyArray<{startMs: number; endMs: number}>;
  readonly totalDurationMs: number;
  readonly channelsMeta: ReadonlyArray<{
    slot: number;
    modality: MorseModality;
    modalityLabel: string;
  }>;
}

const DIT_MS = 220;
const DAH_MS = 640;
const INTRA_GAP_MS = 220;
const INTER_SLOT_GAP_MS = 780;
const LOOP_TAIL_GAP_MS = 650;

function compileMorseTimeline(): CompiledTimeline {
  const events: TimelinePulseEvent[] = [];
  const slotRanges: Array<{startMs: number; endMs: number}> =
    MORSE_CHANNELS.map(() => ({startMs: 0, endMs: 0}));

  let cursorMs = 260;

  for (let slotIdx = 0; slotIdx < MORSE_CHANNELS.length; slotIdx++) {
    const ch = MORSE_CHANNELS[slotIdx];
    const slotStart = cursorMs;

    for (let s = 0; s < ch.code.length; s++) {
      const sym = ch.code[s];
      const baseDur = sym === "." ? DIT_MS : DAH_MS;
      const dur =
        ch.modality === "ball_bounce" ? (sym === "." ? 430 : 940) : baseDur;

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
        cursorMs += ch.modality === "ball_bounce" ? 270 : INTRA_GAP_MS;
      }
    }

    slotRanges[slotIdx] = {startMs: slotStart, endMs: cursorMs};
    cursorMs +=
      slotIdx < MORSE_CHANNELS.length - 1 ? INTER_SLOT_GAP_MS : LOOP_TAIL_GAP_MS;
  }

  return {
    events,
    slotRanges,
    totalDurationMs: cursorMs,
    channelsMeta: MORSE_CHANNELS.map((ch) => ({
      slot: ch.slot,
      modality: ch.modality,
      modalityLabel: ch.modalityLabel,
    })),
  };
}

const CACHED_TIMELINE = compileMorseTimeline();

function isValidMorseAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "") === MORSE_ANSWER
  );
}

export const morsePuzzle: PuzzleHandler = {
  level: 1,
  getPublicData(): CompiledTimeline {
    return CACHED_TIMELINE;
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const answer =
      typeof payload === "object" &&
      payload !== null &&
      "answer" in payload &&
      typeof (payload as {answer: unknown}).answer === "string"
        ? (payload as {answer: string}).answer
        : "";

    if (isValidMorseAnswer(answer)) {
      return {
        solved: true,
        passkey: MORSE_ANSWER,
        postSolveData: {channels: MORSE_CHANNELS},
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CIPHER",
    };
  },
  getDevData() {
    return {
      passkey: MORSE_ANSWER,
      channels: MORSE_CHANNELS,
    };
  },
};
