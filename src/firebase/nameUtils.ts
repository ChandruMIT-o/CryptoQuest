export function normalizeNamePart(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function buildSyntheticEmail(
  firstName: string,
  lastName: string,
): string {
  const first = normalizeNamePart(firstName);
  const last = normalizeNamePart(lastName);
  return `${first}.${last}@cryptoquest.internal`;
}

export function formatOperativeHandle(
  firstName: string,
  lastName: string,
): string {
  return `${firstName.trim()} ${lastName.trim()}`
    .replace(/\s+/g, ' ')
    .toUpperCase();
}
