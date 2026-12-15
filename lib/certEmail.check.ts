import assert from "node:assert/strict";
import { emailProblem } from "./certEmail";

assert.equal(emailProblem("site@contractor.co.uk"), null);
assert.ok(emailProblem(""));
assert.ok(emailProblem("not-an-email"));
assert.ok(emailProblem("a@b.com, c@d.com"), "one address only");
assert.ok(emailProblem("a@b.com\nBcc: x@y.com"), "no header tricks");
assert.ok(emailProblem("Bob <bob@x.com>"));
console.log("certificate email checks passed");
