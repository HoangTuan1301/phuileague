"use client";

import { imgUrl, srcSet } from "@/lib/image";
import { cn } from "@/lib/utils";
import { PitchArt } from "./pitch-art";

/** Ảnh sân: tự chọn kích thước phù hợp, tải lười; không có ảnh thì hiện hình minh họa sân. */
export function Photo({
  src, alt, width = 800, ratio = 16 / 10, className, sizes = "(max-width: 768px) 100vw, 33vw", eager, color,
}: {
  src?: string | null; alt: string; width?: number; ratio?: number; className?: string; sizes?: string; eager?: boolean; color?: string;
}) {
  if (!src) return <div className={cn("overflow-hidden", className)}><PitchArt color={color} players={3} /></div>;
  return (
    <img
      src={imgUrl(src, width, Math.round(width / ratio))}
      srcSet={srcSet(src, [400, 640, 960, 1280, 1600].filter((w) => w <= width * 2), ratio)}
      sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async"
      className={cn("h-full w-full bg-ink-100 object-cover", className)}
    />
  );
}
