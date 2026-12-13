import assert from "node:assert/strict";
import { documentEmailHtml, EMAIL_RE, escapeHtml } from "./email";

assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
const html = documentEmailHtml({ business: "Bob <script>", kind: "invoice", number: "INV-0001", amount: "£1,200.00", dueDate: "1 Jan 2027", message: "Hi <b>Sam</b>", replyTo: "bob@x.co" });
assert.ok(!html.includes("<script>") && !html.includes("<b>Sam"), "user text is escaped");
assert.ok(html.includes("INV-0001") && html.includes("Please pay by 1 Jan 2027") && html.includes("reply to this email"));
assert.ok(documentEmailHtml({ business: "B", kind: "quote", number: "QUO-1", amount: "£1", dueDate: "2 Jan", message: "", replyTo: null }).includes("Valid until 2 Jan"));
for (const ok of ["a@b.co", "sam.smith@site.co.uk"]) assert.ok(EMAIL_RE.test(ok), ok);
for (const bad of ["a@b", "a b@c.co", "a@b.co, c@d.co", "<a@b.co>"]) assert.ok(!EMAIL_RE.test(bad), bad);
console.log("email checks passed");
