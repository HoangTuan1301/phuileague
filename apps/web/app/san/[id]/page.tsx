import { FIELD_TYPE_LABEL, formatVND, PEAK_END, PEAK_START, type Review, todayVN, type Venue } from "@sanbong/shared";
import { Check, ChevronLeft, Clock, MapPin, Phone, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BookingPanel } from "@/components/booking-panel";
import { Gallery } from "@/components/gallery";
import { Stars } from "@/components/stars";
import { Card } from "@/components/ui/card";
import { DirectionsLink, GoogleMap } from "@/components/venue-map";
import { buttonVariants } from "@/components/ui/button";
import { imgUrl } from "@/lib/image";
import { fetchService, ServiceError } from "@/lib/services";
import { ReportButton } from "@/components/report-button";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { pitchLabel, type Translator } from "@/lib/i18n/core";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ date?: string; type?: string; hour?: string }> };
type ReviewData = { average: number; count: number; distribution: number[]; items: Review[] };

async function getVenue(id: string) {
  try {
    return await fetchService<Venue>("venue", `/venues/${id}`, { revalidate: 30, tags: [`venue-${id}`] });
  } catch (e) {
    if (e instanceof ServiceError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await getVenue((await params).id);
  return {
    title: v.name, description: `${v.name} — ${v.address}, ${v.ward}, ${v.provinceName}. ${v.description}`,
    openGraph: { images: v.images?.[0] ? [imgUrl(v.images[0], 1200, 630)] : [] },
  };
}

const timeAgo = (iso: string, tr: Translator) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000);
  return d < 1 ? tr("Hôm nay") : d < 30 ? tr("{0} ngày trước", d) : tr("{0} tháng trước", Math.floor(d / 30));
};

