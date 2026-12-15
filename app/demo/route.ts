import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// "Look around a demo": logs the visitor in as the demo firm's owner. The database makes that firm read-only
// (businesses.is_demo) and rebuilds its sample data every night.
const DEMO_EMAIL = "demo@worksbridge.co.uk";

const back = (req: Request) => NextResponse.redirect(new URL("/login?error=demo", req.url), 303);

export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return back(req);

  let link = await admin.auth.admin.generateLink({ type: "magiclink", email: DEMO_EMAIL });
  if (link.error) {
    // First visit ever: make the demo owner. Sign-up's database trigger creates its business; setup_demo fills it.
    const { error } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      email_confirm: true,
      password: randomBytes(32).toString("base64url"), // nobody logs in with it: the demo always uses a one-time link
      user_metadata: { full_name: "Demo Owner", business_name: "Demo Groundworks Ltd" },
    });
    if (error) return back(req);
    link = await admin.auth.admin.generateLink({ type: "magiclink", email: DEMO_EMAIL });
    if (link.error) return back(req);
  }
  const userId = link.data.user.id;
  const { error: setupError } = await admin.rpc("setup_demo", { p_user: userId });
  if (setupError) return back(req);

  // A visitor could switch on 2FA for the shared demo login; clear it so the next visitor isn't locked out.
  const { data: factors } = await admin.auth.admin.mfa.listFactors({ userId });
  for (const f of factors?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId, id: f.id });

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
  if (error) return back(req);
  return NextResponse.redirect(new URL("/dashboard", req.url), 303);
}

// A plain visit (a shared link, a search engine) goes to the front page, where the button is.
export function GET(req: Request) {
  return NextResponse.redirect(new URL("/#demo", req.url), 303);
}
