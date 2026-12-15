import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Leave the demo (this device only, so other visitors stay in) and go to sign-up. */
export async function GET(req: Request) {
  await (await createClient()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/signup", req.url), 303);
}
