"use client";

import { useEffect, useRef, useState } from "react";
import { imgUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

/** Ảnh đại diện; nếu không có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu của tên. */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Ảnh có thể lỗi trước khi React gắn sự kiện (lúc hydrate) — kiểm tra lại sau khi mount
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setBroken(true);
  }, [src]);
  const initials = name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase();
  return src && !broken ? (
    <img ref={ref} src={imgUrl(src, 128, 128)} alt={name} onError={() => setBroken(true)} className={cn("size-9 shrink-0 rounded-full bg-ink-100 object-cover", className)} />
  ) : (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-volt text-xs font-bold text-ink-950", className)}>{initials}</span>
  );
}
