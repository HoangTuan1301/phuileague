"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Cửa sổ nổi có nền mờ phía sau. Esc hoặc bấm ra ngoài để đóng. */
export function Modal({ open, onClose, label, children, className }: { open: boolean; onClose: () => void; label: string; children: ReactNode; className?: string }) {
  const tr = useT();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[1100] overflow-y-auto bg-ink-950/55 px-3 py-6 backdrop-blur-[2px] sm:px-6 sm:py-12" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
        className={cn("relative mx-auto w-full max-w-[1080px] rounded-[20px] border border-ink-100 bg-white p-5 shadow-[0_24px_64px_rgb(11_20_38/0.35)] outline-none sm:p-6", className)}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-ink-500">{label}</span>
          <button type="button" onClick={onClose} aria-label={tr("Đóng")}
            className="grid size-9 place-items-center rounded-[10px] border border-ink-200 text-ink-500 transition hover:bg-ink-50 hover:text-ink-900">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
