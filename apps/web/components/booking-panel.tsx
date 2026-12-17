"use client";

import {
  addDays, BOOK_AHEAD_DAYS, type Booking, formatVND, HOLD_MINUTES, MAX_SLOTS_PER_BOOKING, type Pitch,
  type Slot, slotRange, slotTime, todayVN, type VenueAvailability, weekdayLabel,
} from "@sanbong/shared";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Flame, Lock, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n/client";
import { pitchLabel, type Translator } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card, Skeleton } from "./ui/card";

type Sel = { pitchId: string; start: number; end: number } | null;
type Row = VenueAvailability["pitches"][number];

const CELL_W = 58; // px — độ rộng 1 ô 30 phút
const dayNum = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const isWeekend = (d: string) => [0, 6].includes(dayNum(d));
const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

function monthTitle(ym: string, lang: string, tr: Translator) {
  const [y, m] = ym.split("-").map(Number);
  if (lang === "en") return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
  return tr("Tháng {0}, {1}", m, y);
}

function durText(cells: number, tr: Translator) {
  const h = Math.floor(cells / 2), m = cells % 2 ? 30 : 0;
  return [h ? tr("{0} giờ|dur", h) : "", m ? tr("{0} phút", m) : ""].filter(Boolean).join(" ");
}

/** Số ngày hiển thị trên thanh chọn ngày: 7 trên máy tính, 4 trên điện thoại. */
function usePerPage() {
  const [n, setN] = useState(7);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const on = () => setN(mq.matches ? 7 : 4);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return n;
}

