"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n/core";
import { useLang, useSetLang } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Cờ vẽ bằng SVG (Windows không hiển thị emoji cờ). */
export function Flag({ lang, className }: { lang: Lang; className?: string }) {
  if (lang === "vi") {
    return (
      <svg viewBox="0 0 20 20" className={cn("size-5 rounded-full shadow-sm ring-1 ring-black/10", className)} aria-hidden>
        <circle cx="10" cy="10" r="10" fill="#da251d" />
        <polygon fill="#ffdd00" points="10.00,4.93 11.26,8.80 15.33,8.80 12.03,11.20 13.29,15.07 10.00,12.67 6.71,15.07 7.97,11.20 4.67,8.80 8.74,8.80" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className={cn("size-5 rounded-full shadow-sm ring-1 ring-black/10", className)} aria-hidden>
      <defs><clipPath id="uk-c"><circle cx="10" cy="10" r="10" /></clipPath></defs>
      <g clipPath="url(#uk-c)">
        <svg x="-5" y="0" width="30" height="20" viewBox="0 0 60 30" preserveAspectRatio="none">
          <clipPath id="uk-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
          <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
          <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#uk-t)" stroke="#C8102E" strokeWidth="4" />
          <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
          <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
        </svg>
      </g>
    </svg>
  );
}

const OPTIONS: { lang: Lang; label: string }[] = [
  { lang: "vi", label: "Tiếng Việt" },
  { lang: "en", label: "English" },
];

export function LanguageSwitcher() {
  const lang = useLang();
  const { set, pending } = useSetLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={lang === "vi" ? "Ngôn ngữ: Tiếng Việt" : "Language: English"}
        className={cn("grid size-9 place-items-center rounded-full transition hover:bg-white/10", pending && "opacity-60")}>
        <Flag lang={lang} />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-44 animate-fade-up overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-xl whitespace-normal">
          {OPTIONS.map((o) => (
            <button key={o.lang} onClick={() => { setOpen(false); if (o.lang !== lang) set(o.lang); }}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium text-ink-800 hover:bg-ink-50">
              <Flag lang={o.lang} /> <span className="flex-1">{o.label}</span>
              {o.lang === lang && <Check className="size-4 text-brand-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
