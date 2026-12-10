// Realistic DEMONSTRATION data for the Phase 1 prototype.
// Every date is relative to "today" so the dashboard always looks current.
// shortcut: hard-coded demo data, replaced by Supabase queries in Phase 2/3.
import { addDays } from "./dates";

export type JobStatus = "On track" | "At risk" | "Delayed" | "Starting soon";

export type Job = {
  id: string;
  name: string;
  customer: string;
  location: string;
  start: Date;
  due: Date;
  status: JobStatus;
  value: number;
  team: string[];
};

export type Hire = {
  id: string;
  machine: string;
  type: string;
  supplier: string;
  job: string;
  start: Date;
  returnDue: Date;
  dailyRate: number;
};

export type Employee = {
  id: string;
  name: string;
  role: string;
  workingToday: boolean;
  clockedIn: boolean;
  job?: string;
  timesheetMissing: boolean;
};

export type ReminderCategory =
  | "Machinery hire"
  | "Vehicle MOT"
  | "Vehicle insurance"
  | "Business insurance"
  | "Qualification"
  | "Training"
  | "Inspection"
  | "Job deadline"
  | "Customer invoice"
  | "Supplier payment"
  | "Timesheet";

export type Reminder = {
  id: string;
  title: string;
  detail: string;
  category: ReminderCategory;
  due: Date;
  href: string;
};

export type Transaction = {
  date: Date;
  direction: "in" | "out";
  amount: number;
  category: string;
};

export type Invoice = {
  id: string;
  customer: string;
  issued: Date;
  due: Date;
  amount: number;
  paidOn?: Date;
};

// Small seeded random generator so the demo numbers are the same on every load.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMERS = [
  "Harlow Homes Ltd",
  "Kingsmead Developments",
  "Northfield Council",
  "Brightwater Retail Parks",
  "Oakridge Estates",
  "M. Patel & Sons",
];

