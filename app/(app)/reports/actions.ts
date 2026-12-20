"use server";

import { revalidatePath } from "next/cache";
import { accountantPack } from "@/lib/accountantPack";
import { sendEmail } from "@/lib/alert";
import { billingState } from "@/lib/plans";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";

export type PackState = { ok?: string; error?: string } | undefined;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Emails the month's pack to the accountant, remembering their address for next time. Owners and admins only. */
export async function emailAccountantPack(_: PackState, fd: FormData): Promise<PackState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me?.member?.role ?? "")) return { error: "Only owners and admins can send this." };
  if (!billingState(business).hasDocuments) return { error: "The accountant pack is on the Professional plan." };
  const to = String(fd.get("email") ?? "").trim().toLowerCase();
  const month = String(fd.get("month") ?? "");
  if (!EMAIL.test(to) || to.length > 200) return { error: "Check your accountant's email address." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { error: "Choose a month." };
  const supabase = await createClient();
  const { error } = await supabase.from("businesses").update({ accountant_email: to }).eq("id", business.id);
  if (error) return { error: "Couldn't save that email address." };
  const { bytes, filename } = await accountantPack(business.name, month);
  const label = new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const sent = await sendEmail({
    to,
    replyTo: me?.email ?? undefined,
    subject: `${business.name}: accounts for ${label}`,
    text: `Hello,\n\n${business.name} has sent you their figures for ${label} from Worksbridge.\n\nThe attached Excel file starts with a summary (including VAT return guide figures), then sales invoices, payments received, CIS deducted by customers, supplier bills, expenses, CIS paid to subcontractors, staff pay, and unpaid invoices and bills.\n\nAny questions, just reply to this email and it will go to ${me?.email ?? business.name}.\n\nWorksbridge`,
    attachments: [{ filename, content: bytes }],
  });
  revalidatePath("/reports");
  return sent ? { ok: `Sent to ${to}.` } : { error: "The email couldn't be sent. Download the file and attach it yourself for now." };
}
