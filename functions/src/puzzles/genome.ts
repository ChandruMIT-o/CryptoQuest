import {type PuzzleHandler, type VerifyResult} from "./types.js";

export type SegmentKind = "utr5" | "exon" | "intron" | "utr3";

export interface GenomeSegment {
  readonly id: string;
  readonly label: string;
  readonly kind: SegmentKind;
  readonly sequence: string;
  readonly startIndex: number;
  readonly endIndex: number;
}

export interface CodonTranslation {
  readonly index: number;
  readonly codon: string;
  readonly aminoAcid: string;
  readonly fullName: string;
}

const RAW_PARTS: ReadonlyArray<{
  id: string;
  label: string;
  kind: SegmentKind;
  seq: string;
}> = [
  {id: "utr5", label: "5' UTR", kind: "utr5", seq: "CGCCTTCCTGGCACCTCCTTCCTGCAC"},
  {id: "exon1", label: "EXON 01", kind: "exon", seq: "ATGG"},
  {id: "intron1", label: "INTRON 01", kind: "intron", seq: "GTTGCCTTCCTGGCTCACAG"},
  {id: "exon2", label: "EXON 02", kind: "exon", seq: "CCAAC"},
  {id: "intron2", label: "INTRON 02", kind: "intron", seq: "GTTCCTGGCACCTCCTCAG"},
  {id: "exon3", label: "EXON 03", kind: "exon", seq: "ACCATCT"},
  {id: "intron3", label: "INTRON 03", kind: "intron", seq: "GTTGGCTTCCTCGCACCTCAG"},
  {id: "exon4", label: "EXON 04", kind: "exon", seq: "CCTAA"},
  {
    id: "utr3",
    label: "3' UTR",
    kind: "utr3",
    seq: "CCTCCTTCCTGGCACCTCCTTCCTGGCACCTCCTTC",
  },
];

function buildGenomeManifest() {
  const segments: GenomeSegment[] = [];
  let cursor = 0;
  let fullSeq = "";

  for (const part of RAW_PARTS) {
    segments.push({
      id: part.id,
      label: part.label,
      kind: part.kind,
      sequence: part.seq,
      startIndex: cursor,
      endIndex: cursor + part.seq.length,
    });
    fullSeq += part.seq;
    cursor += part.seq.length;
  }

  return {segments, fullSeq};
}

const MANIFEST = buildGenomeManifest();

const MATURE_CODONS: readonly CodonTranslation[] = [
  {index: 1, codon: "ATG", aminoAcid: "M", fullName: "Met"},
  {index: 2, codon: "GCC", aminoAcid: "A", fullName: "Ala"},
  {index: 3, codon: "AAC", aminoAcid: "N", fullName: "Asn"},
  {index: 4, codon: "ACC", aminoAcid: "T", fullName: "Thr"},
  {index: 5, codon: "ATC", aminoAcid: "I", fullName: "Ile"},
  {index: 6, codon: "TCC", aminoAcid: "S", fullName: "Ser"},
  {index: 7, codon: "TAA", aminoAcid: "■", fullName: "Stop"},
];

const GENOME_ANSWER = "MANTIS";

function isValidGenomeAnswer(input: string): boolean {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  return cleaned === "MANTIS" || cleaned === "ANTIS";
}

export const genomePuzzle: PuzzleHandler = {
  level: 6,
  getPublicData() {
    return {
      sequence: MANIFEST.fullSeq,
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

    if (isValidGenomeAnswer(answer)) {
      return {
        solved: true,
        passkey: GENOME_ANSWER,
        postSolveData: {
          segments: MANIFEST.segments,
          matureCodons: MATURE_CODONS,
        },
      };
    }

    return {
      solved: false,
      errorLabel: "INVALID SEQUENCE",
    };
  },
  getDevData() {
    return {
      passkey: GENOME_ANSWER,
      segments: MANIFEST.segments,
      matureCodons: MATURE_CODONS,
    };
  },
};
