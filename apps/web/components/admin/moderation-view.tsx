"use client";

import { REPORT_REASON_LABEL, REPORT_SERVICE, REPORT_TARGET_LABEL, type ReportGroup, type ReportReason } from "@sanbong/shared";
import { ChevronDown, ExternalLink, EyeOff, Eye, Flag, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LockForm } from "@/components/admin/lock-form";
import { Modal } from "@/components/admin/modal";
import { Chip, PageHead, vnDate } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const TYPE_TONE: Record<string, string> = { REVIEW: "amber", POST: "blue", RECRUIT: "purple", TEAM: "green" };

/** Hộp báo cáo vi phạm: mỗi thẻ là một nội dung, gộp mọi báo cáo về nó. */
export function ModerationView({ items, status, open, down, canLock }: {
  items: ReportGroup[]; status: "OPEN" | "HIDDEN" | "DISMISSED"; open: number; down: string[]; canLock: boolean;
}) {
  const tr = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [type, setType] = useState<string>("ALL");
  const [lockFor, setLockFor] = useState<{ id: string; name: string } | null>(null);

  const tabs = [
    { key: "OPEN", label: "Chờ xử lý", n: open },
    { key: "HIDDEN", label: "Đã ẩn" },
    { key: "DISMISSED", label: "Đã giữ lại" },
  ];
  const types = ["ALL", "REVIEW", "POST", "RECRUIT", "TEAM"];
  const shown = items.filter((i) => type === "ALL" || i.targetType === type);
  const go = (s: string) => start(() => router.replace(`${pathname}${s === "OPEN" ? "" : `?status=${s}`}`, { scroll: false }));

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Vận hành")} title={tr("Kiểm duyệt nội dung")}
        sub={tr("Người dùng báo cáo đánh giá, kèo, tin tuyển người hoặc đội bóng vi phạm. Bạn quyết định ẩn hay giữ lại — mọi quyết định đều ghi nhật ký.")}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={status === t.key} onClick={() => go(t.key)}
              className={cn("inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-sm font-bold transition",
                status === t.key ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800 hover:bg-ink-50")}>
              {tr(t.label)}{t.n !== undefined && <span className={cn("rounded-full px-1.5 text-xs", status === t.key ? "bg-volt text-ink-950" : "bg-red-100 text-red-700")}>{t.n}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)}
              className={cn("rounded-full border px-3 py-1 text-[13px] font-semibold transition",
                type === t ? "border-admin bg-admin-50 text-admin" : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50")}>
              {t === "ALL" ? tr("Tất cả") : tr(REPORT_TARGET_LABEL[t as keyof typeof REPORT_TARGET_LABEL])}
            </button>
          ))}
        </div>
      </div>

      {!!down.length && (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{tr("Một số service chưa phản hồi ({0}), danh sách có thể chưa đủ.", down.join(", "))}</p>
      )}

      <div className={cn("space-y-4 transition-opacity", pending && "opacity-60")}>
        {shown.map((g) => <ReportCard key={g.key} g={g} canLock={canLock} onLock={setLockFor} onDone={() => router.refresh()} />)}
        {!shown.length && (
          <Card className="grid place-items-center gap-2 px-6 py-16 text-center">
            <ShieldCheck className="size-10 text-brand-500" />
            <p className="font-bold text-ink-900">{status === "OPEN" ? tr("Không có báo cáo nào đang chờ") : tr("Chưa có nội dung nào ở mục này")}</p>
            <p className="text-sm text-ink-500">{tr("Người dùng báo cáo bằng nút “Báo cáo vi phạm” trên trang sân, kèo, tin tuyển người và đội bóng.")}</p>
          </Card>
        )}
      </div>

      <Modal open={!!lockFor} onClose={() => setLockFor(null)} label={tr("Khóa tài khoản {0}", lockFor?.name ?? "")} className="max-w-[520px]">
        {lockFor && <LockForm userId={lockFor.id} onDone={() => { setLockFor(null); router.refresh(); }} onCancel={() => setLockFor(null)} />}
      </Modal>
    </div>
  );
}

