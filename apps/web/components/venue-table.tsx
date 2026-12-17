import type { Venue } from "@sanbong/shared";
import Link from "next/link";
import { Photo } from "@/components/photo";
import { Badge } from "@/components/ui/badge";
import { type ConsoleStats, money } from "@/lib/console";
import type { Translator } from "@/lib/i18n/core";

const TONE = { PENDING: "amber", APPROVED: "green", PAUSED: "gray", REJECTED: "red", SUSPENDED: "red" } as const;
const STATUS = { PENDING: "Chờ duyệt", APPROVED: "Đang nhận đặt", PAUSED: "Tạm ngừng", REJECTED: "Bị từ chối", SUSPENDED: "Tạm khóa" } as const;

/** Bảng cụm sân: lấp đầy & doanh thu trong kỳ — dùng ở Tổng quan và trang Cụm sân của tôi. */
export function VenueTable({ venues, stats, lang, tr }: { venues: Venue[]; stats: ConsoleStats; lang: string; tr: Translator }) {
  const byId = new Map(stats.venues.map((v) => [v.venueId, v]));
  if (!venues.length) return <p className="py-8 text-center text-sm text-ink-400">{tr("Bạn chưa có cụm sân nào.")}</p>;
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-400">
            <th className="px-2 pb-2.5">{tr("Cụm sân")}</th><th className="px-2 pb-2.5">{tr("Sân con")}</th><th className="px-2 pb-2.5">{tr("Lấp đầy")}</th>
            <th className="px-2 pb-2.5">{tr("Doanh thu")}</th><th className="px-2 pb-2.5">{tr("Trạng thái")}</th><th className="px-2 pb-2.5" />
          </tr>
        </thead>
        <tbody>
          {venues.map((v) => {
            const s = byId.get(v.id);
            const cap = v.pitches.filter((p) => p.isActive).length * (v.closeHour - v.openHour) * 2 * stats.days;
            const o = cap && s ? Math.min(100, Math.round((s.slots / cap) * 100)) : 0;
            const manage = v.status === "APPROVED" || v.status === "PAUSED";
            return (
              <tr key={v.id} className="border-t border-ink-50">
                <td className="px-2 py-3">
                  <div className="flex items-center gap-3">
                    <div className="size-11 shrink-0 overflow-hidden rounded-xl"><Photo src={v.images?.[0]} alt={v.name} width={120} ratio={1} color={v.color} /></div>
                    <div className="min-w-0"><p className="truncate font-semibold">{v.name}</p><p className="truncate text-[12.5px] text-ink-400">{v.ward}, {v.provinceName}</p></div>
                  </div>
                </td>
                <td className="px-2 py-3">{tr("{0} sân", v.pitches.length)}</td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2.5"><div className="h-2 w-28 overflow-hidden rounded-full bg-ink-100"><i className="block h-full rounded-full bg-brand-500" style={{ width: `${o}%` }} /></div><b>{o}%</b></div>
                </td>
                <td className="px-2 py-3 font-semibold">{money(s?.revenue ?? 0, lang)}</td>
                <td className="px-2 py-3"><Badge tone={TONE[v.status]}>{tr(STATUS[v.status])}</Badge></td>
                <td className="px-2 py-3 text-right">
                  {manage ? <Link href={`/quan-ly/cum-san/${v.id}`} className="font-bold text-brand-700 hover:underline">{tr("Quản lý")} →</Link> : <span className="text-xs text-ink-400">{tr("Chờ admin duyệt")}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
