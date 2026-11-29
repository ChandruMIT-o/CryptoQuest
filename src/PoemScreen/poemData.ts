export interface PoemStanza {
  readonly index: number;
  readonly numeral: string;
  readonly lines: readonly [string, string, string, string];
}

export const ALPHABET_CHARS: readonly string[] =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function getPlainPoemText(stanzas: readonly PoemStanza[]): string {
  return stanzas.map((s) => s.lines.join('\n')).join('\n\n');
}

export function getStanzaLetterSet(stanza: PoemStanza): Set<string> {
  const joined = stanza.lines.join(' ').toUpperCase().replace(/[^A-Z]/g, '');
  return new Set(joined.split(''));
}
