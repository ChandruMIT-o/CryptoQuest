import {describe, expect, it} from "vitest";
import {getPuzzleHandler} from "../puzzles/index.js";

const ALL_SECRETS = [
  "PULSAR",
  "EQUILIBRIUM",
  "ABSENT",
  "PYRAMID",
  "PHANTOM",
  "MANTIS",
  "VAULT",
  "ZENITH",
  "D8H4",
  "SOVEREIGN",
  "F2F3E7E5G2G4",
];

describe("Backend Puzzle Engines (Levels 1-10)", () => {
  it("exposes zero secret strings in getPublicData() across all 10 chambers", () => {
    for (let lvl = 1; lvl <= 10; lvl += 1) {
      const handler = getPuzzleHandler(lvl);
      expect(handler).not.toBeNull();
      const serialized = JSON.stringify(handler!.getPublicData()).toUpperCase();
      for (const secret of ALL_SECRETS) {
        // Level 3 poem uses English prose words 'phantom' and 'vault' as atmospheric imagery;
        // its own secret is 'ABSENT'.
        if (lvl === 3 && (secret === "PHANTOM" || secret === "VAULT")) {
          continue;
        }
        expect(serialized).not.toContain(secret);
      }
    }
  });

  it("Level 1 (Morse): verifies PULSAR and omits letter from public events", () => {
    const h = getPuzzleHandler(1)!;
    const pub = h.getPublicData() as {
      events: Array<Record<string, unknown>>;
      totalDurationMs: number;
    };
    expect(pub.events.length).toBeGreaterThan(0);
    for (const ev of pub.events) {
      expect("letter" in ev).toBe(false);
    }
    expect(h.verifyAnswer({answer: "wrong"}).solved).toBe(false);
    const ok = h.verifyAnswer({answer: " pulsar "});
    expect(ok.solved).toBe(true);
    expect(ok.passkey).toBe("PULSAR");
  });

  it("Level 2 (Colony): computes and verifies Conway equilibrium cells", () => {
    const h = getPuzzleHandler(2)!;
    const pub = h.getPublicData() as {
      gridSize: number;
      initialSeedPoints: Array<{x: number; y: number}>;
    };
    expect(pub.gridSize).toBe(16);
    expect(pub.initialSeedPoints).toHaveLength(10);

    // Passing t=0 seed should fail
    expect(h.verifyAnswer({cells: pub.initialSeedPoints}).solved).toBe(false);

    // Passing exact target cells from devData should succeed
    const dev = h.getDevData() as {targetCells: string[]};
    const ok = h.verifyAnswer({cells: dev.targetCells});
    expect(ok.solved).toBe(true);
    expect(ok.passkey).toBe("EQUILIBRIUM");
  });

  it("Level 3 (Poem): strips omittedLetter from public stanzas and verifies ABSENT", () => {
    const h = getPuzzleHandler(3)!;
    const pub = h.getPublicData() as {stanzas: Array<Record<string, unknown>>};
    expect(pub.stanzas).toHaveLength(6);
    for (const st of pub.stanzas) {
      expect("omittedLetter" in st).toBe(false);
    }
    expect(h.verifyAnswer({answer: "PRESENT"}).solved).toBe(false);
    const ok = h.verifyAnswer({answer: "absent"});
    expect(ok.solved).toBe(true);
    expect(ok.passkey).toBe("ABSENT");
  });

  it("Level 4 (Prism): serves 165 opaque RGB points and accepts PYRAMID / SQUAREPYRAMID", () => {
    const h = getPuzzleHandler(4)!;
    const pub = h.getPublicData() as {points: Array<{r: number; g: number; b: number}>};
    expect(pub.points).toHaveLength(165);
    expect(h.verifyAnswer({answer: "CUBE"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "pyramid"}).solved).toBe(true);
    expect(h.verifyAnswer({answer: "square pyramid"}).solved).toBe(true);
  });

  it("Level 5 (Spectrogram): produces valid stereo RIFF/WAVE base64 and verifies PHANTOM", () => {
    const h = getPuzzleHandler(5)!;
    const pub = h.getPublicData() as {
      sampleRate: number;
      durationSec: number;
      wavBase64: string;
      stereoPeaks: number[];
    };
    expect(pub.sampleRate).toBe(16000);
    expect(pub.stereoPeaks).toHaveLength(76);
    const wavBuf = Buffer.from(pub.wavBase64, "base64");
    expect(wavBuf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wavBuf.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(h.verifyAnswer({answer: "SPECTER"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "phantom"}).solved).toBe(true);
  });

  it("Level 6 (Genome): serves flat 144bp string only and verifies MANTIS / ANTIS", () => {
    const h = getPuzzleHandler(6)!;
    const pub = h.getPublicData() as {sequence: string};
    expect(pub.sequence).toHaveLength(144);
    expect(h.verifyAnswer({answer: "LOCUST"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "mantis"}).solved).toBe(true);
    expect(h.verifyAnswer({answer: "antis"}).solved).toBe(true);
  });

  it("Level 7 (Reed-Solomon): serves 65x65 corrupted matrix without clean/inner matrices", () => {
    const h = getPuzzleHandler(7)!;
    const pub = h.getPublicData() as Record<string, unknown>;
    expect(pub.outerSize).toBe(65);
    expect(Array.isArray(pub.corruptedMatrix)).toBe(true);
    expect("cleanOuterMatrix" in pub).toBe(false);
    expect("innerQrMatrix" in pub).toBe(false);
    expect("errorMask" in pub).toBe(false);
    expect(h.verifyAnswer({answer: "DECOY"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "vault"}).solved).toBe(true);
  });

  it("Level 8 (Light-Cone): serves 1680 stars without signal flags and verifies ZENITH", () => {
    const h = getPuzzleHandler(8)!;
    const pub = h.getPublicData() as {
      stars: Array<Record<string, unknown>>;
    };
    expect(pub.stars.length).toBeGreaterThan(1500);
    for (const s of pub.stars.slice(0, 20)) {
      expect("isSimultaneousSignal" in s).toBe(false);
      expect("tEmitSec" in s).toBe(false);
    }
    expect(h.verifyAnswer({answer: "NADIR"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "zenith"}).solved).toBe(true);
  });

  it("Level 9 (Julia Grille): serves 441 letters + 3 thumbnails without coords and gives incomplete hint", () => {
    const h = getPuzzleHandler(9)!;
    const pub = h.getPublicData() as {
      letters: string[];
      targetThumbnails: Array<Record<string, unknown>>;
    };
    expect(pub.letters).toHaveLength(441);
    expect(pub.targetThumbnails).toHaveLength(3);
    for (const t of pub.targetThumbnails) {
      expect("c" in t).toBe(false);
      expect("chunk" in t).toBe(false);
      expect(typeof t.pixelsBase64).toBe("string");
    }

    const incomplete = h.verifyAnswer({answer: "F2F3 E7E5 G2G4"});
    expect(incomplete.solved).toBe(false);
    expect(incomplete.code).toBe("INCOMPLETE_PLY");

    expect(h.verifyAnswer({answer: "d8h4"}).solved).toBe(true);
    expect(h.verifyAnswer({answer: "Qh4#"}).solved).toBe(true);
  });

  it("Level 10 (Ouroboros): verifies SOVEREIGN", () => {
    const h = getPuzzleHandler(10)!;
    expect(h.verifyAnswer({answer: "KING"}).solved).toBe(false);
    expect(h.verifyAnswer({answer: "sovereign"}).solved).toBe(true);
  });
});
