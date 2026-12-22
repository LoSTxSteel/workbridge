import assert from "node:assert/strict";
import { safeDocName } from "./docs";

assert.equal(safeDocName("RAMS v2.pdf"), "RAMS-v2.pdf");
assert.equal(safeDocName("../../etc/passwd.pdf"), "etc-passwd.pdf", "no folder tricks");
assert.equal(safeDocName("Photo.JPG"), "Photo.jpg");
assert.equal(safeDocName("virus.exe"), null);
assert.equal(safeDocName("page.html"), null, "no web pages (could run scripts)");
assert.equal(safeDocName("noextension"), null);
assert.equal(safeDocName("£££.pdf"), "document.pdf");
import { withExt } from "./docs";
assert.equal(withExt("LOLER 2026", "a/b/123-cert.pdf"), "LOLER 2026.pdf");
assert.equal(withExt("cert.PDF", "a/b/123-cert.pdf"), "cert.PDF");
console.log("docs checks passed");

import { docType } from "./docs";
assert.equal(docType("a/b/c-photo.JPG"), "image/jpeg");
assert.equal(docType("x.txt"), "text/plain; charset=utf-8");
assert.equal(docType("evil.html"), "application/octet-stream", "unknown types never served as a web page");
console.log("docType checks passed");
