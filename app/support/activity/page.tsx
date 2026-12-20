import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { ActivityList } from "../ActivityList";
import { loadActivity } from "../data";

export const metadata = { title: "Activity · Support · Worksbridge", robots: { index: false } };

/** Everything support did, and every support-access change and sign-up, across all firms. */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const access = await supportAccess("/support/activity");
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const items = (await loadActivity(500)).filter((a) => !q || [a.action, a.detail, a.business_name, a.by_name].some((v) => v?.toLowerCase().includes(q)));
  return (
    <SupportShell access={access} section="activity">
      <PageTitle title="Account activity" sub="Who did what, to which account, and when. Newest first, up to 500 events.">
        <form className="w-full max-w-xs">
          <input name="q" type="search" defaultValue={q} placeholder="Filter: e.g. refund, suspended, a firm" aria-label="Filter activity"
            className="w-full rounded-md border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900" />
        </form>
      </PageTitle>
      <section className="rounded-lg border border-slate-200 bg-card shadow-sm"><ActivityList items={items} showFirm /></section>
    </SupportShell>
  );
}
