"use client";

import {
  addDays, DEAL_LABEL, DEAL_TYPES, FIELD_TYPE_LABEL, FIELD_TYPES, LEVEL_LABEL, LEVELS, MatchPostInput, type Position, POSITION_LABEL, POSITIONS,
  PROVINCES, provinceByCode, RecruitPostInput, type Team, TeamInput, todayVN, weekdayLabel,
} from "@sanbong/shared";
import { Camera } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, uploadImage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { TeamLogo } from "./community";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

const sel = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";
const area = "w-full rounded-xl border border-ink-200 bg-white p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";
const lbl = "space-y-1.5 text-sm font-medium text-ink-700";
const HOURS = Array.from({ length: 18 }, (_, i) => i + 5);

function Chips<T extends string>({ items, value, onChange, label }: { items: readonly T[]; value: T | T[]; onChange: (v: T) => void; label: (v: T) => string }) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((v) => (
        <button type="button" key={v} onClick={() => onChange(v)} className={cn("rounded-xl px-3.5 py-2 text-sm font-semibold ring-1 transition", on(v) ? "bg-ink-900 text-volt ring-ink-900" : "bg-white text-ink-700 ring-ink-200 hover:ring-ink-400")}>{label(v)}</button>
      ))}
    </div>
  );
}

function DatePicker({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const tr = useT();
  const today = todayVN();
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
      {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d, i) => (
        <button type="button" key={d} onClick={() => onChange(d)} className={cn("flex w-16 shrink-0 flex-col items-center rounded-xl py-2 ring-1", value === d ? "bg-ink-900 text-white ring-ink-900" : "bg-white ring-ink-200")}>
          <span className={cn("text-xs", value === d ? "text-volt" : "text-ink-500")}>{i === 0 ? tr("Hôm nay") : tr(weekdayLabel(d))}</span>
          <span className="text-lg font-bold">{d.slice(8)}</span>
          <span className="text-[10px] text-ink-400">Th{+d.slice(5, 7)}</span>
        </button>
      ))}
    </div>
  );
}

function NoTeam() {
  const tr = useT();
  return (
    <Card className="p-10 text-center">
      <p className="text-4xl">🛡️</p>
      <p className="mt-3 font-semibold">{tr("Bạn chưa quản lý đội nào")}</p>
      <p className="mt-1 text-sm text-ink-500">{tr("Chỉ đội trưởng / đội phó mới đăng được tin cho đội.")}</p>
      <Link href="/doi-bong/tao-moi" className={buttonVariants({ className: "mt-5" })}>{tr("Tạo đội bóng")}</Link>
    </Card>
  );
}

