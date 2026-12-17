"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

type Health = { name: string; up: boolean; latencyMs: number | null };

/** Đèn trạng thái trực tiếp của từng service (gọi /api/health mỗi 10 giây). */
export function useHealth() {
  const [data, setData] = useState<Record<string, Health>>({});
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/health").then((r) => r.json()).then((d) => {
        if (alive) setData(Object.fromEntries(d.services.map((s: Health) => [s.name, s])));
      }).catch(() => {});
    load();
    const t = setInterval(load, 10_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return data;
}

export function StatusDot({ health }: { health?: Health }) {
  const tr = useT();
  return (
    <span className="flex items-center gap-1.5 text-xs font-semibold">
      <span className="relative flex size-2.5">
        {health?.up && <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-60" />}
        <span className={cn("relative inline-flex size-2.5 rounded-full", !health ? "bg-ink-300" : health.up ? "bg-brand-500" : "bg-red-500")} />
      </span>
      <span className={cn(!health ? "text-ink-400" : health.up ? "text-brand-700" : "text-red-600")}>
        {!health ? tr("Đang kiểm tra") : health.up ? `UP · ${health.latencyMs}ms` : "DOWN"}
      </span>
    </span>
  );
}
