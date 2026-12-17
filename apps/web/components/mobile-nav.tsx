"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { NAV } from "./nav-links";
import { useT } from "@/lib/i18n/client";

export function MobileNav({ guest, role }: { guest: boolean; role?: string }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="xl:hidden">
      <button onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-lg text-white hover:bg-white/10" aria-label="Menu">
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 animate-fade-up border-b border-white/10 bg-ink-900 px-4 pb-4">
          {[
            ...(role === "OWNER" ? [{ href: "/quan-ly", label: "Quản lý sân" }] : role === "ADMIN" ? [{ href: "/quan-ly", label: "Quản trị" }] : []),
            ...NAV, ...(role === "OWNER" || role === "ADMIN" ? [] : [{ href: "/chu-san", label: tr("Dành cho chủ sân") }]), ...(guest ? [{ href: "/dang-nhap", label: tr("Đăng nhập") }] : [])].map((l) => (
            <Link key={l.href} href={l.href} className={cn("flex items-center justify-between border-b border-white/5 py-3 font-semibold",
              path.startsWith(l.href) ? "text-volt" : "text-white")}>
              {tr(l.label)}
              {"soon" in l && l.soon && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-ink-300">{tr("Sắp có")}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
