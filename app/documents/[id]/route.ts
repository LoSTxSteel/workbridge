import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

// Opens a job document. The person's own database access decides if they may see it;
// only then does the server make a link that works for 60 seconds.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });
  const { data } = await (await createClient()).from("job_documents").select("path, name").eq("id", id).maybeSingle();
  const admin = adminClient();
  if (!data || !admin) return new NextResponse("Not found", { status: 404 });
  const { data: signed } = await admin.storage.from("job-documents").createSignedUrl(data.path, 60, req.nextUrl.searchParams.has("view") ? undefined : { download: data.name }); // ?view: show in the browser (photos)
  if (!signed) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(signed.signedUrl);
}
