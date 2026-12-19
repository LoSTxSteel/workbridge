// Your business details for the legal pages. Fill these in once and every page updates.
// Leave number, address or ico empty ("") if they don't apply yet: the pages then leave them out.
export const LEGAL = {
  company: "Worksbridge",
  owner: "K P Holmes", // sole trader: the law needs the owner's name beside the trading name
  number: "", // Companies House number, if registered as a limited company
  address: "12 Shafto Way, Newton Aycliffe, DL5 5QP", // business address
  email: "support@worksbridge.co.uk",
  dataEmail: "data@worksbridge.co.uk", // data protection requests: access, correction, deletion, complaints about data
  ico: "ZC329268", // ICO registration number (data protection fee register)
  updated: "19 December 2026",
  refundDays: 14,
};

/** "Worksbridge (company number 123, 1 High St)" with only the parts that are filled in. */
export function legalName() {
  const who = LEGAL.owner ? `${LEGAL.company}, a trading name of ${LEGAL.owner} (sole trader)` : LEGAL.company;
  const extra = [LEGAL.number && `company number ${LEGAL.number}`, LEGAL.address].filter(Boolean).join(", ");
  return extra ? `${who}, ${extra}` : who;
}
