/**
 * Level 10 — The Ouroboros Trophy configuration & pure-JS SHA-256 helper.
 */

export const OUROBOROS_FINAL_ANSWER = 'SOVEREIGN';

export function isValidOuroborosAnswer(input: string): boolean {
  return (
    input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') ===
    OUROBOROS_FINAL_ANSWER
  );
}

export interface GauntletStageSummary {
  readonly door: string;
  readonly title: string;
  readonly canonicalKey: string;
}

export const GAUNTLET_NINE_KEYS: readonly GauntletStageSummary[] = [
  { door: '01', title: 'THE CLICHE', canonicalKey: 'PULSAR' },
  { door: '02', title: 'THE COLONY', canonicalKey: 'EQUILIBRIUM' },
  { door: '03', title: 'THE UNSPOKEN', canonicalKey: 'ABSENT' },
  { door: '04', title: 'THE PRISM', canonicalKey: 'PYRAMID' },
  { door: '05', title: 'THE DISSONANCE', canonicalKey: 'PHANTOM' },
  { door: '06', title: 'THE CODE', canonicalKey: 'MANTIS' },
  { door: '07', title: 'THE PALIMPSEST', canonicalKey: 'VAULT' },
  { door: '08', title: 'THE AFTERGLOW', canonicalKey: 'ZENITH' },
  { door: '09', title: 'THE APERTURE', canonicalKey: 'D8H4' },
];

/** Pure-JS SHA-256 (works identically on localhost and LAN HTTP origins without SubtleCrypto) */
export function sha256HexUpper(ascii: string): string {
  const rightRotate = (v: number, amt: number) =>
    (v >>> amt) | (v << (32 - amt));
  const maxWord = Math.pow(2, 32);
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  let hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  let padded = ascii + '\x80';
  while (padded.length % 64 !== 56) padded += '\x00';

  for (let i = 0; i < padded.length; i++) {
    const code = padded.charCodeAt(i);
    words[i >> 2] = (words[i >> 2] ?? 0) | (code << (((3 - i) % 4) * 8));
  }
  words.push((asciiBitLength / maxWord) | 0);
  words.push(asciiBitLength | 0);

  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16);
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        w[i] =
          (w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
          0;
      }

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        (hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          w[i]) |
        0;
      const temp2 =
        ((rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))) |
        0;

      hash = [(temp1 + temp2) | 0, ...hash.slice(0, 7)];
      hash[4] = (hash[4] + temp1) | 0;
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  let out = '';
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      out += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return out.toUpperCase();
}

export function deriveVaultKeyFromNine(inputs: readonly string[]): string | null {
  if (inputs.length !== 9) return null;
  const cleaned = inputs.map((v) =>
    v.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
  );
  if (cleaned.some((c) => c.length === 0)) return null;
  return sha256HexUpper(cleaned.join('|')).slice(0, 16);
}
