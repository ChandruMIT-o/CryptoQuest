/**
 * Builds `public/trophy.png` — a true 3-way polyglot file (PNG + HTML + Encrypted ZIP)
 * for Level 10: The Ouroboros Trophy.
 *
 * 1. Valid 760x760 Monochrome Halftone PNG:
 *    Renders an architectural Ouroboros ring surrounding a chalice/monolith trophy,
 *    9 level emblems around its base, and the inscription:
 *    "ONE VESSEL, THREE FACES. THE KEY TO THE VAULT IS THE ROAD YOU WALKED."
 * 2. Self-contained Offline HTML 9-Key Machine:
 *    Works on `file://` (pure-JS SHA-256, zero network deps), featuring custom SVG
 *    mini-icons for Levels 01-09. Derives the 16-char Vault Key without storing any
 *    level answers or the final password in source!
 * 3. Spec-Exact Encrypted ZIP Archive (`crown.txt`):
 *    Central directory & local header offsets adjusted by exact prefix byte length,
 *    encrypted with PKWARE traditional stream cipher so Windows Explorer, macOS Finder
 *    Archive Utility, `unzip`, 7-Zip, and Python `zipfile` all unlock `crown.txt` natively.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CANONICAL_ANSWERS = [
  'PULSAR',      // 01: The Cliche (Multi-Modal Morse)
  'EQUILIBRIUM', // 02: The Colony (Game of Life)
  'ABSENT',      // 03: The Unspoken (Poem)
  'PYRAMID',     // 04: The Prism (3D RGB Plot)
  'PHANTOM',     // 05: The Dissonance (Spectrogram Subtraction)
  'MANTIS',      // 06: The Code (Spliced Genome)
  'VAULT',       // 07: The Palimpsest (Reed-Solomon QR)
  'ZENITH',      // 08: The Afterglow (Light-Cone Sky)
  'D8H4',        // 09: The Aperture (Julia Grille Checkmate)
];

const FINAL_CROWN_PASSWORD = 'SOVEREIGN';

const normalizedJoined = CANONICAL_ANSWERS.map((a) => a.trim().toUpperCase()).join('|');
const VAULT_KEY = crypto
  .createHash('sha256')
  .update(normalizedJoined, 'utf8')
  .digest('hex')
  .slice(0, 16)
  .toUpperCase();

// --- CRC32 Table (used by both PNG chunks and ZIP headers/ZipCrypto) ---
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32Byte(crc, byte) {
  return (CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)) >>> 0;
}

function computeCrc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crc32Byte(c, buf[i]);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// ============================================================================
// PART 1: PROCEDURAL MONOCHROME HALFTONE TROPHY PNG (760 x 760 RGB)
// ============================================================================
const FONT_5X7 = {
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11100, 0b10010, 0b10001, 0b10001, 0b10001, 0b10010, 0b11100],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b11011, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  '0': [0b01110, 0b10011, 0b10101, 0b10101, 0b10101, 0b11001, 0b01110],
  '1': [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  '2': [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
  '3': [0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110],
  '4': [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  '5': [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  '6': [0b01110, 0b10000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  '7': [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  '8': [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  '9': [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00001, 0b01110],
  ',': [0b00000, 0b00000, 0b00000, 0b00000, 0b00100, 0b00100, 0b01000],
  '.': [0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b01100, 0b01100],
  ':': [0b00000, 0b01100, 0b01100, 0b00000, 0b01100, 0b01100, 0b00000],
  '-': [0b00000, 0b00000, 0b00000, 0b11111, 0b00000, 0b00000, 0b00000],
  '/': [0b00001, 0b00010, 0b00100, 0b00100, 0b01000, 0b10000, 0b00000],
  ' ': [0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000],
};

function makePngChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(computeCrc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function buildHalftoneTrophyPng() {
  const W = 760;
  const H = 760;
  // Grayscale buffer [0..255] — Pure Black (0) Ground
  const gray = new Uint8Array(W * H).fill(0);

  const setPx = (x, y, val) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && ix < W && iy >= 0 && iy < H) {
      const idx = iy * W + ix;
      if (val > gray[idx]) gray[idx] = val;
    }
  };

  const fillDisc = (cx, cy, r, val) => {
    const rCeil = Math.ceil(r + 1);
    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= r + 0.6) {
          const aa = d <= r - 0.5 ? 1 : Math.max(0, r + 0.6 - d);
          setPx(cx + dx, cy + dy, Math.round(val * aa));
        }
      }
    }
  };

  const strokeRect = (x0, y0, w, h, val) => {
    for (let x = x0; x <= x0 + w; x++) {
      setPx(x, y0, val);
      setPx(x, y0 + h, val);
    }
    for (let y = y0; y <= y0 + h; y++) {
      setPx(x0, y, val);
      setPx(x0 + w, y, val);
    }
  };

  const drawDotText = (text, centerX, topY, pitch, val) => {
    const upper = text.toUpperCase();
    const totalCols = upper.length * 6 - 1;
    const startX = centerX - (totalCols * pitch) / 2;
    for (let i = 0; i < upper.length; i++) {
      const g = FONT_5X7[upper[i]] ?? FONT_5X7[' '];
      const baseCol = i * 6;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if ((g[r] >> (4 - c)) & 1) {
            fillDisc(
              startX + (baseCol + c + 0.5) * pitch,
              topY + (r + 0.5) * pitch,
              pitch * 0.39,
              val,
            );
          }
        }
      }
    }
  };

  // Outer Dossier Hairline Frame
  strokeRect(24, 24, W - 48, H - 48, 55);
  strokeRect(32, 32, W - 64, H - 64, 32);

  // Top Header Text
  drawDotText('NO. 010 // THE OUROBOROS TROPHY', W / 2, 54, 2.5, 185);

  // Halftone Sculpture: Ouroboros Ring + Central Chalice Cup & Pedestal
  const cx = W / 2;
  const cy = 320;
  const gridStep = 7;

  for (let gy = 95; gy <= 525; gy += gridStep) {
    for (let gx = 120; gx <= W - 120; gx += gridStep) {
      const dx = (gx - cx) / 185;
      const dy = (gy - cy) / 185;
      const r = Math.hypot(dx, dy);

      let lum = 0;

      // 1. Outer Ouroboros Serpent Torus (r in [0.80 .. 1.02])
      if (r >= 0.78 && r <= 1.03) {
        const tubePos = (r - 0.905) / 0.125;
        const tubeZ = Math.sqrt(Math.max(0, 1 - tubePos * tubePos));
        const angle = Math.atan2(dy, dx);
        const scalePattern = 0.85 + 0.15 * Math.sin(angle * 28);
        // Serpent head clasp at top (-PI/2)
        const headGlow = Math.exp(-Math.pow((angle + Math.PI / 2) * 4.5, 2)) * 0.35;
        lum = Math.max(lum, (tubeZ * 0.78 * scalePattern) + headGlow);
      }

      // 2. Central Trophy Chalice / Monolith inside the Ouroboros
      // Cup bowl: dy in [-0.52 .. 0.05]
      if (dy >= -0.52 && dy <= 0.06) {
        const tCup = (dy + 0.52) / 0.58; // 0 at rim, 1 at base of bowl
        const halfW = 0.42 * Math.cos(tCup * 1.18) + 0.06;
        if (Math.abs(dx) <= halfW) {
          const nx = dx / halfW;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          const shade = Math.max(0.12, -nx * 0.45 + nz * 0.82);
          const rim = dy < -0.47 ? 0.3 : 0;
          lum = Math.max(lum, shade * 0.95 + rim);
        }
      }

      // Stem: dy in [0.06 .. 0.36]
      if (dy > 0.06 && dy <= 0.36) {
        const knot = Math.exp(-Math.pow((dy - 0.2) * 14, 2)) * 0.045;
        const halfW = 0.065 + knot;
        if (Math.abs(dx) <= halfW) {
          const nx = dx / halfW;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          lum = Math.max(lum, 0.2 + nz * 0.72);
        }
      }

      // Stepped Plinth Base: dy in [0.36 .. 0.58]
      if (dy > 0.36 && dy <= 0.58) {
        const tierW = dy < 0.46 ? 0.28 : 0.42;
        if (Math.abs(dx) <= tierW) {
          const edge = 1 - Math.abs(dx) / tierW;
          lum = Math.max(lum, 0.28 + edge * 0.58);
        }
      }

      if (lum > 0.05) {
        const dotR = gridStep * 0.46 * Math.pow(Math.min(1, lum), 0.82);
        const val = Math.round(95 + Math.min(1, lum) * 150);
        fillDisc(gx, gy, dotR, val);
      }
    }
  }

  // 9 Tiny Level Emblems in a Crisp Pedestal Row (y = 568)
  const emblemY = 572;
  const startEmblemX = 124;
  const emblemSpacing = (W - 248) / 8;

  for (let i = 0; i < 9; i++) {
    const ex = Math.round(startEmblemX + i * emblemSpacing);
    strokeRect(ex - 20, emblemY - 20, 40, 40, 88);
    drawDotText(`0${i + 1}`, ex, emblemY + 26, 1.8, 125);

    // Unique mini-glyph inside each 40x40 box representing Levels 01..09 (New Order)
    if (i === 0) {
      // 01: The Cliche (Morse Dot-Dash)
      fillDisc(ex - 10, emblemY, 2.6, 255);
      for (let dx = -2; dx <= 11; dx++) {
        for (let dy = -2; dy <= 2; dy++) setPx(ex + dx, emblemY + dy, 255);
      }
    } else if (i === 1) {
      // 02: The Colony (Game of Life Glider)
      fillDisc(ex, emblemY - 8, 2.5, 255);
      fillDisc(ex + 7, emblemY, 2.5, 255);
      fillDisc(ex - 7, emblemY + 7, 2.5, 255);
      fillDisc(ex, emblemY + 7, 2.5, 255);
      fillDisc(ex + 7, emblemY + 7, 2.5, 255);
    } else if (i === 2) {
      // 03: The Unspoken (Missing Letter Bracket)
      strokeRect(ex - 9, emblemY - 9, 18, 18, 240);
      setPx(ex, emblemY, 255);
    } else if (i === 3) {
      // 04: The Prism (3D Pyramid)
      for (let s = 0; s <= 12; s++) {
        setPx(ex - s, emblemY + 8, 245);
        setPx(ex + s, emblemY + 8, 245);
        setPx(ex - s, emblemY + 8 - Math.round(s * 1.4), 245);
        setPx(ex + s, emblemY + 8 - Math.round(s * 1.4), 245);
        setPx(ex, emblemY - 9 + Math.round(s * 1.4), 185);
      }
    } else if (i === 4) {
      // 05: The Dissonance (Spectrogram Wave)
      for (let dx = -12; dx <= 12; dx += 4) {
        const h = Math.round(Math.abs(Math.sin(dx * 0.35)) * 10) + 2;
        for (let dy = -h; dy <= h; dy += 3) fillDisc(ex + dx, emblemY + dy, 1.3, 245);
      }
    } else if (i === 5) {
      // 06: The Code (Spliced DNA Helix)
      for (let dy = -11; dy <= 11; dy += 3) {
        const ox = Math.round(Math.sin(dy * 0.32) * 8);
        fillDisc(ex + ox, emblemY + dy, 1.6, 255);
        fillDisc(ex - ox, emblemY + dy, 1.6, 185);
      }
    } else if (i === 6) {
      // 07: The Palimpsest (QR Finder Square)
      strokeRect(ex - 10, emblemY - 10, 20, 20, 255);
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) setPx(ex + dx, emblemY + dy, 255);
    } else if (i === 7) {
      // 08: The Afterglow (Light-Cone Starburst)
      fillDisc(ex, emblemY, 3.2, 255);
      for (let d = -11; d <= 11; d += 2) {
        setPx(ex + d, emblemY, 225);
        setPx(ex, emblemY + d, 225);
      }
    } else if (i === 8) {
      // 09: The Aperture (Julia / Chess Crown)
      fillDisc(ex - 9, emblemY - 6, 2.2, 255);
      fillDisc(ex, emblemY - 10, 2.5, 255);
      fillDisc(ex + 9, emblemY - 6, 2.2, 255);
      for (let dx = -9; dx <= 9; dx++) {
        setPx(ex + dx, emblemY + 7, 255);
        setPx(ex + dx, emblemY + 4, 225);
      }
    }
  }

  // Engraved Cryptic Inscription Explaining the 3-Face Polyglot
  drawDotText('ONE VESSEL, THREE FACES.', W / 2, 646, 2.5, 238);
  drawDotText(
    'THE KEY TO THE VAULT IS THE ROAD YOU WALKED.',
    W / 2,
    676,
    2.1,
    168,
  );
  drawDotText('.PNG  //  .HTML  //  .ZIP', W / 2, 712, 1.9, 92);

  // Encode valid grayscale (colorType = 0, bitDepth = 8) PNG
  const rawScanlines = Buffer.alloc(H * (W + 1));
  for (let y = 0; y < H; y++) {
    rawScanlines[y * (W + 1)] = 0; // Filter type 0 (None)
    Buffer.from(gray.buffer, y * W, W).copy(rawScanlines, y * (W + 1) + 1);
  }
  const idatCompressed = zlib.deflateSync(rawScanlines, { level: 9 });

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 0; // Grayscale
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Polyglot sanitizer tEXt chunk: closes any accidental HTML tag/comment state opened inside IDAT!
  const textPayload = Buffer.from(
    'Comment\0-->*/</script></style></title></textarea></xmp>',
    'latin1',
  );

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idatCompressed),
    makePngChunk('tEXt', textPayload),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ============================================================================
