import { FIELD_TYPES, PROVINCE_CODES, provinceByCode, todayVN, type VenueSummary } from "@sanbong/shared";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultsView } from "@/components/results-view";
import { SearchFilters } from "@/components/search-filters";
import { fetchService } from "@/lib/services";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tìm sân") };
}

type Params = { province?: string; ward?: string; type?: string; q?: string; date?: string; hour?: string; sort?: string; lat?: string; lng?: string };
type ProvinceOpt = { code: string; name: string; venueCount: number; wards: { name: string; venueCount: number }[] };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const tr = await getT();
  const sp = await searchParams;
  const province = PROVINCE_CODES.includes(sp.province ?? "") ? sp.province : undefined;
  const type = FIELD_TYPES.includes(sp.type as never) ? sp.type : undefined;
  const hasPos = !!(sp.lat && sp.lng && !isNaN(+sp.lat) && !isNaN(+sp.lng));
  const hour = sp.hour && /^\d{1,2}$/.test(sp.hour) ? +sp.hour : undefined;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayVN();

  const query = new URLSearchParams({
    limit: "200",
    sort: sp.sort ?? (hasPos ? "distance" : "rating"),
    ...(province && { province }), ...(sp.ward && { ward: sp.ward }), ...(type && { type }), ...(sp.q && { q: sp.q }),
    ...(hasPos && { lat: sp.lat!, lng: sp.lng! }),
  });

  const [result, provinces] = await Promise.all([
    fetchService<{ total: number; items: VenueSummary[] }>("venue", `/venues?${query}`, { revalidate: 30 }).catch(() => ({ total: 0, items: [] })),
    fetchService<ProvinceOpt[]>("venue", "/provinces", { revalidate: 300 }).catch(() => [] as ProvinceOpt[]),
  ]);

  // Ghép dữ liệu từ 2 service (API composition): Venue → danh sách sân, Booking → sân nào còn trống đúng giờ
  let venues = result.items;
  let free: Record<string, number> | undefined;
  if (hour !== undefined) {
    const pitchIds = venues.flatMap((v) => v.pitchIds);
    const { freePitchIds } = await fetchService<{ freePitchIds: string[] }>("booking", "/availability/check", {
      method: "POST", body: { date, hour, pitchIds },
    }).catch(() => ({ freePitchIds: [] as string[] }));
    const freeSet = new Set(freePitchIds);
    free = Object.fromEntries(venues.map((v) => [v.id, v.pitchIds.filter((id) => freeSet.has(id)).length]));
    venues = venues.filter((v) => free![v.id] > 0);
  }

  const place = sp.ward ? `${sp.ward}, ${provinceByCode(province ?? "")?.name ?? ""}` : province ? provinceByCode(province)?.name : hasPos ? tr("gần bạn") : tr("toàn miền Bắc");
  const linkQuery = new URLSearchParams({ ...(sp.date && { date }), ...(hour !== undefined && { hour: String(hour) }), ...(type && { type }) }).toString();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{tr("Sân bóng")} {place}</h1>
      <p className="mt-1 text-ink-600">
        {venues.length} {tr("cụm sân")}
        {hour !== undefined && <> {tr("còn trống lúc")} <b className="text-brand-700">{hour}:00</b> {tr("ngày")} {date.slice(8)}/{date.slice(5, 7)}</>}
      </p>
      <div className="mt-5"><Suspense><SearchFilters provinces={provinces} /></Suspense></div>
      {venues.length ? (
        <ResultsView venues={venues} free={free} query={linkQuery} />
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
          <p className="text-4xl">🥅</p>
          <p className="mt-3 font-semibold">{tr("Không tìm thấy sân phù hợp")}</p>
          <p className="mt-1 text-sm text-ink-500">{tr("Thử đổi khung giờ, loại sân hoặc mở rộng khu vực tìm kiếm.")}</p>
        </div>
      )}
    </div>
  );
}
