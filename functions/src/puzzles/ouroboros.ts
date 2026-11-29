import {type PuzzleHandler, type VerifyResult} from "./types.js";

const OUROBOROS_FINAL_ANSWER = "SOVEREIGN";

function isValidOuroborosAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "") === OUROBOROS_FINAL_ANSWER
  );
}

export interface GauntletStageSummary {
  readonly door: string;
  readonly title: string;
  readonly canonicalKey: string;
}

const GAUNTLET_NINE_KEYS: readonly GauntletStageSummary[] = [
  {door: "01", title: "THE CLICHE", canonicalKey: "PULSAR"},
  {door: "02", title: "THE COLONY", canonicalKey: "EQUILIBRIUM"},
  {door: "03", title: "THE UNSPOKEN", canonicalKey: "ABSENT"},
  {door: "04", title: "THE PRISM", canonicalKey: "PYRAMID"},
  {door: "05", title: "THE DISSONANCE", canonicalKey: "PHANTOM"},
  {door: "06", title: "THE CODE", canonicalKey: "MANTIS"},
  {door: "07", title: "THE PALIMPSEST", canonicalKey: "VAULT"},
  {door: "08", title: "THE AFTERGLOW", canonicalKey: "ZENITH"},
  {door: "09", title: "THE APERTURE", canonicalKey: "D8H4"},
];

export const ouroborosPuzzle: PuzzleHandler = {
  level: 10,
  getPublicData() {
    return {
      trophyUrl: "/trophy.png",
    };
  },
  verifyAnswer(payload: unknown): VerifyResult {
    const answer =
      typeof payload === "object" &&
      payload !== null &&
      "answer" in payload &&
      typeof (payload as {answer: unknown}).answer === "string"
        ? (payload as {answer: string}).answer
        : "";

    if (isValidOuroborosAnswer(answer)) {
      return {
        solved: true,
        passkey: OUROBOROS_FINAL_ANSWER,
        postSolveData: {
          nineKeys: GAUNTLET_NINE_KEYS,
          finalAnswer: OUROBOROS_FINAL_ANSWER,
        },
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CROWN KEY",
    };
  },
  getDevData() {
    return {
      passkey: OUROBOROS_FINAL_ANSWER,
      nineKeys: GAUNTLET_NINE_KEYS,
      finalAnswer: OUROBOROS_FINAL_ANSWER,
    };
  },
};
