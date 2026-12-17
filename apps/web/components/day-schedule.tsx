"use client";

import { addDays, type Booking, formatDateVN, formatVND, slotRange, slotTime, todayVN, weekdayLabel } from "@sanbong/shared";
import { ChevronLeft, ChevronRight, Mail, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/console";
import { useLang, useT } from "@/lib/i18n/client";
import { pitchLabel } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";
import { Card, Skeleton } from "./ui/card";
import { DateInput } from "./ui/date-input";
import { Select } from "./ui/select";

type ManageBooking = Booking & { userName: string; userEmail: string };
type V = { id: string; name: string; openHour: number; closeHour: number; pitches: { id: string; name: string; isActive: boolean }[] };
const CELL = 46; // px mỗi ô 30 phút

/** Lịch một ngày của một cụm sân: mỗi sân con một dòng, mỗi lượt đặt là một khối trên dòng đó. */
export function DaySchedule({ venues }: { venues: V[] }) {
  const tr = useT();
  const lang = useLang();
  const [date, setDate] = useState(todayVN());
  const [venueId, setVenueId] = useState(venues[0]?.id ?? "");
  const [rows, setRows] = useState<ManageBooking[] | null>(null);
  const [open, setOpen] = useState<ManageBooking | null>(null);
  const v = venues.find((x) => x.id === venueId);

  const load = useCallback(async () => {
    if (!venueId) return;
    setRows(null);
    const r = await api<ManageBooking[]>(`/booking/bookings?from=${date}&to=${date}&venueId=${venueId}&order=asc&limit=500`).catch(() => []);
    setRows(r.filter((b) => b.status === "CONFIRMED" || b.status === "COMPLETED" || b.status === "PENDING"));
  }, [date, venueId]);
  useEffect(() => { load(); }, [load]);
  // Hôm nay: cuộn bảng tới giờ hiện tại
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!rows || date !== todayVN() || !scroller.current || !v) return;
    const d = new Date(Date.now() + 7 * 3600_000);
    scroller.current.scrollLeft = Math.max(0, (d.getUTCHours() * 2 - v.openHour * 2 - 2) * CELL);
  }, [rows, date, v]);

  if (!v) return <Card className="p-8 text-center text-ink-500">{tr("Bạn chưa có cụm sân nào đang hoạt động.")}</Card>;
  const cols = Array.from({ length: (v.closeHour - v.openHour) * 2 }, (_, i) => v.openHour * 2 + i);
  const paid = (rows ?? []).filter((b) => b.status !== "PENDING");
  const sold = paid.reduce((s, b) => s + b.slots.length, 0);
  const cap = v.pitches.filter((p) => p.isActive).length * cols.length;
  const nowSlot = date === todayVN() ? (() => { const d = new Date(Date.now() + 7 * 3600_000); return d.getUTCHours() * 2 + d.getUTCMinutes() / 30; })() : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1.5">
          <button onClick={() => setDate(addDays(date, -1))} className="grid size-11 place-items-center rounded-xl border border-ink-200 bg-white hover:border-ink-400" aria-label={tr("Hôm trước")}><ChevronLeft className="size-4" /></button>
          <div className="w-44"><DateInput value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></div>
          <button onClick={() => setDate(addDays(date, 1))} className="grid size-11 place-items-center rounded-xl border border-ink-200 bg-white hover:border-ink-400" aria-label={tr("Hôm sau")}><ChevronRight className="size-4" /></button>
          {date !== todayVN() && <button onClick={() => setDate(todayVN())} className="ml-1 rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">{tr("Hôm nay")}</button>}
        </div>
        {venues.length > 1 && (
          <Select value={venueId} onChange={(e) => setVenueId(e.target.value)} className="h-11 rounded-xl border border-ink-200 bg-white px-3.5 text-sm font-semibold">
            {venues.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [tr("Lượt đặt trong ngày"), String(paid.length)],
          [tr("Doanh thu"), money(paid.reduce((s, b) => s + b.totalAmount, 0), lang)],
          [tr("Lấp đầy"), cap ? `${Math.round((sold / cap) * 100)}%` : "—"],
        ].map(([l, val]) => (
          <Card key={l} className="px-5 py-4"><p className="text-sm text-ink-500">{l}</p><p className="font-display text-2xl font-bold">{rows ? val : "…"}</p></Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5">
          <p className="font-semibold">{tr(weekdayLabel(date))}, {formatDateVN(date)} · {v.name}</p>
          <div className="flex gap-4 text-xs text-ink-500">
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-brand-500" /> {tr("Đã thanh toán")}</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-amber-400" /> {tr("Đang giữ chỗ")}</span>
          </div>
        </div>
        {!rows ? <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div> : (
          <div ref={scroller} className="overflow-x-auto">
            <div className="relative" style={{ width: 120 + cols.length * CELL }}>
              {/* hàng giờ */}
              <div className="sticky top-0 flex border-b border-ink-100 bg-ink-50/70">
                <div className="sticky left-0 z-10 w-[120px] shrink-0 bg-ink-50 px-4 py-2 text-xs font-bold uppercase text-ink-400">{tr("Sân")}</div>
                {cols.map((c) => <div key={c} style={{ width: CELL }} className={cn("shrink-0 py-2 text-center text-[11px] text-ink-400", c % 2 === 0 ? "border-l border-ink-200 font-semibold text-ink-600" : "border-l border-ink-100")}>{c % 2 === 0 ? slotTime(c) : ""}</div>)}
              </div>
              {v.pitches.map((p) => (
                <div key={p.id} className={cn("relative flex h-16 border-b border-ink-100 last:border-0", !p.isActive && "bg-ink-50")}>
                  <div className="sticky left-0 z-10 flex w-[120px] shrink-0 flex-col justify-center border-r border-ink-200 bg-white px-4">
                    <b className="text-sm">{pitchLabel(p.name, tr)}</b>
                    {!p.isActive && <span className="text-[11px] text-ink-400">{tr("Tạm ngưng")}</span>}
                  </div>
                  {cols.map((c) => <div key={c} style={{ width: CELL }} className={cn("shrink-0", c % 2 === 0 ? "border-l border-ink-100" : "border-l border-ink-50")} />)}
                  {(rows ?? []).filter((b) => b.pitchId === p.id).map((b) => (
                    <button key={b.id} onClick={() => setOpen(b)}
                      style={{ left: 120 + (b.slots[0] - cols[0]) * CELL + 2, width: b.slots.length * CELL - 4 }}
                      className={cn("absolute inset-y-1.5 overflow-hidden rounded-lg px-2 text-left text-white shadow-sm transition hover:brightness-110",
                        b.status === "PENDING" ? "bg-amber-400 text-amber-950" : "bg-brand-600")}>
                      <p className="truncate text-[12.5px] font-bold">{b.userName}</p>
                      <p className="truncate text-[11px] opacity-85">{slotRange(b.slots)}</p>
                    </button>
                  ))}
                </div>
              ))}
              {nowSlot !== null && nowSlot >= cols[0] && nowSlot <= cols[cols.length - 1] + 1 && (
                <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-red-500" style={{ left: 120 + (nowSlot - cols[0]) * CELL }}>
                  <span className="absolute -left-1 top-8 size-2.5 rounded-full bg-red-500" />
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {open && (
        <div className="fixed inset-0 z-[1100] grid place-items-center bg-ink-900/40 p-4" onClick={() => setOpen(null)}>
          <Card className="w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div><p className="text-xs font-bold uppercase tracking-wide text-ink-400">{tr("Mã đặt sân")} {open.code}</p><h3 className="mt-1 text-lg font-bold">{open.userName}</h3></div>
              <button onClick={() => setOpen(null)} className="grid size-8 place-items-center rounded-lg hover:bg-ink-50"><X className="size-4" /></button>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              {[[tr("Sân"), `${pitchLabel(open.pitchName, tr)} · ${open.venueName}`], [tr("Thời gian"), `${slotRange(open.slots)}, ${formatDateVN(open.date)}`],
                [tr("Thành tiền"), formatVND(open.totalAmount)], [tr("Trạng thái"), open.status === "PENDING" ? tr("Đang giữ chỗ") : tr("Đã thanh toán")]].map(([k, val]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-ink-500">{k}</dt><dd className="text-right font-semibold">{val}</dd></div>
              ))}
            </dl>
            <a href={`mailto:${open.userEmail}`} className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-ink-200 py-2.5 text-sm font-semibold hover:bg-ink-50"><Mail className="size-4" /> {open.userEmail}</a>
          </Card>
        </div>
      )}
    </div>
  );
}
