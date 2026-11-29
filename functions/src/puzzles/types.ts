export interface VerifyResult {
  readonly solved: boolean;
  readonly passkey?: string;
  readonly code?: string;
  readonly errorLabel?: string;
  readonly postSolveData?: unknown;
}

export interface PuzzleHandler {
  readonly level: number;
  getPublicData(): unknown;
  verifyAnswer(payload: unknown): VerifyResult;
  getDevData(): unknown;
}
