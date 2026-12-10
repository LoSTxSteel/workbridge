"use client";

import { useFormStatus } from "react-dom";

// A form button that reacts the instant it's clicked: shows a spinner and can't be double-clicked while saving.
export function SubmitButton({ className = "", children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending || rest.disabled} aria-busy={pending} className={`${className} inline-flex items-center justify-center gap-1.5 disabled:cursor-wait disabled:opacity-60`}>
      {pending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}
