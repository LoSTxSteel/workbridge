import { Logo } from "@/components/AppShell";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <Logo />
        <span className="text-xl font-bold tracking-wide text-slate-900">WORKBRIDGE</span>
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-card p-6 shadow-sm sm:p-8">{children}</div>
      <p className="mt-6 text-sm text-slate-500">Everything your business needs. All in one place.</p>
      <p className="mt-2 text-xs text-slate-400">
        <a href="/privacy" className="hover:text-slate-600">Privacy</a> · <a href="/terms" className="hover:text-slate-600">Terms</a>
      </p>
    </div>
  );
}