function ReportCard({ g, canLock, onLock, onDone }: {
  g: ReportGroup; canLock: boolean; onLock: (u: { id: string; name: string }) => void; onDone: () => void;
}) {
  const tr = useT();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  async function resolve(action: "HIDE" | "DISMISS" | "RESTORE", thenLock = false) {
    setBusy(action + thenLock);
    try {
      const r = await api<{ ownerId: string | null }>(`/${REPORT_SERVICE[g.targetType]}/admin/reports/resolve`, {
        method: "POST", body: { targetType: g.targetType, targetId: g.targetId, action, note },
      });
      toast.success(action === "HIDE" ? tr("Đã ẩn nội dung và báo cho người đăng") : action === "RESTORE" ? tr("Đã hiện lại nội dung") : tr("Đã giữ lại nội dung"));
      if (thenLock && r.ownerId) onLock({ id: r.ownerId, name: g.ownerName });
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={TYPE_TONE[g.targetType]}>{tr(REPORT_TARGET_LABEL[g.targetType])}</Chip>
            <Chip tone="red"><Flag className="size-3" /> {tr("{0} báo cáo", g.count)}</Chip>
            <span className="text-xs text-ink-500">{tr("Gần nhất {0}", vnDate(g.lastAt, { time: true }))}</span>
          </div>
          <p className="mt-2 font-bold text-ink-900">{g.label}</p>
          <p className="text-[13px] text-ink-500">{tr("Người đăng:")} <b className="text-ink-700">{g.ownerName || "—"}</b></p>
        </div>
        {g.link && (
          <Link href={g.link} target="_blank" className="inline-flex items-center gap-1 text-[13px] font-bold text-admin hover:text-admin-700">
            {tr("Xem nội dung")} <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>

      <blockquote className="mt-3 rounded-xl border-l-4 border-ink-200 bg-ink-50 px-4 py-2.5 text-sm leading-relaxed text-ink-700">“{g.excerpt}”</blockquote>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {Object.entries(g.reasons).map(([r, n]) => (
          <Chip key={r} tone="gray">{tr(REPORT_REASON_LABEL[r as ReportReason] ?? r)}{n > 1 ? ` ×${n}` : ""}</Chip>
        ))}
      </div>

      <button type="button" onClick={() => setExpanded((x) => !x)} className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-ink-600 hover:text-ink-900">
        <ChevronDown className={cn("size-4 transition", expanded && "rotate-180")} /> {expanded ? tr("Ẩn chi tiết báo cáo") : tr("Xem chi tiết {0} báo cáo", g.count)}
      </button>
      {expanded && (
        <ul className="mt-2 divide-y divide-ink-100 rounded-xl border border-ink-100">
          {g.reports.map((r, i) => (
            <li key={i} className="px-4 py-2.5 text-[13px]">
              <p className="flex flex-wrap items-center gap-x-2 text-ink-500">
                <b className="text-ink-800">{r.reporterName}</b> · {tr(REPORT_REASON_LABEL[r.reason as ReportReason] ?? r.reason)} · {vnDate(r.createdAt, { time: true })}
              </p>
              {r.note && <p className="mt-0.5 text-ink-700">{r.note}</p>}
            </li>
          ))}
        </ul>
      )}

      {g.status === "OPEN" ? (
        <div className="mt-4 flex flex-col gap-2.5 border-t border-ink-100 pt-4">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} aria-label={tr("Ghi chú xử lý")}
            placeholder={tr("Ghi chú xử lý (không bắt buộc) — nếu ẩn, người đăng sẽ thấy lý do này")}
            className="h-10 rounded-[10px] border border-ink-200 px-3 text-[13.5px] outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" loading={busy === "DISMISSfalse"} onClick={() => resolve("DISMISS")}><ShieldCheck className="size-4" /> {tr("Giữ lại")}</Button>
            <Button variant="dangerSoft" size="sm" loading={busy === "HIDEfalse"} onClick={() => resolve("HIDE")}><EyeOff className="size-4" /> {tr("Ẩn nội dung")}</Button>
            {canLock && g.ownerId && (
              <Button variant="danger" size="sm" loading={busy === "HIDEtrue"} onClick={() => resolve("HIDE", true)}><Lock className="size-4" /> {tr("Ẩn & khóa người đăng")}</Button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4 text-[13px] text-ink-600">
          <span>
            {g.status === "HIDDEN" ? tr("Đã ẩn bởi") : tr("Giữ lại bởi")} <b className="text-ink-800">{g.resolvedByName ?? "—"}</b>
            {g.resolvedAt && ` · ${vnDate(g.resolvedAt, { time: true })}`}{g.resolution && ` · “${g.resolution}”`}
          </span>
          {g.status === "HIDDEN" && (
            <Button variant="outline" size="sm" loading={busy === "RESTOREfalse"} onClick={() => resolve("RESTORE")}><Eye className="size-4" /> {tr("Hiện lại")}</Button>
          )}
        </div>
      )}
    </Card>
  );
}
