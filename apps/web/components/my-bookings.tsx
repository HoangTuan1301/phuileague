"use client";

import { type Booking, CANCEL_BEFORE_HOURS, formatDateVN, formatVND, slotRange, slotStartAt } from "@sanbong/shared";
import { CalendarDays, Clock, CreditCard, Star, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ReviewDialog } from "./review-dialog";
import { Badge, StatusBadge } from "./ui/badge";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";

const TABS = [
  { key: "upcoming", label: "Sắp tới" },
  { key: "past", label: "Đã qua / đã hủy" },
] as const;

export function MyBookings({ initial, reviewedIds = [] }: { initial: Booking[]; reviewedIds?: string[] }) {
  const tr = useT();
  const [bookings, setBookings] = useState(initial);
  const [reviewed, setReviewed] = useState(reviewedIds);
  const [reviewing, setReviewing] = useState<Booking | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("upcoming");
  const [busy, setBusy] = useState<string | null>(null);
  const now = new Date();

  const played = (b: Booking) => ["CONFIRMED", "COMPLETED"].includes(b.status) && slotStartAt(b.date, b.slots[b.slots.length - 1] + 1) <= now;
  const isUpcoming = (b: Booking) => ["PENDING", "CONFIRMED"].includes(b.status) && slotStartAt(b.date, b.slots[0]) > now;
  const list = bookings
    .filter((b) => (tab === "upcoming" ? isUpcoming(b) : !isUpcoming(b)))
    .sort((a, b) => (tab === "upcoming" ? 1 : -1) * (a.date + String(a.slots[0]).padStart(2, "0")).localeCompare(b.date + String(b.slots[0]).padStart(2, "0")));

  async function cancel(b: Booking) {
    if (!confirm(tr("Hủy lượt đặt {0}?", b.code))) return;
    setBusy(b.id);
    try {
      const updated = await api<Booking>(`/booking/bookings/${b.id}/cancel`, { method: "POST" });
      setBookings((all) => all.map((x) => (x.id === b.id ? updated : x)));
      toast.success(tr("Đã hủy lượt đặt"));
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(null);
  }

  async function pay(b: Booking) {
    setBusy(b.id);
    try {
      const p = await api<{ payUrl: string }>("/payment/payments", { method: "POST", body: { bookingId: b.id, method: "VNPAY" } });
      window.location.href = p.payUrl;
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <>
      <div className="inline-flex rounded-xl bg-ink-100 p-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn("rounded-lg px-4 py-2 text-sm font-semibold transition", tab === t.key ? "bg-white shadow-sm" : "text-ink-600")}>
            {tr(t.label)}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        {list.map((b) => {
          const canCancel = isUpcoming(b) && (b.status === "PENDING" || (slotStartAt(b.date, b.slots[0]).getTime() - now.getTime()) / 3600_000 >= CANCEL_BEFORE_HOURS);
          return (
            <Card key={b.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand-50 text-center leading-tight text-brand-800">
                <span className="text-lg font-extrabold">{b.date.slice(8)}</span>
                <span className="text-[11px] font-semibold">Th{Number(b.date.slice(5, 7))}</span>
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/san/${b.venueId}`} className="font-sans font-bold hover:text-brand-700">{b.venueName}</Link>
                  <span className="text-sm text-ink-500">· {b.pitchName}</span>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink-600">
                  <span className="flex items-center gap-1"><CalendarDays className="size-3.5" /> {formatDateVN(b.date)}</span>
                  <span className="flex items-center gap-1"><Clock className="size-3.5" /> {slotRange(b.slots)}</span>
                  <span className="font-mono text-xs leading-5 text-ink-400">#{b.code}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                <p className="font-extrabold text-ink-900">{formatVND(b.totalAmount)}</p>
                <div className="flex gap-2">
                  {b.status === "PENDING" && (
                    <Button size="sm" variant="volt" loading={busy === b.id} onClick={() => pay(b)}><CreditCard className="size-4" /> {tr("Thanh toán")}</Button>
                  )}
                  {played(b) && (reviewed.includes(b.id)
                    ? <Badge tone="volt"><Star className="size-3 fill-current" /> {tr("Đã đánh giá")}</Badge>
                    : <Button size="sm" variant="outline" onClick={() => setReviewing(b)}><Star className="size-4 text-amber-500" /> {tr("Đánh giá")}</Button>)}
                  {canCancel && (
                    <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" disabled={busy === b.id} onClick={() => cancel(b)}>
                      <X className="size-4" /> {tr("Hủy")}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {!list.length && (
          <div className="rounded-2xl border border-dashed border-ink-300 p-12 text-center">
            <p className="text-4xl">⚽</p>
            <p className="mt-3 font-semibold">{tr("Chưa có lượt đặt nào")}</p>
            <Link href="/san" className={buttonVariants({ className: "mt-4", size: "sm" })}>{tr("Đặt sân ngay")}</Link>
          </div>
        )}
      </div>
      {reviewing && (
        <ReviewDialog booking={reviewing} onClose={() => setReviewing(null)}
          onDone={() => { setReviewed((r) => [...r, reviewing.id]); setReviewing(null); }} />
      )}
    </>
  );
}
