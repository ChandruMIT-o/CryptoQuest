import {type Auth} from "firebase-admin/auth";
import {type Firestore} from "firebase-admin/firestore";
import {
  type ApprovalStatus,
  type AuthAdapter,
  type DataStore,
  type LeaderboardDoc,
  type ServiceDeps,
  type UserDoc,
} from "./types.js";

export function createFirebaseDeps(
  db: Firestore,
  adminAuth: Auth,
): ServiceDeps {
  const usersCol = db.collection("users");
  const leaderboardCol = db.collection("leaderboard");

  const store: DataStore = {
    async getUserById(uid: string): Promise<UserDoc | null> {
      const snap = await usersCol.doc(uid).get();
      if (!snap.exists) return null;
      return snap.data() as UserDoc;
    },

    async getUserByUsernameKey(usernameKey: string): Promise<UserDoc | null> {
      const snap = await usersCol
        .where("usernameKey", "==", usernameKey)
        .limit(1)
        .get();
      if (snap.empty) return null;
      return snap.docs[0].data() as UserDoc;
    },

    async listUsers(statusFilter?: ApprovalStatus): Promise<UserDoc[]> {
      const query = statusFilter
        ? usersCol.where("status", "==", statusFilter)
        : usersCol;
      const snap = await query.get();
      return snap.docs.map((d) => d.data() as UserDoc);
    },

    async createUser(user: UserDoc): Promise<void> {
      await usersCol.doc(user.uid).set(user);
    },

    async updateUser(uid: string, patch: Partial<UserDoc>): Promise<void> {
      await usersCol.doc(uid).update(patch);
    },

    async upsertLeaderboard(entry: LeaderboardDoc): Promise<void> {
      await leaderboardCol.doc(entry.uid).set(entry, {merge: true});
    },
  };

  const auth: AuthAdapter = {
    async createUser(params) {
      const record = await adminAuth.createUser({
        email: params.email,
        password: params.password,
        displayName: params.displayName,
        disabled: params.disabled,
      });
      return {uid: record.uid};
    },

    async updateUserAuth(uid, params) {
      await adminAuth.updateUser(uid, {disabled: params.disabled});
      await adminAuth.setCustomUserClaims(uid, {
        role: params.role,
        approved: params.approved,
      });
    },
  };

  return {
    store,
    auth,
    now: () => Date.now(),
  };
}
