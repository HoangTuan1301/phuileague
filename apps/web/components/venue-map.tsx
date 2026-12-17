"use client";

/**
 * Bản đồ Google Maps nhúng (miễn phí, không cần API key) — có tên đường, địa danh quen thuộc.
 * Thay cho bản đồ Leaflet trước đây.
 */
import { Navigation } from "lucide-react";
import { useT } from "@/lib/i18n/client";

/** `query` (tên + địa chỉ) giúp Google ghim đúng địa điểm có thật; không có thì dùng tọa độ. */
export function GoogleMap({ lat, lng, query, title, className }: { lat: number; lng: number; query?: string | null; title?: string; className?: string }) {
  const tr = useT();
  const q = query ? encodeURIComponent(query) : `${lat},${lng}`;
  return (
    <iframe
      title={title ?? tr("Bản đồ")} className={className} style={{ border: 0 }} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
      src={`https://www.google.com/maps?q=${q}&z=16&hl=vi&output=embed`}
    />
  );
}

export function DirectionsLink({ lat, lng, query, className }: { lat: number; lng: number; query?: string | null; className?: string }) {
  const tr = useT();
  const dest = query ? encodeURIComponent(query) : `${lat},${lng}`;
  return (
    <a href={`https://www.google.com/maps/dir/?api=1&destination=${dest}`} target="_blank" rel="noreferrer" className={className}>
      <Navigation className="size-4" /> {tr("Chỉ đường")}
    </a>
  );
}

export default GoogleMap;
