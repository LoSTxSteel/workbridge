import assert from "node:assert/strict";
import { documentEmail, looksLikeEmail, reminderEmail, reminderStep } from "./customerEmail";

assert.equal(reminderStep(0), 0, "due today: no reminder yet");
assert.equal(reminderStep(1), 1);
assert.equal(reminderStep(6), 1);
assert.equal(reminderStep(7), 2);
assert.equal(reminderStep(20), 3);
assert.equal(reminderStep(90), 4, "never more than 4");

assert.equal(looksLikeEmail("accounts@northgate.co.uk"), true);
assert.equal(looksLikeEmail("a@b"), false);
assert.equal(looksLikeEmail("x@y.com, z@w.com"), false, "one address only");

const firm = { name: "Hartley Groundworks", email: "a@h.co.uk", phone: null, bank_details: "Sort 20-00-00 Acc 12345678" };
const e = documentEmail({ firm, kind: "invoice", number: "INV-0042", amount: 1234.5, dueDate: "21 Jan 2027", contact: "Sarah", message: "" });
assert.equal(e.subject, "Invoice INV-0042 from Hartley Groundworks");
assert.ok(e.text.includes("£1,234.50, by 21 Jan 2027") && e.text.includes("Payment reference: INV-0042"));
const c = documentEmail({ firm, kind: "credit_note", number: "CN-0001", amount: 300, dueDate: null, contact: null, message: "" });
assert.ok(c.subject.startsWith("Credit note CN-0001") && !c.text.includes("How to pay"), "credit notes don't ask for payment");
const r = reminderEmail({ firm, number: "INV-0042", balance: 900, dueDate: "1 Dec 2026", daysOverdue: 14, step: 3, contact: null });
assert.ok(r.subject.startsWith("Overdue:") && r.text.includes("14 days overdue"));
console.log("customer email checks passed");
