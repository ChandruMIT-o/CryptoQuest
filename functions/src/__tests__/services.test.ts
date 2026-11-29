import {beforeEach, describe, expect, it} from "vitest";
import {
  adminListUsers,
  adminUpdateUserStatus,
  checkLoginStatus,
  getProfile,
  signupUser,
} from "../services/authService.js";
import {
  adminDevSolveChamber,
  adminGetDevData,
  getChamberData,
  submitChamberAnswer,
} from "../services/puzzleService.js";
import {
  type ApprovalStatus,
  AppError,
  type AuthAdapter,
  type DataStore,
  type LeaderboardDoc,
  type ServiceDeps,
  type UserDoc,
  type UserRole,
} from "../services/types.js";

type MockAuthUser = {
  email: string;
  password: string;
  disabled: boolean;
  role: UserRole;
};

interface InMemoryDepsContext {
  deps: ServiceDeps;
  users: Map<string, UserDoc>;
  leaderboard: Map<string, LeaderboardDoc>;
  authUsers: Map<string, MockAuthUser>;
}

function createInMemoryDeps(): InMemoryDepsContext {
  const users = new Map<string, UserDoc>();
  const leaderboard = new Map<string, LeaderboardDoc>();
  const authUsers = new Map<string, MockAuthUser>();
  let seq = 1;
  let clock = 1_700_000_000_000;

  const store: DataStore = {
    async getUserById(uid) {
      return users.get(uid) ?? null;
    },
    async getUserByUsernameKey(usernameKey) {
      for (const u of users.values()) {
        if (u.usernameKey === usernameKey) return u;
      }
      return null;
    },
    async listUsers(statusFilter?: ApprovalStatus) {
      const all = Array.from(users.values());
      return statusFilter ? all.filter((u) => u.status === statusFilter) : all;
    },
    async createUser(user) {
      users.set(user.uid, user);
    },
    async updateUser(uid, patch) {
      const existing = users.get(uid);
      if (!existing) throw new Error("Missing user");
      users.set(uid, {...existing, ...patch});
    },
    async upsertLeaderboard(entry) {
      leaderboard.set(entry.uid, entry);
    },
  };

  const auth: AuthAdapter = {
    async createUser(params) {
      const uid = `uid_${seq++}`;
      authUsers.set(uid, {
        email: params.email,
        password: params.password,
        disabled: params.disabled,
        role: "player",
      });
      return {uid};
    },
    async updateUserAuth(uid, params) {
      const existing = authUsers.get(uid);
      if (existing) {
        authUsers.set(uid, {
          ...existing,
          disabled: params.disabled,
          role: params.role,
        });
      }
    },
  };

  const deps: ServiceDeps = {
    store,
    auth,
    now: () => {
      clock += 1000;
      return clock;
    },
  };

  return {deps, users, leaderboard, authUsers};
}

