"use client";

import {
  CalendarDays, ClipboardCheck, Flag, Home, type LucideIcon, MapPin, Megaphone, Plus, ScrollText, Settings, ShieldCheck, Star, Users, Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Badges = { venues?: number; today?: number; reviews?: number; pending?: number; users?: number; reports?: number };
type Item = { href: string; label: string; icon: LucideIcon; badge?: number; perm?: string[] };
type Group = { label?: string; items: Item[] };

export type AdminInfo = { perms: string[]; roleName: string | null; roleColor: string | null; isSuper: boolean };

/** Thanh bên của Kênh chủ sân và Trang quản trị. Quản trị viên chỉ thấy mục mà vai trò của mình có quyền. */
export function ConsoleSidebar({ role, badges, admin }: { role: "OWNER" | "ADMIN"; badges: Badges; admin?: AdminInfo }) {
  const tr = useT();
  const path = usePathname();
  const groups: Group[] = role === "ADMIN"
    ? [
        { items: [{ href: "/quan-ly", label: "Tổng quan", icon: Home }] },
        { label: "Người dùng & quyền", items: [
          { href: "/quan-ly/nguoi-dung", label: "Người dùng", icon: Users, badge: badges.users, perm: ["users.view"] },
          { href: "/quan-ly/phan-quyen", label: "Phân quyền", icon: ShieldCheck, perm: ["roles.manage"] },
          { href: "/quan-ly/nhat-ky", label: "Nhật ký hoạt động", icon: ScrollText, perm: ["audit.view"] },
        ] },
        { label: "Vận hành", items: [
          { href: "/quan-ly/duyet", label: "Duyệt cụm sân", icon: ClipboardCheck, badge: badges.pending, perm: ["venues.approve", "venues.suspend"] },
          { href: "/quan-ly/lich-dat", label: "Lịch đặt sân", icon: CalendarDays, badge: badges.today, perm: ["bookings.view"] },
          { href: "/quan-ly/kiem-duyet", label: "Kiểm duyệt nội dung", icon: Flag, badge: badges.reports, perm: ["content.moderate"] },
          { href: "/quan-ly/doanh-thu", label: "Doanh thu", icon: Wallet, perm: ["finance.view"] },
        ] },
        { label: "Hệ thống", items: [
          { href: "/quan-ly/thong-bao", label: "Thông báo hàng loạt", icon: Megaphone, perm: ["notify.broadcast"] },
        ] },
      ]
    : [{ items: [
        { href: "/quan-ly", label: "Tổng quan", icon: Home },
        { href: "/quan-ly/lich-dat", label: "Lịch đặt sân", icon: CalendarDays, badge: badges.today },
        { href: "/quan-ly/cum-san", label: "Cụm sân của tôi", icon: MapPin, badge: badges.venues },
        { href: "/quan-ly/doanh-thu", label: "Doanh thu", icon: Wallet },
        { href: "/quan-ly/danh-gia", label: "Đánh giá", icon: Star, badge: badges.reviews },
        { href: "/quan-ly/cai-dat", label: "Cài đặt", icon: Settings },
      ] }];
  const allowed = (it: Item) => !it.perm || it.perm.some((p) => admin?.perms.includes(p));
  const visible = groups.map((g) => ({ ...g, items: g.items.filter(allowed) })).filter((g) => g.items.length);
  const flat = visible.flatMap((g) => g.items);
  const isActive = (href: string) => (href === "/quan-ly" ? path === href : path === href || path.startsWith(href + "/"));
  const count = (n: number) => (n > 999 ? `${Math.floor(n / 1000)}k+` : n.toLocaleString("vi-VN"));
  const isAdmin = role === "ADMIN";

  return (
    <>
      {/* Điện thoại: tab ngang */}
      <nav className="sticky top-16 z-30 flex gap-1.5 overflow-x-auto border-b border-ink-100 bg-white px-3 py-2 [scrollbar-width:none] lg:hidden">
        {flat.map((it) => (
          <Link key={it.href} href={it.href}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold",
              isActive(it.href) ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-50")}>
            <it.icon className="size-4" /> {tr(it.label)}
            {!!it.badge && <span className={cn("rounded-full px-1.5 text-[11px]", isActive(it.href) ? "bg-volt text-ink-950" : "bg-ink-100")}>{it.badge > 99 && it.href !== "/quan-ly/nguoi-dung" ? "99+" : count(it.badge)}</span>}
          </Link>
        ))}
      </nav>

      {/* Máy tính: thanh bên */}
      <div className="hidden border-r border-ink-100 bg-white lg:block">
        <aside className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col gap-4 overflow-y-auto px-4 py-6">
          {isAdmin ? (
            <div className="flex items-center gap-2.5 px-2">
              <span className="grid size-8 place-items-center rounded-[10px] bg-admin text-white"><ShieldCheck className="size-[18px]" /></span>
              <span className="leading-tight">
                <span className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-admin">{tr("Quản trị hệ thống")}</span>
                <span className="block text-xs text-ink-500">PhuiLeague Admin</span>
              </span>
            </div>
          ) : (
            <p className="px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-400">{tr("Kênh chủ sân")}</p>
          )}

          {visible.map((g, gi) => (
            <nav key={gi} className="flex flex-col gap-0.5">
              {g.label && <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-500">{tr(g.label)}</p>}
              {g.items.map((it) => {
                const on = isActive(it.href);
                return (
                  <Link key={it.href} href={it.href}
                    className={cn("flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition",
                      on ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900")}>
                    <it.icon className={cn("size-[19px] shrink-0", on && "text-volt")} />
                    <span>{tr(it.label)}</span>
                    {!!it.badge && (
                      <span className={cn("ml-auto rounded-full px-2 py-0.5 text-[11.5px] font-bold",
                        on ? "bg-volt text-ink-950" : isAdmin ? "bg-admin-50 text-admin" : "bg-ink-100 text-ink-600")}>
                        {it.badge > 99 && it.href !== "/quan-ly/nguoi-dung" ? "99+" : count(it.badge)}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          ))}

          {role === "OWNER" && (
            <Link href="/chu-san/dang-ky" className="mt-1 block rounded-2xl border-[1.5px] border-dashed border-brand-200 bg-brand-50/60 p-4 text-[13px] text-brand-800 transition hover:border-brand-400">
              <span className="mb-1 flex items-center gap-2 text-sm font-bold"><Plus className="size-4" /> {tr("Thêm cụm sân")}</span>
              {tr("Đăng cụm sân mới, admin duyệt trong 24h.")}
            </Link>
          )}

          {isAdmin && admin && (
            <div className="mt-auto rounded-2xl border border-ink-100 bg-ink-50/60 px-3.5 py-3">
              <p className="text-[11.5px] text-ink-500">{tr("Bạn đang đăng nhập với vai trò")}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-ink-900">
                <span className="size-2 rounded-full" style={{ background: admin.roleColor ?? "#6d4aff" }} />
                {admin.roleName ? tr(admin.roleName) : tr("Quản trị viên")}
              </p>
              <p className="text-xs text-ink-500">{admin.isSuper ? tr("Toàn quyền · có thể phân quyền") : tr("{0} quyền được cấp", admin.perms.length)}</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