// PART 2: SELF-CONTAINED OFFLINE 9-KEY MACHINE HTML (ZERO PLAINTEXT SECRETS!)
// ============================================================================
function buildNineKeyMachineHtml() {
  // Notice: Neither the 9 answers nor 'SOVEREIGN' appear anywhere in this HTML!
  return `\n<!--\n-->\n<style>html,body{background:#000000;color:transparent;font-size:0;margin:0;padding:0}</style>
<script>
(function(){
  // Pure-JS SHA-256 so file:/// origins work offline without crypto.subtle
  function sha256Hex(ascii) {
    function rightRotate(v, amt) { return (v >>> amt) | (v << (32 - amt)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32), i, j, result = '';
    var words = [], asciiBitLength = ascii.length * 8;
    var hash = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var k = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    ascii += '\\x80';
    while (ascii.length % 64 - 56) ascii += '\\x00';
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), oldHash = hash.slice(0);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
              w[i - 16]
              + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
              + w[i - 7]
              + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
            ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? '0' : '') + b.toString(16);
      }
    }
    return result.toUpperCase();
  }

  var SLOTS = [
    { num: '01', label: 'THE CLICHE', hint: 'DOOR 01 PASSKEY', svg: '<circle cx="6" cy="12" r="2.5"/><rect x="11" y="10" width="9" height="4" rx="1"/>' },
    { num: '02', label: 'THE COLONY', hint: 'DOOR 02 PASSKEY', svg: '<circle cx="12" cy="6" r="2"/><circle cx="17" cy="11" r="2"/><circle cx="7" cy="16" r="2"/><circle cx="12" cy="16" r="2"/><circle cx="17" cy="16" r="2"/>' },
    { num: '03', label: 'THE UNSPOKEN', hint: 'DOOR 03 PASSKEY', svg: '<path d="M6 4h12v16H6zM9 9h6M9 13h4" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { num: '04', label: 'THE PRISM', hint: 'DOOR 04 PASSKEY', svg: '<path d="M12 4L4 19h16L12 4zm0 0v15" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { num: '05', label: 'THE DISSONANCE', hint: 'DOOR 05 PASSKEY', svg: '<path d="M3 12h3l2-6 4 12 3-8 2 4h4" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { num: '06', label: 'THE CODE', hint: 'DOOR 06 PASSKEY', svg: '<path d="M7 4c0 8 10 8 10 16M17 4c0 8-10 8-10 16M8 8h8M8 16h8" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { num: '07', label: 'THE PALIMPSEST', hint: 'DOOR 07 PASSKEY', svg: '<rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="8" y="8" width="8" height="8"/>' },
    { num: '08', label: 'THE AFTERGLOW', hint: 'DOOR 08 PASSKEY', svg: '<circle cx="12" cy="12" r="3"/><path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.3"/>' },
    { num: '09', label: 'THE APERTURE', hint: 'DOOR 09 PASSKEY', svg: '<path d="M5 18h14M6 15l-1-7 4 3 3-5 3 5 4-3-1 7z" fill="none" stroke="currentColor" stroke-width="1.5"/>' }
  ];

  window.addEventListener('DOMContentLoaded', function() {
    document.title = 'THE OUROBOROS // 9-KEY MACHINE';
    var cardsHtml = SLOTS.map(function(s, idx) {
      return '<div class="slot">' +
        '<div class="slot-head"><span class="icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">' + s.svg + '</svg></span>' +
        '<span>[' + s.num + '] ' + s.label + '</span></div>' +
        '<input id="k' + idx + '" type="text" autocomplete="off" spellcheck="false" placeholder="' + s.hint + '" />' +
      '</div>';
    }).join('');

    document.body.innerHTML =
      '<style>' +
        '*{box-sizing:border-box}::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-track{background:#000;border-left:1px solid rgba(255,255,255,0.12)}::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.36);border:1px solid #000}::-webkit-scrollbar-thumb:hover{background:#fff}html,body{background:#000000;color:#ffffff;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:13px;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px}' +
        '.stage{width:100%;max-width:860px;background:#050505;border:1px solid rgba(255,255,255,0.25);padding:28px}' +
        '.top{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:14px;margin-bottom:20px;letter-spacing:0.16em;text-transform:uppercase}' +
        '.title{font-size:16px;font-weight:600;color:#ffffff}.sub{font-size:10px;color:#666666}' +
        '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:22px}' +
        '.slot{border:1px solid rgba(255,255,255,0.12);background:#000000;padding:10px 12px}' +
        '.slot-head{display:flex;align-items:center;gap:8px;font-size:10px;letter-spacing:0.12em;color:#999999;margin-bottom:8px}' +
        '.icon{color:#ffffff;display:inline-flex}' +
        'input{width:100%;background:#080808;border:1px solid rgba(255,255,255,0.2);color:#ffffff;font-family:inherit;font-size:13px;letter-spacing:0.1em;padding:8px 10px;text-transform:uppercase;outline:none}' +
        'input:focus{border-color:#ffffff}' +
        '.out{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;border:1px solid #ffffff;background:#000000;padding:14px 16px}' +
        '.key-label{font-size:10px;letter-spacing:0.18em;color:#999999;text-transform:uppercase}' +
        '.key-val{font-size:18px;font-weight:700;letter-spacing:0.18em;color:#ffffff}' +
        'button{cursor:pointer;background:#ffffff;color:#000000;border:1px solid #ffffff;font-family:inherit;font-size:11px;font-weight:600;letter-spacing:0.16em;padding:9px 16px;text-transform:uppercase}' +
        'button:hover{background:transparent;color:#ffffff}' +
      '</style>' +
      '<div class="stage">' +
        '<div class="top"><div class="title">OUROBOROS // 9-KEY MACHINE</div><div class="sub">FACE II OF III (.HTML) → DERIVES .ZIP VAULT KEY</div></div>' +
        '<div class="grid">' + cardsHtml + '</div>' +
        '<div class="out">' +
          '<div><div class="key-label">DERIVED 16-CHAR ARCHIVE KEY (FEED INTO TROPHY.ZIP)</div><div id="vaultKey" class="key-val">AWAITING ALL 09 KEYS...</div></div>' +
          '<button id="copyBtn" type="button">COPY KEY</button>' +
        '</div>' +
      '</div>';

    function recompute() {
      var vals = [];
      for (var i = 0; i < 9; i++) {
        var v = document.getElementById('k' + i).value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!v) {
          document.getElementById('vaultKey').textContent = 'AWAITING ALL 09 KEYS...';
          return;
        }
        vals.push(v);
      }
      var derived = sha256Hex(vals.join('|')).slice(0, 16);
      document.getElementById('vaultKey').textContent = derived;
    }

    for (var i = 0; i < 9; i++) {
      document.getElementById('k' + i).addEventListener('input', recompute);
    }
    document.getElementById('copyBtn').addEventListener('click', function() {
      var txt = document.getElementById('vaultKey').textContent;
      if (txt && txt.indexOf('AWAITING') === -1 && navigator.clipboard) {
        navigator.clipboard.writeText(txt);
        this.textContent = 'COPIED';
        var self = this;
        setTimeout(function(){ self.textContent = 'COPY KEY'; }, 1400);
      }
    });
  });
})();
</script>\n<!--\n`;
}

