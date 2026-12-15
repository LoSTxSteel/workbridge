import assert from "node:assert/strict";
import { GUIDE_GROUPS, GUIDES } from "./guides";

// Every guide has a unique web address, belongs to a listed group and has something in it.
const slugs = new Set<string>();
for (const g of GUIDES) {
  assert.match(g.slug, /^[a-z0-9-]+$/, g.slug);
  assert.ok(!slugs.has(g.slug), `duplicate guide ${g.slug}`);
  slugs.add(g.slug);
  assert.ok((GUIDE_GROUPS as readonly string[]).includes(g.group), `${g.slug}: unknown group ${g.group}`);
  assert.ok(g.sections.length > 0 && g.sections.every((s) => s.text?.length || s.steps?.length || s.points?.length), `${g.slug}: empty section`);
}
// The calculator page links here.
assert.ok(slugs.has("cis"));
console.log(`guide checks passed (${GUIDES.length} guides)`);
