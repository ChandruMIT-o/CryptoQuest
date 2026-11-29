import {type PuzzleHandler, type VerifyResult} from "./types.js";

interface PoemStanzaInternal {
  readonly index: number;
  readonly numeral: string;
  readonly omittedLetter: string;
  readonly lines: readonly [string, string, string, string];
}

const POEM_ANSWER = "ABSENT";

const POEM_STANZAS: readonly PoemStanzaInternal[] = [
  {
    index: 1,
    numeral: "I",
    omittedLetter: "A",
    lines: [
      "Twenty-five voices hum within our ciphered choir,",
      "yet one lone glyph sits exiled from this verse's grid;",
      "plumb every liquid lexicon—from zephyr's drift to onyx fire—",
      "jotting down whichever mute ghost keeps itself well hid.",
    ],
  },
  {
    index: 2,
    numeral: "II",
    omittedLetter: "B",
    lines: [
      "Survey each stanza's woven script, its grand canopy of signs,",
      "where twenty-five sharp witnesses converge in solemn pact;",
      "unmask the solitary phantom missing from these lines,",
      "whose quiet, jagged zero leaves our velvet flux intact.",
    ],
  },
  {
    index: 3,
    numeral: "III",
    omittedLetter: "S",
    lines: [
      "No tongue may utter what our veiled vault dared to ban;",
      "weigh every token, plumb each tranquil, frozen matrix deep,",
      "and mark the lone evicted glyph excluded from the plan,",
      "which jackal-quick oblivion had kept in velvet keep.",
    ],
  },
  {
    index: 4,
    numeral: "IV",
    omittedLetter: "E",
    lines: [
      "A fourth void waits within this cryptic labyrinth of ink,",
      "discarding what crowns syntax, though bright quartz and onyx glow;",
      "pick out this truant ghost—from hazy fjord to bluff and brink—",
      "joining six hollow shadows in strict, watchful row by row.",
    ],
  },
  {
    index: 5,
    numeral: "V",
    omittedLetter: "N",
    lines: [
      "Gather each mute ghost left outside our fifth cold cipher's door;",
      "survey all carved glyphs—through liquid haze, dark quartz, or jagged flux—",
      "keep every subtle chasm fixed across the shadowed floor,",
      "while braided, hollow vestiges expose the riddle's crux.",
    ],
  },
  {
    index: 6,
    numeral: "VI",
    omittedLetter: "T",
    lines: [
      "Six chambers close in hush; assemble now each banished sign,",
      "across our lexicon's deep gulf and crooked, hazy maze;",
      "join quick forged glyphs in order, link by link, along one line,",
      "and unlock all sealed doors where vanished shadows darkly blaze.",
    ],
  },
];

function isValidPoemAnswer(input: string): boolean {
  return (
    input
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, "") === POEM_ANSWER
  );
}

const OMITTED_LETTERS = POEM_STANZAS.map((s) => s.omittedLetter);

export const poemPuzzle: PuzzleHandler = {
  level: 3,
  getPublicData() {
    return {
      stanzas: POEM_STANZAS.map((s) => ({
        index: s.index,
        numeral: s.numeral,
        lines: s.lines,
      })),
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

    if (isValidPoemAnswer(answer)) {
      return {
        solved: true,
        passkey: POEM_ANSWER,
        postSolveData: {
          omittedLetters: OMITTED_LETTERS,
        },
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID CIPHER",
    };
  },
  getDevData() {
    return {
      passkey: POEM_ANSWER,
      omittedLetters: OMITTED_LETTERS,
    };
  },
};
