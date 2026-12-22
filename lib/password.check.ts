import assert from "node:assert/strict";
import { passwordProblem } from "./password";

const bad = (pw: string, avoid: string[] = []) => assert.ok(passwordProblem(pw, avoid), `should refuse: ${pw}`);
const good = (pw: string, avoid: string[] = []) => assert.equal(passwordProblem(pw, avoid), undefined, `should accept: ${pw}`);

bad("short1");
bad("onlyletterslong"); // no number or symbol
bad("1234567890"); // no letter
bad("Password123!");
bad("Qwerty12345");
bad("Liverpool1!");
bad("aaaaaaaaaa");
bad("kennysmith99", ["kennysmith@outlook.com"]);
bad("AcmeGround2024", ["x@y.com", "Acme Groundworks", "Acme"]);
bad("x".repeat(73) + "1");

good("ladder-pebble-orange7");
good("Tr4ctor&Diggers");
good("purple monkey dishwasher 9"); // contains a common word but far longer than it
good("kenny2026brick", ["bob@outlook.com", "Smith Groundworks"]);
console.log("password checks passed");

import { inPwnedRange } from "./password";
const reply = "0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n00D4F6E8FA6EECAD2A3AA415EEC418D38EC:0\r\n011053FD0102E94D6AE2F8B83D76FAF94F6:12";
assert.equal(inPwnedRange(reply, "0018a45c4d1def81644b54ab7f969b88d65"), true, "found, any case");
assert.equal(inPwnedRange(reply, "00D4F6E8FA6EECAD2A3AA415EEC418D38EC"), false, "padding row (count 0) is not a match");
assert.equal(inPwnedRange(reply, "FFFFF6E8FA6EECAD2A3AA415EEC418D38EC"), false, "not in the list");
console.log("pwned checks passed");
