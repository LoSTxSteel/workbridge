// One password rule for sign-up, joining a team, resetting and changing a password.
// Length matters most (NCSC: three random words is a good password), plus a block on the passwords attackers try first.

export const PASSWORD_HINT = "At least 10 characters, with letters and numbers. Three random words work well.";

const COMMON = [
  "password", "passw0rd", "qwerty", "qwertyuiop", "letmein", "welcome", "iloveyou", "admin", "abc123", "monkey",
  "dragon", "football", "liverpool", "arsenal", "chelsea", "manchester", "sunshine", "princess", "trustno1", "master",
  "worksbridge", "groundworks", "builder", "changeme", "default", "summer", "winter", "london",
];

/** Why a password isn't good enough, or undefined if it's fine. `avoid` = things it must not contain, like the email or business name. */
export function passwordProblem(pw: string, avoid: string[] = []): string | undefined {
  if (pw.length < 10) return "Password must be at least 10 characters.";
  if (pw.length > 72) return "Password must be 72 characters or fewer.";
  if (!/[a-z]/i.test(pw) || !/[^a-z]/i.test(pw)) return "Use a mix of letters and numbers (or symbols) in your password.";
  const plain = pw.toLowerCase().replace(/[^a-z]/g, "");
  if (/^(.)\1+$/.test(pw) || /^(0123456789|1234567890|abcdefghij)/.test(pw.toLowerCase())) return "That password is too easy to guess.";
  if (COMMON.some((w) => plain.includes(w) && plain.length - w.length < 4)) return "That password is too common. Try three random words, like ladder-pebble-orange7.";
  for (const a of avoid) {
    const bit = a.toLowerCase().split("@")[0].replace(/[^a-z0-9]/g, "");
    if (bit.length >= 4 && pw.toLowerCase().replace(/[^a-z0-9]/g, "").includes(bit)) return "Don't use your name, email or business name in your password.";
  }
}
