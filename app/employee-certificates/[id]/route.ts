import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { withExt } from "@/lib/docs";

// Opens the photo of a card or ticket (to view in the page, or ?download=1 to save it).
// Managers and the person themselves can see it (the database decides) if they may see it; only then is a 60-second link made.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });
  const { data } = await (await createClient()).from("employee_certificates").select("path, name").eq("id", id).maybeSingle();
  const admin = adminClient();
  if (!data?.path || !admin) return new NextResponse("Not found", { status: 404 });
  const download = req.nextUrl.searchParams.has("download");
  const { data: signed } = await admin.storage.from("job-documents").createSignedUrl(data.path, 60, download ? { download: withExt(data.name, data.path) } : undefined);
  if (!signed) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(signed.signedUrl);
}
