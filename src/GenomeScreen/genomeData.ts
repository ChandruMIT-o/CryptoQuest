/**
 * Molecular Biology: The Spliced Genome — Level 07 data & biological decoder.
 *
 * 144-bp raw genomic sequence engineered so that:
 * 1. Exactly ONE start codon (ATG) and ONE stop codon (TAA) exist across all frames.
 * 2. Inside [ATG .. TAA], 4 exons are interrupted by 3 mid-codon (phase-1/phase-0) introns,
 *    each flanked unambiguously by 5' GT donor and 3' AG acceptor splice sites
 *    with zero decoy GT or AG dinucleotides inside exons or intron interiors.
 * 3. Splicing exons together yields the 21-nt mature mRNA:
 *    ATG GCC AAC ACC ATC TCC TAA -> M - A - N - T - I - S - STOP ('MANTIS').
 */

export type Nucleotide = 'A' | 'T' | 'C' | 'G';

export type SegmentKind = 'utr5' | 'exon' | 'intron' | 'utr3';

export interface GenomeSegment {
  readonly id: string;
  readonly label: string;
  readonly kind: SegmentKind;
  readonly sequence: string;
  readonly startIndex: number;
  readonly endIndex: number; // exclusive
}

const RAW_PARTS: ReadonlyArray<{
  id: string;
  label: string;
  kind: SegmentKind;
  seq: string;
}> = [
  { id: 'utr5', label: "5' UTR", kind: 'utr5', seq: 'CGCCTTCCTGGCACCTCCTTCCTGCAC' },
  { id: 'exon1', label: 'EXON 01', kind: 'exon', seq: 'ATGG' },
  { id: 'intron1', label: 'INTRON 01', kind: 'intron', seq: 'GTTGCCTTCCTGGCTCACAG' },
  { id: 'exon2', label: 'EXON 02', kind: 'exon', seq: 'CCAAC' },
  { id: 'intron2', label: 'INTRON 02', kind: 'intron', seq: 'GTTCCTGGCACCTCCTCAG' },
  { id: 'exon3', label: 'EXON 03', kind: 'exon', seq: 'ACCATCT' },
  { id: 'intron3', label: 'INTRON 03', kind: 'intron', seq: 'GTTGGCTTCCTCGCACCTCAG' },
  { id: 'exon4', label: 'EXON 04', kind: 'exon', seq: 'CCTAA' },
  {
    id: 'utr3',
    label: "3' UTR",
    kind: 'utr3',
    seq: 'CCTCCTTCCTGGCACCTCCTTCCTGGCACCTCCTTC',
  },
];

function buildGenomeManifest() {
  const segments: GenomeSegment[] = [];
  let cursor = 0;
  let fullSeq = '';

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

  return { segments, fullSeq };
}

const MANIFEST = buildGenomeManifest();

export const GENOME_SEQUENCE: string = MANIFEST.fullSeq; // 144 bp (12 x 12 matrix)
export const GENOME_SEGMENTS: readonly GenomeSegment[] = MANIFEST.segments;

export interface CodonTranslation {
  readonly index: number;
  readonly codon: string;
  readonly aminoAcid: string;
  readonly fullName: string;
}

export const MATURE_CODONS: readonly CodonTranslation[] = [
  { index: 1, codon: 'ATG', aminoAcid: 'M', fullName: 'Met' },
  { index: 2, codon: 'GCC', aminoAcid: 'A', fullName: 'Ala' },
  { index: 3, codon: 'AAC', aminoAcid: 'N', fullName: 'Asn' },
  { index: 4, codon: 'ACC', aminoAcid: 'T', fullName: 'Thr' },
  { index: 5, codon: 'ATC', aminoAcid: 'I', fullName: 'Ile' },
  { index: 6, codon: 'TCC', aminoAcid: 'S', fullName: 'Ser' },
  { index: 7, codon: 'TAA', aminoAcid: '■', fullName: 'Stop' },
];

export const GENOME_ANSWER = 'MANTIS';

export function isValidGenomeAnswer(input: string): boolean {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z]/g, '');
  // Accept canonical 'MANTIS' (with start Met) as well as 'ANTIS' if N-terminal Met was omitted
  return cleaned === 'MANTIS' || cleaned === 'ANTIS';
}

export function getSegmentAtBase(baseIndex: number): GenomeSegment {
  for (const seg of GENOME_SEGMENTS) {
    if (baseIndex >= seg.startIndex && baseIndex < seg.endIndex) {
      return seg;
    }
  }
  return GENOME_SEGMENTS[0];
}