function TeamSelect({ teams, value, onChange }: { teams: Team[]; value: string; onChange: (t: Team) => void }) {
  const tr = useT();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {teams.map((t) => (
        <button type="button" key={t.id} onClick={() => onChange(t)} className={cn("flex items-center gap-3 rounded-xl p-3 text-left ring-1", value === t.id ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-ink-200")}>
          <TeamLogo name={t.name} src={t.logoUrl} className="size-10" />
          <div className="min-w-0"><p className="truncate font-semibold">{t.name}</p><p className="text-xs text-ink-500">{provinceByCode(t.province)?.name} · {tr(LEVEL_LABEL[t.level])}</p></div>
        </button>
      ))}
    </div>
  );
}

export function MatchPostForm({ teams }: { teams: Team[] }) {
  const tr = useT();
  const router = useRouter();
  const first = teams[0];
  const [v, setV] = useState({
    teamId: first?.id ?? "", province: first?.province ?? "HN", area: first?.ward ?? "", date: addDays(todayVN(), 1), startHour: 19, duration: 1,
    pitchType: "SAN_7" as (typeof FIELD_TYPES)[number], deal: "SPLIT" as (typeof DEAL_TYPES)[number], hasVenue: false, venueName: "", note: "",
  });
  const [loading, setLoading] = useState(false);
  if (!teams.length) return <NoTeam />;
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p });

  async function submit() {
    const parsed = MatchPostInput.safeParse(v);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    try {
      const r = await api<{ id: string; notified: number }>("/match/posts", { method: "POST", body: parsed.data });
      toast.success(tr("Đã đăng kèo! Đã báo cho {0} đội trưởng phù hợp trong khu vực.", r.notified));
      router.push(`/cap-keo/${r.id}`);
    } catch (e) { toast.error((e as Error).message); setLoading(false); }
  }

  return (
    <Card className="space-y-6 p-5 sm:p-7">
      <div className={lbl}><p>{tr("Đội của bạn")}</p><TeamSelect teams={teams} value={v.teamId} onChange={(t) => set({ teamId: t.id, province: t.province, area: t.ward ?? "" })} /></div>
      <div className={lbl}><p>{tr("Ngày đá")}</p><DatePicker value={v.date} onChange={(date) => set({ date })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lbl}>{tr("Giờ bắt đầu")}<Select className={sel} value={v.startHour} onChange={(e) => set({ startHour: +e.target.value })}>{HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></label>
        <label className={lbl}>{tr("Thời lượng")}<Select className={sel} value={v.duration} onChange={(e) => set({ duration: +e.target.value })}>{[1, 2, 3].map((h) => <option key={h} value={h}>{h} {tr("giờ")}</option>)}</Select></label>
        <label className={lbl}>{tr("Tỉnh / thành")}<Select className={sel} value={v.province} onChange={(e) => set({ province: e.target.value })}>{PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></label>
        <Input label={tr("Khu vực mong muốn")} value={v.area} onChange={(e) => set({ area: e.target.value })} placeholder={tr("VD: Cầu Giấy, Mỹ Đình…")} />
      </div>
      <div className={lbl}><p>{tr("Loại sân")}</p><Chips items={FIELD_TYPES} value={v.pitchType} onChange={(pitchType) => set({ pitchType })} label={(t) => tr(FIELD_TYPE_LABEL[t])} /></div>
      <div className={lbl}><p>{tr("Kèo")}</p><Chips items={DEAL_TYPES} value={v.deal} onChange={(deal) => set({ deal })} label={(t) => tr(DEAL_LABEL[t])} /></div>
      <div className="space-y-3 rounded-xl bg-ink-50 p-4">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-brand-600" checked={v.hasVenue} onChange={(e) => set({ hasVenue: e.target.checked })} /> {tr("Đội mình đã đặt sân")}</label>
        {v.hasVenue ? <Input placeholder={tr("Tên sân, VD: Sân bóng Hoàng Quốc Việt")} value={v.venueName} onChange={(e) => set({ venueName: e.target.value })} />
          : <p className="text-xs text-ink-500">{tr("Chưa có sân? Sau khi chốt đối, bạn có thể tìm sân trống ngay trên PhuiLeague.")}</p>}
      </div>
      <label className={cn(lbl, "block")}>{tr("Ghi chú")}<textarea className={area} rows={3} maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder={tr("Màu áo, yêu cầu fair-play, độ tuổi…")} /></label>
      <Button size="lg" className="w-full" loading={loading} onClick={submit}>{tr("Đăng kèo & báo cho các đội phù hợp")}</Button>
    </Card>
  );
}

export function RecruitForm({ teams }: { teams: Team[] }) {
  const tr = useT();
  const router = useRouter();
  const first = teams[0];
  const [v, setV] = useState({
    teamId: first?.id ?? "", province: first?.province ?? "HN", area: first?.ward ?? "", date: addDays(todayVN(), 1), startHour: 19,
    positions: [] as Position[], slots: 1, fee: 0, level: first?.level ?? "AVERAGE", venueName: "", note: "",
  });
  const [loading, setLoading] = useState(false);
  if (!teams.length) return <NoTeam />;
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p });

  async function submit() {
    const parsed = RecruitPostInput.safeParse(v);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    try {
      const r = await api<{ id: string; notified: number }>("/match/recruits", { method: "POST", body: parsed.data });
      toast.success(tr("Đã đăng tin! Đã báo cho {0} cầu thủ đang tìm đội.", r.notified));
      router.push(`/cap-keo/tuyen/${r.id}`);
    } catch (e) { toast.error((e as Error).message); setLoading(false); }
  }

  return (
    <Card className="space-y-6 p-5 sm:p-7">
      <div className={lbl}><p>{tr("Đội tuyển")}</p><TeamSelect teams={teams} value={v.teamId} onChange={(t) => set({ teamId: t.id, province: t.province, area: t.ward ?? "", level: t.level })} /></div>
      <div className={lbl}><p>{tr("Cần vị trí")}</p>
        <Chips items={POSITIONS} value={v.positions} label={(p) => tr(POSITION_LABEL[p])}
          onChange={(p) => set({ positions: v.positions.includes(p) ? v.positions.filter((x) => x !== p) : [...v.positions, p] })} />
      </div>
      <div className={lbl}><p>{tr("Ngày đá")}</p><DatePicker value={v.date} onChange={(date) => set({ date })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lbl}>{tr("Giờ")}<Select className={sel} value={v.startHour} onChange={(e) => set({ startHour: +e.target.value })}>{HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></label>
        <label className={lbl}>{tr("Số người cần")}<Select className={sel} value={v.slots} onChange={(e) => set({ slots: +e.target.value })}>{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {tr("người")}</option>)}</Select></label>
        <label className={lbl}>{tr("Tỉnh / thành")}<Select className={sel} value={v.province} onChange={(e) => set({ province: e.target.value })}>{PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></label>
        <Input label={tr("Tên sân / khu vực")} value={v.venueName} onChange={(e) => set({ venueName: e.target.value })} placeholder={tr("VD: Sân Bách Khoa")} />
        <label className={lbl}>{tr("Trình độ yêu cầu")}<Select className={sel} value={v.level} onChange={(e) => set({ level: e.target.value as typeof v.level })}>{LEVELS.map((l) => <option key={l} value={l}>{tr(LEVEL_LABEL[l])}</option>)}</Select></label>
        <label className={lbl}>{tr("Phí góp / người (đ)")}<input type="number" min={0} step={10000} className={sel} value={v.fee} onChange={(e) => set({ fee: Math.max(0, +e.target.value) })} /></label>
      </div>
      <label className={cn(lbl, "block")}>{tr("Ghi chú")}<textarea className={area} rows={3} maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder={tr("VD: Cần thủ môn phản xạ tốt, đá vui vẻ…")} /></label>
      <Button size="lg" className="w-full" loading={loading} onClick={submit}>{tr("Đăng tin tuyển")}</Button>
    </Card>
  );
}

