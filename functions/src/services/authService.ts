import {
  buildUsernameKey,
  normalizeNamePart,
  validateSignupInput,
} from "../auth/nameUtils.js";
import {
  type ApprovalStatus,
  AppError,
  type ServiceDeps,
  type UserDoc,
} from "./types.js";

export interface SignupResponse {
  readonly uid: string;
  readonly status: "pending";
  readonly displayName: string;
}

export interface LoginStatusResponse {
  readonly status: ApprovalStatus | "not_found";
}

export interface SafeUserProfile {
  readonly uid: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly displayName: string;
  readonly role: "player" | "admin";
  readonly status: ApprovalStatus;
  readonly completedLevels: number[];
  readonly currentLevel: number;
  readonly startedAtMs: number | null;
  readonly completedAtMs: number | null;
}

function toSafeProfile(user: UserDoc): SafeUserProfile {
  return {
    uid: user.uid,
    firstName: user.firstName,
    lastName: user.lastName,
    displayName: user.displayName,
    role: user.role,
    status: user.status,
    completedLevels: [...user.completedLevels].sort((a, b) => a - b),
    currentLevel: user.currentLevel,
    startedAtMs: user.startedAtMs,
    completedAtMs: user.completedAtMs,
  };
}

export async function signupUser(
  deps: ServiceDeps,
  input: {firstName: unknown; lastName: unknown; password: unknown},
): Promise<SignupResponse> {
  const validated = validateSignupInput(
    input.firstName,
    input.lastName,
    input.password,
  );
  if (!validated.ok) {
    throw new AppError("invalid-argument", validated.message);
  }

  const {firstName, lastName, usernameKey, syntheticEmail, displayName, password} =
    validated.value;

  const existing = await deps.store.getUserByUsernameKey(usernameKey);
  if (existing) {
    throw new AppError(
      "already-exists",
      "An operative with that first and last name is already registered.",
    );
  }

  const {uid} = await deps.auth.createUser({
    email: syntheticEmail,
    password,
    displayName,
    disabled: true,
  });

  const nowMs = deps.now();
  const doc: UserDoc = {
    uid,
    firstName,
    lastName,
    displayName,
    usernameKey,
    role: "player",
    status: "pending",
    completedLevels: [],
    currentLevel: 1,
    startedAtMs: null,
    completedAtMs: null,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  await deps.store.createUser(doc);

  return {
    uid,
    status: "pending",
    displayName,
  };
}

export async function checkLoginStatus(
  deps: ServiceDeps,
  input: {firstName: unknown; lastName: unknown},
): Promise<LoginStatusResponse> {
  if (typeof input.firstName !== "string" || typeof input.lastName !== "string") {
    throw new AppError("invalid-argument", "First and last name are required.");
  }
  const firstNorm = normalizeNamePart(input.firstName);
  const lastNorm = normalizeNamePart(input.lastName);
  if (!firstNorm || !lastNorm) {
    throw new AppError("invalid-argument", "Valid first and last name required.");
  }

  const usernameKey = buildUsernameKey(input.firstName, input.lastName);
  const user = await deps.store.getUserByUsernameKey(usernameKey);
  if (!user) {
    return {status: "not_found"};
  }
  return {status: user.status};
}

export async function getProfile(
  deps: ServiceDeps,
  uid: string,
): Promise<SafeUserProfile> {
  const user = await deps.store.getUserById(uid);
  if (!user) {
    throw new AppError("not-found", "Operative profile not found.");
  }

  if (user.status !== "approved" && user.role !== "admin") {
    throw new AppError(
      "permission-denied",
      user.status === "pending"
        ? "Account is awaiting administrator approval."
        : "Account access has been rejected.",
    );
  }

  let updatedUser = user;
  const nowMs = deps.now();
  if (user.startedAtMs === null) {
    updatedUser = {
      ...user,
      startedAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    await deps.store.updateUser(uid, {
      startedAtMs: nowMs,
      updatedAtMs: nowMs,
    });

    if (user.role !== "admin") {
      await deps.store.upsertLeaderboard({
        uid: user.uid,
        displayName: user.displayName.toUpperCase(),
        currentLevel: user.currentLevel,
        completedCount: user.completedLevels.length,
        startedAtMs: nowMs,
        completedAtMs: user.completedAtMs,
        lastEventText: `${user.displayName.toUpperCase()} ENTERED 01 · THE CLICHE`,
        updatedAtMs: nowMs,
      });
    }
  }

  return toSafeProfile(updatedUser);
}

async function assertAdmin(deps: ServiceDeps, callerUid: string): Promise<UserDoc> {
  const caller = await deps.store.getUserById(callerUid);
  if (!caller || caller.role !== "admin") {
    throw new AppError("permission-denied", "Admin privileges required.");
  }
  return caller;
}

export interface AdminUserSummary {
  readonly uid: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly displayName: string;
  readonly role: "player" | "admin";
  readonly status: ApprovalStatus;
  readonly completedLevels: number[];
  readonly currentLevel: number;
  readonly createdAtMs: number;
}

export async function adminListUsers(
  deps: ServiceDeps,
  callerUid: string,
  statusFilter?: unknown,
): Promise<{users: AdminUserSummary[]}> {
  await assertAdmin(deps, callerUid);

  const validFilter: ApprovalStatus | undefined =
    statusFilter === "pending" ||
    statusFilter === "approved" ||
    statusFilter === "rejected"
      ? statusFilter
      : undefined;

  const docs = await deps.store.listUsers(validFilter);
  const sorted = [...docs].sort((a, b) => b.createdAtMs - a.createdAtMs);

  return {
    users: sorted.map((u) => ({
      uid: u.uid,
      firstName: u.firstName,
      lastName: u.lastName,
      displayName: u.displayName,
      role: u.role,
      status: u.status,
      completedLevels: u.completedLevels,
      currentLevel: u.currentLevel,
      createdAtMs: u.createdAtMs,
    })),
  };
}

export async function adminUpdateUserStatus(
  deps: ServiceDeps,
  callerUid: string,
  input: {uids: unknown; action: "approve" | "reject"},
): Promise<{updatedCount: number; updatedUids: string[]; status: ApprovalStatus}> {
  await assertAdmin(deps, callerUid);

  if (!Array.isArray(input.uids) || input.uids.length === 0) {
    throw new AppError("invalid-argument", "At least one user ID is required.");
  }

  const uniqueUids = Array.from(
    new Set(
      input.uids.filter((id): id is string => typeof id === "string" && id.trim().length > 0),
    ),
  );

  if (uniqueUids.length === 0) {
    throw new AppError("invalid-argument", "No valid user IDs provided.");
  }

  const nextStatus: ApprovalStatus =
    input.action === "approve" ? "approved" : "rejected";
  const nowMs = deps.now();
  const updatedUids: string[] = [];

  for (const targetUid of uniqueUids) {
    const target = await deps.store.getUserById(targetUid);
    if (!target || target.role === "admin") {
      continue;
    }

    await deps.auth.updateUserAuth(targetUid, {
      disabled: nextStatus !== "approved",
      role: target.role,
      approved: nextStatus === "approved",
    });

    await deps.store.updateUser(targetUid, {
      status: nextStatus,
      updatedAtMs: nowMs,
    });
    updatedUids.push(targetUid);
  }

  return {
    updatedCount: updatedUids.length,
    updatedUids,
    status: nextStatus,
  };
}
