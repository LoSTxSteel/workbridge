import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { AccidentForm } from "../forms";

export default async function ReportAccidentPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!role) notFound();
  const staff = role !== "employee";
  const supabase = await createClient();
  const { data } = staff
    ? await supabase.from("jobs").select("id, name").eq("archived", false).order("name")
    : await supabase.from("my_assigned_jobs").select("id, name").order("name");
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/safety" className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden />Health &amp; safety</Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Report an accident or near miss</h1>
        <p className="mt-1 text-sm text-slate-600">Record every accident, however small. It takes about a minute. Only owners and admins can read the accident book.</p>
      </div>
      <AccidentForm jobs={(data ?? []) as { id: string; name: string }[]} showRiddor={role === "owner" || role === "admin"} />
    </div>
  );
}
