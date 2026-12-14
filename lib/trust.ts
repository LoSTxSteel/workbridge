// "Remember this device": how long a two-step login lasts before the code is asked for again.

export const TRUST_COOKIE = "wb_trust";
/** Random token of a remembered device; the database keeps only its hash (see trusted_devices). */
export const DEVICE_COOKIE = "wb_device";
export const TRUST_DAYS = 14;
export const UNTRUSTED_HOURS = 12;

type Claims = { sub?: string; aal?: string; amr?: { method: string; timestamp: number }[] };

/** Cookie value for a remembered device: who it's for and when it runs out (ms). */
export const trustValue = (userId: string, now = Date.now()) => `${userId}:${now + TRUST_DAYS * 86_400_000}`;

/** True when a two-step session is too old and the person must log in again. Sessions without 2FA are untouched. */
export function mfaSessionExpired(c: Claims, cookie: string | undefined, now = Date.now()): boolean {
  if (c.aal !== "aal2") return false;
  const at = c.amr?.find((m) => m.method === "totp")?.timestamp;
  if (!at) return false;
  const [who, until] = (cookie ?? "").split(":");
  if (who && who === c.sub && Number(until) > now) return false; // remembered device, still in date
  return now - at * 1000 > UNTRUSTED_HOURS * 3_600_000;
}
