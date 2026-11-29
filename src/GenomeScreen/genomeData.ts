export type SegmentKind = 'utr5' | 'exon' | 'intron' | 'utr3';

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

export function getSegmentAtBase(
  segments: readonly GenomeSegment[],
  baseIndex: number,
): GenomeSegment | null {
  for (const seg of segments) {
    if (baseIndex >= seg.startIndex && baseIndex < seg.endIndex) {
      return seg;
    }
  }
  return segments[0] ?? null;
}
