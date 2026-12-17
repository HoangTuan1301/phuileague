"use client";

import {
  AMENITIES, FIELD_TYPE_LABEL, FIELD_TYPES, type FieldType, MIN_VENUE_IMAGES, PitchInput, PROVINCES, provinceByCode, VenueInput,
} from "@sanbong/shared";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { ImageUploader } from "./image-uploader";
import { LocationPicker } from "./location-picker";
import { Input } from "./ui/input";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

type PitchRow = { name: string; type: FieldType; price: string; peak: string; weekend: string };
const newPitch = (i: number): PitchRow => ({ name: `Sân ${i}`, type: "SAN_7", price: "450", peak: "600", weekend: "10" });

export function VenueForm({ defaultPhone }: { defaultPhone: string }) {
  const tr = useT();
  const router = useRouter();
  const [province, setProvince] = useState("ha-noi");
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [amenities, setAmenities] = useState<string[]>(["Đèn LED", "Bãi đỗ xe máy", "Nước uống"]);
  const [rows, setRows] = useState<PitchRow[]>([newPitch(1), newPitch(2)]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const p = provinceByCode(province)!;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const venue = VenueInput.safeParse({
      name: f.name, province, ward: f.ward, address: f.address, phone: f.phone, description: f.description,
      openHour: +f.openHour, closeHour: +f.closeHour, amenities, lat: pos?.[0] ?? NaN, lng: pos?.[1] ?? NaN, images,
    });
    const errs: Record<string, string> = {};
    if (!venue.success) for (const i of venue.error.issues) errs[String(i.path[0])] ??= i.message;
    if (!pos) errs.lat = tr("Dán link Google Maps hoặc bấm “Tôi đang ở sân” để lấy vị trí cụm sân");
    if (images.length < MIN_VENUE_IMAGES) errs.images = tr("Cần ít nhất {0} ảnh cụm sân (hiện có {1})", MIN_VENUE_IMAGES, images.length);
    const pitches = rows.map((r) => PitchInput.safeParse({
      name: r.name, type: r.type, pricePerHour: +r.price * 1000, peakPricePerHour: +r.peak * 1000, weekendSurcharge: +r.weekend || 0,
    }));
    pitches.forEach((r, i) => { if (!r.success) errs[`pitch${i}`] = r.error.issues[0].message; });
    setErrors(errs);
    if (Object.keys(errs).length || !venue.success) {
      toast.error(tr("Vui lòng kiểm tra lại các trường được đánh dấu"));
      return;
    }
    setLoading(true);
    try {
      await api("/venue/owner/venues", { method: "POST", body: { venue: venue.data, pitches: pitches.map((r) => r.data) } });
      toast.success(tr("Đã gửi đăng ký! Admin sẽ xác minh cụm sân của bạn."));
      router.push("/chu-san");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
      setLoading(false);
    }
  }

  const label = "text-sm font-medium text-ink-700";
  const sel = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";

  return (
    <form onSubmit={submit} className="mt-8 space-y-6">
      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold">{tr("1. Thông tin chung")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="name" label={tr("Tên cụm sân")} placeholder={tr("VD: Sân bóng Ngôi Sao")} error={errors.name} />
          <Input name="phone" label={tr("Số điện thoại liên hệ")} placeholder="0901234567" defaultValue={defaultPhone} error={errors.phone} />
        </div>
        <div className="space-y-1.5">
          <label className={label} htmlFor="description">{tr("Giới thiệu")}</label>
          <textarea id="description" name="description" rows={3} placeholder={tr("Mặt cỏ, đèn chiếu sáng, chỗ để xe, dịch vụ đi kèm…")}
            className="w-full rounded-xl border border-ink-200 p-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:w-1/2">
          <div className="space-y-1.5">
            <label className={label}>{tr("Giờ mở cửa")}</label>
            <Select name="openHour" defaultValue="6" className={sel}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{i}:00</option>)}</Select>
          </div>
          <div className="space-y-1.5">
            <label className={label}>{tr("Giờ đóng cửa")}</label>
            <Select name="closeHour" defaultValue="23" className={sel}>{Array.from({ length: 8 }, (_, i) => i + 17).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select>
            {errors.closeHour && <p className="text-xs font-medium text-red-600">{errors.closeHour}</p>}
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold">{tr("2. Vị trí")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className={label}>{tr("Tỉnh/Thành phố")}</label>
            <Select value={province} onChange={(e) => setProvince(e.target.value)} className={sel}>
              {PROVINCES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </Select>
          </div>
          <div>
            <Input name="ward" label={tr("Phường/Xã")} placeholder={tr("VD: Cầu Giấy")} list="wards" error={errors.ward} />
            <datalist id="wards">{p.wards.map((w) => <option key={w.name} value={w.name} />)}</datalist>
          </div>
          <Input name="address" label={tr("Số nhà, tên đường")} placeholder={tr("VD: Số 18 Trần Phú")} error={errors.address} />
        </div>
        <LocationPicker value={pos} onChange={setPos} error={errors.lat} />
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold">{tr("3. Ảnh cụm sân")}</h2>
        <p className="text-sm text-ink-500">{tr("Ảnh thật, rõ nét của mặt sân, khu vực xung quanh, phòng thay đồ… giúp người chơi tin tưởng và đặt sân nhiều hơn.")}</p>
        <ImageUploader images={images} onChange={setImages} error={errors.images} />
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold">{tr("4. Tiện ích")}</h2>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => {
            const on = amenities.includes(a);
            return (
              <button type="button" key={a} onClick={() => setAmenities((cur) => (on ? cur.filter((x) => x !== a) : [...cur, a]))}
                className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition", on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-ink-200 text-ink-600 hover:border-ink-400")}>
                {on ? "✓ " : ""}{tr(a)}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{tr("5. Các sân con & bảng giá")}</h2>
          <Button type="button" variant="outline" size="sm" onClick={() => setRows((r) => [...r, newPitch(r.length + 1)])} disabled={rows.length >= 20}>
            <Plus className="size-4" /> {tr("Thêm sân")}
          </Button>
        </div>
        <p className="text-sm text-ink-500">{tr("Giá tính theo")} <b>{tr("nghìn đồng/giờ")}</b>{tr(". Giờ vàng: 17:00 – 21:00.")}</p>
        <div className="space-y-3">
          {rows.map((r, i) => {
            const set = (patch: Partial<PitchRow>) => setRows((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={i}>
                <div className="grid grid-cols-2 items-end gap-2 rounded-xl bg-ink-50 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_0.8fr_auto]">
                  <Input label={tr("Tên sân")} value={r.name} onChange={(e) => set({ name: e.target.value })} />
                  <div className="space-y-1.5">
                    <label className={label}>{tr("Loại")}</label>
                    <Select value={r.type} onChange={(e) => set({ type: e.target.value as FieldType })} className={sel}>
                      {FIELD_TYPES.map((t) => <option key={t} value={t}>{tr(FIELD_TYPE_LABEL[t])}</option>)}
                    </Select>
                  </div>
                  <Input label={tr("Giờ thường (k)")} type="number" min={50} step={10} value={r.price} onChange={(e) => set({ price: e.target.value })} />
                  <Input label={tr("Giờ vàng (k)")} type="number" min={50} step={10} value={r.peak} onChange={(e) => set({ peak: e.target.value })} />
                  <Input label={tr("Cuối tuần +%")} type="number" min={0} max={100} value={r.weekend} onChange={(e) => set({ weekend: e.target.value })} />
                  <Button type="button" variant="ghost" size="sm" className="h-11 text-red-600 hover:bg-red-50" disabled={rows.length === 1}
                    onClick={() => setRows((all) => all.filter((_, j) => j !== i))} aria-label={tr("Xóa sân")}><Trash2 className="size-4" /></Button>
                </div>
                {errors[`pitch${i}`] && <p className="mt-1 text-xs font-medium text-red-600">{r.name}: {errors[`pitch${i}`]}</p>}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>{tr("Hủy")}</Button>
        <Button type="submit" size="lg" loading={loading}>{tr("Gửi đăng ký")}</Button>
      </div>
    </form>
  );
}
