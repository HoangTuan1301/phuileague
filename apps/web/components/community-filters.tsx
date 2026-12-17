"use client";

import { addDays, FIELD_TYPE_LABEL, FIELD_TYPES, LEVEL_LABEL, LEVELS, POSITION_LABEL, POSITIONS, PROVINCES, todayVN, weekdayLabel } from "@sanbong/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

export function CommunityFilters({ tab }: { tab: "keo" | "tuyen" | "cau-thu" }) {
  const tr = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const today = todayVN();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  };
  const sel = "h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm font-medium text-ink-800 focus:border-brand-500 focus:outline-none";
  const date = sp.get("date");

  return (
    <div className={cn("space-y-3 transition-opacity", pending && "opacity-60")}>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <Select className={sel} value={sp.get("province") ?? ""} onChange={(e) => set({ province: e.target.value || null })} aria-label={tr("Khu vực")}>
          <option value="">{tr("Toàn miền Bắc")}</option>
          {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </Select>
        {tab === "keo" && (
          <>
            <Select className={sel} value={sp.get("pitchType") ?? ""} onChange={(e) => set({ pitchType: e.target.value || null })} aria-label={tr("Loại sân")}>
              <option value="">{tr("Mọi loại sân")}</option>
              {FIELD_TYPES.map((t) => <option key={t} value={t}>{tr(FIELD_TYPE_LABEL[t])}</option>)}
            </Select>
            <Select className={sel} value={sp.get("level") ?? ""} onChange={(e) => set({ level: e.target.value || null })} aria-label={tr("Trình độ")}>
              <option value="">{tr("Mọi trình độ")}</option>
              {LEVELS.map((l) => <option key={l} value={l}>{tr(LEVEL_LABEL[l])}</option>)}
            </Select>
          </>
        )}
        {tab !== "keo" && (
          <Select className={sel} value={sp.get("position") ?? ""} onChange={(e) => set({ position: e.target.value || null })} aria-label={tr("Vị trí")}>
            <option value="">{tr("Mọi vị trí")}</option>
            {POSITIONS.filter((p) => p !== "ANY").map((p) => <option key={p} value={p}>{tr(POSITION_LABEL[p])}</option>)}
          </Select>
        )}
      </div>
      {tab !== "cau-thu" && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => set({ date: null })} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", !date ? "bg-ink-900 text-volt" : "bg-white text-ink-700 ring-1 ring-ink-200")}>{tr("Tất cả ngày")}</button>
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => (
            <button key={d} onClick={() => set({ date: d })} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", date === d ? "bg-ink-900 text-volt" : "bg-white text-ink-700 ring-1 ring-ink-200")}>
              {i === 0 ? tr("Hôm nay") : i === 1 ? tr("Ngày mai") : `${tr(weekdayLabel(d))} ${d.slice(8)}/${d.slice(5, 7)}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
