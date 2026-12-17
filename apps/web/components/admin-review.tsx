"use client";

import { FIELD_TYPE_LABEL, formatVND, type Venue } from "@sanbong/shared";
import { Check, MapPin, Phone, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "./ui/button";
import { useT } from "@/lib/i18n/client";

export function AdminReview({ venues }: { venues: Venue[] }) {
  const tr = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  async function review(v: Venue, action: "APPROVE" | "REJECT") {
    const note = action === "REJECT" ? prompt(tr("Lý do từ chối \"{0}\":", v.name)) : undefined;
    if (action === "REJECT" && !note) return;
    setBusy(v.id);
    try {
      await api(`/venue/admin/venues/${v.id}/review`, { method: "POST", body: { action, note } });
      toast.success(action === "APPROVE" ? tr("Đã duyệt \"{0}\" — chủ sân đã được cấp quyền OWNER", v.name) : tr("Đã từ chối \"{0}\"", v.name));
      setDone((d) => [...d, v.id]);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(null);
  }

  const list = venues.filter((v) => !done.includes(v.id));
  if (!list.length) return <p className="mt-4 text-sm text-ink-500">{tr("Không có cụm sân nào chờ duyệt. 🎉")}</p>;
  return (
    <ul className="mt-4 divide-y divide-ink-100">
      {list.map((v) => (
        <li key={v.id} className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="font-bold">{v.name}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-ink-500">
              <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {v.address}, {v.ward}, {v.provinceName}</span>
              <span className="flex items-center gap-1"><Phone className="size-3.5" /> {v.phone}</span>
            </p>
            <p className="mt-1 text-sm text-ink-600">
              {v.pitches.map((p) => `${p.name} · ${tr(FIELD_TYPE_LABEL[p.type])} · ${formatVND(p.pricePerHour)}`).join("  |  ")}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="outline" className="text-red-600" disabled={busy === v.id} onClick={() => review(v, "REJECT")}><X className="size-4" /> {tr("Từ chối")}</Button>
            <Button size="sm" loading={busy === v.id} onClick={() => review(v, "APPROVE")}><Check className="size-4" /> {tr("Duyệt")}</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
