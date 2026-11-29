export type UserRole = "player" | "admin";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface UserDoc {
  readonly uid: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly displayName: string;
  readonly usernameKey: string;
  readonly role: UserRole;
  readonly status: ApprovalStatus;
  readonly completedLevels: number[];
  readonly currentLevel: number;
  readonly startedAtMs: number | null;
  readonly completedAtMs: number | null;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
}

export interface LeaderboardDoc {
  readonly uid: string;
  readonly displayName: string;
  readonly currentLevel: number;
  readonly completedCount: number;
  readonly startedAtMs: number;
  readonly completedAtMs: number | null;
  readonly lastEventText: string | null;
  readonly updatedAtMs: number;
}

export type AppErrorCode =
  | "invalid-argument"
  | "already-exists"
  | "not-found"
  | "permission-denied"
  | "failed-precondition"
  | "unauthenticated";

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export interface DataStore {
  getUserById(uid: string): Promise<UserDoc | null>;
  getUserByUsernameKey(usernameKey: string): Promise<UserDoc | null>;
  listUsers(statusFilter?: ApprovalStatus): Promise<UserDoc[]>;
  createUser(user: UserDoc): Promise<void>;
  updateUser(uid: string, patch: Partial<UserDoc>): Promise<void>;
  upsertLeaderboard(entry: LeaderboardDoc): Promise<void>;
}

export interface AuthAdapter {
  createUser(params: {
    email: string;
    password: string;
    displayName: string;
    disabled: boolean;
  }): Promise<{uid: string}>;
  updateUserAuth(
    uid: string,
    params: {disabled: boolean; role: UserRole; approved: boolean},
  ): Promise<void>;
}

export interface ServiceDeps {
  readonly store: DataStore;
  readonly auth: AuthAdapter;
  readonly now: () => number;
}
