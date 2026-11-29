import {
  CHAMBER_META_BY_LEVEL,
  getPuzzleHandler,
  type VerifyResult,
} from "../puzzles/index.js";
import {AppError, type ServiceDeps, type UserDoc} from "./types.js";

function computeNextCurrentLevel(completed: readonly number[]): number {
  const set = new Set(completed);
  for (let lvl = 1; lvl <= 10; lvl += 1) {
    if (!set.has(lvl)) return lvl;
  }
  return 10;
}

async function assertApprovedAndUnlocked(
  deps: ServiceDeps,
  uid: string,
  level: number,
): Promise<UserDoc> {
  if (!Number.isInteger(level) || level < 1 || level > 10) {
    throw new AppError("invalid-argument", "Invalid chamber level.");
  }

  const user = await deps.store.getUserById(uid);
  if (!user) {
    throw new AppError("not-found", "Operative profile not found.");
  }

  if (user.status !== "approved" && user.role !== "admin") {
    throw new AppError(
      "permission-denied",
      "Account is not approved for gauntlet access.",
    );
  }

  if (
    user.role !== "admin" &&
    level > 1 &&
    !user.completedLevels.includes(level - 1)
  ) {
    throw new AppError(
      "failed-precondition",
      `Chamber ${level} is locked until Chamber ${level - 1} is solved.`,
    );
  }

  return user;
}

async function recordChamberSolved(
  deps: ServiceDeps,
  user: UserDoc,
  level: number,
): Promise<{completedLevels: number[]; currentLevel: number}> {
  const nextSet = new Set(user.completedLevels);
  nextSet.add(level);
  const completedLevels = Array.from(nextSet).sort((a, b) => a - b);
  const currentLevel = computeNextCurrentLevel(completedLevels);
  const nowMs = deps.now();
  const startedAtMs = user.startedAtMs ?? nowMs;
  const completedAtMs =
    completedLevels.length >= 10 ? (user.completedAtMs ?? nowMs) : null;

  await deps.store.updateUser(user.uid, {
    completedLevels,
    currentLevel,
    startedAtMs,
    completedAtMs,
    updatedAtMs: nowMs,
  });

  if (user.role !== "admin") {
    const meta = CHAMBER_META_BY_LEVEL[level];
    const nextMeta = CHAMBER_META_BY_LEVEL[currentLevel];
    const lastEventText =
      completedLevels.length >= 10
        ? `${user.displayName.toUpperCase()} CONQUERED ALL 10 CHAMBERS`
        : `${user.displayName.toUpperCase()} CLEARED ${meta.numberTag} → ENTERED ${nextMeta.numberTag} · ${nextMeta.name}`;

    await deps.store.upsertLeaderboard({
      uid: user.uid,
      displayName: user.displayName.toUpperCase(),
      currentLevel,
      completedCount: completedLevels.length,
      startedAtMs,
      completedAtMs,
      lastEventText,
      updatedAtMs: nowMs,
    });
  }

  return {completedLevels, currentLevel};
}

export async function getChamberData(
  deps: ServiceDeps,
  uid: string,
  level: number,
) {
  const user = await assertApprovedAndUnlocked(deps, uid, level);
  const handler = getPuzzleHandler(level);
  if (!handler) {
    throw new AppError("invalid-argument", "Unknown chamber level.");
  }

  const alreadySolved = user.completedLevels.includes(level);
  return {
    level,
    data: handler.getPublicData(),
    alreadySolved,
    postSolveData: alreadySolved ? handler.getDevData() : undefined,
  };
}

export async function submitChamberAnswer(
  deps: ServiceDeps,
  uid: string,
  level: number,
  payload: unknown,
): Promise<
  VerifyResult & {completedLevels?: number[]; currentLevel?: number}
> {
  const user = await assertApprovedAndUnlocked(deps, uid, level);
  const handler = getPuzzleHandler(level);
  if (!handler) {
    throw new AppError("invalid-argument", "Unknown chamber level.");
  }

  const result = handler.verifyAnswer(payload);
  if (!result.solved) {
    return result;
  }

  const progress = await recordChamberSolved(deps, user, level);
  return {
    ...result,
    completedLevels: progress.completedLevels,
    currentLevel: progress.currentLevel,
  };
}

export async function adminGetDevData(
  deps: ServiceDeps,
  uid: string,
  level: number,
) {
  if (!Number.isInteger(level) || level < 1 || level > 10) {
    throw new AppError("invalid-argument", "Invalid chamber level.");
  }
  const user = await deps.store.getUserById(uid);
  if (!user || user.role !== "admin") {
    throw new AppError("permission-denied", "Admin privileges required.");
  }
  const handler = getPuzzleHandler(level);
  if (!handler) {
    throw new AppError("invalid-argument", "Unknown chamber level.");
  }

  return {
    level,
    devData: handler.getDevData(),
  };
}

export async function adminDevSolveChamber(
  deps: ServiceDeps,
  uid: string,
  level: number,
) {
  if (!Number.isInteger(level) || level < 1 || level > 10) {
    throw new AppError("invalid-argument", "Invalid chamber level.");
  }
  const user = await deps.store.getUserById(uid);
  if (!user || user.role !== "admin") {
    throw new AppError("permission-denied", "Admin privileges required.");
  }
  const handler = getPuzzleHandler(level);
  if (!handler) {
    throw new AppError("invalid-argument", "Unknown chamber level.");
  }

  const progress = await recordChamberSolved(deps, user, level);
  return {
    solved: true,
    devData: handler.getDevData(),
    completedLevels: progress.completedLevels,
    currentLevel: progress.currentLevel,
  };
}
