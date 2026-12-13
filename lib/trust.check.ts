import assert from "node:assert/strict";
import { mfaSessionExpired, trustValue } from "./trust";

const now = Date.parse("2026-12-13T12:00:00Z");
const hoursAgo = (h: number) => Math.floor((now - h * 3_600_000) / 1000);
const c = (h: number) => ({ sub: "u1", aal: "aal2", amr: [{ method: "password", timestamp: hoursAgo(h) }, { method: "totp", timestamp: hoursAgo(h) }] });

assert.equal(mfaSessionExpired(c(2), undefined, now), false, "fresh code");
assert.equal(mfaSessionExpired(c(13), undefined, now), true, "older than 12 hours, not remembered");
assert.equal(mfaSessionExpired(c(13), trustValue("u1", now - 13 * 3_600_000), now), false, "remembered device");
assert.equal(mfaSessionExpired(c(24 * 15), trustValue("u1", now - 15 * 86_400_000), now), true, "remembered, but 14 days passed");
assert.equal(mfaSessionExpired(c(13), trustValue("someone-else", now), now), true, "cookie for another person doesn't count");
assert.equal(mfaSessionExpired({ sub: "u1", aal: "aal1" }, undefined, now), false, "no 2FA: untouched");
console.log("trust checks passed");
