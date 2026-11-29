/**
 * Level 06 — The Lipogram Poem ('ABSENT').
 *
 * Every stanza is a strict 25-of-26 pangrammatic lipogram: it contains 25 distinct
 * letters of the English alphabet (A-Z) and omits EXACTLY ONE character.
 * Stringing the 6 omitted characters together in stanza order spells 'ABSENT',
 * while the poem's abstract imagery subtly instructs the reader to perform this exact audit.
 */

export interface PoemStanza {
  readonly index: number; // 1..6
  readonly numeral: string;
  readonly omittedLetter: string;
  readonly lines: readonly [string, string, string, string];
}

export const POEM_ANSWER = 'ABSENT';

export function isValidPoemAnswer(input: string): boolean {
  return input.trim().toUpperCase().replace(/[^A-Z]/g, '') === POEM_ANSWER;
}

export const POEM_STANZAS: readonly PoemStanza[] = [
  {
    index: 1,
    numeral: 'I',
    omittedLetter: 'A',
    lines: [
      'Twenty-five voices hum within our ciphered choir,',
      "yet one lone glyph sits exiled from this verse's grid;",
      "plumb every liquid lexicon—from zephyr's drift to onyx fire—",
      'jotting down whichever mute ghost keeps itself well hid.',
    ],
  },
  {
    index: 2,
    numeral: 'II',
    omittedLetter: 'B',
    lines: [
      "Survey each stanza's woven script, its grand canopy of signs,",
      'where twenty-five sharp witnesses converge in solemn pact;',
      'unmask the solitary phantom missing from these lines,',
      'whose quiet, jagged zero leaves our velvet flux intact.',
    ],
  },
  {
    index: 3,
    numeral: 'III',
    omittedLetter: 'S',
    lines: [
      'No tongue may utter what our veiled vault dared to ban;',
      'weigh every token, plumb each tranquil, frozen matrix deep,',
      'and mark the lone evicted glyph excluded from the plan,',
      'which jackal-quick oblivion had kept in velvet keep.',
    ],
  },
  {
    index: 4,
    numeral: 'IV',
    omittedLetter: 'E',
    lines: [
      'A fourth void waits within this cryptic labyrinth of ink,',
      'discarding what crowns syntax, though bright quartz and onyx glow;',
      'pick out this truant ghost—from hazy fjord to bluff and brink—',
      'joining six hollow shadows in strict, watchful row by row.',
    ],
  },
  {
    index: 5,
    numeral: 'V',
    omittedLetter: 'N',
    lines: [
      "Gather each mute ghost left outside our fifth cold cipher's door;",
      'survey all carved glyphs—through liquid haze, dark quartz, or jagged flux—',
      'keep every subtle chasm fixed across the shadowed floor,',
      "while braided, hollow vestiges expose the riddle's crux.",
    ],
  },
  {
    index: 6,
    numeral: 'VI',
    omittedLetter: 'T',
    lines: [
      'Six chambers close in hush; assemble now each banished sign,',
      "across our lexicon's deep gulf and crooked, hazy maze;",
      'join quick forged glyphs in order, link by link, along one line,',
      'and unlock all sealed doors where vanished shadows darkly blaze.',
    ],
  },
];

export const ALPHABET_CHARS: readonly string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Exports the 6 paragraphs separated by blank lines for external script analysis */
export function getPlainPoemText(): string {
  return POEM_STANZAS.map((s) => s.lines.join('\n')).join('\n\n');
}

export function getStanzaLetterSet(stanza: PoemStanza): Set<string> {
  const joined = stanza.lines.join(' ').toUpperCase().replace(/[^A-Z]/g, '');
  return new Set(joined.split(''));
}
