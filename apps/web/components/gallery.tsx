"use client";

import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { imgUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { Photo } from "./photo";
import { useT } from "@/lib/i18n/client";

/** Khung ảnh kiểu Airbnb (1 ảnh lớn + 4 ảnh nhỏ) + xem toàn màn hình, vuốt / phím mũi tên. */
export function Gallery({ images, name, color }: { images: string[]; name: string; color?: string }) {
  const tr = useT();
  const [open, setOpen] = useState<number | null>(null);
  const n = images.length;
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, go]);

  if (!n) return <div className="aspect-[16/8] overflow-hidden rounded-3xl"><Photo alt={name} color={color} /></div>;

  return (
    <>
      {/* Điện thoại: vuốt ngang */}
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 md:hidden">
        {images.map((src, i) => (
          <button key={src} onClick={() => setOpen(i)} className="relative aspect-[4/3] w-[85%] shrink-0 snap-center overflow-hidden rounded-2xl">
            <Photo src={src} alt={tr("{0} — ảnh {1}", name, i + 1)} width={640} ratio={4 / 3} sizes="85vw" eager={i === 0} />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">{i + 1}/{n}</span>
          </button>
        ))}
      </div>

      {/* Máy tính: 1 lớn + 4 nhỏ */}
      <div className="relative hidden h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl md:grid">
        {images.slice(0, 5).map((src, i) => (
          <button key={src} onClick={() => setOpen(i)}
            className={cn("group relative overflow-hidden", i === 0 ? "col-span-2 row-span-2" : n < 5 && i === n - 1 ? "col-span-2" : "")}>
            <Photo src={src} alt={tr("{0} — ảnh {1}", name, i + 1)} width={i === 0 ? 1280 : 640} ratio={i === 0 ? 1.4 : 1.5}
              sizes={i === 0 ? "50vw" : "25vw"} eager={i === 0} className="transition duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
          </button>
        ))}
        <button onClick={() => setOpen(0)} className="absolute bottom-4 right-4 flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-ink-900 shadow-lg hover:bg-ink-50">
          <Images className="size-4" /> {tr("Xem tất cả")} {n} {tr("ảnh")}
        </button>
      </div>

      {open !== null && (
        <div className="fixed inset-0 z-[2000] flex flex-col bg-ink-950/95 backdrop-blur" onClick={() => setOpen(null)}>
          <div className="flex items-center justify-between p-4 text-white">
            <p className="text-sm font-semibold">{name} · {open + 1}/{n}</p>
            <button className="grid size-10 place-items-center rounded-full hover:bg-white/10" aria-label={tr("Đóng")}><X className="size-6" /></button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-6" onClick={(e) => e.stopPropagation()}>
            <img src={imgUrl(images[open], 1600)} alt={tr("{0} — ảnh {1}", name, open + 1)} className="max-h-[80vh] max-w-full rounded-xl object-contain" />
            {n > 1 && (
              <>
                <button onClick={() => go(-1)} className="absolute left-2 grid size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-6" aria-label={tr("Ảnh trước")}><ChevronLeft className="size-7" /></button>
                <button onClick={() => go(1)} className="absolute right-2 grid size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-6" aria-label={tr("Ảnh sau")}><ChevronRight className="size-7" /></button>
              </>
            )}
          </div>
          <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-4 pb-5" onClick={(e) => e.stopPropagation()}>
            {images.map((src, i) => (
              <button key={src} onClick={() => setOpen(i)} className={cn("h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-2 transition", i === open ? "ring-volt" : "opacity-50 ring-transparent hover:opacity-100")}>
                <img src={imgUrl(src, 160, 112)} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
