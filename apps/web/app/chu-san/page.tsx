import { FIELD_TYPE_LABEL, VENUE_STATUS_LABEL, type Venue } from "@sanbong/shared";
import { CalendarCheck, LineChart, MapPinned, Plus, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActivateOwner } from "@/components/activate-owner";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Dành cho chủ sân") };
}

const TONE = { PENDING: "amber", APPROVED: "green", PAUSED: "gray", REJECTED: "red", SUSPENDED: "red" } as const;

export default async function OwnerHubPage() {
  const tr = await getT();
  const session = await getSession();
  const mine = session ? await fetchService<Venue[]>("venue", "/me/venues", { token: session.token }).catch(() => []) : [];
  const needsActivation = session?.user.role === "CUSTOMER" && mine.some((v) => v.status === "APPROVED");

  return (
    <div>
      <section className="relative overflow-hidden bg-ink-900">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-volt">{tr("Dành cho chủ sân")}</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight text-white sm:text-5xl">{tr("Đưa cụm sân của bạn lên")} <span className="italic text-volt">PhuiLeague</span></h1>
          <p className="mt-4 max-w-xl text-ink-200">{tr("Miễn phí đăng ký. Người chơi khắp miền Bắc tìm thấy sân của bạn, đặt và thanh toán online 24/7.")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/chu-san/dang-ky" className={buttonVariants({ variant: "volt", size: "lg" })}><Plus className="size-5" /> {tr("Đăng ký cụm sân")}</Link>
            {session && session.user.role !== "CUSTOMER" && <Link href="/quan-ly" className={buttonVariants({ variant: "glass", size: "lg" })}>{tr("Vào trang quản lý")}</Link>}
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [MapPinned, tr("1. Đăng ký"), tr("Nhập thông tin, ghim vị trí trên bản đồ, thêm các sân con và bảng giá.")],
              [ShieldCheck, tr("2. Admin duyệt"), tr("PhuiLeague xác minh cụm sân (thường trong 24 giờ).")],
              [CalendarCheck, tr("3. Nhận đặt sân"), tr("Sân hiển thị trên tìm kiếm & bản đồ, khách đặt và thanh toán online.")],
              [LineChart, tr("4. Theo dõi"), tr("Quản lý giá, bật/tắt sân, xem doanh thu và giờ đông khách.")],
            ].map(([I, t, d]) => {
              const Icon = I as typeof Plus;
              return (
                <div key={t as string} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <Icon className="size-6 text-volt" />
                  <p className="mt-3 font-bold text-white">{t as string}</p>
                  <p className="mt-1 text-sm text-ink-300">{d as string}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {session && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          {needsActivation && <ActivateOwner />}
          <h2 className="text-2xl font-bold">{tr("Cụm sân bạn đã đăng ký")}</h2>
          {mine.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {mine.map((v) => (
                <Card key={v.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">{v.name}</p>
                      <p className="text-sm text-ink-500">{v.address}, {v.ward}, {v.provinceName}</p>
                    </div>
                    <Badge tone={TONE[v.status]}>{tr(VENUE_STATUS_LABEL[v.status])}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-ink-600">
                    {v.pitches.length} {tr("sân:")} {v.pitches.map((p) => `${p.name} (${tr(FIELD_TYPE_LABEL[p.type])})`).join(", ")}
                  </p>
                  {v.status === "REJECTED" && v.reviewNote && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{tr("Lý do:")} {v.reviewNote}</p>}
                  {v.status === "PENDING" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{tr("Đang chờ admin xác minh. Bạn sẽ quản lý được sân sau khi được duyệt.")}</p>}
                  {v.status === "APPROVED" && session.user.role !== "CUSTOMER" && (
                    <Link href={`/quan-ly/cum-san/${v.id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>{tr("Quản lý sân & bảng giá")}</Link>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-ink-500">{tr("Bạn chưa đăng ký cụm sân nào.")}</p>
          )}
        </section>
      )}
    </div>
  );
}
