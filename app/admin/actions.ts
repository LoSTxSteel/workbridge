"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const ALLOWED = ["active", "rejected", "suspended"];

// The database itself checks the caller is a Workbridge admin; this just passes the decision on.
export async function reviewBusiness(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ALLOWED.includes(status)) return;
  const supabase = await createClient();
  await supabase.rpc("review_business", { bid: id, new_status: status });
  revalidatePath("/admin");
}

export async function setComplimentary(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("set_complimentary", { bid: id, comped: fd.get("comped") === "1" });
  revalidatePath("/admin");
}