// ============================================================================
// PART 3: ENCRYPTED PKWARE ZIP ARCHIVE WITH EXACT POLYGLOT BYTE OFFSETS
// ============================================================================
function zipCryptoInitKeys(passwordAscii) {
  const keys = new Uint32Array([0x12345678, 0x23456789, 0x34567890]);
  const updateKeys = (byte) => {
    keys[0] = crc32Byte(keys[0], byte);
    keys[1] = (keys[1] + (keys[0] & 0xff)) >>> 0;
    keys[1] = (Math.imul(keys[1], 134775813) + 1) >>> 0;
    keys[2] = crc32Byte(keys[2], (keys[1] >>> 24) & 0xff);
  };
  for (let i = 0; i < passwordAscii.length; i++) {
    updateKeys(passwordAscii.charCodeAt(i) & 0xff);
  }
  const decryptByte = () => {
    const temp = (keys[2] | 2) & 0xffff;
    return (Math.imul(temp, temp ^ 1) >>> 8) & 0xff;
  };
  return {
    encryptBuffer(plainBuf) {
      const out = Buffer.alloc(plainBuf.length);
      for (let i = 0; i < plainBuf.length; i++) {
        const k = decryptByte();
        const p = plainBuf[i];
        out[i] = p ^ k;
        updateKeys(p);
      }
      return out;
    },
    decryptBuffer(cipherBuf) {
      const out = Buffer.alloc(cipherBuf.length);
      for (let i = 0; i < cipherBuf.length; i++) {
        const k = decryptByte();
        const p = cipherBuf[i] ^ k;
        out[i] = p;
        updateKeys(p);
      }
      return out;
    },
  };
}

