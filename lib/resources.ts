// Describes each record type (customers, jobs, ...) once. The shared list, form and detail pages
// and the save/delete actions are all driven by these descriptions.
import type { Role } from "@/lib/supabase/server";

export type SectionKey = "customers" | "jobs" | "employees" | "machinery" | "finances" | "vehicles" | "renewals" | "expenses" | "received-invoices" | "kit" | "plant";

export type FieldType = "text" | "textarea" | "email" | "tel" | "date" | "money" | "number" | "select" | "ref" | "checkbox";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  ref?: SectionKey; // for "ref" fields: which section the value points to (spelled out to avoid a circular type)
  hint?: string;
  list?: boolean; // show as a column in the list page
  formHidden?: boolean; // kept in the data (set from the job page or by the app) but not shown on this section's form
  pattern?: { re: string; message: string }; // regex source (plain text so it can go to the browser form); spaces removed before checking
};

export type Resource = {
  table: string;
  title: string; // "Customers"
  singular: string; // "customer"
  titleField: string;
  fields: Field[];
  editRoles: Role[]; // who may add / edit / delete (the database enforces the same rule)
  orderBy: { column: string; ascending: boolean };
  search: string[];
  archivable?: boolean;
};

const STAFF: Role[] = ["owner", "admin", "manager"];
const ADMINS: Role[] = ["owner", "admin"];
const opts = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const JOB_STATUS = opts(["planned", "Planned"], ["in_progress", "In progress"], ["on_hold", "On hold"], ["completed", "Completed"], ["cancelled", "Cancelled"]);
export const EXPENSE_CATEGORIES = ["Materials", "Wages", "Labour", "Subcontractors", "Fuel", "Accommodation", "Plant hire", "Vehicles", "Insurance", "Other costs"];
// Counted as labour in job costs and reports.
export const LABOUR = ["Wages", "Labour", "Subcontractors"];
export const UNITS = ["each", "bags", "tonnes", "m³", "m²", "metres", "litres", "loads", "hours", "days", "nights", "weeks"];
export const INCOME_CATEGORIES = ["Customer payment", "Deposit", "Other income"];

