import { PayPanel } from "../pay/PayPanel";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

export const metadata = { title: "My pay — Worksbridge" };

/** Your own bank details and pay, if your login is linked to a staff record. */
export default async function MyPayPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const { data: emp } = business
    ? await (await createClient()).from("employees").select("id").eq("business_id", business.id).eq("user_id", me!.userId).maybeSingle()
    : { data: null };
  const y = Number((await searchParams).year);
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">My pay</h1>
        <p className="text-sm text-slate-500">Your bank details and what you&apos;ve been paid. Only you and your employer&apos;s owners, admins and managers can see this.</p>
      </div>
      {emp ? (
        <PayPanel employeeId={emp.id} isStaff={false} year={Number.isInteger(y) && y > 2000 ? y : undefined} basePath="/my-pay" />
      ) : (
        <p className="rounded-lg border border-slate-200 bg-card p-5 text-sm text-slate-600">Your login isn&apos;t linked to a staff record yet. Ask your employer to add your email on your employee page.</p>
      )}
    </div>
  );
}
