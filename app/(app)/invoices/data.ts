import type { Tone } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

// Page files may only export the page itself, so shared bits live here.
export const STATUS_TONE: Record<string, Tone> = { draft: "grey", sent: "blue", accepted: "green", declined: "red", paid: "green", void: "grey", overdue: "red" };

export type Opt = { value: string; label: string; customer?: string | null };

export async function pickLists() {
  const supabase = await createClient();
  const [c, j] = await Promise.all([
    supabase.from("customers").select("id, company_name").eq("archived", false).order("company_name").limit(1000),
    supabase.from("jobs").select("id, name, customer_id").eq("archived", false).order("name").limit(1000),
  ]);
  return {
    customers: ((c.data ?? []) as { id: string; company_name: string }[]).map((r) => ({ value: r.id, label: r.company_name })),
    jobs: ((j.data ?? []) as { id: string; name: string; customer_id: string | null }[]).map((r) => ({ value: r.id, label: r.name, customer: r.customer_id })),
  };
}

export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
