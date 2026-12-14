import { ProOnly } from "@/components/ProOnly";

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return <ProOnly feature="Reports">{children}</ProOnly>;
}
