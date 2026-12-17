"use client";

import { formatDateVN, type Review } from "@sanbong/shared";
import { MessageSquareReply, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Button } from "./ui/button";
import { Card, Skeleton } from "./ui/card";
import { Select } from "./ui/select";

type Data = { items: Review[]; total: number; unreplied: number; average: number };

/** Hộp đánh giá của chủ sân: lọc theo cụm sân / số sao / chưa trả lời, trả lời công khai. */
export function ReviewInbox({ venues }: { venues: { id: string; name: string }[] }) {
  const tr = useT();
  const [venueId, setVenueId] = useState("");
  const [rating, setRating] = useState("");
  const [unreplied, setUnreplied] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setData(null);
    const q = new URLSearchParams({ limit: "100" });
    if (venueId) q.set("venueId", venueId);
    if (rating) q.set("rating", rating);
    if (unreplied) q.set("unreplied", "1");
    setData(await api<Data>(`/venue/owner/reviews?${q}`).catch(() => ({ items: [], total: 0, unreplied: 0, average: 0 })));
  }, [venueId, rating, unreplied]);
  useEffect(() => { load(); }, [load]);

  async function reply(r: Review) {
    setBusy(r.id);
    try {
      const u = await api<Review>(`/venue/owner/reviews/${r.id}/reply`, { method: "POST", body: { reply: draft[r.id] ?? r.ownerReply ?? "" } });
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === r.id ? u : x)), unreplied: d.unreplied + (r.ownerReply ? 0 : -1) + (u.ownerReply ? 0 : 1) });
      setEditing(null);
      toast.success(u.ownerReply ? tr("Đã đăng câu trả lời") : tr("Đã xóa câu trả lời"));
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  const sel = "h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm font-semibold";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[[tr("Điểm trung bình"), data ? (data.total ? `${data.average} ★` : "—") : "…"], [tr("Tổng đánh giá"), data ? String(data.total) : "…"], [tr("Chưa trả lời"), data ? String(data.unreplied) : "…"]].map(([l, v]) => (
          <Card key={l} className="px-5 py-4"><p className="text-sm text-ink-500">{l}</p><p className="font-display text-2xl font-bold">{v}</p></Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {venues.length > 1 && (
          <Select value={venueId} onChange={(e) => setVenueId(e.target.value)} className={sel}>
            <option value="">{tr("Tất cả cụm sân")}</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Select>
        )}
        <Select value={rating} onChange={(e) => setRating(e.target.value)} className={sel}>
          <option value="">{tr("Mọi số sao")}</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={String(n)}>{tr("{0} sao", n)}</option>)}
        </Select>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm font-semibold">
          <input type="checkbox" checked={unreplied} onChange={(e) => setUnreplied(e.target.checked)} /> {tr("Chỉ chưa trả lời")}
        </label>
      </div>

      {!data ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div> : !data.items.length ? (
        <Card className="p-10 text-center">
          <Star className="mx-auto size-8 text-ink-300" />
          <p className="mt-3 font-semibold">{data.total ? tr("Không có đánh giá nào khớp bộ lọc.") : tr("Chưa có đánh giá nào.")}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{tr("Khách chỉ đánh giá được sau khi đã đá xong một lượt đặt sân qua PhuiLeague, nên mọi đánh giá ở đây đều từ khách thật.")}</p>
        </Card>
      ) : data.items.map((r) => {
        const isEdit = editing === r.id || !r.ownerReply;
        return (
          <Card key={r.id} className="p-5">
            <div className="flex items-start gap-3">
              <Avatar name={r.userName} src={r.userAvatar} className="size-10" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <b>{r.userName}</b>
                  <span className="flex text-amber-400">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn("size-4", n <= r.rating ? "fill-current" : "text-ink-200")} />)}</span>
                  <span className="text-xs text-ink-400">{formatDateVN(r.createdAt.slice(0, 10))} · {r.venueName}</span>
                </div>
                {r.comment ? <p className="mt-2 text-sm leading-relaxed text-ink-700">{r.comment}</p> : <p className="mt-2 text-sm italic text-ink-400">{tr("(Không có nhận xét)")}</p>}

                {r.ownerReply && !isEdit && (
                  <div className="mt-3 rounded-xl border-l-4 border-brand-500 bg-brand-50/60 px-3 py-2 text-sm">
                    <p className="text-xs font-bold text-brand-800">{tr("Phản hồi của bạn")} · {formatDateVN((r.ownerReplyAt ?? r.createdAt).slice(0, 10))}</p>
                    <p className="mt-0.5 text-ink-700">{r.ownerReply}</p>
                    <button onClick={() => { setEditing(r.id); setDraft((d) => ({ ...d, [r.id]: r.ownerReply ?? "" })); }} className="mt-1 text-xs font-semibold text-brand-700 hover:underline">{tr("Sửa")}</button>
                  </div>
                )}
                {isEdit && (
                  <div className="mt-3 space-y-2">
                    <textarea value={draft[r.id] ?? r.ownerReply ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))} rows={2} maxLength={1000}
                      placeholder={tr("Viết câu trả lời công khai, VD: Cảm ơn bạn đã ủng hộ sân!")}
                      className="w-full rounded-xl border border-ink-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
                    <div className="flex gap-2">
                      <Button size="sm" loading={busy === r.id} disabled={!(draft[r.id] ?? "").trim() && !r.ownerReply} onClick={() => reply(r)}>
                        <MessageSquareReply className="size-4" /> {r.ownerReply ? tr("Lưu") : tr("Trả lời")}
                      </Button>
                      {r.ownerReply && <Button size="sm" variant="outline" onClick={() => setEditing(null)}>{tr("Hủy")}</Button>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
