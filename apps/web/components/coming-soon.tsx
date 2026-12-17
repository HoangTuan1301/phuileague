import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "./ui/button";
import { getT } from "@/lib/i18n/server";

export async function ComingSoon({
  eyebrow, title, highlight, intro, phase, features, children,
}: {
  eyebrow: string; title: string; highlight: string; intro: string; phase: string;
  features: { icon: React.ElementType; title: string; text: string }[]; children?: React.ReactNode;
}) {
  const tr = await getT();
  return (
    <div>
      <section className="relative overflow-hidden bg-ink-900">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-xs font-bold text-amber-300">
            <Sparkles className="size-3.5" /> {tr("Sắp ra mắt ·")} {phase}
          </span>
          <p className="mt-5 font-display text-sm font-semibold uppercase tracking-wider text-volt">{eyebrow}</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-bold leading-tight text-white sm:text-5xl">{title} <span className="italic text-volt">{highlight}</span></h1>
          <p className="mt-4 max-w-2xl text-ink-200">{intro}</p>
          <Link href="/san" className={buttonVariants({ variant: "volt", className: "mt-8" })}>{tr("Trong lúc chờ — đặt sân ngay")} <ArrowRight className="size-4" /></Link>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-ink-100 bg-white p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-ink-900 text-volt"><f.icon className="size-5" /></span>
              <h3 className="mt-4 font-sans text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{f.text}</p>
            </div>
          ))}
        </div>
        {children}
      </section>
    </div>
  );
}
