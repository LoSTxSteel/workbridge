import assert from "node:assert/strict";
import { cleanCode, hashCode, inviteWait, makeBackupCodes } from "./backupCodes";

const codes = makeBackupCodes();
assert.equal(codes.length, 5);
assert.equal(new Set(codes).size, 5);
for (const c of codes) assert.match(c, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
assert.equal(hashCode("u1", "ABCD-efgh 2345"), hashCode("u1", "abcdefgh2345"));
assert.notEqual(hashCode("u1", "abcd"), hashCode("u2", "abcd"));
assert.equal(cleanCode(" Ab-C d "), "abcd");
const now = Date.parse("2026-12-13T12:00:00Z");
assert.equal(inviteWait(null, now), 0);
assert.equal(inviteWait("2026-12-13T11:59:00Z", now), 29);
assert.equal(inviteWait("2026-12-13T11:30:00Z", now), 0);
assert.equal(inviteWait("2026-12-13T11:45:30Z", now), 16);
console.log("backupCodes ok");