describe("Auth, Admin Approval & Progression Services", () => {
  let ctx: ReturnType<typeof createInMemoryDeps>;

  beforeEach(async () => {
    ctx = createInMemoryDeps();
    // Seed an admin directly in store + auth
    ctx.users.set("admin_1", {
      uid: "admin_1",
      firstName: "Root",
      lastName: "Admin",
      displayName: "Root Admin",
      usernameKey: "root_admin",
      role: "admin",
      status: "approved",
      completedLevels: [],
      currentLevel: 1,
      startedAtMs: null,
      completedAtMs: null,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    });
    ctx.authUsers.set("admin_1", {
      email: "root.admin@cryptoquest.internal",
      password: "admin-secret-password",
      disabled: false,
      role: "admin",
    });
  });

  it("handles signup -> pending -> bulk admin approval -> login profile -> leaderboard", async () => {
    const p1 = await signupUser(ctx.deps, {
      firstName: "Alice",
      lastName: "Vance",
      password: "password123",
    });
    const p2 = await signupUser(ctx.deps, {
      firstName: "Bob",
      lastName: "Stone",
      password: "password456",
    });

    expect(p1.status).toBe("pending");
    expect(ctx.authUsers.get(p1.uid)?.disabled).toBe(true);

    // Duplicate signup blocked
    await expect(
      signupUser(ctx.deps, {
        firstName: "alice",
        lastName: "vance",
        password: "password999",
      }),
    ).rejects.toMatchObject({code: "already-exists"});

    // Check login status while pending
    const statusBefore = await checkLoginStatus(ctx.deps, {
      firstName: "Alice",
      lastName: "Vance",
    });
    expect(statusBefore.status).toBe("pending");

    // Pending user cannot fetch profile
    await expect(getProfile(ctx.deps, p1.uid)).rejects.toMatchObject({
      code: "permission-denied",
    });

    // Non-admin cannot list or approve users
    await expect(adminListUsers(ctx.deps, p1.uid)).rejects.toMatchObject({
      code: "permission-denied",
    });
    await expect(
      adminUpdateUserStatus(ctx.deps, p1.uid, {
        uids: [p2.uid],
        action: "approve",
      }),
    ).rejects.toMatchObject({code: "permission-denied"});

    // Admin lists pending users and bulk approves both
    const pendingList = await adminListUsers(ctx.deps, "admin_1", "pending");
    expect(pendingList.users.map((u) => u.uid)).toContain(p1.uid);
    expect(pendingList.users.map((u) => u.uid)).toContain(p2.uid);

    const bulkRes = await adminUpdateUserStatus(ctx.deps, "admin_1", {
      uids: [p1.uid, p2.uid],
      action: "approve",
    });
    expect(bulkRes.updatedCount).toBe(2);
    expect(ctx.authUsers.get(p1.uid)?.disabled).toBe(false);
    expect(ctx.authUsers.get(p2.uid)?.disabled).toBe(false);

    // Approved user fetches profile -> initializes startedAtMs + leaderboard entry
    const profile = await getProfile(ctx.deps, p1.uid);
    expect(profile.status).toBe("approved");
    expect(profile.currentLevel).toBe(1);
    expect(profile.startedAtMs).not.toBeNull();
    expect(ctx.leaderboard.get(p1.uid)?.displayName).toBe("ALICE VANCE");
  });

  it("enforces sequential level progression for players and isolates dev mode to admins", async () => {
    const p1 = await signupUser(ctx.deps, {
      firstName: "Carol",
      lastName: "Reed",
      password: "password123",
    });
    await adminUpdateUserStatus(ctx.deps, "admin_1", {
      uids: [p1.uid],
      action: "approve",
    });

    // Cannot access Level 2 before solving Level 1
    await expect(getChamberData(ctx.deps, p1.uid, 2)).rejects.toMatchObject({
      code: "failed-precondition",
    });
    await expect(
      submitChamberAnswer(ctx.deps, p1.uid, 2, {cells: []}),
    ).rejects.toMatchObject({code: "failed-precondition"});

    // Non-admin blocked from dev data & dev solve
    await expect(adminGetDevData(ctx.deps, p1.uid, 1)).rejects.toBeInstanceOf(
      AppError,
    );
    await expect(adminGetDevData(ctx.deps, p1.uid, 1)).rejects.toMatchObject({
      code: "permission-denied",
    });
    await expect(
      adminDevSolveChamber(ctx.deps, p1.uid, 1),
    ).rejects.toMatchObject({code: "permission-denied"});

    // Solve Level 1 legitimately
    const wrongRes = await submitChamberAnswer(ctx.deps, p1.uid, 1, {
      answer: "NOPE",
    });
    expect(wrongRes.solved).toBe(false);

    const solveRes = await submitChamberAnswer(ctx.deps, p1.uid, 1, {
      answer: "PULSAR",
    });
    expect(solveRes.solved).toBe(true);
    expect(solveRes.completedLevels).toEqual([1]);
    expect(solveRes.currentLevel).toBe(2);
    expect(ctx.leaderboard.get(p1.uid)?.completedCount).toBe(1);
    expect(ctx.leaderboard.get(p1.uid)?.currentLevel).toBe(2);

    // Level 2 is now unlocked
    const lvl2 = await getChamberData(ctx.deps, p1.uid, 2);
    expect(lvl2.level).toBe(2);

    // Admin can access dev data and dev-solve any level directly without polluting leaderboard
    const adminDev = await adminGetDevData(ctx.deps, "admin_1", 9);
    expect((adminDev.devData as {passkey: string}).passkey).toBe("D8H4");

    const adminSolved = await adminDevSolveChamber(ctx.deps, "admin_1", 9);
    expect(adminSolved.solved).toBe(true);
    expect(adminSolved.completedLevels).toContain(9);
    expect(ctx.leaderboard.has("admin_1")).toBe(false);
  });

  it("handles admin reject flow cleanly", async () => {
    const p1 = await signupUser(ctx.deps, {
      firstName: "Eve",
      lastName: "Mallory",
      password: "password123",
    });
    await adminUpdateUserStatus(ctx.deps, "admin_1", {
      uids: [p1.uid],
      action: "reject",
    });
    const status = await checkLoginStatus(ctx.deps, {
      firstName: "Eve",
      lastName: "Mallory",
    });
    expect(status.status).toBe("rejected");
    expect(ctx.authUsers.get(p1.uid)?.disabled).toBe(true);
  });
});
