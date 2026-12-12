import {
  BarChart3,
  CreditCard,
  Bell,
  CalendarClock,
  Briefcase,
  FileText,
  HardHat,
  Landmark,
  LayoutDashboard,
  PoundSterling,
  Settings,
  ShieldCheck,
  Tractor,
  Truck,
  Users,
} from "lucide-react";
import type { Role } from "@/lib/supabase/server";

const ALL: Role[] = ["owner", "admin", "manager", "employee"];
const STAFF: Role[] = ["owner", "admin", "manager"];
const ADMINS: Role[] = ["owner", "admin"];

// The menu only shows what each role can use; the database enforces the same rules.
export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: STAFF },
  { href: "/jobs", label: "Jobs", icon: Briefcase, roles: STAFF },
  { href: "/customers", label: "Customers", icon: Users, roles: STAFF },
  { href: "/employees", label: "Employees", icon: HardHat, roles: STAFF },
  { href: "/my-jobs", label: "My jobs", icon: Briefcase, roles: ["employee"] as Role[] },
  { href: "/machinery", label: "Machinery hire", icon: Tractor, roles: STAFF },
  { href: "/vehicles", label: "Vehicles", icon: Truck, roles: STAFF },
  { href: "/renewals", label: "Renewals", icon: CalendarClock, roles: STAFF },
  { href: "/finances", label: "Finances", icon: PoundSterling, roles: ADMINS },
  { href: "/cis", label: "CIS", icon: Landmark, roles: ADMINS },
  { href: "/invoices", label: "Quotes & invoices", icon: FileText, roles: ADMINS },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ADMINS },
  { href: "/reminders", label: "Reminders", icon: Bell, roles: STAFF },
  { href: "/billing", label: "Plan & billing", icon: CreditCard, roles: ADMINS },
  { href: "/settings", label: "Settings", icon: Settings, roles: ADMINS },
  { href: "/account", label: "Account & security", icon: ShieldCheck, roles: ALL },
];

/** Which build phase each not-yet-built section arrives in. */
export const COMING_IN: Record<string, string> = {};
