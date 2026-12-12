// Your business details for the legal pages. Fill these in once and every page updates.
// Leave number, address or ico empty ("") if they don't apply yet: the pages then leave them out.
export const LEGAL = {
  company: "Worksbridge",
  number: "", // Companies House number, if registered as a limited company
  address: "", // registered office or business address
  email: "kenneththesteel@outlook.com",
  ico: "", // ICO registration number, once registered
  updated: "12 December 2026",
  refundDays: 14,
};

/** "Worksbridge (company number 123, 1 High St)" with only the parts that are filled in. */
export function legalName() {
  const extra = [LEGAL.number && `company number ${LEGAL.number}`, LEGAL.address].filter(Boolean).join(", ");
  return extra ? `${LEGAL.company} (${extra})` : LEGAL.company;
}
