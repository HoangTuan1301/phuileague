import { cn } from "@/lib/utils";
import type { InputHTMLAttributes } from "react";

export function Input({ label, error, className, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const inputId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={inputId} className="text-sm font-medium text-ink-700">{label}</label>}
      <input
        id={inputId}
        className={cn(
          "h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm transition placeholder:text-ink-400",
          "focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15",
          error && "border-red-400 focus:border-red-500 focus:ring-red-500/15",
          className,
        )}
        aria-invalid={!!error}
        {...props}
      />
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