export function getDemoData(today: Date) {
  const d = (n: number) => addDays(today, n);
  const rand = seeded(101);

  const jobs: Job[] = [
    { id: "J-1042", name: "Riverside estate drainage", customer: "Harlow Homes Ltd", location: "Chelmsford, CM2", start: d(-38), due: d(12), status: "On track", value: 86_500, team: ["Dan Hughes", "Liam Carter", "Sam Okafor"] },
    { id: "J-1047", name: "Car park resurfacing", customer: "Brightwater Retail Parks", location: "Colchester, CO4", start: d(-16), due: d(3), status: "At risk", value: 42_300, team: ["Ryan Moss", "Tom Price"] },
    { id: "J-1051", name: "Plot 14–22 foundations", customer: "Kingsmead Developments", location: "Braintree, CM7", start: d(-24), due: d(-2), status: "Delayed", value: 128_000, team: ["Dan Hughes", "Josh Bell", "Kieran Shaw", "Ali Rahman"] },
    { id: "J-1053", name: "School access road", customer: "Northfield Council", location: "Witham, CM8", start: d(-9), due: d(41), status: "On track", value: 64_750, team: ["Liam Carter", "Ali Rahman"] },
    { id: "J-1056", name: "Garden landscaping & patio", customer: "Oakridge Estates", location: "Maldon, CM9", start: d(4), due: d(18), status: "Starting soon", value: 18_900, team: ["Tom Price"] },
  ];

  const hires: Hire[] = [
    { id: "H-301", machine: "13t tracked excavator", type: "Excavator", supplier: "Eastern Plant Hire", job: "Plot 14–22 foundations", start: d(-24), returnDue: d(-1), dailyRate: 185 },
    { id: "H-305", machine: "6t forward tipping dumper", type: "Dumper", supplier: "Eastern Plant Hire", job: "Riverside estate drainage", start: d(-30), returnDue: d(2), dailyRate: 65 },
    { id: "H-309", machine: "120 vibrating roller", type: "Roller", supplier: "Speedy Lift & Shift", job: "Car park resurfacing", start: d(-10), returnDue: d(5), dailyRate: 48 },
    { id: "H-312", machine: "JCB 540-140 telehandler", type: "Telehandler", supplier: "County Access Hire", job: "Plot 14–22 foundations", start: d(-14), returnDue: d(16), dailyRate: 140 },
    { id: "H-314", machine: "Hydraulic breaker attachment", type: "Attachment", supplier: "Eastern Plant Hire", job: "School access road", start: d(-6), returnDue: d(22), dailyRate: 35 },
  ];

  const employees: Employee[] = [
    { id: "E-01", name: "Dan Hughes", role: "Site foreman", workingToday: true, clockedIn: true, job: "Plot 14–22 foundations", timesheetMissing: false },
    { id: "E-02", name: "Liam Carter", role: "Groundworker", workingToday: true, clockedIn: true, job: "Riverside estate drainage", timesheetMissing: false },
    { id: "E-03", name: "Sam Okafor", role: "Plant operator", workingToday: true, clockedIn: false, job: "Riverside estate drainage", timesheetMissing: true },
    { id: "E-04", name: "Ryan Moss", role: "Groundworker", workingToday: true, clockedIn: true, job: "Car park resurfacing", timesheetMissing: false },
    { id: "E-05", name: "Tom Price", role: "Landscaper", workingToday: true, clockedIn: true, job: "Car park resurfacing", timesheetMissing: false },
    { id: "E-06", name: "Josh Bell", role: "Labourer", workingToday: true, clockedIn: true, job: "Plot 14–22 foundations", timesheetMissing: false },
    { id: "E-07", name: "Kieran Shaw", role: "Plant operator", workingToday: false, clockedIn: false, timesheetMissing: true },
    { id: "E-08", name: "Ali Rahman", role: "Groundworker", workingToday: true, clockedIn: false, job: "School access road", timesheetMissing: false },
    { id: "E-09", name: "Chloe Grant", role: "Office manager", workingToday: true, clockedIn: true, timesheetMissing: false },
  ];

  // Invoices: one or two a week for the past year. Most are paid ~2–5 weeks after issue;
  // a few recent ones are paid late, which creates the overdue invoices.
  const invoices: Invoice[] = [];
  for (let day = -400, n = 1; day <= 0; day += 3 + Math.floor(rand() * 4), n++) {
    const issued = d(day);
    const amount = Math.round((6_000 + rand() * 16_000) / 10) * 10;
    const payDelay = 14 + Math.floor(rand() * 21);
    const paid = day < -75 || (day + payDelay <= 0 && n % 7 !== 0);
    invoices.push({
      id: `INV-${String(n).padStart(4, "0")}`,
      customer: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)],
      issued,
      due: d(day + 30),
      amount,
      paidOn: paid ? d(day + payDelay) : undefined,
    });
  }

  const transactions: Transaction[] = invoices
    .filter((i) => i.paidOn)
    .map((i) => ({ date: i.paidOn!, direction: "in" as const, amount: i.amount, category: "Customer payment" }));

  for (let day = -365; day <= 0; day++) {
    const date = d(day);
    const weekday = date.getDay();
    if (weekday === 5) transactions.push({ date, direction: "out", amount: 7_800 + Math.round(rand() * 1_400), category: "Labour" });
    if (weekday >= 1 && weekday <= 5 && rand() > 0.55) transactions.push({ date, direction: "out", amount: 300 + Math.round(rand() * 3_200), category: "Materials" });
    if (weekday === 1) transactions.push({ date, direction: "out", amount: 420 + Math.round(rand() * 260), category: "Fuel" });
    if (weekday === 3) transactions.push({ date, direction: "out", amount: 1_100 + Math.round(rand() * 1_500), category: "Machinery hire" });
    if (date.getDate() === 1) transactions.push({ date, direction: "out", amount: 1_850, category: "Vehicles & insurance" });
  }

  const reminders: Reminder[] = [
    { id: "R-1", title: "13t excavator hire overdue", detail: "Eastern Plant Hire · Plot 14–22 foundations", category: "Machinery hire", due: d(-1), href: "/machinery#H-301" },
    { id: "R-3", title: "Missing timesheets", detail: "Sam Okafor, Kieran Shaw · last week", category: "Timesheet", due: d(-2), href: "/timesheets" },
    { id: "R-4", title: "Dumper hire ends", detail: "6t dumper · Riverside estate drainage", category: "Machinery hire", due: d(2), href: "/machinery#H-305" },
    { id: "R-5", title: "Car park resurfacing deadline", detail: "Brightwater Retail Parks", category: "Job deadline", due: d(3), href: "/jobs#J-1047" },
    { id: "R-6", title: "Ford Transit MOT expires", detail: "Reg. KX21 BHD", category: "Vehicle MOT", due: d(5), href: "/vehicles#KX21BHD" },
    { id: "R-7", title: "CPCS card expires", detail: "Sam Okafor · 360° excavator (A59)", category: "Qualification", due: d(6), href: "/employees#E-03" },
    { id: "R-8", title: "Supplier payment due", detail: "Travis Perkins account · £4,215", category: "Supplier payment", due: d(7), href: "/finances" },
    { id: "R-9", title: "LOLER inspection due", detail: "Telehandler JCB 540-140", category: "Inspection", due: d(11), href: "/machinery#H-312" },
    { id: "R-10", title: "Van insurance renewal", detail: "Isuzu D-Max · KR70 TFE", category: "Vehicle insurance", due: d(14), href: "/vehicles#KR70TFE" },
    { id: "R-11", title: "First aid at work refresher", detail: "Dan Hughes", category: "Training", due: d(21), href: "/employees#E-01" },
    { id: "R-12", title: "Public liability insurance renewal", detail: "£10m policy · Hiscox", category: "Business insurance", due: d(28), href: "/settings" },
  ];

  // Overdue customer invoices come straight from the invoice list, so the two always agree.
  for (const i of invoices) {
    if (i.paidOn || i.due >= d(0)) continue;
    reminders.push({
      id: `R-${i.id}`,
      title: `Invoice ${i.id} overdue`,
      detail: `${i.customer} · £${i.amount.toLocaleString("en-GB")}`,
      category: "Customer invoice",
      due: i.due,
      href: `/invoices#${i.id}`,
    });
  }

  return { jobs, hires, employees, invoices, transactions, reminders };
}

export type DemoData = ReturnType<typeof getDemoData>;