export function BookingPanel({
  venueId, pitches, isLoggedIn, initialDate, initialType, initialHour,
}: { venueId: string; pitches: Pitch[]; isLoggedIn: boolean; initialDate: string; initialType?: string; initialHour?: number }) {
  const tr = useT();
  const lang = useLang();
  const router = useRouter();
  const today = todayVN();
  const lastDay = addDays(today, BOOK_AHEAD_DAYS);
  const perPage = usePerPage();
  const clampStart = useCallback(
    (d: string) => (d < today ? today : d > addDays(lastDay, -(perPage - 1)) ? addDays(lastDay, -(perPage - 1)) : d),
    [today, lastDay, perPage],
  );

  const [date, setDate] = useState(initialDate >= today && initialDate <= lastDay ? initialDate : today);
  const [winStart, setWinStart] = useState(date);
  useEffect(() => setWinStart((w) => (date >= w && date < addDays(w, perPage) ? clampStart(w) : clampStart(date))), [perPage]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => Array.from({ length: perPage }, (_, i) => addDays(winStart, i)), [winStart, perPage]);

  const [data, setData] = useState<VenueAvailability | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [calOpen, setCalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const firstLoad = useRef(true);
  const back = `/san/${venueId}?date=${date}`;

  const load = useCallback(async () => {
    try {
      const res = await api<VenueAvailability>(`/booking/availability/venue?venueId=${venueId}&date=${date}`);
      setData(res);
      // Ô đang chọn vừa bị người khác đặt → bỏ chọn
      setSel((cur) => {
        if (!cur) return cur;
        const row = res.pitches.find((p) => p.pitchId === cur.pitchId);
        const ok = row && row.slots.filter((s) => s.slot >= cur.start && s.slot <= cur.end).every((s) => s.status === "AVAILABLE");
        if (!ok) toast.info(tr("Khung giờ bạn chọn vừa có người đặt, vui lòng chọn giờ khác"));
        return ok ? cur : null;
      });
      return res;
    } catch (e) {
      toast.error((e as Error).message);
      setData({ date, openHour: 0, closeHour: 0, pitches: [] });
      return null;
    }
  }, [venueId, date, tr]);

  useEffect(() => {
    setData(null);
    setSel(null);
    load().then((res) => {
      if (!res) return;
      let focus = res.pitches[0]?.slots.find((s) => s.status !== "PAST")?.slot;
      // Đến từ trang tìm kiếm theo giờ (?type=&hour=) → chọn sẵn 1 giờ trên sân con phù hợp
      if (firstLoad.current && initialHour !== undefined) {
        const s0 = initialHour * 2;
        const row = res.pitches.find((p) => (!initialType || p.type === initialType)
          && [s0, s0 + 1].every((x) => p.slots.find((s) => s.slot === x)?.status === "AVAILABLE"));
        if (row) setSel({ pitchId: row.pitchId, start: s0, end: s0 + 1 });
        focus = s0;
      }
      firstLoad.current = false;
      // Cuộn bảng tới giờ còn đặt được (hoặc giờ đã chọn sẵn)
      const el = scroller.current;
      requestAnimationFrame(() => {
        const th = el?.querySelector<HTMLElement>(`th[data-slot="${focus}"]`);
        const corner = el?.querySelector<HTMLElement>("th[data-corner]");
        if (el && th && corner && focus !== undefined) el.scrollLeft = Math.max(0, th.offsetLeft - corner.offsetWidth - (focus % 2 ? CELL_W : 0));
      });
    });
    const t = setInterval(load, 20_000); // làm mới định kỳ để thấy người khác vừa đặt
    return () => clearInterval(t);
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  function pickDate(d: string) {
    setDate(d);
    if (d < winStart || d >= addDays(winStart, perPage)) setWinStart(clampStart(d));
    setCalOpen(false);
  }

  /** Bấm ô bắt đầu rồi ô kết thúc trên cùng một sân; bấm ô đang chọn để rút ngắn. */
  function clickCell(row: Row, s: Slot) {
    if (s.status === "HELD") return toast.info(tr("Có người đang giữ ô này để thanh toán"));
    if (s.status !== "AVAILABLE") return;
    const free = (a: number, b: number) => row.slots.filter((x) => x.slot >= a && x.slot <= b).every((x) => x.status === "AVAILABLE");
    setSel((cur) => {
      if (!cur || cur.pitchId !== row.pitchId) return { pitchId: row.pitchId, start: s.slot, end: s.slot };
      if (s.slot >= cur.start && s.slot <= cur.end) {
        if (cur.start === cur.end) return null; // bấm lại ô duy nhất → bỏ chọn
        return { ...cur, end: s.slot };
      }
      const start = Math.min(cur.start, s.slot), end = Math.max(cur.end, s.slot);
      if (!free(start, end)) {
        toast.info(tr("Không chọn qua ô đã có người đặt — bắt đầu lại từ ô này"));
        return { pitchId: row.pitchId, start: s.slot, end: s.slot };
      }
      if (end - start + 1 > MAX_SLOTS_PER_BOOKING) {
        toast.info(tr("Mỗi lần đặt tối đa {0}", durText(MAX_SLOTS_PER_BOOKING, tr)));
        return s.slot > cur.end ? { ...cur, end: cur.start + MAX_SLOTS_PER_BOOKING - 1 } : { ...cur, start: cur.end - MAX_SLOTS_PER_BOOKING + 1 };
      }
      return { ...cur, start, end };
    });
  }

  const selRow = data?.pitches.find((p) => p.pitchId === sel?.pitchId);
  const selSlots = sel && selRow ? selRow.slots.filter((s) => s.slot >= sel.start && s.slot <= sel.end) : [];
  const total = selSlots.reduce((sum, s) => sum + s.price, 0);
  const cols = data?.pitches[0]?.slots ?? [];

  async function submit() {
    if (!isLoggedIn) return router.push(`/dang-nhap?next=${encodeURIComponent(back)}`);
    if (!sel) return;
    setSubmitting(true);
    try {
      // 1) Booking Service: giữ chỗ  2) Payment Service: tạo giao dịch  3) chuyển sang cổng thanh toán
      const slots = selSlots.map((s) => s.slot);
      const booking = await api<Booking>("/booking/bookings", { method: "POST", body: { pitchId: sel.pitchId, date, slots } });
      const payment = await api<{ payUrl: string }>("/payment/payments", { method: "POST", body: { bookingId: booking.id, method: "VNPAY" } });
      toast.success(tr("Đã giữ chỗ {0} phút. Đang chuyển sang thanh toán…", HOLD_MINUTES));
      window.location.href = payment.payUrl;
    } catch (e) {
      const err = e as ApiError;
      toast.error(err.message);
      if (err.status === 401) router.push(`/dang-nhap?next=${encodeURIComponent(back)}`);
      if (err.code === "SLOT_TAKEN" || err.code === "SLOT_PAST") {
        setSel(null);
        load();
      }
      setSubmitting(false);
    }
  }

  const canPrev = winStart > today;
  const canNext = addDays(winStart, perPage - 1) < lastDay;

  return (
    <Card id="dat-san" className="scroll-mt-24 overflow-visible">
      <div className="border-b border-ink-100 px-5 py-4 sm:px-6">
        <h2 className="text-lg font-bold">{tr("Đặt sân")}</h2>
        <p className="text-sm text-ink-500">
          <span className="hidden sm:inline">{tr("Chọn ngày, rồi bấm ô bắt đầu và ô kết thúc trên cùng một sân — tổng tiền tự cập nhật bên dưới")}</span>
          <span className="sm:hidden">{tr("Vuốt ngang bảng để xem giờ khác")}</span>
        </p>
      </div>

      <div className="px-3 pt-4 sm:px-6">
        {/* Một bảng duy nhất: dòng chọn ngày + bảng giờ × sân */}
        <div className="relative rounded-2xl border border-ink-200 bg-white">
          {/* Dòng chọn ngày */}
          <div className="flex flex-wrap items-center gap-2 rounded-t-2xl border-b border-ink-200 bg-[#f8fafc] p-2.5 sm:flex-nowrap sm:gap-3 sm:p-3">
            <div className="relative order-1">
              <button
                onClick={() => setCalOpen((o) => !o)}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-display text-base font-bold text-ink-900 hover:bg-white sm:w-44"
              >
                {monthTitle(date.slice(0, 7), lang, tr)} <ChevronDown className={cn("size-4 text-brand-600 transition", calOpen && "rotate-180")} />
              </button>
              {calOpen && <MonthCalendar date={date} today={today} lastDay={lastDay} onPick={pickDate} onClose={() => setCalOpen(false)} />}
            </div>
            <div className="order-3 grid w-full grid-cols-4 gap-2 sm:order-2 sm:flex sm:w-auto sm:flex-1">
              {days.map((d) => {
                const on = d === date;
                return (
                  <button
                    key={d}
                    onClick={() => pickDate(d)}
                    className={cn(
                      "flex flex-1 flex-col items-center rounded-xl border py-1.5 leading-tight transition",
                      on ? "border-brand-600 bg-brand-600 text-white shadow-sm shadow-brand-600/30" : "border-ink-100 bg-white hover:border-brand-300",
                    )}
                  >
                    <span className={cn("text-[11px] font-semibold", on ? "text-brand-100" : isWeekend(d) ? "text-[#c27c0e]" : "text-ink-400")}>
                      {d === today ? tr("Hôm nay") : tr(weekdayLabel(d))}
                    </span>
                    <span className="font-display text-base font-bold">{ddmm(d)}</span>
                  </button>
                );
              })}
            </div>
            <div className="order-2 ml-auto flex gap-1.5 sm:order-3">
              <button disabled={!canPrev} onClick={() => setWinStart(clampStart(addDays(winStart, -perPage)))} aria-label={tr("Tuần trước")}
                className="grid size-9 place-items-center rounded-lg border border-ink-200 bg-white text-ink-700 hover:border-ink-400 disabled:opacity-35">
                <ChevronLeft className="size-4" />
              </button>
              <button disabled={!canNext} onClick={() => setWinStart(clampStart(addDays(winStart, perPage)))} aria-label={tr("Tuần sau")}
                className="grid size-9 place-items-center rounded-lg border border-ink-200 bg-white text-ink-700 hover:border-ink-400 disabled:opacity-35">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          {/* Bảng giờ × sân */}
          <div ref={scroller} className="overflow-x-auto rounded-b-2xl">
            {!data ? (
              <div className="space-y-2 p-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
            ) : !data.pitches.length || !cols.length ? (
              <p className="p-6 text-center text-sm text-ink-500">{tr("Cụm sân chưa có sân con nào đang hoạt động.")}</p>
            ) : (
              <table className="border-separate border-spacing-0 text-sm" style={{ minWidth: "100%" }}>
                <thead>
                  <tr>
                    <th data-corner className="sticky left-0 z-20 w-24 min-w-24 border-b border-r border-ink-200 bg-[#eef2f8] px-3 py-2 text-left font-semibold text-ink-700 sm:w-32 sm:min-w-32">
                      {tr("Sân")}
                    </th>
                    {cols.map((c) => (
                      <th
                        key={c.slot}
                        data-slot={c.slot}
                        style={{ minWidth: CELL_W }}
                        className={cn(
                          "border-b border-ink-200 px-1 py-2 text-center text-xs font-semibold whitespace-nowrap",
                          c.slot % 2 === 0 ? "border-l border-l-ink-200" : "border-l border-l-ink-100",
                          c.isPeak ? "bg-[#fff4d6] text-[#a8620a] shadow-[inset_0_-3px_0_#f5b53d]" : "bg-[#eef2f8] text-ink-700",
                        )}
                      >
                        {slotTime(c.slot)}{c.isPeak && <Flame className="ml-0.5 inline size-3 -translate-y-px text-orange-500" />}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.pitches.map((row, ri) => (
                    <tr key={row.pitchId}>
                      <th className={cn(
                        "sticky left-0 z-10 border-r border-ink-200 bg-white px-3 py-2 text-left align-middle",
                        ri < data.pitches.length - 1 && "border-b",
                      )}>
                        <span className="block font-bold text-ink-900">{pitchLabel(row.name, tr)}</span>
                      </th>
                      {row.slots.map((s) => {
                        const on = sel?.pitchId === row.pitchId && s.slot >= sel.start && s.slot <= sel.end;
                        const label = !on ? null
                          : sel!.start === sel!.end ? <Check className="mx-auto size-4" />
                          : s.slot === sel!.start ? tr("Bắt đầu")
                          : s.slot === sel!.end ? tr("Kết thúc")
                          : <Check className="mx-auto size-4" />;
                        return (
                          <td
                            key={s.slot}
                            onClick={() => clickCell(row, s)}
                            title={`${pitchLabel(row.name, tr)} · ${slotTime(s.slot)}–${slotTime(s.slot + 1)}${s.status === "AVAILABLE" ? ` · ${formatVND(s.price)}` : ""}`}
                            className={cn(
                              "h-14 select-none px-0.5 text-center text-[11px] font-semibold",
                              ri < data.pitches.length - 1 && "border-b border-ink-200",
                              s.slot % 2 === 0 ? "border-l border-l-ink-200" : "border-l border-l-ink-100",
                              on && "cursor-pointer bg-brand-600 text-white",
                              on && s.slot === sel!.start && "shadow-[inset_4px_0_0_var(--color-volt)]",
                              on && s.slot === sel!.end && "shadow-[inset_-4px_0_0_var(--color-volt)]",
                              on && sel!.start === sel!.end && "shadow-[inset_4px_0_0_var(--color-volt),inset_-4px_0_0_var(--color-volt)]",
                              !on && s.status === "AVAILABLE" && "cursor-pointer bg-brand-50 hover:bg-brand-100",
                              s.status === "BOOKED" && "cell-booked text-ink-400",
                              s.status === "HELD" && "cursor-help bg-[#fff4d6] text-[#b7791f]",
                              s.status === "PAST" && "bg-ink-50",
                            )}
                          >
                            {on ? label : s.status === "BOOKED" ? <span className="whitespace-nowrap">{tr("Đã đặt")}</span> : s.status === "HELD" ? tr("Giữ") : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-1 py-3 text-xs text-ink-500">
          <span className="flex items-center gap-1.5"><i className="size-3 rounded border border-brand-200 bg-brand-50" /> {tr("Còn trống")}</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-brand-600" /> {tr("Đang chọn")}</span>
          <span className="flex items-center gap-1.5"><i className="cell-booked size-3 rounded" /> {tr("Đã đặt")}</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-[#fff4d6]" /> {tr("Có người đang giữ")}</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-ink-50 ring-1 ring-ink-100" /> {tr("Đã qua")}</span>
          <span className="flex items-center gap-1.5"><Flame className="size-3 text-orange-500" /> {tr("Giờ vàng")}</span>
        </div>
      </div>

      {/* Tóm tắt + thanh toán */}
      <div className="rounded-b-2xl border-t border-ink-100 bg-ink-50/70 px-5 py-4 sm:px-6">
        {sel && selRow && selSlots.length ? (
          <div className="mb-4 flex items-end justify-between gap-4">
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                {pitchLabel(selRow.name, tr)} · {tr(weekdayLabel(date))}, {ddmm(date)} · {slotRange(selSlots.map((s) => s.slot))}
              </p>
              <p className="text-ink-600">{tr("Tổng thời gian: {0}", durText(selSlots.length, tr))}</p>
            </div>
            <p className="shrink-0 font-display text-2xl font-extrabold text-ink-900 sm:text-3xl">{formatVND(total)}</p>
          </div>
        ) : (
          <p className="mb-4 text-sm text-ink-500">{tr("Chưa chọn giờ — bấm một ô trống trong bảng để bắt đầu.")}</p>
        )}
        <Button className="w-full" size="lg" disabled={!selSlots.length} loading={submitting} onClick={submit}>
          {isLoggedIn ? tr("Đặt sân & thanh toán") : <><Lock className="size-4" /> {tr("Đăng nhập để đặt sân")}</>}
        </Button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-500">
          <ShieldCheck className="size-3.5 text-brand-600" /> {tr("Giữ chỗ")} {HOLD_MINUTES} {tr("phút trong lúc thanh toán")} · {tr("Đặt trước tối đa {0} ngày", BOOK_AHEAD_DAYS)}
        </p>
      </div>
    </Card>
  );
}

/** Lịch cả tháng để nhảy nhanh tới ngày bất kỳ trong {BOOK_AHEAD_DAYS} ngày tới. */
function MonthCalendar({ date, today, lastDay, onPick, onClose }: {
  date: string; today: string; lastDay: string; onPick: (d: string) => void; onClose: () => void;
}) {
  const tr = useT();
  const lang = useLang();
  const [ym, setYm] = useState(date.slice(0, 7));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.parentElement!.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [onClose]);

  const first = `${ym}-01`;
  const lead = (dayNum(first) + 6) % 7; // tuần bắt đầu từ Thứ 2
  const [y, m] = ym.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shift = (n: number) => setYm(addDays(`${ym}-15`, n * 30).slice(0, 7));
  const heads = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

  return (
    <div ref={ref} className="absolute left-0 top-full z-40 mt-2 w-72 rounded-2xl border border-ink-200 bg-white p-3 shadow-xl">
      <div className="mb-2 flex items-center justify-between">
        <button disabled={ym <= today.slice(0, 7)} onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-lg hover:bg-ink-50 disabled:opacity-30"><ChevronLeft className="size-4" /></button>
        <span className="font-display font-bold">{monthTitle(ym, lang, tr)}</span>
        <button disabled={ym >= lastDay.slice(0, 7)} onClick={() => shift(1)} className="grid size-8 place-items-center rounded-lg hover:bg-ink-50 disabled:opacity-30"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-400">
        {heads.map((h) => <span key={h} className={cn(["T7", "CN"].includes(h) && "text-[#c27c0e]")}>{tr(h)}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = `${ym}-${String(i + 1).padStart(2, "0")}`;
          const ok = d >= today && d <= lastDay;
          return (
            <button
              key={d}
              disabled={!ok}
              onClick={() => onPick(d)}
              className={cn(
                "h-8 rounded-lg text-sm font-semibold transition",
                d === date ? "bg-brand-600 text-white" : ok ? "hover:bg-brand-50" : "text-ink-200",
                d === today && d !== date && "ring-1 ring-brand-400",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
