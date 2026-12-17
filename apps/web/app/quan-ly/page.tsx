import { type Booking, formatDateVN, slotRange, slotStartAt, todayVN, type Venue, weekdayLabel } from "@sanbong/shared";
import { ArrowDown, ArrowUp, CalendarCheck, Clock3, LayoutGrid, Lightbulb, Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { AdminOverview } from "@/components/admin/admin-overview";
import { Avatar } from "@/components/avatar";
import { PeriodControls, RevenueChart } from "@/components/console-charts";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VenueTable } from "@/components/venue-table";
import { asPeriod, change, type ConsoleStats, greeting, money, PERIODS, slotsPerDay, weekdayCounts } from "@/lib/console";
import { getLang, getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tổng quan") };
}

type ManageBooking = Booking & { userName: string; userEmail: string };
const COLORS = ["#0a9c4a", "#16bd5c", "#7cfc3a", "#0b1426", "#94a3b8", "#f5b53d", "#38bdf8"];
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6h → 22h

/** Màu bảng nhiệt: trống (xanh rất nhạt) → kín (xanh đậm). */
function heatColor(v: number) {
  const stops: [number, number[]][] = [[0, [239, 254, 244]], [0.35, [134, 239, 172]], [0.65, [22, 189, 92]], [1, [6, 95, 46]]];
  const x = Math.max(0, Math.min(1, v));
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i], [a, ca] = stops[i - 1];
    if (x <= b) { const t = (x - a) / (b - a); return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * t)).join(",")})`; }
  }
  return "rgb(6,95,46)";
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ period?: string; venue?: string }> }) {
  const sp = await searchParams;
  const [tr, lang, session] = await Promise.all([getT(), getLang(), getSession()]);
  const { token, user } = session!;
  if (user.role === "ADMIN") return <AdminOverview />;
  const isAdmin = false as boolean;
  const period = asPeriod(sp.period);
  const today = todayVN();

  // Mỗi khối dữ liệu do một service sở hữu → gọi song song
  const [myVenues, upcomingRaw, reviews] = await Promise.all([
    isAdmin ? Promise.resolve([] as Venue[]) : fetchService<Venue[]>("venue", "/me/venues", { token }),
    fetchService<ManageBooking[]>("booking", `/bookings?from=${today}&status=CONFIRMED&order=asc&upcoming=1&limit=12${sp.venue ? `&venueId=${sp.venue}` : ""}`, { token }),
    isAdmin ? Promise.resolve({ unreplied: 0 }) : fetchService<{ unreplied: number }>("venue", "/owner/reviews?limit=1", { token }).catch(() => ({ unreplied: 0 })),
  ]);
  const venueId = myVenues.some((v) => v.id === sp.venue) ? sp.venue : undefined;
  const stats = await fetchService<ConsoleStats>("booking", `/stats?period=${period}${venueId ? `&venueId=${venueId}` : ""}`, { token });

  const scoped = venueId ? myVenues.filter((v) => v.id === venueId) : myVenues;
  const perDay = slotsPerDay(scoped);
  const occ = perDay ? Math.round((stats.bookedSlots / (perDay * stats.days)) * 100) : null;
  const prevOcc = perDay ? Math.round((stats.prev.bookedSlots / (perDay * stats.days)) * 100) : null;
  const todayOcc = perDay ? Math.round((stats.today.slots / perDay) * 100) : null;
  const now = new Date();
  const upcoming = upcomingRaw.filter((b) => slotStartAt(b.date, b.slots[b.slots.length - 1] + 1) > now).slice(0, 6);
  const periodLabel = PERIODS.find((p) => p.value === period)!.label;
  const pitchCount = scoped.reduce((s, v) => s + v.pitches.length, 0);

  // Bảng nhiệt: tỷ lệ lấp đầy theo thứ × giờ = ô đã bán / (số sân × số lần thứ đó xuất hiện × 2 ô/giờ)
  const dowCount = weekdayCounts(stats.from, stats.to);
  const heatMap = new Map(stats.heat.map((h) => [`${h.dow}-${h.hour}`, h.slots]));
  const pitchesActive = scoped.reduce((s, v) => s + v.pitches.filter((p) => p.isActive).length, 0) || 1;
  const heatMax = isAdmin ? Math.max(1, ...stats.heat.map((h) => h.slots / Math.max(1, dowCount[h.dow]))) : 0;
  const cell = (dow: number, h: number) => {
    const n = heatMap.get(`${dow}-${h}`) ?? 0;
    return isAdmin ? n / Math.max(1, dowCount[dow]) / heatMax : n / (pitchesActive * Math.max(1, dowCount[dow]) * 2);
  };
  const quiet = HOURS.filter((h) => h >= 8 && h <= 15).map((h) => [1, 2, 3, 4].reduce((s, d) => s + cell(d, h), 0) / 4);
  const busy = [5, 6, 7].map((d) => [18, 19, 20].reduce((s, h) => s + cell(d, h), 0) / 3);
  const quietAvg = Math.round((quiet.reduce((a, b) => a + b, 0) / Math.max(1, quiet.length)) * 100);
  const busyAvg = Math.round((busy.reduce((a, b) => a + b, 0) / busy.length) * 100);

  // Doanh thu theo cụm sân (biểu đồ tròn)
  const vs = stats.venues;
  const totalRev = vs.reduce((s, v) => s + v.revenue, 0) || 1;
  const R = 62, C = 2 * Math.PI * R;
  let off = 0;
  const shown = vs.length > 6 ? [...vs.slice(0, 5), { venueId: "other", venueName: tr("{0} cụm sân khác", vs.length - 5), revenue: vs.slice(5).reduce((s, v) => s + v.revenue, 0), bookings: 0, slots: 0 }] : vs;
  const arcs = shown.map((v, i) => {
    const L = (v.revenue / totalRev) * C;
    const arc = { color: COLORS[i % COLORS.length], dash: `${Math.max(0, L - 3)} ${C}`, offset: -off };
    off += L;
    return arc;
  });

  const kpis = [
    { label: "Doanh thu", value: money(stats.totalRevenue, lang), delta: change(stats.totalRevenue, stats.prev.totalRevenue), unit: "%", good: 1, icon: Wallet, tone: "bg-ink-900 text-volt", spark: stats.revenueByDay.map((d) => d.revenue) },
    { label: "Lượt đặt thành công", value: stats.totalBookings.toLocaleString(lang === "en" ? "en-US" : "vi-VN"), delta: change(stats.totalBookings, stats.prev.totalBookings), unit: "%", good: 1, icon: CalendarCheck, tone: "bg-sky-100 text-sky-700", spark: stats.revenueByDay.map((d) => d.bookings) },
    isAdmin
      ? { label: "Trung bình / ngày", value: money(stats.totalRevenue / stats.days, lang), delta: change(stats.totalRevenue, stats.prev.totalRevenue), unit: "%", good: 1, icon: LayoutGrid, tone: "bg-brand-50 text-brand-700" }
      : { label: "Tỷ lệ lấp đầy", value: occ === null ? "—" : `${occ}%`, delta: occ !== null && prevOcc ? occ - prevOcc : null, unit: "pt", good: 1, icon: LayoutGrid, tone: "bg-brand-50 text-brand-700", ring: occ ?? 0 },
    { label: "Tỷ lệ hủy", value: `${stats.cancelRate}%`, delta: stats.prev.totalBookings ? Math.round((stats.cancelRate - stats.prev.cancelRate) * 10) / 10 : null, unit: "pt", good: -1, icon: Clock3, tone: "bg-amber-100 text-amber-700" },
  ];

  return (
    <div className="space-y-5">
      {/* Tiêu đề + bộ lọc */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-brand-600">{isAdmin ? tr("Quản trị hệ thống") : tr("Kênh chủ sân")}</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight sm:text-[32px]">{tr(greeting(lang))}, {user.fullName} 👋</h1>
          <p className="mt-0.5 text-ink-500">
            {tr("Số liệu từ {0} – {1}", formatDateVN(stats.from), formatDateVN(stats.to))} · {isAdmin ? tr("Toàn bộ PhuiLeague") : tr("{0} cụm sân · {1} sân con", scoped.length, pitchCount)}
          </p>
        </div>
        <PeriodControls period={period} venueId={venueId} venues={myVenues.map((v) => ({ id: v.id, name: v.name }))} />
      </div>

      {/* Hôm nay */}
      <div className="relative grid items-center gap-5 overflow-hidden rounded-[22px] bg-[linear-gradient(110deg,#0b1426_0%,#10253f_55%,#0c3b2a_100%)] px-6 py-5 text-white lg:grid-cols-[auto_1fr_auto]">
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-[radial-gradient(circle,rgba(124,252,58,.25),transparent_65%)]" />
        <div>
          <p className="text-[13px] text-ink-300">{tr("Hôm nay")} · {tr(weekdayLabel(today))}, {formatDateVN(today).slice(0, 5)}</p>
          <p className="mt-0.5 font-display text-[22px] font-bold">{todayOcc === null ? tr("{0} lượt đặt", stats.today.bookings) : tr("Lịch kín {0}%", todayOcc)}</p>
        </div>
        <div className="flex flex-wrap gap-y-3">
          {[
            [String(stats.today.bookings), tr("lượt đặt")],
            [money(stats.today.revenue, lang), tr("doanh thu dự kiến")],
            [String(stats.today.held), tr("đang giữ chỗ")],
            ...(isAdmin ? [] : [[String(reviews.unreplied), tr("đánh giá chưa trả lời")]]),
          ].map(([v, l]) => (
            <div key={l} className="border-white/10 px-5 first:pl-0 sm:border-l sm:first:border-l-0 lg:first:border-l lg:first:pl-5">
              <p className="font-display text-2xl font-bold">{v}</p>
              <p className="text-[12.5px] text-ink-300">{l}</p>
            </div>
          ))}
        </div>
        <div className="relative min-w-[280px] rounded-2xl border border-white/10 bg-white/[.07] px-4 py-3">
          {stats.today.next ? (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-volt">{tr("Trận tiếp theo")} · {slotRange(stats.today.next.slots).split(" – ")[0]}</p>
              <p className="mt-0.5 font-semibold">{stats.today.next.pitchName} – {stats.today.next.venueName}</p>
              <p className="text-[13px] text-ink-300">{stats.today.next.userName} · {slotRange(stats.today.next.slots)}</p>
            </>
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-volt">{tr("Trận tiếp theo")}</p>
              <p className="mt-0.5 text-[13px] text-ink-300">{tr("Hôm nay không còn trận nào.")}</p>
            </>
          )}
        </div>
      </div>

      {/* 4 chỉ số */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const good = k.delta === null ? null : k.delta * k.good >= 0;
          const sp = "spark" in k && k.spark ? k.spark : null;
          const mx = sp ? Math.max(1, ...sp) : 1;
          return (
            <Card key={k.label} className="p-5">
              <div className="flex items-center gap-2.5">
                <span className={cn("grid size-9 place-items-center rounded-[11px]", k.tone)}><k.icon className="size-[18px]" /></span>
                <span className="text-sm font-semibold text-ink-500">{tr(k.label)}</span>
              </div>
              <div className="my-3 flex items-center justify-between gap-3">
                <span className="font-display text-[30px] font-bold leading-none">{k.value}</span>
                {sp && sp.length > 1 && (
                  <svg viewBox="0 0 100 34" className="h-[34px] w-[96px]" preserveAspectRatio="none">
                    <polyline fill="none" stroke={good === false ? "#dc2626" : "#0a9c4a"} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                      points={sp.map((v, i) => `${(i * 100) / (sp.length - 1)},${32 - (v / mx) * 28}`).join(" ")} />
                  </svg>
                )}
                {"ring" in k && (
                  <svg viewBox="0 0 36 36" className="size-11 -rotate-90">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="#e8f8ee" strokeWidth="5" />
                    <circle cx="18" cy="18" r="15" fill="none" stroke="#0a9c4a" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(Math.min(100, k.ring ?? 0) / 100) * 94.2} 94.2`} />
                  </svg>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-400">
                {k.delta === null ? <span>{tr("Chưa có số liệu kỳ trước")}</span> : (
                  <>
                    <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold", good ? "bg-brand-50 text-brand-700" : "bg-red-50 text-red-700")}>
                      {k.delta >= 0 ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
                      {k.delta > 0 ? "+" : ""}{k.unit === "%" ? `${k.delta}%` : tr("{0} điểm", k.delta)}
                    </span>
                    <span>{tr("so với kỳ trước")}</span>
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Doanh thu theo ngày + theo cụm sân */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px] [&>*]:min-w-0">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16.5px] font-bold">{tr("Doanh thu theo ngày")}</h2>
              <p className="text-[13px] text-ink-400">{tr("Trung bình {0}/ngày · rê chuột để xem từng ngày", money(stats.totalRevenue / stats.days, lang))}</p>
            </div>
            <div className="flex gap-4 text-[12.5px] text-ink-500">
              <span className="flex items-center gap-1.5"><i className="h-[3px] w-[18px] rounded bg-brand-600" /> {tr(periodLabel)}</span>
              <span className="flex items-center gap-1.5"><i className="h-[3px] w-[18px] rounded bg-[repeating-linear-gradient(90deg,#b6c0d2_0_5px,transparent_5px_9px)]" /> {tr("Kỳ trước")}</span>
            </div>
          </div>
          <RevenueChart data={stats.revenueByDay} />
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="text-[16.5px] font-bold">{tr("Doanh thu theo cụm sân")}</h2>
          <p className="text-[13px] text-ink-400">{tr("Tỷ trọng trong kỳ")}</p>
          {vs.length ? (
            <>
              <div className="mt-4 flex justify-center">
                <svg viewBox="0 0 160 160" className="size-40">
                  {arcs.map((a, i) => (
                    <circle key={i} r={R} cx={80} cy={80} fill="none" stroke={a.color} strokeWidth={22} strokeDasharray={a.dash} strokeDashoffset={a.offset} transform="rotate(-90 80 80)" />
                  ))}
                  <text x="80" y="74" textAnchor="middle" className="fill-ink-400 text-[11px]">{tr("Tổng")}</text>
                  <text x="80" y="98" textAnchor="middle" className="fill-ink-900 font-display text-[21px] font-bold">{money(stats.totalRevenue, lang)}</text>
                </svg>
              </div>
              <div className="mt-4 space-y-2">
                {shown.map((v, i) => (
                  <div key={v.venueId} className="grid grid-cols-[10px_1fr_auto_40px] items-center gap-2.5 text-[13px]">
                    <i className="size-2.5 rounded-[3px]" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="truncate">{v.venueName}</span>
                    <b>{money(v.revenue, lang)}</b>
                    <span className="text-right text-ink-400">{Math.round((v.revenue / totalRev) * 100)}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="mt-6 text-sm text-ink-400">{tr("Chưa có doanh thu trong kỳ này.")}</p>}
        </Card>
      </div>

      {/* Bảng nhiệt + lịch sắp tới */}
      <div className="grid gap-5 xl:grid-cols-2 [&>*]:min-w-0">
        <Card className="p-5 sm:p-6">
          <h2 className="text-[16.5px] font-bold">{tr("Khung giờ đông khách")}</h2>
          <p className="mb-4 text-[13px] text-ink-400">{isAdmin ? tr("Số giờ sân đã bán theo thứ × giờ") : tr("Tỷ lệ lấp đầy theo thứ trong tuần × giờ")}</p>
          <div className="overflow-x-auto">
            <div className="grid min-w-[430px] grid-cols-[26px_repeat(17,minmax(0,1fr))] items-center gap-[3px]">
              <span />
              {HOURS.map((h) => <span key={h} className="text-center text-[10.5px] text-ink-400">{h}</span>)}
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <Fragment key={d}>
                  <span className={cn("text-xs font-semibold", d >= 6 ? "text-[#c27c0e]" : "text-ink-500")}>{tr(["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"][d])}</span>
                  {HOURS.map((h) => {
                    const v = cell(d, h);
                    return <i key={`${d}-${h}`} title={`${Math.round(v * 100)}%`} className="block h-[26px] rounded-md" style={{ background: heatColor(v) }} />;
                  })}
                </Fragment>
              ))}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-ink-400">
            {tr("Trống")} <i className="h-2 w-28 rounded-full bg-[linear-gradient(90deg,#effef4,#86efac,#16bd5c,#065f2e)]" /> {tr("Kín")}
          </div>
          {!isAdmin && stats.totalBookings > 0 && (
            <p className="mt-3 flex gap-2 rounded-xl bg-brand-50/70 px-3 py-2.5 text-[13px] text-brand-900">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-600" />
              {tr("Tối thứ 6 – CN (18h–21h) lấp đầy khoảng {0}%. Ban ngày thứ 2 – thứ 5 (8h–15h) chỉ khoảng {1}%: có thể giảm giá giờ thấp điểm để kéo khách.", busyAvg, quietAvg)}
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-2 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16.5px] font-bold">{tr("Lịch sắp tới")}</h2>
              <p className="text-[13px] text-ink-400">{tr("Các lượt đặt đã thanh toán")}</p>
            </div>
            <Link href="/quan-ly/lich-dat" className="text-[13.5px] font-bold text-brand-700 hover:underline">{tr("Xem lịch đặt sân")} →</Link>
          </div>
          {upcoming.length ? upcoming.map((b, i) => {
            const newDay = i === 0 || upcoming[i - 1].date !== b.date;
            return (
              <div key={b.id}>
                {newDay && <p className="mt-3 text-xs font-bold uppercase tracking-[0.06em] text-ink-400">{b.date === today ? tr("Hôm nay") : tr(weekdayLabel(b.date))} · {formatDateVN(b.date).slice(0, 5)}</p>}
                <div className="grid grid-cols-[56px_4px_minmax(0,1fr)_auto] items-center gap-3 border-b border-ink-50 py-2.5 last:border-0">
                  <div><p className="font-display text-base font-bold leading-tight">{slotRange(b.slots).split(" – ")[0]}</p><p className="text-xs text-ink-400">{slotRange(b.slots).split(" – ")[1]}</p></div>
                  <span className="h-9 rounded bg-brand-500" />
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={b.userName} className="size-8 shrink-0" />
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{b.userName}</p><p className="truncate text-[12.5px] text-ink-400">{b.pitchName} · {b.venueName}</p></div>
                  </div>
                  <div className="text-right"><p className="text-sm font-bold">{money(b.totalAmount, lang)}</p><p className="text-[11.5px] font-semibold text-brand-700">{tr("Đã thanh toán")}</p></div>
                </div>
              </div>
            );
          }) : <p className="py-8 text-center text-sm text-ink-400">{tr("Chưa có lượt đặt sắp tới.")}</p>}
        </Card>
      </div>

      {/* Cụm sân của tôi */}
      {!isAdmin && (
        <Card className="p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16.5px] font-bold">{tr("Cụm sân của tôi")}</h2>
              <p className="text-[13px] text-ink-400">{tr("Hiệu quả từng cụm sân trong kỳ")}</p>
            </div>
            <Link href="/chu-san/dang-ky" className={buttonVariants({ size: "sm" })}><Plus className="size-4" /> {tr("Thêm cụm sân")}</Link>
          </div>
          <VenueTable venues={myVenues} stats={stats} lang={lang} tr={tr} />
        </Card>
      )}
    </div>
  );
}
