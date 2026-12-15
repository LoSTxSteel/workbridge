import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { withExt } from "@/lib/docs";
import { CERT_BUCKET } from "@/lib/plantCerts";

// A certificate link from an email (worksbridge.co.uk/c/<token>). No login: the random 32-character token is the
// permission, it only opens that one certificate, and it stops working after 7 days.
export async function GET(_: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const gone = new NextResponse("This link has expired or isn't valid. Ask the sender for a new one.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return gone;
  const admin = adminClient();
  if (!admin) return gone;
  const { data } = await admin.from("certificate_links").select("expires_at, cert:plant_certificates(name, path)").eq("token", token).maybeSingle();
  const cert = data?.cert as unknown as { name: string; path: string } | null;
  if (!data || !cert || Date.parse(data.expires_at) < Date.now()) return gone;
  const { data: signed } = await admin.storage.from(CERT_BUCKET).createSignedUrl(cert.path, 60, { download: withExt(cert.name, cert.path) });
  if (!signed) return gone;
  return NextResponse.redirect(signed.signedUrl, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
