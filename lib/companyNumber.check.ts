import assert from "node:assert/strict";
import { normaliseCompanyNumber as n } from "./companyNumber";

assert.equal(n("01234567"), "01234567");
assert.equal(n("1234567"), "01234567");
assert.equal(n(" 0123 4567 "), "01234567");
assert.equal(n("sc123456"), "SC123456");
assert.equal(n("NI-012345"), "NI012345");
assert.equal(n("0"), null);
assert.equal(n("123456789"), null);
assert.equal(n("ABC12345"), null);
assert.equal(n("SC12345"), null);
assert.equal(n(""), null);
console.log("company number checks passed");
