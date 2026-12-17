"use client";

import { type CSSProperties, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const HIDDEN: CSSProperties = { position: "fixed", left: 0, top: 0, visibility: "hidden", zIndex: 60 };

/**
 * Khung nổi (dropdown) gắn vào một nút. Vẽ bằng portal ra <body> với position: fixed
 * nên không bị cắt bởi bảng/thẻ có overflow; tự lật lên trên khi phía dưới không đủ chỗ.
 */
export function Popover({
  anchor, open, onClose, children, className, maxHeight = 300, matchWidth = true,
}: {
  anchor: RefObject<HTMLElement | null>; open: boolean; onClose: () => void; children: ReactNode;
  className?: string; maxHeight?: number; matchWidth?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>(HIDDEN);

  useLayoutEffect(() => {
    if (!open) { setStyle(HIDDEN); return; }
    const place = () => {
      const a = anchor.current;
      if (!a) return;
      const r = a.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const need = Math.min(maxHeight, panel.current?.scrollHeight || 220);
      const up = below < need && above > below;
      const width = panel.current?.offsetWidth ?? r.width;
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      setStyle({
        position: "fixed", left, zIndex: 60,
        ...(matchWidth ? { minWidth: r.width } : {}),
        ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
        maxHeight: Math.max(160, Math.min(maxHeight, up ? above : below)),
      });
    };
    place();
    const raf = requestAnimationFrame(place); // đo lại khi khung đã có kích thước thật
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, anchor, maxHeight, matchWidth]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open, onClose, anchor]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={panel} style={{ ...style, animationDuration: "0.14s" }}
      className={cn("animate-fade-up overflow-auto overscroll-contain rounded-2xl [scrollbar-width:thin] border border-ink-100 bg-white p-1.5 text-ink-800 shadow-xl shadow-ink-900/10", className)}>
      {children}
    </div>,
    document.body,
  );
}
