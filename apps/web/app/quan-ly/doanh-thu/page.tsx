import { type Booking, formatDateVN, slotRange, type Venue } from "@sanbong/shared";
import type { Metadata } from "next";
import { PeriodControls, RevenueChart } from "@/components/console-charts";
import { Card } from "@/components/ui/card";
import { asPeriod, change, type ConsoleStats, money, PERIODS } from "@/lib/console";
import { pitchLabel } from "@/lib/i18n/core";
import { getLang, getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { NoAccess } from "@/components/admin/no-access";
import { can, getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Doanh thu") };
}

type ManageBooking = Booking & { userName: string; userEmail: string };

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ period?: string; venue?: string }> }) {
  const sp = await searchParams;
  const [tr, lang, session] = await Promise.all([getT(), getLang(), getSession()]);
  const { token, user } = session!;
  if (user.role === "ADMIN" && !can(user, "finance.view")) return <NoAccess />;
  const period = asPeriod(sp.period);
  const myVenues = user.role === "ADMIN" ? [] : await fetchService<Venue[]>("venue", "/me/venues", { token });
  const venueId = myVenues.some((v) => v.id === sp.venue) ? sp.venue : undefined;
  const stats = await fetchService<ConsoleStats>("booking", `/stats?period=${period}${venueId ? `&venueId=${venueId}` : ""}`, { token });
  const tx = (await fetchService<ManageBooking[]>("booking", `/bookings?from=${stats.from}&to=${stats.to}&limit=60${venueId ? `&venueId=${venueId}` : ""}`, { token }))
    .filter((b) => b.status === "CONFIRMED" || b.status === "COMPLETED").slice(0, 15);

  const perBooking = stats.totalBookings ? stats.totalRevenue / stats.totalBookings : 0;
  const prevPer = stats.prev.totalBookings ? stats.prev.totalRevenue / stats.prev.totalBookings : 0;
  const cards = [
    { label: "Doanh thu", value: money(stats.totalRevenue, lang), d: change(stats.totalRevenue, stats.prev.totalRevenue) },
    { label: "Lượt đặt thành công", value: String(stats.totalBookings), d: change(stats.totalBookings, stats.prev.totalBookings) },
    { label: "Trung bình / lượt", value: money(perBooking, lang), d: change(perBooking, prevPer) },
    { label: "Trung bình / ngày", value: money(stats.totalRevenue / stats.days, lang), d: change(stats.totalRevenue, stats.prev.totalRevenue) },
  ];
  const total = stats.venues.reduce((s, v) => s + v.revenue, 0) || 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-bold">{tr("Doanh thu")}</h1>
          <p className="text-ink-500">{tr("Số liệu từ {0} – {1}", formatDateVN(stats.from), formatDateVN(stats.to))} · {tr("so với kỳ trước {0} – {1}", formatDateVN(stats.prev.from), formatDateVN(stats.prev.to))}</p>
        </div>
        <PeriodControls period={period} venueId={venueId} venues={myVenues.map((v) => ({ id: v.id, name: v.name }))} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-5">
            <p className="text-sm font-semibold text-ink-500">{tr(c.label)}</p>
            <p className="mt-2 font-display text-[28px] font-bold leading-none">{c.value}</p>
            <p className={cn("mt-2 text-[12.5px] font-bold", c.d === null ? "text-ink-400" : c.d >= 0 ? "text-brand-700" : "text-red-600")}>
              {c.d === null ? tr("Chưa có số liệu kỳ trước") : `${c.d >= 0 ? "▲ +" : "▼ "}${c.d}% ${tr("so với kỳ trước")}`}
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 text-[16.5px] font-bold">{tr("Doanh thu theo ngày")} · {tr(PERIODS.find((p) => p.value === period)!.label)}</h2>
        <RevenueChart data={stats.revenueByDay} height={280} />
      </Card>

      <div className="grid gap-5 xl:grid-cols-2 [&>*]:min-w-0">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-3 text-[16.5px] font-bold">{tr("Theo cụm sân")}</h2>
          {stats.venues.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[360px] text-sm">
              <thead><tr className="text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-400">
                <th className="pb-2">{tr("Cụm sân")}</th><th className="pb-2 text-right">{tr("Lượt")}</th><th className="pb-2 text-right">{tr("Doanh thu")}</th><th className="w-28 pb-2 pl-4">{tr("Tỷ trọng")}</th>
              </tr></thead>
              <tbody>
                {stats.venues.map((v) => (
                  <tr key={v.venueId} className="border-t border-ink-50">
                    <td className="py-2.5 font-semibold">{v.venueName}</td>
                    <td className="py-2.5 text-right">{v.bookings}</td>
                    <td className="py-2.5 text-right font-semibold">{money(v.revenue, lang)}</td>
                    <td className="py-2.5 pl-4"><div className="h-2 overflow-hidden rounded-full bg-ink-100"><i className="block h-full rounded-full bg-brand-500" style={{ width: `${(v.revenue / total) * 100}%` }} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : <p className="py-6 text-center text-sm text-ink-400">{tr("Chưa có doanh thu trong kỳ này.")}</p>}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-3 text-[16.5px] font-bold">{tr("Giao dịch gần đây")}</h2>
          {tx.length ? tx.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3 border-t border-ink-50 py-2.5 text-sm first:border-0">
              <div className="min-w-0">
                <p className="truncate font-semibold">{b.userName} <span className="font-normal text-ink-400">· {b.code}</span></p>
                <p className="truncate text-[12.5px] text-ink-400">{formatDateVN(b.date)} · {slotRange(b.slots)} · {pitchLabel(b.pitchName, tr)}, {b.venueName}</p>
              </div>
              <b className="shrink-0 text-brand-700">+{money(b.totalAmount, lang)}</b>
            </div>
          )) : <p className="py-6 text-center text-sm text-ink-400">{tr("Chưa có giao dịch.")}</p>}
        </Card>
      </div>
    </div>
  );
}
