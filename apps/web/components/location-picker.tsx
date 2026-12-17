"use client";

import { Link2, LocateFixed } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { GoogleMap } from "./venue-map";
import { useT } from "@/lib/i18n/client";

/** Lấy tọa độ từ link Google Maps (các dạng @lat,lng / q=lat,lng / !3d..!4d..) hoặc tọa độ dán trực tiếp. */
export function parseLatLng(text: string): [number, number] | null {
  const t = decodeURIComponent(text.trim());
  const patterns = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:q|ll|query|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) {
      const lat = +m[1], lng = +m[2];
      if (lat > 8 && lat < 24 && lng > 102 && lng < 110) return [+lat.toFixed(6), +lng.toFixed(6)];
    }
  }
  return null;
}

export function LocationPicker({ value, onChange, error }: { value: [number, number] | null; onChange: (v: [number, number]) => void; error?: string }) {
  const tr = useT();
  const [link, setLink] = useState("");
  const [locating, setLocating] = useState(false);

  function apply(text: string) {
    setLink(text);
    if (!text.trim()) return;
    if (/goo\.gl|maps\.app/.test(text)) {
      toast.info(tr("Link rút gọn chưa có tọa độ: hãy mở link đó trong trình duyệt rồi copy lại đường dẫn đầy đủ trên thanh địa chỉ."));
      return;
    }
    const p = parseLatLng(text);
    if (p) { onChange(p); toast.success(tr("Đã lấy vị trí từ link Google Maps")); }
    else toast.error(tr("Không đọc được tọa độ. Hãy dán link Google Maps đầy đủ, hoặc tọa độ dạng 21.0285, 105.8542"));
  }

  function here() {
    if (!navigator.geolocation) return toast.error(tr("Trình duyệt không hỗ trợ định vị"));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating(false); onChange([+pos.coords.latitude.toFixed(6), +pos.coords.longitude.toFixed(6)]); toast.success(tr("Đã lấy vị trí hiện tại")); },
      () => { setLocating(false); toast.error(tr("Không lấy được vị trí, hãy cho phép quyền định vị")); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <input value={link} onChange={(e) => setLink(e.target.value)} onPaste={(e) => { e.preventDefault(); apply(e.clipboardData.getData("text")); }}
            onBlur={() => link && !value && apply(link)}
            placeholder={tr("Dán link Google Maps của sân (hoặc tọa độ 21.0285, 105.8542)")}
            className="h-11 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
        </div>
        <Button type="button" variant="outline" loading={locating} onClick={here}><LocateFixed className="size-4" /> {tr("Tôi đang ở sân")}</Button>
      </div>
      <details className="text-xs text-ink-500">
        <summary className="cursor-pointer font-medium text-brand-700">{tr("Cách lấy link Google Maps?")}</summary>
        <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">
          <li>{tr("Mở Google Maps, tìm hoặc nhấn giữ đúng vị trí sân để thả ghim.")}</li>
          <li>{tr("Trên máy tính: copy đường dẫn trên thanh địa chỉ. Trên điện thoại: bấm vào tọa độ hiện ra để copy.")}</li>
          <li>{tr("Dán vào ô trên — bản đồ bên dưới sẽ hiện đúng vị trí để bạn kiểm tra.")}</li>
        </ol>
      </details>
      {value ? (
        <div className="overflow-hidden rounded-2xl ring-1 ring-ink-200">
          <GoogleMap lat={value[0]} lng={value[1]} className="h-64 w-full" title={tr("Vị trí cụm sân")} />
          <p className="bg-ink-50 px-4 py-2 text-xs text-ink-600">{tr("✓ Vị trí:")} {value[0]}, {value[1]} {tr("— kiểm tra ghim đỏ trên bản đồ đã đúng sân chưa.")}</p>
        </div>
      ) : (
        <p className={error ? "text-xs font-medium text-red-600" : "text-xs text-ink-500"}>{error ?? tr("Chưa có vị trí.")}</p>
      )}
    </div>
  );
}
