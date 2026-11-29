export function normalizeNamePart(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function buildUsernameKey(firstName: string, lastName: string): string {
  const first = normalizeNamePart(firstName);
  const last = normalizeNamePart(lastName);
  return `${first}_${last}`;
}

export function buildSyntheticEmail(
  firstName: string,
  lastName: string,
): string {
  const first = normalizeNamePart(firstName);
  const last = normalizeNamePart(lastName);
  return `${first}.${last}@cryptoquest.internal`;
}

export function buildDisplayName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, " ");
}

export interface ValidatedCredentials {
  readonly firstName: string;
  readonly lastName: string;
  readonly firstNorm: string;
  readonly lastNorm: string;
  readonly usernameKey: string;
  readonly syntheticEmail: string;
  readonly displayName: string;
  readonly password: string;
}

export function validateSignupInput(
  firstNameRaw: unknown,
  lastNameRaw: unknown,
  passwordRaw: unknown,
): {ok: true; value: ValidatedCredentials} | {ok: false; message: string} {
  if (typeof firstNameRaw !== "string" || typeof lastNameRaw !== "string") {
    return {ok: false, message: "First and last name are required."};
  }
  const firstTrimmed = firstNameRaw.trim();
  const lastTrimmed = lastNameRaw.trim();
  const firstNorm = normalizeNamePart(firstTrimmed);
  const lastNorm = normalizeNamePart(lastTrimmed);

  if (firstNorm.length < 1 || lastNorm.length < 1) {
    return {
      ok: false,
      message: "First and last name must contain alphanumeric characters.",
    };
  }

  if (typeof passwordRaw !== "string" || passwordRaw.length < 6) {
    return {
      ok: false,
      message: "Password must be at least 6 characters.",
    };
  }

  return {
    ok: true,
    value: {
      firstName: firstTrimmed,
      lastName: lastTrimmed,
      firstNorm,
      lastNorm,
      usernameKey: `${firstNorm}_${lastNorm}`,
      syntheticEmail: `${firstNorm}.${lastNorm}@cryptoquest.internal`,
      displayName: buildDisplayName(firstTrimmed, lastTrimmed),
      password: passwordRaw,
    },
  };
}
