import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function normalizeNamePart(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function main() {
  const firstName = (process.env.ADMIN_FIRST_NAME || "").trim();
  const lastName = (process.env.ADMIN_LAST_NAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  const firstNorm = normalizeNamePart(firstName);
  const lastNorm = normalizeNamePart(lastName);

  if (!firstNorm || !lastNorm || password.length < 6) {
    console.error(
      "Usage: ADMIN_FIRST_NAME=... ADMIN_LAST_NAME=... ADMIN_PASSWORD=... node scripts/seedAdmin.mjs",
    );
    process.exit(1);
  }

  const email = `${firstNorm}.${lastNorm}@cryptoquest.internal`;
  const usernameKey = `${firstNorm}_${lastNorm}`;
  const displayName = `${firstName} ${lastName}`.replace(/\s+/g, " ");

  const app = initializeApp();
  const auth = getAuth(app);
  const db = getFirestore(app);

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    await auth.updateUser(userRecord.uid, {
      password,
      displayName,
      disabled: false,
    });
    console.log(`Updated existing admin auth user: ${userRecord.uid}`);
  } catch {
    userRecord = await auth.createUser({
      email,
      password,
      displayName,
      disabled: false,
    });
    console.log(`Created admin auth user: ${userRecord.uid}`);
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    role: "admin",
    approved: true,
  });

  const nowMs = Date.now();
  await db
    .collection("users")
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        firstName,
        lastName,
        displayName,
        usernameKey,
        role: "admin",
        status: "approved",
        completedLevels: [],
        currentLevel: 1,
        startedAtMs: null,
        completedAtMs: null,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      },
      { merge: true },
    );

  console.log(`Admin provisioned successfully: ${displayName} (${email})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
