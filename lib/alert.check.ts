import assert from "node:assert/strict";
import { sendAlert } from "./alert";

void (async () => {
  // No key: quietly does nothing. With a key: one plain-text email, and a failure never throws.
  delete process.env.RESEND_API_KEY;
  assert.equal(await sendAlert("x", "y"), false);

  process.env.RESEND_API_KEY = "re_test";
  let sent: { url: string; body: Record<string, unknown> } | null = null;
  globalThis.fetch = (async (url: string, init: RequestInit) => { sent = { url, body: JSON.parse(String(init.body)) }; return new Response("{}", { status: 200 }); }) as typeof fetch;
  assert.equal(await sendAlert("New sign-up", "Business: <b>Acme</b>"), true);
  assert.equal(sent!.url, "https://api.resend.com/emails");
  assert.equal(sent!.body.subject, "[Worksbridge] New sign-up");
  assert.equal(sent!.body.text, "Business: <b>Acme</b>");
  assert.equal("html" in sent!.body, false);

  globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
  assert.equal(await sendAlert("a", "b"), false);
  console.log("alert checks passed");
})();
