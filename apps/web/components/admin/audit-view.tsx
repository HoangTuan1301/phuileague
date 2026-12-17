"use client";

import { AUDIT_ACTIONS, AUDIT_LABELS, type AuditLog } from "@sanbong/shared";
import { Download, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { auditTone, Chip, Initials, PageHead, SELECT, vnDate } from "@/components/admin/ui";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useLang, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Filters = { q: string; actor: string; action: string; days: string; page: number };
type Data = { items: AuditLog[]; total: number; summary: { week: number; locks: number; roles: number; alerts: number }; actors: { id: string; name: string }[] };

/** Nhật ký hoạt động quản trị: chỉ xem, lọc và xuất — không ai sửa hay xóa được. */
export function AuditView({ data, filters }: { data: Data; filters: Filters }) {
  const tr = useT();
  const lang = useLang();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);

  const go = (patch: Partial<Filters>) => {
    const next = { ...filters, page: 1, ...patch };
    const sp = new URLSearchParams();
    if (next.q) sp.set("q", next.q);
    if (next.actor) sp.set("actor", next.actor);
    if (next.action) sp.set("action", next.action);
    if (next.days !== "7") sp.set("days", next.days);
    if (next.page > 1) sp.set("page", String(next.page));
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => go({ q: q.trim() }), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = (v: number) => v.toLocaleString(lang === "en" ? "en-US" : "vi-VN");
  const csv = new URLSearchParams({ days: filters.days });
  if (filters.q) csv.set("q", filters.q);
  if (filters.actor) csv.set("actorId", filters.actor);
  if (filters.action) csv.set("action", filters.action);
  const pages = Math.max(1, Math.ceil(data.total / 20));
  const from = data.total ? (filters.page - 1) * 20 + 1 : 0, to = Math.min(data.total, filters.page * 20);
  const time = (iso: string) => vnDate(iso, { time: true });
  const summary: [number, string, string, Partial<Filters>][] = [
    [data.summary.week, "Thao tác trong 7 ngày", "text-ink-900", { action: "", days: "7" }],
    [data.summary.locks, "Lần khóa / mở khóa tài khoản", "text-red-700", { action: "USER_LOCK", days: "7" }],
    [data.summary.roles, "Lần sửa phân quyền", "text-admin", { action: "ROLE_UPDATE", days: "7" }],
    [data.summary.alerts, "Cảnh báo đăng nhập bất thường", "text-red-700", { action: "LOGIN_FAILED", days: "7" }],
  ];

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Người dùng & quyền")} title={tr("Nhật ký hoạt động")}
        sub={tr("Mọi thao tác của quản trị viên được ghi lại, không ai sửa hay xóa được — kể cả vai trò Cao nhất.")}
        right={<a href={`/api/gw/auth/admin/audit.csv?${csv}`} className={buttonVariants({ variant: "outline" })}><Download className="size-4" /> {tr("Xuất CSV")}</a>}
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map(([v, l, c, f]) => (
          <button key={l} type="button" onClick={() => go(f)} className="rounded-2xl border border-ink-200/80 bg-white p-4 text-left shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition hover:border-admin/40">
            <p className={cn("font-display text-[26px] font-bold leading-none", c)}>{n(v)}</p>
            <p className="mt-1.5 text-[13.5px] text-ink-500">{tr(l)}</p>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-2.5 border-b border-ink-100 p-4 sm:px-5">
          <label className="flex h-11 min-w-0 flex-1 basis-[260px] items-center gap-2.5 rounded-xl border border-ink-200 px-3 text-ink-500 focus-within:border-admin focus-within:ring-2 focus-within:ring-admin/15 sm:max-w-[360px]">
            <Search className="size-[17px] shrink-0" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Tìm theo đối tượng, lý do, người làm…")} aria-label={tr("Tìm trong nhật ký")}
              className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400" />
            {q && <button type="button" onClick={() => setQ("")} aria-label={tr("Xóa tìm kiếm")} className="text-ink-400 hover:text-ink-700"><X className="size-4" /></button>}
          </label>
          <Select value={filters.actor} onChange={(e) => go({ actor: e.target.value })} aria-label={tr("Người thực hiện")} className={cn(SELECT, "w-auto min-w-[210px]")}>
            <option value="">{tr("Người thực hiện: tất cả")}</option>
            {data.actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
          <Select value={filters.action} onChange={(e) => go({ action: e.target.value })} aria-label={tr("Hành động")} className={cn(SELECT, "w-auto min-w-[200px]")}>
            <option value="">{tr("Hành động: tất cả")}</option>
            {AUDIT_ACTIONS.map((a) => <option key={a} value={a}>{tr(AUDIT_LABELS[a])}</option>)}
          </Select>
          <Select value={filters.days} onChange={(e) => go({ days: e.target.value })} aria-label={tr("Khoảng thời gian")} className={cn(SELECT, "w-auto min-w-[150px]")}>
            <option value="1">{tr("24 giờ qua")}</option>
            <option value="7">{tr("7 ngày qua")}</option>
            <option value="30">{tr("30 ngày qua")}</option>
            <option value="all">{tr("Tất cả")}</option>
          </Select>
        </div>

        <div className={cn("overflow-x-auto transition-opacity", pending && "opacity-60")}>
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="bg-ink-50/70 text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-500">
                <th scope="col" className="w-[12%] px-5 py-3">{tr("Thời gian")}</th>
                <th scope="col" className="w-[17%] py-3 pr-3">{tr("Người thực hiện")}</th>
                <th scope="col" className="w-[16%] py-3 pr-3">{tr("Hành động")}</th>
                <th scope="col" className="w-[21%] py-3 pr-3">{tr("Đối tượng")}</th>
                <th scope="col" className="py-3 pr-3">{tr("Lý do / chi tiết")}</th>
                <th scope="col" className="w-[9%] py-3 pr-5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-500">{time(a.createdAt)}</td>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      {a.actorId ? <Initials name={a.actorName} size={30} /> : <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-ink-200 text-xs font-bold text-ink-600">?</span>}
                      <span className="font-bold text-ink-900">{a.actorId ? a.actorName : tr("Không rõ")}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-3"><Chip tone={auditTone(a.action)}>{tr(AUDIT_LABELS[a.action as keyof typeof AUDIT_LABELS] ?? a.action)}</Chip></td>
                  <td className="py-3 pr-3 font-semibold text-ink-900">{a.targetLabel}</td>
                  <td className="py-3 pr-3 text-ink-600">{a.reason ?? "—"}</td>
                  <td className="whitespace-nowrap py-3 pr-5 text-[13px] text-ink-500">{a.ip ?? "—"}</td>
                </tr>
              ))}
              {!data.items.length && <tr><td colSpan={6} className="py-14 text-center text-sm text-ink-500">{tr("Không có hoạt động nào khớp bộ lọc.")}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-4 py-3.5 text-[13.5px] text-ink-500 sm:px-5">
          <span>{tr("Hiển thị {0}–{1} trong {2} thao tác", n(from), n(to), n(data.total))}</span>
          <span className="flex gap-2">
            <button type="button" disabled={filters.page <= 1} onClick={() => go({ page: filters.page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>← {tr("Trước")}</button>
            <span className="grid place-items-center px-1 font-semibold text-ink-700">{filters.page}/{pages}</span>
            <button type="button" disabled={filters.page >= pages} onClick={() => go({ page: filters.page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>{tr("Sau")} →</button>
          </span>
        </div>
      </Card>
    </div>
  );
}
