"use server";

import { revalidatePath } from "next/cache";
import { cisDeduction, cisRate } from "@/lib/cis";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type CisState = { error?: string; ok?: string } | undefined;

const MONEY = /^\d{1,9}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function admin() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!business || (role !== "owner" && role !== "admin")) return null;
  return { supabase: await createClient(), businessId: business.id };
}

/** Records a subcontractor payment. The deduction is worked out here from their saved CIS status, never taken from the browser. */
export async function payCis(_: CisState, fd: FormData): Promise<CisState> {
  const a = await admin();
  if (!a) return { error: "Only owners and admins can record CIS payments." };
  const employeeId = String(fd.get("employee_id") ?? "");
  const jobId = String(fd.get("job_id") ?? "");
  const date = String(fd.get("date") ?? "");
  const gross = String(fd.get("gross") ?? "").replace(/[£,\s]/g, "");
  const materials = String(fd.get("materials") ?? "").replace(/[£,\s]/g, "") || "0";
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 100) || null;
  if (!isUuid(employeeId)) return { error: "Please choose a subcontractor." };
  if (!DATE.test(date)) return { error: "Please enter the payment date." };
  if (!MONEY.test(gross) || Number(gross) <= 0) return { error: "Enter their invoice amount excluding VAT, like 1250 or 1250.50." };
  if (!MONEY.test(materials)) return { error: "Materials must be an amount like 200 or 0." };
  if (Number(materials) > Number(gross)) return { error: "Materials can't be more than the invoice amount." };

  const { data: sub } = await a.supabase.from("employees").select("full_name, cis_status").eq("id", employeeId).maybeSingle();
  const rate = cisRate(sub?.cis_status);
  if (!sub || rate === null) return { error: "Set this subcontractor's CIS status on their employee page first." };

  const c = cisDeduction(Number(gross), Number(materials), rate);
  const { error } = await a.supabase.from("transactions").insert({
    business_id: a.businessId, direction: "out", amount: Number(gross), date, category: "Subcontractors", status: "paid",
    description: `CIS payment: ${sub.full_name}`, supplier: sub.full_name, reference, job_id: isUuid(jobId) ? jobId : null,
    employee_id: employeeId, cis_materials: Number(materials), cis_deduction: c.deduction,
  });
  if (error) return { error: "Couldn't save the payment. Please check the details and try again." };
  revalidatePath("/cis");
  revalidatePath("/finances");
  return { ok: `Saved. Pay ${sub.full_name} £${c.payable.toFixed(2)} and keep £${c.deduction.toFixed(2)} for HMRC.` };
}

export async function deleteCisPayment(id: string) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  await a.supabase.from("transactions").delete().eq("id", id).not("cis_deduction", "is", null);
  revalidatePath("/cis");
  revalidatePath("/finances");
}
