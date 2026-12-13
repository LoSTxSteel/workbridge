import { redirect } from "next/navigation";

// Employees now use the same login page as everyone else; old links still work.
export default function EmployeeLoginPage() {
  redirect("/login");
}
