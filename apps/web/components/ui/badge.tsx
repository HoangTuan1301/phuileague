"use client";

import { cn } from "@/lib/utils";
import type { BookingStatus } from "@sanbong/shared";
import { BOOKING_STATUS_LABEL } from "@sanbong/shared";
import { useT } from "@/lib/i18n/client";

const tones = {
  green: "bg-brand-50 text-brand-800 ring-brand-200",
  gray: "bg-ink-100 text-ink-700 ring-ink-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  volt: "bg-volt text-brand-950 ring-volt-dark",
};

export function Badge({ tone = "gray", className, children }: { tone?: keyof typeof tones; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}

const statusTone: Record<BookingStatus, keyof typeof tones> = {
  PENDING: "amber", CONFIRMED: "green", COMPLETED: "blue", CANCELLED: "red", EXPIRED: "gray",
};
export function StatusBadge({ status }: { status: BookingStatus }) {
  const tr = useT();
  return <Badge tone={statusTone[status]}>{tr(BOOKING_STATUS_LABEL[status])}</Badge>;
}
