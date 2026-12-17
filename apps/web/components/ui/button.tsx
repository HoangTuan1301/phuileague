import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800",
  dark: "bg-ink-900 text-white shadow-sm hover:bg-ink-800",
  volt: "bg-volt text-ink-950 shadow-sm shadow-volt/20 hover:bg-volt-dark",
  outline: "border border-ink-200 bg-white text-ink-800 hover:bg-ink-50 hover:border-ink-300",
  ghost: "text-zinc-700 hover:bg-zinc-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
  dangerSoft: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
  admin: "bg-admin text-white shadow-sm hover:bg-admin-700",
  white: "bg-white text-ink-900 hover:bg-ink-50",
  glass: "border border-white/15 bg-white/5 text-white hover:bg-white/10",
};
const sizes = { sm: "h-9 px-3 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-base" };

export type ButtonVariant = keyof typeof variants;

/** Dùng được cho cả <button> lẫn <Link className={buttonVariants(...)}>. */
export function buttonVariants({ variant = "primary", size = "md", className }: { variant?: ButtonVariant; size?: keyof typeof sizes; className?: string } = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
    variants[variant], sizes[size], className,
  );
}

export function Button({
  variant, size, loading, className, children, disabled, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: keyof typeof sizes; loading?: boolean }) {
  return (
    <button className={buttonVariants({ variant, size, className })} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
