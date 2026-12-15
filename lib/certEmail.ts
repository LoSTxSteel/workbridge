export const EMAILS_PER_DAY = 30; // per firm, so the send button can't be used for spam

/** Why an email address can't be used, or null if it looks fine. One address only. */
export function emailProblem(to: string): string | null {
  if (!to) return "Enter an email address.";
  if (to.length > 254 || /[\s,;<>]/.test(to) || !/^[^@]+@[^@]+\.[a-z]{2,}$/i.test(to)) return "Check the email address. Send to one address at a time.";
  return null;
}