function buildEncryptedZipAtOffset(prefixByteOffset, password, fileName, fileContents) {
  const nameBuf = Buffer.from(fileName, 'utf8');
  const plainBuf = Buffer.from(fileContents, 'utf8');
  const plainCrc = computeCrc32(plainBuf);

  // 12-byte encryption header: 11 deterministic random salt bytes + 1 CRC check MSB byte
  const headerPlain = Buffer.from([
    0x4f, 0x55, 0x52, 0x4f, 0x42, 0x4f, 0x52, 0x4f, 0x53, 0x31, 0x30,
    (plainCrc >>> 24) & 0xff,
  ]);

  const cipher = zipCryptoInitKeys(password);
  const encHeader = cipher.encryptBuffer(headerPlain);
  const encData = cipher.encryptBuffer(plainBuf);
  const encryptedPayload = Buffer.concat([encHeader, encData]);

  // Local File Header (30 bytes + name)
  const lfh = Buffer.alloc(30);
  lfh.writeUInt32LE(0x04034b50, 0); // PK\x03\x04
  lfh.writeUInt16LE(20, 4);         // Version needed: 2.0
  lfh.writeUInt16LE(0x0001, 6);     // General purpose flag: Bit 0 = Encrypted
  lfh.writeUInt16LE(0, 8);          // Compression method: 0 (STORE)
  lfh.writeUInt16LE(0x0000, 10);    // Mod time
  lfh.writeUInt16LE(0x597c, 12);    // Mod date
  lfh.writeUInt32LE(plainCrc, 14);  // Uncompressed CRC-32
  lfh.writeUInt32LE(encryptedPayload.length, 18); // Compressed size (plain + 12)
  lfh.writeUInt32LE(plainBuf.length, 22);         // Uncompressed size
  lfh.writeUInt16LE(nameBuf.length, 26);
  lfh.writeUInt16LE(0, 28);

  const localEntry = Buffer.concat([lfh, nameBuf, encryptedPayload]);
  const cdOffset = prefixByteOffset + localEntry.length;

  // Central Directory File Header (46 bytes + name)
  const cdfh = Buffer.alloc(46);
  cdfh.writeUInt32LE(0x02014b50, 0); // PK\x01\x02
  cdfh.writeUInt16LE(20, 4);         // Version made by
  cdfh.writeUInt16LE(20, 6);         // Version needed
  cdfh.writeUInt16LE(0x0001, 8);     // Encrypted flag
  cdfh.writeUInt16LE(0, 10);         // STORE
  cdfh.writeUInt16LE(0x0000, 12);
  cdfh.writeUInt16LE(0x597c, 14);
  cdfh.writeUInt32LE(plainCrc, 16);
  cdfh.writeUInt32LE(encryptedPayload.length, 20);
  cdfh.writeUInt32LE(plainBuf.length, 24);
  cdfh.writeUInt16LE(nameBuf.length, 28);
  cdfh.writeUInt16LE(0, 30);
  cdfh.writeUInt16LE(0, 32);
  cdfh.writeUInt16LE(0, 34);
  cdfh.writeUInt16LE(0, 36);
  cdfh.writeUInt32LE(0, 38);
  cdfh.writeUInt32LE(prefixByteOffset, 42); // Exact absolute offset of Local File Header!

  const cdEntry = Buffer.concat([cdfh, nameBuf]);

  // End of Central Directory Record (22 bytes at EOF)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // PK\x05\x06
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cdEntry.length, 12);
  eocd.writeUInt32LE(cdOffset, 16); // Exact absolute offset of Central Directory!
  eocd.writeUInt16LE(0, 20);

  // Self-verify round-trip decryption right now!
  const verifier = zipCryptoInitKeys(password);
  const decHeader = verifier.decryptBuffer(encryptedPayload.subarray(0, 12));
  const decBody = verifier.decryptBuffer(encryptedPayload.subarray(12));
  if (
    decHeader[11] !== ((plainCrc >>> 24) & 0xff) ||
    decBody.toString('utf8') !== fileContents
  ) {
    throw new Error('ZipCrypto round-trip verification failed!');
  }

  return Buffer.concat([localEntry, cdEntry, eocd]);
}

