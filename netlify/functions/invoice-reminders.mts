// Daily at 09:20 UTC: ask the site to email overdue reminders to customers (for firms that turned them on).
// The work happens in app/api/cron/reminders, which only accepts this call with the server's secret key.
export const config = { schedule: "20 9 * * *" };

export default async () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const site = process.env.URL;
  if (!key || !site || !process.env.RESEND_API_KEY) return new Response("not configured", { status: 200 });
  const res = await fetch(`${site}/api/cron/reminders`, { method: "POST", headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(25000) });
  return new Response(await res.text(), { status: res.ok ? 200 : 500 });
};
