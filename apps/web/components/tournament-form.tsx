"use client";

import {
  addDays, FIELD_TYPE_LABEL, FIELD_TYPES, type FieldType, formatVND, LEVEL_LABEL, LEVELS, type Level, PROVINCES, todayVN, type Tournament,
  TOURNAMENT_FORMAT_LABEL, TOURNAMENT_FORMATS, TournamentInput, type TournamentFormat, type VenueSummary,
} from "@sanbong/shared";
import { Camera, GitBranch, ListOrdered } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, uploadImage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Photo } from "./photo";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";
import { DateInput } from "@/components/ui/date-input";

const sel = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";
const lbl = "space-y-1.5 text-sm font-medium text-ink-700";
const DAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

function Toggle({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={cn("rounded-xl px-3.5 py-2 text-sm font-semibold ring-1 transition", on ? "bg-ink-900 text-volt ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:ring-ink-400")}>{children}</button>;
}

/** Số trận & số ngày thi đấu dự kiến — giúp BTC hình dung trước khi tạo giải. */
function estimate(format: TournamentFormat, n: number, legs: number) {
  if (format === "LEAGUE") return { matches: (n * (n - 1) / 2) * legs, rounds: (n % 2 ? n : n - 1) * legs };
  let size = 2; while (size < n) size *= 2;
  return { matches: n - 1, rounds: Math.log2(size) };
}

export function TournamentForm() {
  const tr = useT();
  const router = useRouter();
  const [v, setV] = useState({
    name: "", coverUrl: null as string | null, province: "ha-noi", format: "LEAGUE" as TournamentFormat, pitchType: "SAN_7" as FieldType,
    level: null as Level | null, maxTeams: 6, legs: 1, venueId: null as string | null, venueName: "",
    regDeadline: addDays(todayVN(), 7), startDate: addDays(todayVN(), 10), matchDays: [0, 6], hours: [18, 19, 20], entryFee: 1_000_000, prize: "", description: "",
  });
  const [venues, setVenues] = useState<VenueSummary[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof v>) => setV((o) => ({ ...o, ...p }));

  useEffect(() => {
    // Gợi ý cụm sân từ Venue Service theo khu vực + loại sân
    api<{ items: VenueSummary[] }>(`/venue/venues?province=${v.province}&type=${v.pitchType}&sort=rating&limit=30`).then((r) => setVenues(r.items)).catch(() => setVenues([]));
  }, [v.province, v.pitchType]);

  const est = estimate(v.format, v.maxTeams, v.legs);
  const toggle = (arr: number[], x: number) => (arr.includes(x) ? arr.filter((y) => y !== x) : [...arr, x].sort((a, b) => a - b));

  async function submit() {
    const parsed = TournamentInput.safeParse(v);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    try {
      const t = await api<Tournament>("/tournament/tournaments", { method: "POST", body: parsed.data });
      toast.success(tr("Đã tạo giải! Gửi link trang giải cho các đội để đăng ký."));
      router.push(`/giai-dau/${t.id}`);
    } catch (e) { toast.error((e as Error).message); setLoading(false); }
  }

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="relative aspect-[3/1] bg-ink-900">
          {v.coverUrl ? <Photo src={v.coverUrl} alt="" width={1200} ratio={3} /> : <div className="pitch-pattern absolute inset-0" />}
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setUploading(true);
            try { set({ coverUrl: await uploadImage(f, "tournaments") }); } catch (err) { toast.error((err as Error).message); }
            setUploading(false);
          }} />
          <Button type="button" size="sm" variant="glass" loading={uploading} className="absolute bottom-3 right-3 bg-ink-950/60" onClick={() => file.current?.click()}><Camera className="size-4" /> {v.coverUrl ? tr("Đổi ảnh bìa") : tr("Tải ảnh bìa")}</Button>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <Input label={tr("Tên giải")} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder={tr("VD: Cúp Phủi Cầu Giấy Mùa Xuân 2027")} maxLength={80} />
          <label className={cn(lbl, "block")}>{tr("Giới thiệu & điều lệ")}
            <textarea rows={4} maxLength={2000} value={v.description} onChange={(e) => set({ description: e.target.value })} placeholder={tr("Đối tượng tham gia, luật thi đấu, thẻ phạt, quy định trang phục…")}
              className="w-full rounded-xl border border-ink-200 bg-white p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
          </label>
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="font-bold">{tr("Thể thức")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {TOURNAMENT_FORMATS.map((f) => (
            <button type="button" key={f} onClick={() => set({ format: f })} className={cn("flex gap-3 rounded-2xl p-4 text-left ring-1 transition", v.format === f ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-ink-200 hover:ring-ink-400")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-volt">{f === "LEAGUE" ? <ListOrdered className="size-5" /> : <GitBranch className="size-5" />}</span>
              <span><b>{tr(TOURNAMENT_FORMAT_LABEL[f])}</b><span className="block text-xs text-ink-500">{f === "LEAGUE" ? tr("Mỗi đội gặp tất cả các đội khác, tính điểm xếp hạng.") : tr("Thua là bị loại, hòa đá luân lưu. Hạt giống theo uy tín.")}</span></span>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className={lbl}>{tr("Số đội tối đa")}<Select className={sel} value={v.maxTeams} onChange={(e) => set({ maxTeams: +e.target.value })}>{Array.from({ length: 14 }, (_, i) => i + 3).map((n) => <option key={n} value={n}>{n} {tr("đội")}</option>)}</Select></label>
          {v.format === "LEAGUE" && <label className={lbl}>{tr("Số lượt")}<Select className={sel} value={v.legs} onChange={(e) => set({ legs: +e.target.value })}><option value={1}>{tr("1 lượt")}</option><option value={2}>{tr("2 lượt (đi & về)")}</option></Select></label>}
          <label className={lbl}>{tr("Trình độ")}<Select className={sel} value={v.level ?? ""} onChange={(e) => set({ level: (e.target.value || null) as Level | null })}><option value="">{tr("Mọi trình độ")}</option>{LEVELS.map((l) => <option key={l} value={l}>{tr(LEVEL_LABEL[l])}</option>)}</Select></label>
        </div>
        <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-600">{tr("Dự kiến")} <b>{est.matches} {tr("trận")}</b> trong <b>{est.rounds} {tr("vòng")}</b> {tr("nếu đủ")} {v.maxTeams} {tr("đội.")}</p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <h2 className="font-bold">{tr("Sân & lịch thi đấu")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={lbl}>{tr("Khu vực")}<Select className={sel} value={v.province} onChange={(e) => set({ province: e.target.value, venueId: null, venueName: "" })}>{PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></label>
          <div className={lbl}><p>{tr("Loại sân")}</p><div className="flex flex-wrap gap-2">{FIELD_TYPES.map((f) => <Toggle key={f} on={v.pitchType === f} onClick={() => set({ pitchType: f, venueId: null, venueName: "" })}>{tr(FIELD_TYPE_LABEL[f])}</Toggle>)}</div></div>
        </div>
        <label className={cn(lbl, "block")}>{tr("Cụm sân thi đấu")}
          <Select className={sel} value={v.venueId ?? ""} onChange={(e) => { const x = venues.find((y) => y.id === e.target.value); set({ venueId: x?.id ?? null, venueName: x?.name ?? "" }); }}>
            <option value="">{tr("— Chưa chọn (BTC tự thông báo sân) —")}</option>
            {venues.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.ward}</option>)}
          </Select>
          <span className="block text-xs font-normal text-ink-500">{v.venueId ? tr("✓ Khi chốt lịch, hệ thống tự giữ sân cho từng trận tại cụm sân này.") : tr("{0} cụm sân có {1} trong khu vực.", venues.length, tr(FIELD_TYPE_LABEL[v.pitchType]).toLowerCase())}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className={lbl}><p>{tr("Hạn đăng ký")}</p><DateInput min={todayVN()} value={v.regDeadline} onChange={(e) => set({ regDeadline: e.target.value })} /></div>
          <div className={lbl}><p>{tr("Ngày khai mạc")}</p><DateInput min={v.regDeadline} value={v.startDate} onChange={(e) => set({ startDate: e.target.value })} /></div>
        </div>
        <div className={lbl}><p>{tr("Ngày thi đấu trong tuần")}</p><div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5, 6, 0].map((d) => <Toggle key={d} on={v.matchDays.includes(d)} onClick={() => set({ matchDays: toggle(v.matchDays, d) })}>{DAYS[d]}</Toggle>)}</div></div>
        <div className={lbl}><p>{tr("Khung giờ bắt đầu trận")}</p><div className="flex flex-wrap gap-2">{HOURS.map((h) => <Toggle key={h} on={v.hours.includes(h)} onClick={() => set({ hours: toggle(v.hours, h) })}>{h}h</Toggle>)}</div></div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-bold">{tr("Lệ phí & giải thưởng")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={lbl}>{tr("Lệ phí / đội (đ)")}<input type="number" min={0} step={100000} className={sel} value={v.entryFee} onChange={(e) => set({ entryFee: Math.max(0, +e.target.value) })} />
            <span className="block text-xs font-normal text-ink-500">{v.entryFee ? formatVND(v.entryFee) : tr("Miễn phí")}</span></label>
          <Input label={tr("Giải thưởng")} value={v.prize} onChange={(e) => set({ prize: e.target.value })} placeholder={tr("VD: Cúp + 5.000.000đ")} maxLength={200} />
        </div>
      </Card>

      <Button size="lg" className="w-full" loading={loading} onClick={submit}>{tr("Tạo giải & mở đăng ký")}</Button>
    </div>
  );
}
