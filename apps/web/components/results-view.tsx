"use client";

import type { VenueSummary } from "@sanbong/shared";
import { useState } from "react";
import { VenueCard } from "./venue-card";
import { useT } from "@/lib/i18n/client";

/** Danh sách kết quả dạng lưới ảnh, tải thêm 12 cụm sân mỗi lần. */
export function ResultsView({ venues, free, query }: { venues: VenueSummary[]; free?: Record<string, number>; query: string }) {
  const tr = useT();
  const [shown, setShown] = useState(12);
  return (
    <div className="mt-6">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {venues.slice(0, shown).map((v, i) => <VenueCard key={v.id} venue={v} freeCount={free?.[v.id]} query={query} priority={i < 3} />)}
      </div>
      {shown < venues.length && (
        <button onClick={() => setShown((s) => s + 12)} className="mx-auto mt-6 block rounded-xl border border-ink-200 bg-white px-6 py-3 text-sm font-semibold text-ink-700 hover:border-brand-400">
          {tr("Xem thêm")} {Math.min(12, venues.length - shown)} {tr("cụm sân (")}{venues.length - shown} {tr("còn lại)")}
        </button>
      )}
    </div>
  );
}
