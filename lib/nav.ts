import {
  Bell,
  Briefcase,
  Clock,
  FileText,
  HardHat,
  LayoutDashboard,
  PoundSterling,
  Settings,
  Tractor,
  Truck,
  Users,
} from "lucide-react";

export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/employees", label: "Employees", icon: HardHat },
  { href: "/timesheets", label: "Timesheets", icon: Clock },
  { href: "/machinery", label: "Machinery hire", icon: Tractor },
  { href: "/vehicles", label: "Vehicles", icon: Truck },
  { href: "/finances", label: "Finances", icon: PoundSterling },
  { href: "/invoices", label: "Quotes & invoices", icon: FileText },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Which build phase each not-yet-built section arrives in. */
export const COMING_IN: Record<string, string> = {
  jobs: "Phase 3",
  customers: "Phase 3",
  employees: "Phase 3",
  timesheets: "Phase 3",
  machinery: "Phase 3",
  vehicles: "Phase 3",
  finances: "Phase 3",
  invoices: "Phase 5",
  reminders: "Phase 4",
  settings: "Phase 2",
};
