"use client";

import type { AuthUser } from "@sanbong/shared/jwt";
import { CalendarCheck, ChevronDown, LogOut, Network, Search, Shield, Store, Swords, Trophy, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { useT } from "@/lib/i18n/client";

const ROLE_LABEL = { CUSTOMER: "Khách hàng", OWNER: "Chủ sân", ADMIN: "Quản trị viên" };

export function UserMenu({ user }: { user: AuthUser }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function logout() {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  const item = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100";

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition hover:bg-white/10">
        <Avatar name={user.fullName} src={user.avatarUrl} className="size-8" />
        <span className="hidden text-sm font-semibold text-white sm:block">{user.fullName}</span>
        <ChevronDown className="size-4 text-ink-300" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 animate-fade-up rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl shadow-zinc-900/10" onClick={() => setOpen(false)}>
          <div className="px-3 py-2">
            <p className="font-semibold text-zinc-900">{user.fullName}</p>
            <p className="text-xs text-zinc-500">{user.email} · {tr(ROLE_LABEL[user.role])}</p>
          </div>
          <div className="my-1 h-px bg-zinc-100" />
          <Link href="/san" className={`${item} xl:hidden`}><Search className="size-4" /> {tr("Tìm sân")}</Link>
          <Link href="/tai-khoan?tab=ho-so" className={item}><UserRound className="size-4" /> {tr("Tài khoản của tôi")}</Link>
          <Link href="/tai-khoan?tab=lich-dat" className={item}><CalendarCheck className="size-4" /> {tr("Lịch đặt sân")}</Link>
          <Link href="/tai-khoan?tab=doi" className={item}><Shield className="size-4" /> {tr("Đội, kèo & giải của tôi")}</Link>
          {user.role === "CUSTOMER" && <Link href="/chu-san" className={item}><Store className="size-4" /> {tr("Đăng sân của bạn")}</Link>}
          <Link href="/cap-keo" className={`${item} xl:hidden`}><Swords className="size-4" /> {tr("Cáp kèo")}</Link>
          <Link href="/doi-bong" className={`${item} xl:hidden`}><Shield className="size-4" /> {tr("Đội bóng")}</Link>
          <Link href="/giai-dau" className={`${item} xl:hidden`}><Trophy className="size-4" /> {tr("Giải đấu")}</Link>
          <Link href="/kien-truc" className={`${item} xl:hidden`}><Network className="size-4" /> {tr("Kiến trúc hệ thống")}</Link>
          <div className="my-1 h-px bg-zinc-100" />
          <button onClick={logout} className={`${item} w-full text-red-600 hover:bg-red-50`}><LogOut className="size-4" /> {tr("Đăng xuất")}</button>
        </div>
      )}
    </div>
  );
}
