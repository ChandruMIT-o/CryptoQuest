import {
  signInWithEmailAndPassword,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './config';
import { buildSyntheticEmail } from './nameUtils';

export type UserRole = 'player' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface OperativeProfile {
  readonly uid: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly status: ApprovalStatus;
  readonly completedLevels: number[];
  readonly currentLevel: number;
  readonly startedAtMs: number | null;
  readonly completedAtMs: number | null;
}

export interface AdminUserSummary {
  readonly uid: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly status: ApprovalStatus;
  readonly completedLevels: number[];
  readonly currentLevel: number;
  readonly createdAtMs: number;
}

export interface ChamberDataResponse<TData = unknown, TPost = unknown> {
  readonly level: number;
  readonly data: TData;
  readonly alreadySolved: boolean;
  readonly postSolveData?: TPost;
}

export interface SubmitAnswerResponse<TPost = unknown> {
  readonly solved: boolean;
  readonly passkey?: string;
  readonly code?: string;
  readonly errorLabel?: string;
  readonly postSolveData?: TPost;
  readonly completedLevels?: number[];
  readonly currentLevel?: number;
}

export interface AdminDevDataResponse<TDev = unknown> {
  readonly level: number;
  readonly devData: TDev;
}

export interface AdminDevSolveResponse<TDev = unknown> {
  readonly solved: boolean;
  readonly devData: TDev;
  readonly completedLevels: number[];
  readonly currentLevel: number;
}

const signupCallable = httpsCallable<
  { firstName: string; lastName: string; password: string },
  { uid: string; status: 'pending'; displayName: string }
>(functions, 'signup');

const checkLoginStatusCallable = httpsCallable<
  { firstName: string; lastName: string },
  { status: ApprovalStatus | 'not_found' }
>(functions, 'checkLoginStatus');

const getProfileCallable = httpsCallable<void, OperativeProfile>(
  functions,
  'getProfile',
);

const getChamberDataCallable = httpsCallable<
  { level: number },
  ChamberDataResponse
>(functions, 'getChamberData');

const submitAnswerCallable = httpsCallable<
  { level: number; payload: unknown },
  SubmitAnswerResponse
>(functions, 'submitAnswer');

const adminListUsersCallable = httpsCallable<
  { statusFilter?: ApprovalStatus },
  { users: AdminUserSummary[] }
>(functions, 'adminListUsers');

const adminApproveUsersCallable = httpsCallable<
  { uids: string[] },
  { updatedCount: number; updatedUids: string[]; status: ApprovalStatus }
>(functions, 'adminApproveUsers');

const adminRejectUsersCallable = httpsCallable<
  { uids: string[] },
  { updatedCount: number; updatedUids: string[]; status: ApprovalStatus }
>(functions, 'adminRejectUsers');

const adminGetDevDataCallable = httpsCallable<
  { level: number },
  AdminDevDataResponse
>(functions, 'adminGetDevData');

const adminDevSolveChamberCallable = httpsCallable<
  { level: number },
  AdminDevSolveResponse
>(functions, 'adminDevSolveChamber');

export async function signUpOperative(params: {
  firstName: string;
  lastName: string;
  password: string;
}) {
  const res = await signupCallable(params);
  return res.data;
}

export async function signInOperative(params: {
  firstName: string;
  lastName: string;
  password: string;
}): Promise<UserCredential> {
  const email = buildSyntheticEmail(params.firstName, params.lastName);
  return signInWithEmailAndPassword(auth, email, params.password);
}

export async function signOutOperative(): Promise<void> {
  await signOut(auth);
}

export async function checkOperativeLoginStatus(params: {
  firstName: string;
  lastName: string;
}) {
  const res = await checkLoginStatusCallable(params);
  return res.data;
}

export async function fetchOperativeProfile(): Promise<OperativeProfile> {
  const res = await getProfileCallable();
  return res.data;
}

export async function fetchChamberData<TData = unknown, TPost = unknown>(
  level: number,
): Promise<ChamberDataResponse<TData, TPost>> {
  const res = await getChamberDataCallable({ level });
  return res.data as ChamberDataResponse<TData, TPost>;
}

export async function submitChamberAnswer<TPost = unknown>(
  level: number,
  payload: unknown,
): Promise<SubmitAnswerResponse<TPost>> {
  const res = await submitAnswerCallable({ level, payload });
  return res.data as SubmitAnswerResponse<TPost>;
}

export async function adminFetchUsers(statusFilter?: ApprovalStatus) {
  const res = await adminListUsersCallable({ statusFilter });
  return res.data.users;
}

export async function adminApproveUsers(uids: string[]) {
  const res = await adminApproveUsersCallable({ uids });
  return res.data;
}

export async function adminRejectUsers(uids: string[]) {
  const res = await adminRejectUsersCallable({ uids });
  return res.data;
}

export async function adminFetchDevData<TDev = unknown>(
  level: number,
): Promise<AdminDevDataResponse<TDev>> {
  const res = await adminGetDevDataCallable({ level });
  return res.data as AdminDevDataResponse<TDev>;
}

export async function adminDevSolve<TDev = unknown>(
  level: number,
): Promise<AdminDevSolveResponse<TDev>> {
  const res = await adminDevSolveChamberCallable({ level });
  return res.data as AdminDevSolveResponse<TDev>;
}