const crownTxtContent = [
  '============================================================',
  '  CRYPTOQUEST // GAUNTLET I — THE OUROBOROS VAULT',
  '============================================================',
  '',
  '  One vessel, three faces.',
  '  You walked all nine chambers and turned the vessel inward.',
  '',
  `  FINAL GAUNTLET PASSKEY:  ${FINAL_CROWN_PASSWORD}`,
  '',
  '============================================================',
  '',
].join('\r\n');

const pngBytes = buildHalftoneTrophyPng();
const htmlBytes = Buffer.from(buildNineKeyMachineHtml(), 'utf8');
const prefixLength = pngBytes.length + htmlBytes.length;
const zipBytes = buildEncryptedZipAtOffset(
  prefixLength,
  VAULT_KEY,
  'crown.txt',
  crownTxtContent,
);

const polyglot = Buffer.concat([pngBytes, htmlBytes, zipBytes]);

const outPath = path.resolve('public', 'trophy.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, polyglot);

console.log(
  JSON.stringify(
    {
      outPath,
      totalBytes: polyglot.length,
      pngEndOffset: pngBytes.length,
      zipStartOffset: prefixLength,
      derivedVaultKey: VAULT_KEY,
      finalCrownPassword: FINAL_CROWN_PASSWORD,
    },
    null,
    2,
  ),
);
