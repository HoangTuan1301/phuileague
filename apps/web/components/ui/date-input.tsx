"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Popover } from "./popover";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const todayIso = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/**
 * Ô chọn ngày thay cho <input type="date"> gốc (khung lịch của trình duyệt không đồng bộ giao diện).
 * Hiển thị dd/mm/yyyy, giá trị gửi đi vẫn là yyyy-mm-dd. Bấm tiêu đề tháng để chọn năm → tháng nhanh (hợp với ngày sinh).
 */
export function DateInput({
  value, defaultValue, onChange, name, min, max, label, error, className, id, placeholder = "dd/mm/yyyy", clearable,
}: {
  value?: string | null; defaultValue?: string | null; onChange?: (e: { target: { value: string; name?: string } }) => void;
  name?: string; min?: string; max?: string; label?: string; error?: string; className?: string; id?: string;
  placeholder?: string; clearable?: boolean;
}) {
  const tr = useT();
  const lang = useLang();
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = (controlled ? value : inner) ?? "";
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const base = current || (max && max < todayIso() ? max : min && min > todayIso() ? min : todayIso());
  const [view, setView] = useState<{ y: number; m: number; mode: "days" | "months" | "years" }>({ y: +base.slice(0, 4), m: +base.slice(5, 7), mode: "days" });

  const ok = (d: string) => (!min || d >= min) && (!max || d <= max);
  function set(v: string) {
    if (!controlled) setInner(v);
    onChange?.({ target: { value: v, name } });
  }
  function openIt() {
    const b = current || base;
    setView({ y: +b.slice(0, 4), m: +b.slice(5, 7), mode: "days" });
    setOpen((o) => !o);
  }
  const monthName = (m: number) => (lang === "en" ? new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" }) : tr("Th {0}", m));
  const title = lang === "en"
    ? new Date(Date.UTC(view.y, view.m - 1, 1)).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" })
    : tr("Tháng {0}, {1}", view.m, view.y);

  const shift = (k: number) => setView((v) => {
    if (v.mode === "years") return { ...v, y: v.y + k * 12 };
    if (v.mode === "months") return { ...v, y: v.y + k };
    const m = v.m + k;
    return { ...v, y: v.y + Math.floor((m - 1) / 12), m: ((m - 1 + 120) % 12) + 1 };
  });

  const first = new Date(Date.UTC(view.y, view.m - 1, 1)).getUTCDay();
  const lead = (first + 6) % 7;
  const days = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate();
  const yStart = view.y - (((view.y % 12) + 12) % 12);

  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={id ?? name} className="text-sm font-medium text-ink-700">{label}</label>}
      <button
        ref={btn} id={id ?? name} type="button" onClick={openIt} aria-haspopup="dialog" aria-expanded={open}
        className={cn(
          "relative flex h-11 w-full items-center rounded-xl border border-ink-200 bg-white px-3.5 pr-10 text-left text-sm transition hover:border-ink-300",
          "focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15",
          error && "border-red-400", open && "border-brand-500 ring-4 ring-brand-500/15", className, "pr-10",
        )}
      >
        <span className={cn(!current && "text-ink-400")}>{current ? `${current.slice(8)}/${current.slice(5, 7)}/${current.slice(0, 4)}` : placeholder}</span>
        <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
      </button>
      {name && <input type="hidden" name={name} value={current} />}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      <Popover anchor={btn} open={open} onClose={() => setOpen(false)} maxHeight={420} matchWidth={false} className="w-72 p-3">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-lg hover:bg-ink-50" aria-label="‹"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => setView((v) => ({ ...v, mode: v.mode === "days" ? "years" : "days" }))}
            className="rounded-lg px-2 py-1 font-display font-bold hover:bg-ink-50">
            {view.mode === "years" ? `${yStart} – ${yStart + 11}` : view.mode === "months" ? view.y : title}
          </button>
          <button type="button" onClick={() => shift(1)} className="grid size-8 place-items-center rounded-lg hover:bg-ink-50" aria-label="›"><ChevronRight className="size-4" /></button>
        </div>

        {view.mode === "years" && (
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => yStart + i).map((y) => {
              const any = (!min || String(y) >= min.slice(0, 4)) && (!max || String(y) <= max.slice(0, 4));
              return (
                <button key={y} type="button" disabled={!any} onClick={() => setView({ y, m: view.m, mode: "months" })}
                  className={cn("h-10 rounded-xl text-sm font-semibold", y === +current.slice(0, 4) ? "bg-brand-600 text-white" : "hover:bg-brand-50", !any && "text-ink-200")}>
                  {y}
                </button>
              );
            })}
          </div>
        )}
        {view.mode === "months" && (
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const ym = `${view.y}-${pad(m)}`;
              const any = (!min || ym >= min.slice(0, 7)) && (!max || ym <= max.slice(0, 7));
              const on = current.slice(0, 7) === `${view.y}-${pad(m)}`;
              return (
                <button key={m} type="button" disabled={!any} onClick={() => setView({ y: view.y, m, mode: "days" })}
                  className={cn("h-10 rounded-xl text-sm font-semibold", on ? "bg-brand-600 text-white" : "hover:bg-brand-50", !any && "text-ink-200")}>
                  {monthName(m)}
                </button>
              );
            })}
          </div>
        )}
        {view.mode === "days" && (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-400">
              {WEEK.map((h) => <span key={h} className={cn(["T7", "CN"].includes(h) && "text-[#c27c0e]")}>{tr(h)}</span>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
              {Array.from({ length: days }, (_, i) => {
                const d = iso(view.y, view.m, i + 1);
                const can = ok(d);
                return (
                  <button key={d} type="button" disabled={!can} onClick={() => { set(d); setOpen(false); }}
                    className={cn(
                      "h-8 rounded-lg text-sm font-semibold transition",
                      d === current ? "bg-brand-600 text-white" : can ? "hover:bg-brand-50" : "text-ink-200",
                      d === todayIso() && d !== current && "ring-1 ring-brand-400",
                    )}>
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="mt-3 flex justify-between border-t border-ink-100 pt-2 text-sm">
          {clearable ? <button type="button" onClick={() => { set(""); setOpen(false); }} className="rounded-lg px-2 py-1 text-ink-500 hover:bg-ink-50">{tr("Xóa")}</button> : <span />}
          {ok(todayIso()) && (
            <button type="button" onClick={() => { set(todayIso()); setOpen(false); }} className="rounded-lg px-2 py-1 font-semibold text-brand-700 hover:bg-brand-50">{tr("Hôm nay")}</button>
          )}
        </div>
      </Popover>
    </div>
  );
}