export default async function VenuePage({ params, searchParams }: Props) {
  const tr = await getT();
  const [{ id }, sp, session] = await Promise.all([params, searchParams, getSession()]);
  const [v, reviews] = await Promise.all([
    getVenue(id),
    fetchService<ReviewData>("venue", `/venues/${id}/reviews?limit=6`, { revalidate: 30 }).catch(() => null),
  ]);
  const active = v.pitches.filter((p) => p.isActive);

  // Sân có thật: chỉ đường/bản đồ theo tên + địa chỉ để Google Maps ra đúng địa điểm
  const mapQuery = v.googleMapsUrl ? `${v.name}, ${v.address}, ${v.ward}, ${v.provinceName}` : null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link href={`/san?province=${v.province}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ChevronLeft className="size-4" /> {tr("Sân bóng")} {v.provinceName}
      </Link>

      <div className="mt-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{v.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-600">
          {v.ratingCount ? (
            <a href="#danh-gia" className="flex items-center gap-1 font-semibold text-ink-900 hover:underline">
              <Star className="size-4 fill-amber-400 text-amber-400" /> {v.rating.toFixed(1)} <span className="font-normal text-ink-500">({v.ratingCount} {tr("đánh giá)")}</span>
            </a>
          ) : <span className="text-ink-500">{tr("Chưa có đánh giá")}</span>}
          <span className="flex items-center gap-1"><MapPin className="size-4" /> {v.address}, {v.ward}, {v.provinceName}</span>
        </p>
      </div>

      <div className="mt-5"><Gallery images={v.images ?? []} name={v.name} color={v.color} /></div>

      {/* Bảng đặt sân: chọn ngày + giờ × sân trong một bảng, rộng toàn trang để thấy nhiều ô 30 phút */}
      <div className="mt-8">
        {v.status === "PAUSED" ? (
          <Card className="border-amber-200 bg-amber-50 p-6 text-amber-900">
            <h2 className="text-lg font-bold">{tr("Cụm sân đang tạm ngừng nhận đặt")}</h2>
            <p className="mt-1 text-sm">{tr("Chủ sân đã tạm ngừng nhận đặt online. Bạn có thể gọi trực tiếp cho sân hoặc tìm sân khác gần đây.")}</p>
          </Card>
        ) : (
          <BookingPanel
            venueId={v.id} pitches={v.pitches} isLoggedIn={!!session}
            initialDate={sp.date ?? todayVN()} initialType={sp.type} initialHour={sp.hour ? +sp.hour : undefined}
          />
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {v.description && <p className="leading-relaxed text-ink-700">{v.description}</p>}

          <Card className="overflow-hidden">
            <h2 className="px-5 pb-3 pt-5 text-lg font-bold">{tr("Bảng giá các sân")}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-5 py-2.5">{tr("Sân")}</th><th className="px-3 py-2.5">{tr("Loại")}</th><th className="px-3 py-2.5">{tr("Giờ thường")}</th>
                    <th className="px-3 py-2.5">{tr("Giờ vàng (")}{PEAK_START}h–{PEAK_END}h)</th><th className="px-5 py-2.5">{tr("Cuối tuần")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {active.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-semibold">{pitchLabel(p.name, tr)}<span className="block text-xs font-normal text-ink-500">{tr(p.surface)}</span></td>
                      <td className="px-3 py-3">{tr(FIELD_TYPE_LABEL[p.type])}</td>
                      <td className="px-3 py-3 font-semibold">{formatVND(p.pricePerHour)}</td>
                      <td className="px-3 py-3 font-semibold text-orange-600">{formatVND(p.peakPricePerHour)}</td>
                      <td className="px-5 py-3">{p.weekendSurcharge ? `+${p.weekendSurcharge}%` : tr("Không phụ thu")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-lg font-bold">{tr("Tiện ích")}</h2>
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {v.amenities.map((a) => <li key={a} className="flex items-center gap-1.5 text-sm"><Check className="size-4 text-brand-600" /> {tr(a)}</li>)}
            </ul>
          </Card>

          <Card id="danh-gia" className="scroll-mt-24 p-5">
            <h2 className="text-lg font-bold">{tr("Đánh giá từ người chơi")}</h2>
            {reviews && reviews.count > 0 ? (
              <>
                <div className="mt-4 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
                  <div className="text-center sm:pr-6">
                    <p className="font-display text-5xl font-bold">{reviews.average.toFixed(1)}</p>
                    <Stars value={reviews.average} className="mt-1" />
                    <p className="mt-1 text-sm text-ink-500">{reviews.count} {tr("đánh giá")}</p>
                  </div>
                  <ul className="space-y-1.5">
                    {reviews.distribution.map((n, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <span className="w-8 text-ink-600">{5 - i} ★</span>
                        <span className="h-2 flex-1 rounded-full bg-ink-100">
                          <span className="block h-2 rounded-full bg-amber-400" style={{ width: `${(n / reviews.count) * 100}%` }} />
                        </span>
                        <span className="w-8 text-right text-ink-500">{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                  {reviews.items.map((r) => (
                    <li key={r.id} className="rounded-xl bg-ink-50 p-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.userName} src={r.userAvatar} />
                        <div>
                          <p className="text-sm font-semibold">{r.userName}</p>
                          <p className="text-xs text-ink-500">{timeAgo(r.createdAt, tr)}</p>
                        </div>
                        <Stars value={r.rating} className="ml-auto" />
                        {session?.user.id !== r.userId && <ReportButton targetType="REVIEW" targetId={r.id} loggedIn={!!session} variant="icon" className="-mr-1" />}
                      </div>
                      {r.comment && <p className="mt-3 text-sm leading-relaxed text-ink-700">{r.comment}</p>}
                      {r.ownerReply && (
                        <div className="mt-3 rounded-xl border-l-4 border-brand-500 bg-brand-50/60 px-3 py-2 text-sm">
                          <p className="text-xs font-bold text-brand-800">{tr("Phản hồi của chủ sân")}</p>
                          <p className="mt-0.5 leading-relaxed text-ink-700">{r.ownerReply}</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-3 text-sm text-ink-500">{tr("Chưa có đánh giá. Đặt sân và đá xong, bạn sẽ là người đầu tiên đánh giá!")}</p>
            )}
            <p className="mt-4 text-xs text-ink-400">{tr("Chỉ người đã đặt và đá tại sân mới viết được đánh giá. Ảnh sân là ảnh minh họa (Unsplash).")}</p>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-1">
            <div className="flex items-center gap-2 rounded-2xl bg-white p-4 ring-1 ring-ink-100">
              <Clock className="size-4 text-brand-600" /> {tr("Mở cửa")} {v.openHour}:00 – {v.closeHour}:00
            </div>
            {v.phone && (
              <a href={`tel:${v.phone}`} className="flex items-center gap-2 rounded-2xl bg-white p-4 font-semibold ring-1 ring-ink-100 hover:ring-brand-300">
                <Phone className="size-4 text-brand-600" /> {v.phone}
              </a>
            )}
            <div className="flex items-center gap-2 rounded-2xl bg-white p-4 ring-1 ring-ink-100">
              <span className="font-semibold">{active.length} {tr("sân")}</span>
              <span className="text-ink-500">· {[...new Set(active.map((p) => tr(FIELD_TYPE_LABEL[p.type])))].join(", ")}</span>
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 p-5 pb-4">
              <div>
                <h2 className="text-lg font-bold">{tr("Vị trí")}</h2>
                <p className="text-sm text-ink-500">{v.address}, {v.ward}, {v.provinceName}</p>
              </div>
              <DirectionsLink lat={v.lat} lng={v.lng} query={mapQuery} className={buttonVariants({ variant: "outline", size: "sm" })} />
            </div>
            <GoogleMap lat={v.lat} lng={v.lng} query={mapQuery} title={tr("Bản đồ {0}", v.name)} className="h-64 w-full" />
          </Card>

        </div>
      </div>
    </div>
  );
}
