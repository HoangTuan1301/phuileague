"use client";

import { addDays, FIELD_TYPE_LABEL, FIELD_TYPES, todayVN, weekdayLabel } from "@sanbong/shared";
import { LocateFixed, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

type ProvinceOpt = { code: string; name: string; venueCount: number; wards: { name: string; venueCount: number }[] };

export function SearchFilters({ provinces }: { provinces: ProvinceOpt[] }) {
  const tr = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const today = todayVN();
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    next.delete("page");
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  function nearMe() {
    if (!navigator.geolocation) return toast.error(tr("Trình duyệt không hỗ trợ định vị"));
    toast.loading(tr("Đang lấy vị trí…"), { id: "geo" });
    navigator.geolocation.getCurrentPosition(
      (p) => { toast.dismiss("geo"); update({ lat: p.coords.latitude.toFixed(4), lng: p.coords.longitude.toFixed(4), sort: "distance", province: null, ward: null }); },
      () => toast.error(tr("Không lấy được vị trí. Hãy cho phép quyền định vị."), { id: "geo" }),
      { timeout: 8000 },
    );
  }

  const province = sp.get("province") ?? "";
  const wards = provinces.find((p) => p.code === province)?.wards ?? [];
  const hasPos = sp.has("lat");
  const sel = "h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm font-medium text-ink-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

  return (
    <div className={cn("space-y-3 transition-opacity", pending && "opacity-60")}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() || null }); }}>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Tên sân, phường/xã, tên đường…")}
            className="h-11 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </form>
        <button onClick={nearMe} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition",
          hasPos ? "bg-volt text-ink-950" : "border border-ink-200 bg-white text-brand-700 hover:border-brand-400")}>
          <LocateFixed className="size-4" /> {hasPos ? tr("Đang tìm gần bạn") : tr("Sân gần tôi")}
        </button>
        {hasPos && (
          <button onClick={() => update({ lat: null, lng: null, sort: null })} className="flex h-11 items-center justify-center gap-1 rounded-xl px-3 text-sm text-ink-500 hover:bg-ink-100">
            <X className="size-4" /> {tr("Bỏ vị trí")}
          </button>
        )}
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <Select className={sel} value={province} onChange={(e) => update({ province: e.target.value || null, ward: null })} aria-label={tr("Tỉnh/thành")}>
          <option value="">{tr("Toàn miền Bắc")}</option>
          {provinces.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.venueCount})</option>)}
        </Select>
        <Select className={sel} value={sp.get("ward") ?? ""} disabled={!wards.length} onChange={(e) => update({ ward: e.target.value || null })} aria-label={tr("Phường/xã")}>
          <option value="">{province ? tr("Mọi phường/xã") : tr("Phường/xã")}</option>
          {wards.map((w) => <option key={w.name} value={w.name}>{w.name} ({w.venueCount})</option>)}
        </Select>
        <Select className={sel} value={sp.get("type") ?? ""} onChange={(e) => update({ type: e.target.value || null })} aria-label={tr("Loại sân")}>
          <option value="">{tr("Mọi loại sân")}</option>
          {FIELD_TYPES.map((t) => <option key={t} value={t}>{tr(FIELD_TYPE_LABEL[t])}</option>)}
        </Select>
        <Select className={sel} value={sp.get("date") ?? today} onChange={(e) => update({ date: e.target.value })} aria-label={tr("Ngày")}>
          {dates.map((d, i) => <option key={d} value={d}>{i === 0 ? tr("Hôm nay") : i === 1 ? tr("Ngày mai") : tr(weekdayLabel(d))} {d.slice(8)}/{d.slice(5, 7)}</option>)}
        </Select>
        <Select className={cn(sel, sp.get("hour") && "border-brand-500 bg-brand-50 text-brand-800")} value={sp.get("hour") ?? ""} onChange={(e) => update({ hour: e.target.value || null })} aria-label={tr("Giờ")}>
          <option value="">{tr("Giờ bất kỳ")}</option>
          {Array.from({ length: 19 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{tr("Trống lúc")} {h}:00</option>)}
        </Select>
        <Select className={sel} value={sp.get("sort") ?? (hasPos ? "distance" : "rating")} onChange={(e) => update({ sort: e.target.value })} aria-label={tr("Sắp xếp")}>
          <option value="rating">{tr("Đánh giá cao")}</option>
          <option value="price">{tr("Giá thấp nhất")}</option>
          {hasPos && <option value="distance">{tr("Gần nhất")}</option>}
          <option value="name">{tr("Tên A–Z")}</option>
        </Select>
      </div>
    </div>
  );
}
