import { ProOnly } from "@/components/ProOnly";

export default function InvoicesLayout({ children }: { children: React.ReactNode }) {
  return <ProOnly feature="Quotes and invoices">{children}</ProOnly>;
}
