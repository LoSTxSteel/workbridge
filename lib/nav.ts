import {
  BarChart3,
  CreditCard,
  Bell,
  CalendarClock,
  CalendarDays,
  Palmtree,
  Briefcase,
  FileText,
  HardHat,
  Landmark,
  LayoutDashboard,
  PoundSterling,
  Receipt,
  Settings,
  ShieldCheck,
  FileInput,
  Anchor,
  Tractor,
  Truck,
  Construction,
  Wallet,
  Banknote,
  Users,
  ClipboardList,
  ShieldAlert,
} from "lucide-react";
import type { Role } from "@/lib/supabase/server";

const ALL: Role[] = ["owner", "admin", "manager", "employee"];
const STAFF: Role[] = ["owner", "admin", "manager"];
const ADMINS: Role[] = ["owner", "admin"];

// The menu only shows what each role can use; the database enforces the same rules.
export const NAV: { href: string; label: string; icon: typeof Briefcase; roles: Role[]; group: string; pro?: true }[] = [ // pro: Professional plan and up
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL, group: "Work" },
  { href: "/jobs", label: "Jobs", icon: Briefcase, roles: STAFF, group: "Work" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, roles: ALL, group: "Work" },
  { href: "/rota", label: "Rota", icon: ClipboardList, roles: ALL, group: "Work" },
  { href: "/customers", label: "Customers", icon: Users, roles: STAFF, group: "Work" },
  { href: "/safety", label: "Health & safety", icon: ShieldAlert, roles: ALL, group: "Work" },
  { href: "/leave", label: "Leave", icon: Palmtree, roles: ALL, group: "Team and kit" },
  { href: "/employees", label: "Employees", icon: HardHat, roles: STAFF, group: "Team and kit" },
  { href: "/my-jobs", label: "My jobs", icon: Briefcase, roles: ["employee"], group: "Work" },
  { href: "/plant", label: "Owned plant", icon: Construction, roles: STAFF, group: "Team and kit" },
  { href: "/machinery", label: "Plant hire", icon: Tractor, roles: STAFF, group: "Team and kit" },
  { href: "/vehicles", label: "Vehicles", icon: Truck, roles: STAFF, group: "Team and kit" },
  { href: "/kit", label: "Kit inspections", icon: Anchor, roles: STAFF, group: "Team and kit" },
  { href: "/renewals", label: "Renewals", icon: CalendarClock, roles: STAFF, group: "Team and kit" },
  { href: "/finances", label: "Finances", icon: PoundSterling, roles: ADMINS, group: "Money" },
  { href: "/expenses", label: "Expenses", icon: Receipt, roles: ALL, group: "Money" },
  { href: "/cis", label: "CIS", icon: Landmark, roles: ADMINS, group: "Money" },
  { href: "/invoices", label: "Quotes & invoices", icon: FileText, roles: ADMINS, group: "Money", pro: true },
  { href: "/received-invoices", label: "Received invoices", icon: FileInput, roles: ADMINS, group: "Money" },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ADMINS, group: "Money", pro: true },
  // Pay has its own section. Staff pay only shows for owners, admins and managers (the database enforces who sees what).
  { href: "/my-pay", label: "My pay", icon: Wallet, roles: ALL, group: "Pay" },
  { href: "/staff-pay", label: "Staff pay", icon: Banknote, roles: STAFF, group: "Pay" },
  { href: "/reminders", label: "Reminders", icon: Bell, roles: ALL, group: "Business" },
  { href: "/billing", label: "Plan & billing", icon: CreditCard, roles: ADMINS, group: "Business" },
  { href: "/settings", label: "Settings", icon: Settings, roles: ADMINS, group: "Business" },
  { href: "/account", label: "Account & security", icon: ShieldCheck, roles: ALL, group: "Business" },
];

/** Which build phase each not-yet-built section arrives in. */
export const COMING_IN: Record<string, string> = {};
