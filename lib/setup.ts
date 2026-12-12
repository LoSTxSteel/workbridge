// Checks for the first-login business details. UK formats, forgiving about spaces and case.

export type SetupInput = { email: string; phone: string; address: string; company_number: string; no_company: boolean; vat_number: string; no_vat: boolean };
export type SetupRow = { email: string; phone: string; address: string; company_number: string | null; vat_number: string | null };

export function checkSetup(v: SetupInput): { row: SetupRow } | { error: string } {
  const email = v.email.trim().toLowerCase();
  const phone = v.phone.trim();
  const address = v.address.trim();
  const company = v.company_number.replace(/\s/g, "").toUpperCase();
  const vat = v.vat_number.replace(/\s/g, "").toUpperCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "Please enter a valid business email address." };
  const digits = phone.replace(/\D/g, "");
  if (!/^[+\d\s()-]+$/.test(phone) || digits.length < 10 || digits.length > 15) return { error: "Please enter a valid telephone number, e.g. 0113 496 0000 or 07700 900123." };
  if (address.length < 10 || address.length > 500) return { error: "Please enter the full business address, including the postcode." };
  if (!v.no_company && !/^([0-9]{8}|[A-Z]{2}[0-9]{6})$/.test(company)) return { error: "Company number should be 8 characters, e.g. 01234567 or SC123456. If you're a sole trader or partnership, tick “No company number”." };
  if (!v.no_vat && !/^(GB)?([0-9]{9}|[0-9]{12})$/.test(vat)) return { error: "VAT number should be 9 digits, e.g. GB123456789. If you're not VAT registered, tick “Not VAT registered”." };
  return { row: { email, phone, address, company_number: v.no_company ? null : company, vat_number: v.no_vat ? null : vat.startsWith("GB") ? vat : `GB${vat}` } };
}
