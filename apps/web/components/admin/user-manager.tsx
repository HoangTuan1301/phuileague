"use client";

import { type AdminUser, PROVINCES, provinceByCode } from "@sanbong/shared";
import { Download, MoreHorizontal, Search, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { LockForm } from "@/components/admin/lock-form";
import { Modal } from "@/components/admin/modal";
import { Chip, Initials, lockChip, PageHead, ROLE_LABEL, ROLE_TONE, SELECT } from "@/components/admin/ui";
import { UserDetail } from "@/components/admin/user-detail";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useLang, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Filters = { tab: string; q: string; province: string; joined: string; sort: string; page: number };

export function UserManager({ list, activity, filters, perms, me, roleNames, openId }: {
  list: { items: AdminUser[]; total: number; counts: Record<string, number> };
  activity: Record<string, { bookings: number; venues: number }>;
  filters: Filters; perms: string[]; me: string; roleNames: Record<string, string>; openId: string | null;
}) {
  const tr = useT();
  const lang = useLang();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(openId);
  const [bulkLock, setBulkLock] = useState(false);
  const can = (p: string) => perms.includes(p);
  const n = (v: number) => v.toLocaleString(lang === "en" ? "en-US" : "vi-VN");

  /** Đổi bộ lọc = đổi URL (dễ chia sẻ link, F5 không mất bộ lọc). */
  const go = (patch: Partial<Filters>) => {
    const next = { ...filters, page: 1, ...patch };
    const sp = new URLSearchParams();
    if (next.tab !== "all") sp.set("tab", next.tab);
    if (next.q) sp.set("q", next.q);
    if (next.province) sp.set("province", next.province);
    if (next.joined) sp.set("joined", next.joined);
    if (next.sort !== "new") sp.set("sort", next.sort);
    if (next.page > 1) sp.set("page", String(next.page));
    setSelected([]);
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  // Gõ tìm kiếm: chờ người dùng ngừng gõ 350ms rồi mới lọc
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => go({ q: q.trim() }), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = [
    { key: "all", label: "Tất cả", n: list.counts.all ?? 0 },
    { key: "CUSTOMER", label: "Khách hàng", n: list.counts.CUSTOMER ?? 0 },
    { key: "OWNER", label: "Chủ sân", n: list.counts.OWNER ?? 0 },
    { key: "ADMIN", label: "Quản trị", n: list.counts.ADMIN ?? 0 },
    { key: "LOCKED", label: "Đang bị khóa", n: list.counts.LOCKED ?? 0 },
  ];
  const selectable = useMemo(() => list.items.filter((u) => u.id !== me && (u.role !== "ADMIN" || can("roles.manage"))), [list.items, me]); // eslint-disable-line react-hooks/exhaustive-deps
  const allOn = selectable.length > 0 && selectable.every((u) => selected.includes(u.id));
  const csvQs = new URLSearchParams();
  if (filters.tab === "LOCKED") csvQs.set("status", "LOCKED"); else if (filters.tab !== "all") csvQs.set("role", filters.tab);
  if (filters.q) csvQs.set("q", filters.q);
  if (filters.province) csvQs.set("province", filters.province);
  if (filters.joined) csvQs.set("joined", filters.joined);
  const from = list.total ? (filters.page - 1) * 20 + 1 : 0, to = Math.min(list.total, filters.page * 20);
  const pages = Math.max(1, Math.ceil(list.total / 20));

  const activityOf = (u: AdminUser) => {
    if (u.role === "ADMIN") return <span className="text-ink-400">—</span>;
    const a = activity[u.id];
    if (u.role === "OWNER") return tr("{0} cụm sân", a?.venues ?? 0);
    return tr("{0} lượt đặt", a?.bookings ?? 0);
  };
  const roleChip = (u: AdminUser) =>
    u.role === "ADMIN" ? <Chip tone="violet">{tr(roleNames[u.adminRole ?? ""] ?? "Quản trị")}</Chip> : <Chip tone={ROLE_TONE[u.role]}>{tr(ROLE_LABEL[u.role])}</Chip>;

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Người dùng & quyền")} title={tr("Người dùng")}
        sub={tr("Tìm, xem chi tiết, khóa tài khoản hoặc đổi vai trò. Mọi thao tác đều được ghi nhật ký.")}
        right={<>
          <a href={`/api/gw/auth/admin/users.csv${csvQs.size ? `?${csvQs}` : ""}`} className={buttonVariants({ variant: "outline" })}>
            <Download className="size-4" /> {tr("Xuất CSV")}
          </a>
          {can("roles.manage") && (
            <Link href="/quan-ly/phan-quyen?invite=1" className={buttonVariants({ variant: "admin" })}><UserPlus className="size-4" /> {tr("Mời quản trị viên")}</Link>
          )}
        </>}
      />

      <Card className="overflow-hidden">
        <div className="space-y-3.5 border-b border-ink-100 p-4 sm:px-5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={tr("Lọc theo vai trò")}>
            {tabs.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={filters.tab === t.key} onClick={() => go({ tab: t.key })}
                className={cn("inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-sm font-bold transition",
                  filters.tab === t.key ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800 hover:bg-ink-50")}>
                {tr(t.label)}<span className="text-xs opacity-75">{n(t.n)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <label className="flex h-11 min-w-0 flex-1 basis-[280px] items-center gap-2.5 rounded-xl border border-ink-200 px-3 text-ink-500 focus-within:border-admin focus-within:ring-2 focus-within:ring-admin/15 sm:max-w-[380px]">
              <Search className="size-[17px] shrink-0" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Tên, email hoặc số điện thoại…")} aria-label={tr("Tìm người dùng")}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400" />
              {q && <button type="button" onClick={() => setQ("")} aria-label={tr("Xóa tìm kiếm")} className="text-ink-400 hover:text-ink-700"><X className="size-4" /></button>}
            </label>
            <Select value={filters.province} onChange={(e) => go({ province: e.target.value })} aria-label={tr("Tỉnh")} className={cn(SELECT, "w-auto min-w-[160px]")}>
              <option value="">{tr("Tất cả tỉnh")}</option>
              {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </Select>
            <Select value={filters.joined} onChange={(e) => go({ joined: e.target.value })} aria-label={tr("Ngày tham gia")} className={cn(SELECT, "w-auto min-w-[180px]")}>
              <option value="">{tr("Tham gia: mọi lúc")}</option>
              <option value="7d">{tr("Tham gia: 7 ngày qua")}</option>
              <option value="30d">{tr("Tham gia: 30 ngày qua")}</option>
              <option value="90d">{tr("Tham gia: 90 ngày qua")}</option>
            </Select>
            <Select value={filters.sort} onChange={(e) => go({ sort: e.target.value })} aria-label={tr("Sắp xếp")} className={cn(SELECT, "w-auto min-w-[190px]")}>
              <option value="new">{tr("Sắp xếp: mới nhất")}</option>
              <option value="old">{tr("Sắp xếp: cũ nhất")}</option>
              <option value="name">{tr("Sắp xếp: theo tên")}</option>
              <option value="login">{tr("Sắp xếp: đăng nhập gần đây")}</option>
            </Select>
          </div>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 bg-admin-50 px-4 py-2.5 text-[13.5px] sm:px-5">
            <b className="text-admin">{tr("Đã chọn {0} người", selected.length)}</b>
            <span className="text-ink-500">{tr("Thao tác hàng loạt:")}</span>
            {can("users.lock") && <button type="button" onClick={() => setBulkLock(true)} className="font-bold text-red-700 hover:underline">{tr("Khóa")}</button>}
            <button type="button" onClick={() => setSelected([])} className="font-bold text-admin hover:underline">{tr("Bỏ chọn")}</button>
          </div>
        )}

        <div className={cn("overflow-x-auto transition-opacity", pending && "opacity-60")}>
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="bg-ink-50/70 text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-500">
                <th scope="col" className="w-12 py-3 pl-4 sm:pl-5">
                  <input type="checkbox" aria-label={tr("Chọn tất cả")} checked={allOn} disabled={!selectable.length}
                    onChange={() => setSelected(allOn ? [] : selectable.map((u) => u.id))} className="size-[17px] accent-admin" />
                </th>
                <th scope="col" className="py-3 pr-3">{tr("Người dùng")}</th>
                <th scope="col" className="py-3 pr-3">{tr("Vai trò")}</th>
                <th scope="col" className="py-3 pr-3">{tr("Hoạt động")}</th>
                <th scope="col" className="py-3 pr-3">{tr("Trạng thái")}</th>
                <th scope="col" className="w-14 py-3 pr-4 sm:pr-5"><span className="sr-only">{tr("Thao tác")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {list.items.map((u) => {
                const on = selected.includes(u.id);
                const pickable = selectable.some((s) => s.id === u.id);
                return (
                  <tr key={u.id} onClick={() => setOpen(u.id)} className={cn("cursor-pointer transition hover:bg-ink-50/60", on && "bg-admin-50/60 hover:bg-admin-50")}>
                    <td className="py-3 pl-4 sm:pl-5" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={tr("Chọn {0}", u.fullName)} checked={on} disabled={!pickable}
                        onChange={() => setSelected((s) => (on ? s.filter((x) => x !== u.id) : [...s, u.id]))} className="size-[17px] accent-admin disabled:opacity-30" />
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <Initials name={u.fullName} src={u.avatarUrl} />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink-900">{u.fullName}{u.id === me && <span className="ml-1.5 text-xs font-semibold text-admin">({tr("bạn")})</span>}</p>
                          <p className="truncate text-[12.5px] text-ink-500">{u.email}{u.province ? ` · ${provinceByCode(u.province)?.name ?? ""}` : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3">{roleChip(u)}</td>
                    <td className="whitespace-nowrap py-3 pr-3 text-ink-800">{activityOf(u)}</td>
                    <td className="py-3 pr-3">{lockChip(u, tr)}</td>
                    <td className="py-3 pr-4 text-right sm:pr-5">
                      <button type="button" aria-label={tr("Xem chi tiết {0}", u.fullName)} onClick={(e) => { e.stopPropagation(); setOpen(u.id); }}
                        className="inline-grid size-9 place-items-center rounded-[10px] border border-ink-200 bg-white text-ink-500 hover:bg-ink-50 hover:text-ink-900">
                        <MoreHorizontal className="size-[18px]" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!list.items.length && (
                <tr><td colSpan={6} className="py-14 text-center text-sm text-ink-500">{tr("Không tìm thấy người dùng nào khớp bộ lọc.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-4 py-3.5 text-[13.5px] text-ink-500 sm:px-5">
          <span>{tr("Hiển thị {0}–{1} trong {2} người dùng", n(from), n(to), n(list.total))}</span>
          <span className="flex gap-2">
            <button type="button" disabled={filters.page <= 1} onClick={() => go({ page: filters.page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>← {tr("Trước")}</button>
            <span className="grid place-items-center px-1 font-semibold text-ink-700">{filters.page}/{pages}</span>
            <button type="button" disabled={filters.page >= pages} onClick={() => go({ page: filters.page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>{tr("Sau")} →</button>
          </span>
        </div>
      </Card>

      <Modal open={!!open} onClose={() => setOpen(null)} label={tr("Chi tiết tài khoản")}>
        {open && <UserDetail id={open} perms={perms} me={me} roleNames={roleNames} onChanged={() => router.refresh()} />}
      </Modal>

      <Modal open={bulkLock} onClose={() => setBulkLock(false)} label={tr("Khóa {0} tài khoản", selected.length)} className="max-w-[520px]">
        <LockForm bulkIds={selected} onDone={() => { setBulkLock(false); setSelected([]); router.refresh(); }} onCancel={() => setBulkLock(false)} />
      </Modal>
    </div>
  );
}
