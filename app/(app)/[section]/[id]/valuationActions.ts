"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nextValuation, valuationSummary } from "@/lib/valuations";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type ValState = { error?: string; ok?: string } | undefined;
const money = (v: FormDataEntryValue | null) => { const s = String(v ?? "").replace(/[£,\s]/g, ""); return s === "" ? NaN : Number(s); };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function admin(jobId: string) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!business || (role !== "owner" && role !== "admin") || !isUuid(jobId)) return null;
  return { supabase: await createClient(), businessId: business.id };
}

export async function addVariation(jobId: string, _: ValState, fd: FormData): Promise<ValState> {
  const a = await admin(jobId);
  if (!a) return { error: "Only owners and admins can add variations." };
  const description = String(fd.get("description") ?? "").trim().slice(0, 1000);
  const amount = money(fd.get("amount"));
  if (!description) return { error: "Describe the variation." };
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 10_000_000) return { error: "Enter the amount (use a minus sign for an omission)." };
  const { count } = await a.supabase.from("job_variations").select("id", { count: "exact", head: true }).eq("job_id", jobId);
  const status = fd.get("status") === "approved" ? "approved" : "pending";
  const { error } = await a.supabase.from("job_variations").insert({ business_id: a.businessId, job_id: jobId, ref: `V${(count ?? 0) + 1}`, description, amount: Math.round(amount * 100) / 100, status });
  if (error) return { error: "Couldn't save the variation. Please try again." };
  revalidatePath(`/jobs/${jobId}`);
  return { ok: "Variation added." };
}

export async function setVariationStatus(jobId: string, id: string, status: "pending" | "approved" | "rejected") {
  const a = await admin(jobId);
  if (!a || !isUuid(id) || !["pending", "approved", "rejected"].includes(status)) return;
  await a.supabase.from("job_variations").update({ status }).eq("id", id).eq("job_id", jobId);
  revalidatePath(`/jobs/${jobId}`);
}

/** Records a valuation and makes a draft invoice for the increase since the last one. */
export async function createValuation(jobId: string, _: ValState, fd: FormData): Promise<ValState> {
  const a = await admin(jobId);
  if (!a) return { error: "Only owners and admins can do valuations." };
  const day = String(fd.get("valued_on") ?? "");
  if (!DATE.test(day)) return { error: "Enter the valuation date." };
  const retention = String(fd.get("retention_rate") ?? "").trim();
  const retentionRate = retention === "" ? null : Number(retention);
  if (retentionRate !== null && !(retentionRate >= 0 && retentionRate <= 20)) return { error: "Retention must be between 0% and 20%." };

  const [jobQ, varQ, valQ, bizQ] = await Promise.all([
    a.supabase.from("jobs").select("name, value, customer_id").eq("id", jobId).maybeSingle(),
    a.supabase.from("job_variations").select("amount, status").eq("job_id", jobId),
    a.supabase.from("job_valuations").select("number, contract_done, variations_done, previous").eq("job_id", jobId),
    a.supabase.from("businesses").select("payment_terms_days").eq("id", a.businessId).maybeSingle(),
  ]);
  const job = jobQ.data;
  if (!job) return { error: "Job not found." };
  if (!job.customer_id) return { error: "Add a customer to this job first (Details tab), so the invoice knows who to bill." };
  const n = (rows: Record<string, unknown>[] | null) => (rows ?? []).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "status" ? v : Number(v)])));
  const s = valuationSummary(Number(job.value ?? 0), n(varQ.data) as never, n(valQ.data) as never);
  const v = nextValuation(s, money(fd.get("contract_done")), money(fd.get("variations_done")) || 0);
  if ("error" in v) return { error: v.error };

  const due = new Date(Date.now() + Number(bizQ.data?.payment_terms_days ?? 30) * 86_400_000).toISOString().slice(0, 10);
  const { data: inv, error: invErr } = await a.supabase.from("documents")
    .insert({ business_id: a.businessId, kind: "invoice", customer_id: job.customer_id, job_id: jobId, issue_date: day, due_date: due, retention_rate: retentionRate, notes: `Valuation No. ${s.nextNumber}. Gross value of work to date £${v.gross.toFixed(2)}, less previous valuations £${s.previous.toFixed(2)}.` })
    .select("id").single();
  if (invErr?.code === "42501") return { error: "Invoices are on the Professional plan. Upgrade on the Plan & billing page." };
  if (invErr || !inv) return { error: "Couldn't create the invoice. Please try again." };
  const { error: lineErr } = await a.supabase.from("document_lines").insert({ business_id: a.businessId, document_id: inv.id, position: 0, description: `${job.name}: Valuation No. ${s.nextNumber}, work done to ${day.split("-").reverse().join("/")}`, quantity: 1, unit_price: v.thisValuation, vat_rate: 20 });
  const { error: valErr } = lineErr ? { error: lineErr } : await a.supabase.from("job_valuations")
    .insert({ business_id: a.businessId, job_id: jobId, number: s.nextNumber, valued_on: day, contract_done: money(fd.get("contract_done")), variations_done: money(fd.get("variations_done")) || 0, previous: s.previous, notes: String(fd.get("notes") ?? "").trim().slice(0, 2000), invoice_id: inv.id });
  if (valErr) {
    await a.supabase.from("documents").delete().eq("id", inv.id); // don't leave a half-made draft behind
    return { error: valErr.code === "23505" ? "Someone else just added a valuation. Refresh and try again." : "Couldn't save the valuation. Please try again." };
  }
  revalidatePath(`/jobs/${jobId}`);
  redirect(`/invoices/${inv.id}`);
}

/** Removes the latest valuation, and its invoice if that's still a draft. Earlier ones stay (later ones build on them). */
export async function deleteLastValuation(jobId: string, id: string) {
  const a = await admin(jobId);
  if (!a || !isUuid(id)) return;
  const { data: all } = await a.supabase.from("job_valuations").select("id, number, invoice_id").eq("job_id", jobId).order("number", { ascending: false }).limit(1);
  const last = all?.[0];
  if (!last || last.id !== id) return;
  if (last.invoice_id) {
    const { data: inv } = await a.supabase.from("documents").select("status").eq("id", last.invoice_id).maybeSingle();
    if (inv && inv.status !== "draft") return; // sent invoice: credit it instead
    if (inv) await a.supabase.from("documents").delete().eq("id", last.invoice_id).eq("status", "draft");
  }
  await a.supabase.from("job_valuations").delete().eq("id", id);
  revalidatePath(`/jobs/${jobId}`);
}
