"use client";

import { REPORT_REASON_LABEL, REPORT_REASONS, REPORT_SERVICE, REPORT_TARGET_LABEL, type ReportReason, type ReportTarget } from "@sanbong/shared";
import { Flag } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/admin/modal";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Nút "Báo cáo vi phạm" cho đánh giá sân, kèo, tin tuyển người, đội bóng. Báo cáo gửi tới service sở hữu nội dung đó. */
export function ReportButton({ targetType, targetId, loggedIn, variant = "link", className }: {
  targetType: ReportTarget; targetId: string; loggedIn: boolean; variant?: "link" | "icon" | "dark"; className?: string;
}) {
  const tr = useT();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  function start() {
    if (!loggedIn) return router.push(`/dang-nhap?next=${encodeURIComponent(path)}`);
    setOpen(true);
  }
  async function submit() {
    if (reason === "OTHER" && note.trim().length < 5) return toast.error(tr("Hãy mô tả ngắn vấn đề (ít nhất 5 ký tự)"));
    setBusy(true);
    try {
      await api(`/${REPORT_SERVICE[targetType]}/reports`, { method: "POST", body: { targetType, targetId, reason, note } });
      toast.success(tr("Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét sớm."));
      setOpen(false);
      setNote("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { toast.info(e.message); setOpen(false); } else toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {variant === "icon" ? (
        <button type="button" onClick={start} aria-label={tr("Báo cáo vi phạm")} title={tr("Báo cáo vi phạm")}
          className={cn("grid size-8 place-items-center rounded-lg text-ink-400 transition hover:bg-red-50 hover:text-red-600", className)}>
          <Flag className="size-4" />
        </button>
      ) : (
        <button type="button" onClick={start}
          className={cn("inline-flex items-center gap-1.5 text-sm font-medium transition",
            variant === "dark" ? "text-ink-300 hover:text-white" : "text-ink-500 hover:text-red-600", className)}>
          <Flag className="size-4" /> {tr("Báo cáo vi phạm")}
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} label={tr("Báo cáo {0}", tr(REPORT_TARGET_LABEL[targetType]).toLowerCase())} className="max-w-[480px]">
        <div className="space-y-4">
          <p className="text-sm text-ink-600">{tr("Nội dung này vi phạm quy định cộng đồng vì:")}</p>
          <div className="space-y-2" role="radiogroup" aria-label={tr("Lý do báo cáo")}>
            {REPORT_REASONS.map((r) => (
              <label key={r} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition",
                reason === r ? "border-red-300 bg-red-50 text-red-800" : "border-ink-200 text-ink-800 hover:bg-ink-50")}>
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-4 accent-red-600" />
                {tr(REPORT_REASON_LABEL[r])}
              </label>
            ))}
          </div>
          <label className="block text-[13px] font-bold text-ink-900">
            {tr("Mô tả thêm")} {reason !== "OTHER" && <span className="font-normal text-ink-500">({tr("không bắt buộc")})</span>}
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
              placeholder={tr("VD: Đòi chuyển khoản tiền cọc rồi không đến")}
              className="mt-1.5 w-full resize-none rounded-xl border border-ink-200 px-3 py-2 text-sm font-normal outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100" />
          </label>
          <p className="text-xs text-ink-500">{tr("Người đăng không biết ai đã báo cáo. Báo cáo sai sự thật nhiều lần có thể bị khóa tài khoản.")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{tr("Hủy")}</Button>
            <Button variant="danger" loading={busy} onClick={submit}><Flag className="size-4" /> {tr("Gửi báo cáo")}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
