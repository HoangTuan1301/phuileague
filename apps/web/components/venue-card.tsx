"use client";

import { FIELD_TYPE_LABEL, formatVND, type VenueSummary } from "@sanbong/shared";
import { Images, MapPin, Navigation, Star } from "lucide-react";
import Link from "next/link";
import { Photo } from "./photo";
import { useT } from "@/lib/i18n/client";

export function VenueCard({ venue, freeCount, query, priority }: { venue: VenueSummary; freeCount?: number; query?: string; priority?: boolean }) {
  const tr = useT();
  const images = venue.images ?? []; // dữ liệu cũ trong cache có thể chưa có ảnh
  return (
    <Link
      href={`/san/${venue.id}${query ? `?${query}` : ""}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-xl hover:shadow-ink-900/10"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <Photo src={images[0]} alt={venue.name} width={640} ratio={16 / 10} eager={priority} color={venue.color}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="transition duration-500 group-hover:scale-105" />
        {venue.ratingCount > 0 && (
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-ink-900/75 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">
            <Star className="size-3 fill-volt text-volt" /> {venue.rating.toFixed(1)} <span className="font-normal text-ink-300">({venue.ratingCount})</span>
          </span>
        )}
        {images.length > 1 && (
          <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-ink-900/60 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
            <Images className="size-3" /> {images.length}
          </span>
        )}
        {freeCount !== undefined && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-volt px-2.5 py-0.5 text-xs font-bold text-ink-950 shadow">{freeCount} {tr("sân trống")}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 font-sans text-[15px] font-bold text-ink-900">{venue.name}</h3>
        <p className="mt-1 flex items-center gap-1 truncate text-sm text-ink-500">
          <MapPin className="size-3.5 shrink-0" /> {venue.ward}, {venue.provinceName}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {venue.pitchTypes.map((t) => (
            <span key={t} className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">{tr(FIELD_TYPE_LABEL[t])}</span>
          ))}
          <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs text-ink-600">{venue.pitchCount} {tr("sân")}</span>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <p className="text-sm text-ink-500">{tr("Từ")} <span className="text-base font-extrabold text-ink-900">{formatVND(venue.minPrice)}</span>{tr("/giờ")}</p>
          {venue.distanceKm !== null && (
            <span className="flex items-center gap-1 text-xs font-semibold text-brand-700"><Navigation className="size-3" /> {venue.distanceKm} km</span>
          )}
        </div>
      </div>
    </Link>
  );
}
