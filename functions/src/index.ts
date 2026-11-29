import {initializeApp} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {getFirestore} from "firebase-admin/firestore";
import {setGlobalOptions} from "firebase-functions";
import {
  type CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";
import {
  adminListUsers as adminListUsersSvc,
  adminUpdateUserStatus,
  checkLoginStatus as checkLoginStatusSvc,
  getProfile as getProfileSvc,
  signupUser,
} from "./services/authService.js";
import {createFirebaseDeps} from "./services/firebaseDeps.js";
import {
  adminDevSolveChamber as adminDevSolveChamberSvc,
  adminGetDevData as adminGetDevDataSvc,
  getChamberData as getChamberDataSvc,
  submitChamberAnswer,
} from "./services/puzzleService.js";
import {AppError} from "./services/types.js";

setGlobalOptions({maxInstances: 10});

const app = initializeApp();
const db = getFirestore(app);
const adminAuth = getAuth(app);
const deps = createFirebaseDeps(db, adminAuth);

function requireAuthUid(request: CallableRequest<unknown>): string {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  return request.auth.uid;
}

async function runService<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    if (err instanceof AppError) {
      throw new HttpsError(err.code, err.message);
    }
    throw new HttpsError("internal", "Unexpected server error.");
  }
}

export const signup = onCall(async (request) => {
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    signupUser(deps, {
      firstName: data.firstName,
      lastName: data.lastName,
      password: data.password,
    }),
  );
});

export const checkLoginStatus = onCall(async (request) => {
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    checkLoginStatusSvc(deps, {
      firstName: data.firstName,
      lastName: data.lastName,
    }),
  );
});

export const getProfile = onCall(async (request) => {
  const uid = requireAuthUid(request);
  return runService(() => getProfileSvc(deps, uid));
});

export const getChamberData = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    getChamberDataSvc(deps, uid, Number(data.level)),
  );
});

export const submitAnswer = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    submitChamberAnswer(deps, uid, Number(data.level), data.payload),
  );
});

export const adminListUsers = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() => adminListUsersSvc(deps, uid, data.statusFilter));
});

export const adminApproveUsers = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    adminUpdateUserStatus(deps, uid, {
      uids: data.uids,
      action: "approve",
    }),
  );
});

export const adminRejectUsers = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    adminUpdateUserStatus(deps, uid, {
      uids: data.uids,
      action: "reject",
    }),
  );
});

export const adminGetDevData = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    adminGetDevDataSvc(deps, uid, Number(data.level)),
  );
});

export const adminDevSolveChamber = onCall(async (request) => {
  const uid = requireAuthUid(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  return runService(() =>
    adminDevSolveChamberSvc(deps, uid, Number(data.level)),
  );
});
