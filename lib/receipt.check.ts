import assert from "node:assert/strict";
import { findDate, findTotal, readReceipt } from "./receipt";

const today = "2026-12-18";

const shell = `SHELL HEWORTH
Newton Aycliffe DL5 6XX
VAT No 123 4567 89
Pump 4 DIESEL 41.20 L
£ 62.34
SUBTOTAL 51.95
VAT 20% 10.39
TOTAL £62.34
VISA CONTACTLESS 62.34
17/12/2026 07:42`;
assert.deepEqual(readReceipt(shell, today), { amount: "62.34", date: "2026-12-17", supplier: "Shell", category: "Fuel", description: "Fuel at Shell" });

const screwfix = `Screwfix Direct
Darlington
2x Multi-tool blades 12.99
Sealant 6.49
Sub-total 16.40
VAT 3.28
Total 19.68
Change 0.32
Date: 16 Dec 2026`;
assert.deepEqual(readReceipt(screwfix, today), { amount: "19.68", date: "2026-12-16", supplier: "Screwfix", category: "Materials", description: "Materials from Screwfix" });

// Unknown shop: name from the first line, total from the card line, date with a 2-digit year.
const cafe = `** DAVE'S BUTTY VAN **
Bacon roll 3.50
Tea 1.20
CARD 4.70
15-12-26`;
const c = readReceipt(cafe, today);
assert.equal(c.amount, "4.70");
assert.equal(c.date, "2026-12-15");
assert.equal(c.supplier, "Dave's Butty Van");

// Comma decimals from a blurry scan; a future or ancient date is ignored.
assert.equal(findTotal("TOTAL 23,45"), 23.45);
assert.equal(findDate("01/01/2030", today), undefined);
assert.equal(findDate("01/01/2020", today), undefined);
const blank = readReceipt("", today);
assert.ok(!blank.amount && !blank.date && !blank.supplier, "a blank scan fills nothing in");
console.log("receipt checks passed");
