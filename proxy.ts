import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

// Runs before every page: keeps the user's login session fresh by renewing expired tokens.
export async function proxy(request: NextRequest) {
  request.headers.set("x-pathname", request.nextUrl.pathname); // lets layouts know which page is open
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  // Visitors who aren't logged in see the public front page at "/"; logged-in users get their dashboard.
  if (request.nextUrl.pathname === "/" && !data?.claims) {
    const front = NextResponse.rewrite(new URL("/home", request.url), { request });
    response.cookies.getAll().forEach((c) => front.cookies.set(c));
    return front;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
