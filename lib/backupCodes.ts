import { createHash, randomInt } from "node:crypto";

const ABC = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o/1/l/i mix-ups

/** 5 one-use codes like "k7mp-9qx2-hw4t" (~74 bits each). */
export function makeBackupCodes(n = 5): string[] {
  return Array.from({ length: n }, () =>
    Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join("")).join("-"));
}

/** Tidy what people type: lower case, no spaces or dashes. */
export const cleanCode = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Salted by user id so equal codes for two users hash differently.
export const hashCode = (userId: string, code: string) => createHash("sha256").update(`${userId}:${cleanCode(code)}`).digest("hex");

/** Minutes left before another invite may go to the same person (0 = OK now). */
export function inviteWait(lastSent: string | null | undefined, now = Date.now(), gapMin = 30): number {
  if (!lastSent) return 0;
  const left = gapMin * 60_000 - (now - new Date(lastSent).getTime());
  return left > 0 ? Math.ceil(left / 60_000) : 0;
}
