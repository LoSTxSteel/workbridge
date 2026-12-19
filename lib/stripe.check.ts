// Self-check for Stripe helpers. Run with:  npx tsx lib/stripe.check.ts
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { billingStatusFor, isFullRefund, formEncode, verifyStripeSignature } from "./stripe";
import { billingState } from "./plans";

const secret = "whsec_test";
const body = '{"id":"evt_1","type":"checkout.session.completed"}';
const now = 1_800_000_000;
const sign = (t: number, b = body, s = secret) => `t=${t},v1=${createHmac("sha256", s).update(`${t}.${b}`).digest("hex")}`;

assert.equal(verifyStripeSignature(body, sign(now), secret, now), true, "genuine message accepted");
assert.equal(verifyStripeSignature(body + " ", sign(now), secret, now), false, "changed body rejected");
assert.equal(verifyStripeSignature(body, sign(now, body, "whsec_other"), secret, now), false, "wrong secret rejected");
assert.equal(verifyStripeSignature(body, sign(now - 301), secret, now), false, "old (replayed) message rejected");
assert.equal(verifyStripeSignature(body, null, secret, now), false, "missing signature rejected");
assert.equal(verifyStripeSignature(body, "t=abc,v1=xyz", secret, now), false, "garbage rejected");
assert.equal(verifyStripeSignature(body, `${sign(now)},v1=deadbeef`, secret, now), true, "any valid v1 signature accepted");

assert.equal(formEncode({ mode: "subscription", line_items: { 0: { price: "price_1", quantity: 1 } }, x: undefined }).join("&"), "mode=subscription&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1");
assert.equal(billingStatusFor("active"), "active");
assert.equal(billingStatusFor("past_due"), "past_due");
assert.equal(billingStatusFor("canceled"), "canceled");
assert.equal(billingStatusFor("incomplete"), null);

const now2 = new Date("2026-12-10T12:00:00Z");
assert.equal(billingState({ plan: "trial", billing_status: "trialing", trial_ends_at: "2026-12-20T12:00:00Z" }, now2).trialLeft, 10);
assert.equal(billingState({ plan: "trial", billing_status: "trialing", trial_ends_at: "2026-12-09T12:00:00Z" }, now2).ok, false, "expired trial locks");
assert.equal(billingState({ plan: "starter", billing_status: "active", trial_ends_at: null }, now2).hasDocuments, false, "starter has no invoices");
assert.equal(billingState({ plan: "starter", billing_status: "comped", trial_ends_at: null }, now2).hasDocuments, true);
console.log("stripe checks passed");

// Live price IDs map to their plans.
import { planForPrice as pfp } from "./stripe";
assert.deepEqual(pfp("price_1UmWnzRp9Mnmd0BdXDrzN4zQ"), { plan: "business", interval: "month" });
assert.deepEqual(pfp("price_1UmWofRp9Mnmd0BdbZuT5fSQ"), { plan: "starter", interval: "year" });
assert.equal(pfp("price_1UmDiVRzT3vsaHG6Z93Q3tis"), null, "old sandbox price no longer known");
console.log("stripe price checks passed");

assert.equal(isFullRefund({ amount: 35988, amount_refunded: 35988 }), true);
assert.equal(isFullRefund({ refunded: true }), true);
assert.equal(isFullRefund({ amount: 35988, amount_refunded: 1500 }), false); // upgrade difference: plan stays
assert.equal(isFullRefund({ amount: 0, amount_refunded: 0 }), false);
