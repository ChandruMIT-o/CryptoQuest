export const QR_QUIET_ZONE = 4;

export interface PublicQrData {
  readonly outerSize: number;
  readonly corruptedMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly outerFuncMask: ReadonlyArray<ReadonlyArray<boolean>>;
}

export interface PostSolveQrData {
  readonly outerSize: number;
  readonly innerSize: number;
  readonly outerMask: number;
  readonly innerMask: number;
  readonly cleanOuterMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly innerQrMatrix: ReadonlyArray<ReadonlyArray<number>>;
  readonly errorMask: ReadonlyArray<ReadonlyArray<number>>;
  readonly flippedModulesCount: number;
  readonly rsBlockErrors: readonly number[];
  readonly maxBytesPerBlock: number;
  readonly innerOffsetRow: number;
  readonly innerOffsetCol: number;
}
