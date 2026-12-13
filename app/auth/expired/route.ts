import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Two-step login ran out: sign out (route handlers can clear cookies; pages can't) and ask to log in again.
export async function GET(request: NextRequest) {
  await (await createClient()).auth.signOut();
  return NextResponse.redirect(new URL("/login?expired=1", request.url));
}