export const RESOURCES = {
  customers: {
    table: "customers",
    title: "Customers",
    singular: "customer",
    titleField: "company_name",
    editRoles: STAFF,
    orderBy: { column: "company_name", ascending: true },
    search: ["company_name", "contact_name", "email", "phone"],
    archivable: true,
    fields: [
      { name: "company_name", label: "Company name", type: "text", required: true, list: true },
      { name: "contact_name", label: "Contact name", type: "text", list: true },
      { name: "phone", label: "Telephone", type: "tel", list: true },
      { name: "email", label: "Email", type: "email", list: true },
      { name: "address", label: "Address", type: "textarea" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  jobs: {
    table: "jobs",
    title: "Jobs",
    singular: "job",
    titleField: "name",
    editRoles: STAFF,
    orderBy: { column: "start_date", ascending: false },
    search: ["name", "site_address"],
    archivable: true,
    fields: [
      { name: "name", label: "Job name", type: "text", required: true, list: true },
      { name: "customer_id", label: "Customer", type: "ref", ref: "customers", list: true },
      { name: "site_address", label: "Site address", type: "textarea", list: true },
      { name: "status", label: "Status", type: "select", options: JOB_STATUS, required: true, list: true },
      { name: "start_date", label: "Start date", type: "date", list: true },
      { name: "due_date", label: "Expected completion", type: "date", list: true },
      { name: "completed_date", label: "Actual completion", type: "date" },
      { name: "customer_paid_on", label: "Customer paid on", type: "date", hint: "Set by the \"Mark customer paid\" button. Clear it if the payment didn't go through." },
      { name: "value", label: "Agreed job value (£)", type: "money", list: true },
      { name: "retention_first_due", label: "First half of retention due back", type: "date", hint: "Usually when the job is finished (practical completion). Only needed if the customer keeps back retention." },
      { name: "retention_final_due", label: "Rest of retention due back", type: "date", hint: "Usually the end of the defects period, often 12 months after completion." },
      { name: "retention_received", label: "Retention received so far (£)", type: "money", hint: "Update this when retention money comes back." },
      { name: "description", label: "Job description", type: "textarea" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  employees: {
    table: "employees",
    title: "Employees",
    singular: "employee",
    titleField: "full_name",
    editRoles: ADMINS,
    orderBy: { column: "full_name", ascending: true },
    search: ["full_name", "job_title", "email"],
    archivable: true,
    fields: [
      { name: "full_name", label: "Name", type: "text", required: true, list: true },
      { name: "job_title", label: "Job title", type: "text", list: true },
      { name: "phone", label: "Telephone", type: "tel", list: true },
      { name: "email", label: "Email", type: "email", hint: "Needed if they'll log in to Worksbridge." },
      {
        name: "employment_status",
        label: "Employment status",
        type: "select",
        required: true,
        list: true,
        options: opts(["employed", "Employed"], ["subcontractor", "Subcontractor"], ["agency", "Agency"], ["left", "Left the business"]),
      },
      {
        name: "cis_status",
        label: "CIS status (subcontractors)",
        type: "select",
        options: opts(["", "Not CIS / not a subcontractor"], ["gross", "Gross: 0% deducted"], ["registered", "Registered: 20% deducted"], ["unregistered", "Not registered: 30% deducted"]),
        hint: "HMRC tells you which one when you verify the subcontractor. Used to work out tax to hold back on the CIS page.",
      },
      { name: "utr", label: "UTR (subcontractors)", type: "text", hint: "Their 10-digit Unique Taxpayer Reference, needed for your monthly CIS return.", pattern: { re: "^\\d{10}$", message: "UTR must be 10 digits." } },
      { name: "start_date", label: "Start date", type: "date" },
      {
        name: "login_role",
        label: "Worksbridge login",
        type: "select",
        options: opts(["", "No login"], ["employee", "Employee — only the jobs they’re on"], ["manager", "Manager — jobs, customers, staff, plant"], ["admin", "Admin — everything, including finances"]),
        hint: "They sign up at /join with the email above. Choose “No login” to remove access.",
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  machinery: {
    table: "hires",
    title: "Plant hire",
    singular: "hire",
    titleField: "machine",
    editRoles: STAFF,
    orderBy: { column: "expected_return", ascending: true },
    search: ["machine", "supplier", "reference"],
    fields: [
      { name: "machine", label: "Plant", type: "text", required: true, list: true },
      {
        name: "machine_type",
        label: "Type",
        type: "select",
        list: true,
        options: opts(["", "—"], ["Excavator", "Excavator"], ["Dumper", "Dumper"], ["Roller", "Roller"], ["Telehandler", "Telehandler"], ["Attachment", "Attachment"], ["Access platform", "Access platform"], ["Temporary equipment", "Temporary equipment"], ["Other", "Other"]),
      },
      { name: "supplier", label: "Hire company", type: "text", list: true },
      { name: "reference", label: "Hire reference", type: "text" },
      { name: "job_id", label: "Job", type: "ref", ref: "jobs", list: true },
      { name: "start_date", label: "Hire start", type: "date", required: true },
      { name: "expected_return", label: "Expected return", type: "date", list: true },
      { name: "actual_return", label: "Actual return", type: "date", hint: "Fill in when it goes back. Until then it counts as on hire." },
      { name: "rate", label: "Hire rate (£)", type: "money", list: true },
      { name: "rate_period", label: "Rate is per", type: "select", required: true, options: opts(["day", "Day"], ["week", "Week"]) },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  finances: {
    table: "transactions",
    title: "Finances",
    singular: "transaction",
    titleField: "description",
    editRoles: ADMINS,
    orderBy: { column: "date", ascending: false },
    search: ["description", "category", "supplier", "reference"],
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "direction", label: "Type", type: "select", required: true, list: true, options: opts(["in", "Money in"], ["out", "Money out"]) },
      { name: "amount", label: "Amount (£)", type: "money", required: true, list: true },
      {
        name: "category",
        label: "Category",
        type: "select",
        required: true,
        list: true,
        options: [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((c) => ({ value: c, label: c })),
      },
      { name: "description", label: "Description", type: "text", list: true },
      { name: "status", label: "Payment status", type: "select", required: true, list: true, options: opts(["paid", "Paid"], ["unpaid", "Not paid yet"]) },
      { name: "due_date", label: "Due date (if not paid yet)", type: "date" },
      { name: "job_id", label: "Job", type: "ref", ref: "jobs" },
      { name: "customer_id", label: "Customer", type: "ref", ref: "customers" },
      { name: "supplier", label: "Supplier", type: "text", formHidden: true },
      { name: "reference", label: "Reference", type: "text" },
      { name: "quantity", label: "How much (quantity)", type: "number", formHidden: true },
      { name: "unit", label: "Unit", type: "select", formHidden: true, options: [{ value: "", label: "—" }, ...UNITS.map((u) => ({ value: u, label: u }))] },
    ],
  },
  vehicles: {
    table: "vehicles",
    title: "Vehicles",
    singular: "vehicle",
    titleField: "registration",
    editRoles: STAFF,
    orderBy: { column: "registration", ascending: true },
    search: ["registration", "make_model"],
    archivable: true,
    fields: [
      { name: "registration", label: "Registration", type: "text", required: true, list: true },
      { name: "make_model", label: "Make and model", type: "text", list: true },
      { name: "mot_due", label: "MOT due", type: "date", list: true },
      { name: "insurance_due", label: "Insurance renewal", type: "date", list: true },
      { name: "tax_due", label: "Road tax due", type: "date", list: true },
      { name: "service_due", label: "Service due", type: "date" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  renewals: {
    table: "renewals",
    title: "Renewals",
    singular: "renewal",
    titleField: "name",
    editRoles: STAFF,
    orderBy: { column: "due_date", ascending: true },
    search: ["name", "provider"],
    archivable: true,
    fields: [
      { name: "name", label: "What needs renewing", type: "text", required: true, list: true, hint: "e.g. Public liability insurance, LOLER inspection on telehandler" },
      {
        name: "category",
        label: "Type",
        type: "select",
        required: true,
        list: true,
        options: opts(["Business insurance", "Business insurance"], ["Equipment inspection", "Equipment inspection"], ["Licence or certificate", "Licence or certificate"], ["Contract", "Contract"], ["Other", "Other"]),
      },
      { name: "due_date", label: "Due date", type: "date", required: true, list: true },
      { name: "provider", label: "Provider", type: "text", list: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  expenses: {
    table: "expenses",
    title: "Expenses",
    singular: "expense",
    titleField: "description",
    editRoles: STAFF,
    orderBy: { column: "date", ascending: false },
    search: ["description", "supplier"],
    archivable: true,
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "description", label: "What was it for", type: "text", required: true, list: true, hint: "e.g. Diesel for the dumper, 20 bags of sharp sand" },
      {
        name: "category",
        label: "Category",
        type: "select",
        required: true,
        list: true,
        options: opts(...(["Fuel", "Materials", "Tools", "Small plant", "PPE and workwear", "Travel and parking", "Food and subsistence", "Vehicle repairs", "Office and phone", "Other"].map((c) => [c, c]) as [string, string][])),
      },
      { name: "amount", label: "Total paid, including VAT (£)", type: "money", required: true, list: true },
      { name: "vat", label: "Of which VAT (£)", type: "money", hint: "From the receipt, if it shows VAT. Leave empty if not." },
      { name: "supplier", label: "Where from", type: "text", hint: "e.g. Travis Perkins, Shell" },
      { name: "job_id", label: "Job", type: "ref", ref: "jobs", list: true, hint: "Linking a job adds this to the job's costs." },
      { name: "employee_id", label: "Who spent it", type: "ref", ref: "employees" },
      {
        name: "paid_with",
        label: "Paid with",
        type: "select",
        required: true,
        options: opts(["company", "Company card or account"], ["own", "Their own money (to pay back)"], ["cash", "Petty cash"]),
      },
      {
        name: "status",
        label: "Status",
        type: "select",
        required: true,
        list: true,
        options: opts(["approved", "Recorded (owed back if they used their own money)"], ["paid_back", "Paid back"], ["rejected", "Rejected (not counted)"], ["submitted", "Submitted (old: not counted yet)"]),
        hint: "Recorded expenses go into Finances as money out. If they paid with their own money it shows as owed to them until you mark it paid back.",
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  "received-invoices": {
    table: "bills",
    title: "Received invoices",
    singular: "received invoice",
    titleField: "supplier",
    editRoles: ADMINS,
    orderBy: { column: "due_date", ascending: true },
    search: ["supplier", "invoice_number", "notes"],
    archivable: true,
    fields: [
      { name: "supplier", label: "Who sent it", type: "text", required: true, list: true, hint: "The supplier or subcontractor who sent you the invoice, e.g. Travis Perkins, Speedy Hire" },
      { name: "invoice_number", label: "Their invoice number", type: "text", list: true },
      { name: "invoice_date", label: "Invoice date", type: "date", required: true },
      { name: "due_date", label: "Pay by", type: "date", list: true, hint: "Shows on your Reminders as it gets close." },
      { name: "amount", label: "Total to pay, including VAT (£)", type: "money", required: true, list: true },
      { name: "vat", label: "Of which VAT (£)", type: "money" },
      { name: "category", label: "Category", type: "select", required: true, options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })) },
      { name: "job_id", label: "Job", type: "ref", ref: "jobs", hint: "Once paid, it counts towards this job's costs." },
      { name: "status", label: "Status", type: "select", required: true, list: true, options: opts(["unpaid", "Not paid yet"], ["paid", "Paid"]), hint: "Set to Paid when you've paid it. It's then added to Finances as money out for you, so don't add it there too." },
      { name: "paid_date", label: "Date paid", type: "date", hint: "Leave empty to use today." },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  kit: {
    table: "kit",
    title: "Kit inspections",
    singular: "item",
    titleField: "name",
    editRoles: STAFF,
    orderBy: { column: "next_inspection", ascending: true },
    search: ["name", "serial_number", "inspected_by"],
    archivable: true,
    fields: [
      { name: "name", label: "Item", type: "text", required: true, list: true, hint: "e.g. Harness 3, Petzl lanyard, 2-leg chain sling" },
      {
        name: "kind",
        label: "Type",
        type: "select",
        required: true,
        list: true,
        options: opts(...(["Harness", "Lanyard", "Fall arrest block", "Lifting chains or slings", "Lifting accessory", "Ladder or steps", "Scaffold tower", "Other"].map((c) => [c, c]) as [string, string][])),
      },
      { name: "serial_number", label: "Serial or ID number", type: "text", list: true },
      {
        name: "inspect_every_months",
        label: "Inspect every",
        type: "select",
        required: true,
        options: opts(["1", "Month"], ["3", "3 months (heavy use)"], ["6", "6 months (usual for harnesses)"], ["12", "12 months"]),
      },
      { name: "next_inspection", label: "Next inspection due", type: "date", list: true, hint: "Worked out for you each time you add an inspection below. Shows on your Reminders." },
      { name: "retire_by", label: "Replace by (end of life)", type: "date", hint: "From the maker's label or manual, e.g. harnesses often 5 to 10 years." },
      {
        name: "status",
        label: "Status",
        type: "select",
        required: true,
        options: opts(["in_use", "OK to use"], ["quarantined", "Do not use (failed or damaged)"], ["retired", "Retired"]),
        hint: "Set for you by the latest inspection (fail = Do not use). Change it if it gets damaged in between.",
      },
      { name: "notes", label: "Notes", type: "textarea", hint: "Faults found, repairs, where it's kept." },
    ],
  },
  plant: {
    table: "plant",
    title: "Owned plant",
    singular: "machine",
    titleField: "name",
    editRoles: STAFF,
    orderBy: { column: "name", ascending: true },
    search: ["name", "make_model", "serial_number", "fleet_number"],
    archivable: true,
    fields: [
      { name: "name", label: "Machine", type: "text", required: true, list: true, hint: "e.g. JCB 3CX, 6t forward tip dumper, Benford roller" },
      {
        name: "plant_type",
        label: "Type",
        type: "select",
        list: true,
        options: opts(["", "—"], ...(["Excavator", "Dumper", "Roller", "Telehandler", "Access platform", "Lifting equipment", "Attachment", "Small plant", "Other"].map((c) => [c, c]) as [string, string][])),
      },
      { name: "make_model", label: "Make and model", type: "text", list: true },
      { name: "serial_number", label: "Serial number", type: "text" },
      { name: "fleet_number", label: "Fleet or ID number", type: "text", list: true },
      { name: "exam_due", label: "Next thorough examination or inspection due", type: "date", list: true, hint: "e.g. LOLER every 12 months (6 for lifting people). Shows on your Reminders." },
      { name: "service_due", label: "Service due", type: "date", list: true },
      { name: "notes", label: "Notes", type: "textarea", hint: "Hours, faults, where it's kept." },
    ],
  },
} satisfies Record<SectionKey, Resource>;


export function getResource(section: string): Resource | null {
  return section in RESOURCES ? (RESOURCES as Record<string, Resource>)[section] : null;
}

/** Select string for list/detail queries, including the names of linked records. */
export function selectFor(r: Resource): string {
  const refs = r.fields
    .filter((f) => f.type === "ref" && f.ref)
    .map((f) => {
      const target = RESOURCES[f.ref!];
      return `${f.name}_ref:${target.table}(${target.titleField})`;
    });
  return ["*", ...refs].join(",");
}
