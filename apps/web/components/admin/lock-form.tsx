"use client";

import { Lock, LockOpen } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { vnDate } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const DURATIONS: { days: 3 | 7 | 30 | null; label: string }[] = [
  { days: 3, label: "3 ngày" }, { days: 7, label: "7 ngày" }, { days: 30, label: "30 ngày" }, { days: null, label: "Vĩnh viễn" },
];

/** Khóa một tài khoản (userId) hoặc nhiều tài khoản cùng lúc (bulkIds). Bắt buộc ghi lý do. */
export function LockForm({ userId, bulkIds, onDone, onCancel, compact }: {
  userId?: string; bulkIds?: string[]; onDone: () => void; onCancel?: () => void; compact?: boolean;
}) {
  const tr = useT();
  const [days, setDays] = useState<3 | 7 | 30 | null>(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const label = days ? tr("Khóa {0} ngày", days) : tr("Khóa vĩnh viễn");

  async function submit() {
    if (reason.trim().length < 5) return toast.error(tr("Nhập lý do (ít nhất 5 ký tự)"));
    setBusy(true);
    try {
      if (bulkIds) {
        const r = await api<{ locked: number; skipped: number }>("/auth/admin/users/bulk-lock", { method: "POST", body: { ids: bulkIds, days, reason } });
        toast.success(tr("Đã khóa {0} tài khoản", r.locked) + (r.skipped ? ` · ${tr("bỏ qua {0}", r.skipped)}` : ""));
      } else {
        await api(`/auth/admin/users/${userId}/lock`, { method: "POST", body: { days, reason } });
        toast.success(tr("Đã khóa tài khoản và đăng xuất người dùng khỏi mọi thiết bị"));
      }
      setReason("");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2.5", !compact && "rounded-2xl border border-red-200 bg-[#fffbfa] p-4")}>
      {!compact && <p className="flex items-center gap-2 text-[14.5px] font-extrabold text-red-700"><Lock className="size-[17px]" /> {tr("Khóa tài khoản")}</p>}
      <p className="text-[13px] font-semibold text-ink-800">{tr("Thời hạn")}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tr("Thời hạn")}>
        {DURATIONS.map((d) => (
          <button key={String(d.days)} type="button" role="radio" aria-checked={days === d.days} onClick={() => setDays(d.days)}
            className={cn("h-9 rounded-[10px] border px-3 text-[13px] font-bold transition",
              days === d.days ? "border-red-700 bg-red-700 text-white" : "border-ink-200 bg-white text-ink-800 hover:bg-ink-50")}>
            {tr(d.label)}
          </button>
        ))}
      </div>
      <label htmlFor={`reason-${userId ?? "bulk"}`} className="text-[13px] font-semibold text-ink-800">{tr("Lý do (bắt buộc)")}</label>
      <textarea id={`reason-${userId ?? "bulk"}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
        placeholder={tr("VD: Đặt sân rồi bỏ không đến 3 lần trong tháng")}
        className="resize-none rounded-[10px] border border-ink-200 px-3 py-2 text-[13.5px] text-ink-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100" />
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>{tr("Hủy")}</Button>}
        <Button type="button" variant="dangerSoft" loading={busy} onClick={submit}><Lock className="size-4" /> {label}</Button>
      </div>
      <p className="text-xs text-ink-500">{tr("Người dùng nhận thông báo kèm lý do. Hành động được ghi vào Nhật ký hoạt động.")}</p>
    </div>
  );
}

/** Mở khóa sớm (cũng bắt buộc ghi lý do). */
export function UnlockForm({ userId, until, reason: lockReason, onDone }: { userId: string; until: string | null; reason: string | null; onDone: () => void }) {
  const tr = useT();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (reason.trim().length < 5) return toast.error(tr("Nhập lý do (ít nhất 5 ký tự)"));
    setBusy(true);
    try {
      await api(`/auth/admin/users/${userId}/unlock`, { method: "POST", body: { reason } });
      toast.success(tr("Đã mở khóa tài khoản"));
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const when = until ? vnDate(until, { time: true, year: true }) : null;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-red-200 bg-[#fffbfa] p-4">
      <p className="flex items-center gap-2 text-[14.5px] font-extrabold text-red-700"><Lock className="size-[17px]" /> {when ? tr("Đang bị khóa đến {0}", when) : tr("Đang bị khóa vĩnh viễn")}</p>
      {lockReason && <p className="text-[13.5px] text-ink-700"><span className="font-semibold">{tr("Lý do:")}</span> {lockReason}</p>}
      <label htmlFor={`unlock-${userId}`} className="mt-1 text-[13px] font-semibold text-ink-800">{tr("Lý do mở khóa (bắt buộc)")}</label>
      <textarea id={`unlock-${userId}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
        placeholder={tr("VD: Khách đã giải thích, mở khóa sớm")}
        className="resize-none rounded-[10px] border border-ink-200 px-3 py-2 text-[13.5px] text-ink-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
      <div className="flex justify-end"><Button type="button" variant="outline" loading={busy} onClick={submit}><LockOpen className="size-4" /> {tr("Mở khóa")}</Button></div>
    </div>
  );
}
