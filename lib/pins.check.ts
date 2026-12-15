import assert from "node:assert/strict";
import { tabsFor, togglePin } from "./pins";

assert.deepEqual(togglePin([], "/cis"), ["/cis"]);
assert.deepEqual(togglePin(["/cis", "/jobs"], "/cis"), ["/jobs"]);

const items = ["/dashboard", "/jobs", "/calendar", "/cis", "/reports", "/expenses"].map((href) => ({ href }));
const defaults = ["/dashboard", "/jobs", "/calendar", "/expenses"];
// No pins: the usual tabs.
assert.deepEqual(tabsFor(items, [], defaults).map((t) => t.href), defaults);
// Pins come first and push defaults off the end, with no repeats.
assert.deepEqual(tabsFor(items, ["/cis", "/jobs"], defaults).map((t) => t.href), ["/cis", "/jobs", "/dashboard", "/calendar"]);
// A pin to a page this person can't open is ignored.
assert.deepEqual(tabsFor(items, ["/billing"], defaults).map((t) => t.href), defaults);
console.log("pin checks passed");
