import { type VenueSummary } from "@sanbong/shared";
import {
  ArrowRight, CalendarCheck, CheckCircle2, MapPinned, ShieldCheck, Store, Swords, Trophy, UserPlus, Zap,
} from "lucide-react";
import Link from "next/link";
import { HeroSearch } from "@/components/hero-search";
import { FullLogo } from "@/components/logo";
import { VenueCard } from "@/components/venue-card";
import { buttonVariants } from "@/components/ui/button";
import { fetchService } from "@/lib/services";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

type ProvinceStat = { code: string; name: string; regionName: string; merged: string | null; venueCount: number };
type Overview = { venues: number; pitches: number; provinces: number; owners: number };

export default async function HomePage() {
  const tr = await getT();
  const [top, provinces, overview] = await Promise.all([
    fetchService<{ items: VenueSummary[] }>("venue", "/venues?sort=rating&limit=6", { revalidate: 60 }).catch(() => ({ items: [] })),
    fetchService<ProvinceStat[]>("venue", "/provinces", { revalidate: 300 }).catch(() => [] as ProvinceStat[]),
    fetchService<Overview>("venue", "/stats/overview", { revalidate: 300 }).catch(() => null),
  ]);

  const pillars = [
    { icon: CalendarCheck, title: tr("Đặt sân"), status: tr("Đã hoạt động"), live: true, href: "/san",
      text: tr("Hàng trăm sân trên 15 tỉnh/thành miền Bắc. Xem giờ trống thời gian thực, giữ chỗ 10 phút, thanh toán online.") },
    { icon: Swords, title: tr("Cáp kèo"), status: tr("Đã hoạt động"), live: true, href: "/cap-keo",
      text: tr("Đăng kèo tìm đối, tuyển người, hệ thống tự báo cho đội cùng trình độ, cùng khu vực. Uy tín do chính đối thủ chấm.") },
    { icon: Trophy, title: tr("Giải đấu"), status: tr("Đã hoạt động"), live: true, href: "/giai-dau",
      text: tr("Tạo giải phong trào, tự xếp lịch & giữ sân cho từng trận, cập nhật tỷ số, bảng xếp hạng, vua phá lưới.") },
  ];

  return (
    <>
      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden bg-ink-900">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-volt/30 bg-volt/10 px-3 py-1 text-xs font-bold text-volt">
                <Zap className="size-3.5" /> {tr("Nền tảng bóng đá phong trào miền Bắc")}
              </span>
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[64px]">
                {tr("Sân phủi khắp miền Bắc,")}<br /> <span className="text-glow italic text-volt">{tr("đặt trong 30 giây.")}</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-200 sm:text-lg">
                {tr("Tìm sân theo khu vực hoặc gần bạn, xem giờ trống theo thời gian thực. Sắp tới: cáp kèo, tuyển người, tổ chức giải đấu — tất cả ở một nơi.")}
              </p>
            </div>
            <div className="relative hidden justify-center lg:flex">
              <div className="absolute inset-0 m-auto h-56 w-96 rounded-full bg-volt/15 blur-3xl" />
              <FullLogo priority className="relative w-full max-w-md drop-shadow-[0_0_30px_rgba(124,252,58,0.25)]" />
            </div>
          </div>
          <div className="mt-10 max-w-5xl"><HeroSearch /></div>
          {overview && (
            <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4">
              {[[overview.venues, tr("Cụm sân|stat")], [overview.pitches, tr("Sân con|stat")], [overview.provinces, tr("Tỉnh/thành|stat")], [overview.owners, tr("Chủ sân|stat")]].map(([v, l]) => (
                <div key={l as string} className="border-l-2 border-volt/60 pl-4">
                  <dt className="font-display text-3xl font-bold text-white">{v}+</dt>
                  <dd className="text-sm text-ink-300">{l}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* ===== 3 TRỤ CỘT ===== */}
      <section className="mx-auto -mt-8 max-w-7xl px-4 sm:px-6">
        <div className="relative grid gap-4 md:grid-cols-3">
          {pillars.map((p) => (
            <Link key={p.title} href={p.href} className="group rounded-2xl border border-ink-100 bg-white p-6 shadow-lg shadow-ink-900/5 transition hover:-translate-y-1 hover:border-brand-300">
              <div className="flex items-center justify-between">
                <span className={cn("grid size-12 place-items-center rounded-xl", p.live ? "bg-ink-900 text-volt" : "bg-ink-100 text-ink-600")}>
                  <p.icon className="size-6" />
                </span>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", p.live ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-800")}>{p.status}</span>
              </div>
              <h3 className="mt-5 text-xl font-bold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{p.text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 group-hover:gap-2">{tr("Xem thêm")} <ArrowRight className="size-4 transition-all" /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* ===== THEO TỈNH THÀNH ===== */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <p className="text-sm font-bold uppercase tracking-wider text-brand-600">{tr("15 tỉnh/thành miền Bắc")}</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight">{tr("Khám phá sân theo khu vực")}</h2>
        <p className="mt-2 max-w-2xl text-ink-600">{tr("Theo địa giới hành chính mới từ 01/07/2025 (Tỉnh/Thành phố → Phường/Xã).")}</p>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {provinces.map((p, i) => (
            <Link
              key={p.code}
              href={`/san?province=${p.code}`}
              className={cn(
                "group relative overflow-hidden rounded-2xl p-4 transition hover:-translate-y-0.5",
                i === 0 ? "col-span-2 row-span-2 bg-ink-900 text-white sm:col-span-1 lg:col-span-2" : "border border-ink-100 bg-white hover:border-brand-300",
              )}
            >
              {i === 0 && <div className="pitch-pattern absolute inset-0" />}
              <div className="relative flex h-full flex-col">
                <MapPinned className={cn("size-5", i === 0 ? "text-volt" : "text-brand-600")} />
                <p className={cn("mt-3 font-display font-bold", i === 0 ? "text-3xl" : "text-lg")}>{p.name}</p>
                {p.merged && <p className={cn("text-xs", i === 0 ? "text-ink-300" : "text-ink-400")}>{p.merged}</p>}
                <p className={cn("mt-auto pt-3 text-sm font-semibold", i === 0 ? "text-volt" : "text-ink-600")}>{p.venueCount} {tr("cụm sân →")}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ===== SÂN NỔI BẬT ===== */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-brand-600">{tr("Được đánh giá cao")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{tr("Sân nổi bật")}</h2>
          </div>
          <Link href="/san" className={buttonVariants({ variant: "outline", size: "sm" })}>{tr("Xem tất cả")} <ArrowRight className="size-4" /></Link>
        </div>
        {top.items.length ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {top.items.map((v, i) => <VenueCard key={v.id} venue={v} priority={i < 3} />)}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-dashed border-ink-200 p-10 text-center text-ink-500">
            {tr("Chưa tải được danh sách sân. Kiểm tra Venue Service tại")} <Link href="/kien-truc" className="font-semibold text-brand-700 underline">{tr("Kiến trúc hệ thống")}</Link>.
          </p>
        )}
      </section>

      {/* ===== CHỦ SÂN ===== */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-ink-900 px-6 py-12 sm:px-12">
          <div className="pitch-pattern absolute inset-0" />
          <div className="relative grid items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="grid size-12 place-items-center rounded-xl bg-volt text-ink-950"><Store className="size-6" /></span>
              <h2 className="mt-5 text-3xl font-bold tracking-tight text-white">{tr("Dành cho chủ sân")}<br /><span className="italic text-volt">{tr("Đưa sân lên PhuiLeague miễn phí.")}</span></h2>
              <p className="mt-3 text-ink-300">{tr("Nhận đặt sân 24/7, không còn trùng lịch, theo dõi doanh thu từng ngày.")}</p>
              <Link href="/chu-san" className={buttonVariants({ variant: "volt", size: "lg", className: "mt-6" })}>{tr("Đăng ký cụm sân")} <ArrowRight className="size-5" /></Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                [UserPlus, tr("Đăng ký trong 5 phút"), tr("Nhập thông tin, chọn vị trí trên bản đồ, thêm sân con.")],
                [ShieldCheck, tr("Admin xác minh"), tr("Mỗi cụm sân được duyệt trước khi hiển thị.")],
                [CalendarCheck, tr("Chống trùng lịch"), tr("Ràng buộc ở CSDL: 1 khung giờ chỉ 1 người đặt được.")],
                [CheckCircle2, tr("Báo cáo doanh thu"), tr("Biểu đồ theo ngày, khung giờ đông khách, sân hiệu quả nhất.")],
              ].map(([Icon, t, d]) => {
                const I = Icon as typeof Store;
                return (
                  <li key={t as string} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <I className="size-5 text-volt" />
                    <p className="mt-2 font-semibold text-white">{t as string}</p>
                    <p className="mt-1 text-sm text-ink-300">{d as string}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
