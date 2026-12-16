import assert from "node:assert/strict";
import { cleanQuery, orFilter } from "./search";

assert.equal(cleanQuery("  JCB 3CX "), "JCB 3CX");
assert.equal(cleanQuery("a"), null, "too short");
assert.equal(cleanQuery("x),name.eq.(1"), "x name.eq. 1", "brackets and commas can't break the filter");
assert.equal(cleanQuery('he said "hi"%_*'), "he said hi");
assert.equal(cleanQuery("O'Neill & Sons"), "O'Neill & Sons");
assert.equal(orFilter(["name", "site_address"], "smith"), 'name.ilike."*smith*",site_address.ilike."*smith*"');
console.log("search checks passed");
