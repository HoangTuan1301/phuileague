"use client";

import { formatDateVN, weekdayLabel } from "@sanbong/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n/client";
import { money, PERIODS } from "@/lib/console";
import { cn } from "@/lib/utils";
import { Select } from "./ui/select";

/** Nút chọn kỳ (7 ngày / 30 ngày / tháng này / năm nay) + chọn cụm sân — đổi tham số trên URL. */
export function PeriodControls({ period, venueId, venues }: { period: string; venueId?: string; venues: { id: string; name: string }[] }) {
  const tr = useT();
  const router = useRouter();
  const sp = useSearchParams();
  const go = (k: string, v: string) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set(k, v); else q.delete(k);
    router.push(`?${q.toString()}`, { scroll: false });
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="flex rounded-xl border border-ink-200 bg-white p-1">
        {PERIODS.map((p) => (
          <button key={p.value} onClick={() => go("period", p.value)}
            className={cn("rounded-lg px-3 py-1.5 text-[13.5px] font-semibold transition", period === p.value ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900")}>
            {tr(p.label)}
          </button>
        ))}
      </div>
      {venues.length > 1 && (
        <Select value={venueId ?? ""} onChange={(e) => go("venue", e.target.value)} aria-label={tr("Cụm sân")}
          className="h-[42px] rounded-xl border border-ink-200 bg-white px-3.5 text-[13.5px] font-semibold">
          <option value="">{tr("Tất cả cụm sân")}</option>
          {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      )}
    </div>
  );
}

/** Biểu đồ đường doanh thu theo ngày, nét đứt là kỳ trước; rê chuột để xem từng ngày. */
export function RevenueChart({ data, height = 260 }: { data: { date: string; revenue: number; prevRevenue: number }[]; height?: number }) {
  const tr = useT();
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  // Vẽ theo đúng bề rộng thật của khung để chữ trên trục không bị phóng to / thu nhỏ
  const [W, setW] = useState(760);
  const H = height;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<number | null>(null);

  const { top, ticks, line, prevLine, area, pts } = useMemo(() => {
    const max = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.prevRevenue)));
    const step = niceStep(max / 3);
    const top = step * Math.ceil(max / step);
    const x = (i: number) => (data.length > 1 ? (i * W) / (data.length - 1) : W / 2);
    const y = (v: number) => H - (v / top) * H;
    const pts = data.map((d, i) => [x(i), y(d.revenue)] as const);
    const ppts = data.map((d, i) => [x(i), y(d.prevRevenue)] as const);
    const line = smooth(pts);
    return { top, ticks: [0, 1, 2, 3].map((k) => k * (top / 3)), line, prevLine: smooth(ppts), area: `${line} L${W},${H} L0,${H} Z`, pts };
  }, [data, H, W]);

  const labelIdx = data.length <= 8 ? data.map((_, i) => i) : [0, 1, 2, 3, 4, 5].map((k) => Math.round((k * (data.length - 1)) / 5));
  const h = hover !== null ? data[hover] : null;

  function onMove(e: React.MouseEvent) {
    const r = box.current!.getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1)))));
  }

  return (
    <div className="relative pl-11">
      <div ref={box} className="relative" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H + 26}`} className="block h-auto w-full overflow-visible">
          <defs>
            <linearGradient id="rev-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#16bd5c" stopOpacity=".28" /><stop offset="1" stopColor="#16bd5c" stopOpacity="0" /></linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={W} y1={H - (t / top) * H} y2={H - (t / top) * H} stroke="#eef1f6" />
              <text x={-10} y={H - (t / top) * H + 4} textAnchor="end" className="fill-ink-400 text-[11.5px]">{money(t, lang)}</text>
            </g>
          ))}
          {labelIdx.map((i) => (
            <text key={i} x={pts[i][0]} y={H + 20} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} className="fill-ink-400 text-[11.5px]">
              {data[i].date.slice(8)}/{data[i].date.slice(5, 7)}
            </text>
          ))}
          <path d={area} fill="url(#rev-g)" />
          <path d={prevLine} fill="none" stroke="#b6c0d2" strokeWidth={2} strokeDasharray="5 5" />
          <path d={line} fill="none" stroke="#0a9c4a" strokeWidth={3} strokeLinejoin="round" />
          {hover !== null && (
            <>
              <line x1={pts[hover][0]} x2={pts[hover][0]} y1={0} y2={H} stroke="#0b1426" strokeOpacity={0.15} strokeDasharray="3 3" />
              <circle cx={pts[hover][0]} cy={pts[hover][1]} r={6} fill="#fff" stroke="#0a9c4a" strokeWidth={3} />
            </>
          )}
        </svg>
        {h && hover !== null && (
          <div className="pointer-events-none absolute top-0 z-10 -translate-y-2 rounded-xl bg-ink-900 px-3.5 py-2.5 text-white shadow-lg"
            style={{ left: `${(hover / Math.max(1, data.length - 1)) * 100}%`, transform: `translate(${hover > data.length * 0.65 ? "calc(-100% - 12px)" : "12px"}, 0)` }}>
            <p className="text-xs text-ink-300">{tr(weekdayLabel(h.date))}, {formatDateVN(h.date)}</p>
            <p className="font-display text-lg font-bold">{money(h.revenue, lang)}</p>
            <p className="text-xs text-ink-300">{tr("Kỳ trước")}: {money(h.prevRevenue, lang)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function niceStep(x: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(x, 1)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= x) ?? p * 10;
}
function smooth(pts: readonly (readonly [number, number])[]) {
  if (!pts.length) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2;
    d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}
