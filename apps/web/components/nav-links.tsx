"use client";

import { LayoutGrid, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

export const NAV: { href: string; label: string; soon?: boolean }[] = [
  { href: "/san", label: "Tìm sân" },
  { href: "/cap-keo", label: "Cáp kèo" },
  { href: "/doi-bong", label: "Đội bóng" },
  { href: "/giai-dau", label: "Giải đấu" },
  { href: "/kien-truc", label: "Kiến trúc" },
];

/** Chủ sân / admin có thêm lối vào Kênh quản lý ngay trên thanh menu. */
export function ConsoleLink({ role, className }: { role?: string; className?: string }) {
  const tr = useT();
  const path = usePathname();
  if (role !== "OWNER" && role !== "ADMIN") return null;
  const active = path === "/quan-ly" || path.startsWith("/quan-ly/");
  return (
    <Link
      href="/quan-ly"
      className={cn(
        "flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-1.5 text-sm font-semibold transition",
        role === "ADMIN"
          ? active ? "border-admin bg-admin text-white" : "border-admin/60 bg-admin/20 text-[#c9bcff] hover:bg-admin/30"
          : active ? "border-volt bg-volt text-ink-950" : "border-volt/40 bg-volt/10 text-volt hover:bg-volt/20",
        className,
      )}
    >
      {role === "ADMIN" ? <ShieldCheck className="size-4" /> : <LayoutGrid className="size-4" />} {role === "ADMIN" ? tr("Quản trị") : tr("Quản lý sân")}
    </Link>
  );
}

export function NavLinks({ role }: { role?: string }) {
  const tr = useT();
  const path = usePathname();
  return (
    <div className="hidden items-center gap-1 xl:flex">
      {NAV.map((l) => {
        const active = path === l.href || path.startsWith(l.href + "/");
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "relative whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition",
              active ? "text-volt" : "text-ink-200 hover:bg-white/5 hover:text-white",
            )}
          >
            {tr(l.label)}
            {l.soon && <span className="ml-1.5 rounded bg-white/10 px-1 py-px text-[9px] font-bold uppercase tracking-wide text-ink-300">{tr("Sắp có")}</span>}
            {active && <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-volt" />}
          </Link>
        );
      })}
      <ConsoleLink role={role} className="ml-2" />
    </div>
  );
}