export function TeamForm({ team }: { team?: Team }) {
  const tr = useT();
  const router = useRouter();
  const [v, setV] = useState({
    name: team?.name ?? "", logoUrl: team?.logoUrl ?? null as string | null, province: team?.province ?? "HN", ward: team?.ward ?? "",
    level: team?.level ?? "AVERAGE", description: team?.description ?? "", homeDays: team?.homeDays ?? "",
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p });

  async function onLogo(f?: File) {
    if (!f) return;
    setUploading(true);
    try { set({ logoUrl: await uploadImage(f, "teams") }); } catch (e) { toast.error((e as Error).message); }
    setUploading(false);
  }
  async function submit() {
    const parsed = TeamInput.safeParse({ ...v, ward: v.ward || null });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    try {
      const r = await api<Team>(team ? `/team/teams/${team.id}` : "/team/teams", { method: team ? "PUT" : "POST", body: parsed.data });
      toast.success(team ? tr("Đã lưu thông tin đội") : tr("Đã tạo đội! Gửi link mời cho anh em nhé."));
      router.push(`/doi-bong/${r.id}`);
      router.refresh();
    } catch (e) { toast.error((e as Error).message); setLoading(false); }
  }

  return (
    <Card className="space-y-5 p-5 sm:p-7">
      <div className="flex items-center gap-4">
        <TeamLogo name={v.name || tr("Đội mới")} src={v.logoUrl} className="size-20" />
        <div className="space-y-1">
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onLogo(e.target.files?.[0])} />
          <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => file.current?.click()}><Camera className="size-4" /> {v.logoUrl ? tr("Đổi logo") : tr("Tải logo đội")}</Button>
          {v.logoUrl && <button className="block text-xs text-ink-500 hover:text-red-600" onClick={() => set({ logoUrl: null })}>{tr("Dùng huy hiệu mặc định")}</button>}
          <p className="text-xs text-ink-500">{tr("Không có logo? Hệ thống tự tạo huy hiệu theo tên đội.")}</p>
        </div>
      </div>
      <Input label={tr("Tên đội")} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder={tr("VD: FC Anh Em Cầu Giấy")} maxLength={50} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lbl}>{tr("Tỉnh / thành")}<Select className={sel} value={v.province} onChange={(e) => set({ province: e.target.value })}>{PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></label>
        <Input label={tr("Khu vực hay đá")} value={v.ward} onChange={(e) => set({ ward: e.target.value })} placeholder={tr("VD: Cầu Giấy")} />
        <label className={lbl}>{tr("Trình độ")}<Select className={sel} value={v.level} onChange={(e) => set({ level: e.target.value as typeof v.level })}>{LEVELS.map((l) => <option key={l} value={l}>{tr(LEVEL_LABEL[l])}</option>)}</Select></label>
        <Input label={tr("Lịch đá quen")} value={v.homeDays} onChange={(e) => set({ homeDays: e.target.value })} placeholder={tr("VD: Tối thứ 3, thứ 6")} />
      </div>
      <label className={cn(lbl, "block")}>{tr("Giới thiệu")}<textarea className={area} rows={4} maxLength={500} value={v.description} onChange={(e) => set({ description: e.target.value })} placeholder={tr("Đội thành lập năm…, tinh thần đá vui vẻ, fair-play…")} /></label>
      <Button size="lg" className="w-full" loading={loading} onClick={submit}>{team ? tr("Lưu thay đổi") : tr("Tạo đội")}</Button>
    </Card>
  );
}
