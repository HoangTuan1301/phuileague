"use client";

import { addDays, FIELD_TYPE_LABEL, FIELD_TYPES, PROVINCES, todayVN, weekdayLabel } from "@sanbong/shared";
import { CalendarDays, Clock, LocateFixed, MapPin, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

export function HeroSearch() {
  const tr = useT();
  const router = useRouter();
  const today = todayVN();
  const [province, setProvince] = useState("ha-noi");
  const [type, setType] = useState("");
  const [date, setDate] = useState(today);
  const [hour, setHour] = useState("");
  const [locating, setLocating] = useState(false);
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  function nearMe() {
    if (!navigator.geolocation) return toast.error(tr("Trình duyệt không hỗ trợ định vị"));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => router.push(`/san?lat=${pos.coords.latitude.toFixed(4)}&lng=${pos.coords.longitude.toFixed(4)}&sort=distance`),
      () => { setLocating(false); toast.error(tr("Không lấy được vị trí. Hãy cho phép quyền định vị.")); },
      { timeout: 8000 },
    );
  }

  const field = "h-12 w-full appearance-none rounded-xl border-0 bg-ink-50 pl-10 pr-3 text-sm font-semibold text-ink-800 focus:outline-none focus:ring-2 focus:ring-brand-500";
  const icon = "pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-brand-600";
  return (
    <div className="rounded-2xl bg-white p-2 shadow-2xl shadow-black/40">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = new URLSearchParams({ province, date, ...(type && { type }), ...(hour && { hour }) });
          router.push(`/san?${q}`);
        }}
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_0.9fr_auto]"
      >
        <label className="relative">
          <MapPin className={icon} />
          <Select value={province} onChange={(e) => setProvince(e.target.value)} className={field} aria-label={tr("Tỉnh/thành")}>
            {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </Select>
        </label>
        <label className="relative">
          <Users className={icon} />
          <Select value={type} onChange={(e) => setType(e.target.value)} className={field} aria-label={tr("Loại sân")}>
            <option value="">{tr("Mọi loại sân")}</option>
            {FIELD_TYPES.map((t) => <option key={t} value={t}>{tr(FIELD_TYPE_LABEL[t])}</option>)}
          </Select>
        </label>
        <label className="relative">
          <CalendarDays className={icon} />
          <Select value={date} onChange={(e) => setDate(e.target.value)} className={field} aria-label={tr("Ngày")}>
            {dates.map((d, i) => (
              <option key={d} value={d}>{i === 0 ? tr("Hôm nay") : i === 1 ? tr("Ngày mai") : tr(weekdayLabel(d))}, {d.slice(8)}/{d.slice(5, 7)}</option>
            ))}
          </Select>
        </label>
        <label className="relative">
          <Clock className={icon} />
          <Select value={hour} onChange={(e) => setHour(e.target.value)} className={field} aria-label={tr("Giờ")}>
            <option value="">{tr("Giờ bất kỳ")}</option>
            {Array.from({ length: 18 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{h}:00</option>)}
          </Select>
        </label>
        <Button type="submit" size="lg" className="h-12 sm:col-span-2 lg:col-span-1"><Search className="size-4" /> {tr("Tìm sân")}</Button>
      </form>
      <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-2.5 text-sm">
        <span className="text-ink-500">{tr("Chọn giờ để chỉ hiện sân")} <b className="text-ink-800">{tr("còn trống")}</b> {tr("đúng giờ đó.")}</span>
        <button onClick={nearMe} disabled={locating} className="flex shrink-0 items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-60">
          <LocateFixed className={locating ? "size-4 animate-spin" : "size-4"} /> {tr("Sân gần tôi")}
        </button>
      </div>
    </div>
  );
}
