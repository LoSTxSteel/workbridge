import assert from "node:assert/strict";
import { safeDocName } from "./docs";

assert.equal(safeDocName("RAMS v2.pdf"), "RAMS-v2.pdf");
assert.equal(safeDocName("../../etc/passwd.pdf"), "etc-passwd.pdf", "no folder tricks");
assert.equal(safeDocName("Photo.JPG"), "Photo.jpg");
assert.equal(safeDocName("virus.exe"), null);
assert.equal(safeDocName("page.html"), null, "no web pages (could run scripts)");
assert.equal(safeDocName("noextension"), null);
assert.equal(safeDocName("£££.pdf"), "document.pdf");
console.log("docs checks passed");
