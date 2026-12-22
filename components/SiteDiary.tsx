import { X } from "lucide-react";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { DiaryForm } from "@/components/DiaryForm";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { deleteDiaryEntry } from "@/app/(app)/[section]/[id]/actions";

type Entry = { id: string; day: string; note: string; author_name: string; created_at: string };

/** A job's site diary, newest day first, with photos. The database only returns it to staff and the job's team. */
export async function SiteDiary({ jobId, canDelete }: { jobId: string; canDelete: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.from("job_diary").select("id, day, note, author_name, created_at").eq("job_id", jobId).order("day", { ascending: false }).order("created_at", { ascending: false });
  const entries = (data ?? []) as Entry[];
  const { data: photoData } = entries.length
    ? await supabase.from("job_documents").select("id, diary_id, name").in("diary_id", entries.map((e) => e.id)).order("created_at")
    : { data: [] };
  const photos = (photoData ?? []) as { id: string; diary_id: string; name: string }[];

  return (
    <Card title="Site diary" subtitle="What happened each day, with photos. Everyone on this job can add to it." className="lg:col-span-3">
      <DiaryForm jobId={jobId} />
      <ol className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
        {entries.map((e) => (
          <li key={e.id} className="py-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm">
                <span className="font-semibold text-slate-900">{formatDate(new Date(`${e.day}T00:00:00`))}</span>
                {e.author_name && <span className="text-slate-500"> · {e.author_name}</span>}
              </p>
              {canDelete && (
                <form action={deleteDiaryEntry.bind(null, jobId, e.id)}>
                  <SubmitButton aria-label={`Remove the entry for ${e.day}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
                </form>
              )}
            </div>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{e.note}</p>
            {photos.some((p) => p.diary_id === e.id) && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {photos.filter((p) => p.diary_id === e.id).map((p) => (
                  <li key={p.id}>
                    <a href={`/documents/${p.id}?view`} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/documents/${p.id}?view`} alt={p.name} loading="lazy" className="h-24 w-24 rounded-lg bg-slate-100 object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {entries.length === 0 && <li className="py-4 text-sm text-slate-500">Nothing in the diary yet.</li>}
      </ol>
    </Card>
  );
}
