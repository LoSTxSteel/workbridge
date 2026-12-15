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
