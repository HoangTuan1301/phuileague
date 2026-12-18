"use client";

import type { InboxItem } from "@sanbong/shared";
import { Bell, CheckCheck, Flag, Megaphone, ShieldCheck, Swords, Trophy, UserCog, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import type { Translator } from "@/lib/i18n/core";

type Inbox = { unread: number; items: InboxItem[] };

const ICON: Record<string, typeof Bell> = { TOURNAMENT: Trophy, MATCH: Swords, RECRUIT: UserPlus, TEAM: Users, REVIEW: ShieldCheck, BROADCAST: Megaphone, MODERATION: Flag, ACCOUNT: UserCog };
const iconFor = (type: string) => (type.includes("REVIEW") ? ShieldCheck : ICON[Object.keys(ICON).find((k) => type.startsWith(k)) ?? ""] ?? Bell);

function ago(iso: string, tr: Translator) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return tr("vừa xong");
  if (s < 3600) return tr("{0} phút trước", Math.floor(s / 60));
  if (s < 86400) return tr("{0} giờ trước", Math.floor(s / 3600));
  return tr("{0} ngày trước", Math.floor(s / 86400));
}

/** Chuông thông báo: hỏi Notification Service (qua Gateway) mỗi 30 giây và khi đổi trang. */
export function NotificationBell() {
  const tr = useT();
  const [data, setData] = useState<Inbox | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();

  const load = useCallback(async () => {
    const res = await fetch("/api/gw/notification/inbox?limit=15").catch(() => null);
    if (res?.ok) setData(await res.json());
  }, []);
  useEffect(() => { load(); }, [load, path]);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => { clearInterval(t); document.removeEventListener("mousedown", close); };
  }, [load]);

  async function markRead(id?: string) {
    setData((d) => d && {
      unread: id ? Math.max(0, d.unread - (d.items.find((i) => i.id === id && !i.readAt) ? 1 : 0)) : 0,
      items: d.items.map((i) => (!id || i.id === id ? { ...i, readAt: i.readAt ?? new Date().toISOString() } : i)),
    });
    await fetch("/api/gw/notification/inbox/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { id } : {}) }).catch(() => {});
  }

  const unread = data?.unread ?? 0;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="relative grid size-10 place-items-center rounded-full text-ink-200 transition hover:bg-white/10 hover:text-white" aria-label={tr("Thông báo{0}", unread ? ` (${unread} chưa đọc)` : "")}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-volt px-1 text-[10px] font-bold leading-[18px] text-ink-950 ring-2 ring-ink-900">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-16 z-50 animate-fade-up overflow-hidden whitespace-normal rounded-2xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <p className="font-bold text-ink-900">{tr("Thông báo")}</p>
            {unread > 0 && <button onClick={() => markRead()} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"><CheckCheck className="size-4" /> {tr("Đọc tất cả")}</button>}
          </div>
          <ul className="max-h-[70vh] overflow-y-auto">
            {data?.items.length ? data.items.map((n) => {
              const Icon = iconFor(n.type);
              const body = (
                <div className={cn("flex gap-3 px-4 py-3 transition hover:bg-ink-50", !n.readAt && "bg-brand-50/60")}>
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", n.readAt ? "bg-ink-100 text-ink-500" : "bg-ink-900 text-volt")}><Icon className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("break-words text-sm text-ink-900", !n.readAt && "font-semibold")}>{n.title}</p>
                    {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-ink-600">{n.body}</p>}
                    <p className="mt-1 text-[11px] text-ink-400">{ago(n.createdAt, tr)}</p>
                  </div>
                  {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />}
                </div>
              );
              return (
                <li key={n.id} className="border-b border-ink-50 last:border-0">
                  {n.link ? <Link className="block" href={n.link} onClick={() => { markRead(n.id); setOpen(false); }}>{body}</Link>
                    : <button className="block w-full text-left" onClick={() => markRead(n.id)}>{body}</button>}
                </li>
              );
            }) : <li className="px-4 py-10 text-center text-sm text-ink-500">{tr("Chưa có thông báo nào")}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
