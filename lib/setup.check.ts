// Self-check for first-login business details. Run with:  npx tsx lib/setup.check.ts
import assert from "node:assert/strict";
import { checkSetup } from "./setup";

const ok = { email: "Office@Acme.co.uk ", phone: "0113 496 0000", address: "1 High Street, Leeds LS1 1AA", company_number: "0123 4567", no_company: false, vat_number: "123 4567 89", no_vat: false };
assert.deepEqual(checkSetup(ok), { row: { email: "office@acme.co.uk", phone: "0113 496 0000", address: "1 High Street, Leeds LS1 1AA", company_number: "01234567", vat_number: "GB123456789" } });
assert.equal((checkSetup({ ...ok, company_number: "sc123456" }) as { row: { company_number: string } }).row.company_number, "SC123456", "Scottish companies");
assert.deepEqual((checkSetup({ ...ok, company_number: "", no_company: true, vat_number: "", no_vat: true }) as { row: object }).row, { email: "office@acme.co.uk", phone: "0113 496 0000", address: "1 High Street, Leeds LS1 1AA", company_number: null, vat_number: null }, "sole trader, not VAT registered");
assert.ok("error" in checkSetup({ ...ok, company_number: "N/A" }), "junk company number refused");
assert.ok("error" in checkSetup({ ...ok, vat_number: "12345" }), "short VAT refused");
assert.ok("error" in checkSetup({ ...ok, phone: "123" }), "short phone refused");
assert.ok("error" in checkSetup({ ...ok, email: "nope" }));
assert.ok("error" in checkSetup({ ...ok, address: "Leeds" }), "needs a full address");
console.log("setup checks passed");
