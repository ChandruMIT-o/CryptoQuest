import {colonyPuzzle} from "./colony.js";
import {genomePuzzle} from "./genome.js";
import {juliaPuzzle} from "./julia.js";
import {lightConePuzzle} from "./lightCone.js";
import {morsePuzzle} from "./morse.js";
import {ouroborosPuzzle} from "./ouroboros.js";
import {poemPuzzle} from "./poem.js";
import {prismPuzzle} from "./prism.js";
import {reedSolomonPuzzle} from "./reedSolomon.js";
import {spectrogramPuzzle} from "./spectrogram.js";
import {type PuzzleHandler} from "./types.js";

export type {PuzzleHandler, VerifyResult} from "./types.js";

const HANDLERS: Record<number, PuzzleHandler> = {
  1: morsePuzzle,
  2: colonyPuzzle,
  3: poemPuzzle,
  4: prismPuzzle,
  5: spectrogramPuzzle,
  6: genomePuzzle,
  7: reedSolomonPuzzle,
  8: lightConePuzzle,
  9: juliaPuzzle,
  10: ouroborosPuzzle,
};

export function getPuzzleHandler(level: number): PuzzleHandler | null {
  if (!Number.isInteger(level) || level < 1 || level > 10) {
    return null;
  }
  return HANDLERS[level] ?? null;
}

export const CHAMBER_META_BY_LEVEL: Record<
  number,
  {numberTag: string; name: string}
> = {
  1: {numberTag: "01", name: "THE CLICHE"},
  2: {numberTag: "02", name: "THE COLONY"},
  3: {numberTag: "03", name: "THE UNSPOKEN"},
  4: {numberTag: "04", name: "THE PRISM"},
  5: {numberTag: "05", name: "THE DISSONANCE"},
  6: {numberTag: "06", name: "THE CODE"},
  7: {numberTag: "07", name: "THE PALIMPSEST"},
  8: {numberTag: "08", name: "THE AFTERGLOW"},
  9: {numberTag: "09", name: "THE APERTURE"},
  10: {numberTag: "10", name: "THE OUROBOROS"},
};
