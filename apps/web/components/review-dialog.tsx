"use client";

import type { Booking } from "@sanbong/shared";
import { Star, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { useT } from "@/lib/i18n/client";

const HINT = ["", "Rất tệ", "Chưa tốt", "Bình thường", "Tốt", "Tuyệt vời!"];

export function ReviewDialog({ booking, onClose, onDone }: { booking: Booking; onClose: () => void; onDone: () => void }) {
  const tr = useT();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!rating) return toast.error(tr("Hãy chọn số sao"));
    setLoading(true);
    try {
      await api("/venue/reviews", { method: "POST", body: { bookingId: booking.id, rating, comment } });
      toast.success(tr("Cảm ơn bạn đã đánh giá!"));
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-ink-950/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md animate-fade-up rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{tr("Đánh giá sân")}</h2>
            <p className="text-sm text-ink-500">{booking.venueName} · {booking.pitchName}</p>
          </div>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-ink-100" aria-label={tr("Đóng")}><X className="size-5" /></button>
        </div>
        <div className="mt-5 flex flex-col items-center">
          <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)} aria-label={`${i} sao`} className="p-1 transition hover:scale-110">
                <Star className={cn("size-9", i <= (hover || rating) ? "fill-amber-400 text-amber-400" : "fill-ink-100 text-ink-200")} />
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-sm font-semibold text-ink-700">{tr(HINT[hover || rating])}</p>
        </div>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} maxLength={1000}
          placeholder={tr("Mặt sân, đèn, chỗ để xe, thái độ phục vụ…")}
          className="mt-4 w-full rounded-xl border border-ink-200 p-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
        <Button className="mt-4 w-full" size="lg" loading={loading} onClick={submit}>{tr("Gửi đánh giá")}</Button>
      </div>
    </div>
  );
}
