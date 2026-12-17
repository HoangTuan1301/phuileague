"use client";

import { FIELD_TYPE_LABEL, FIELD_TYPES, type FieldType, MIN_VENUE_IMAGES, type Pitch, PROVINCES, provinceByCode, type Venue } from "@sanbong/shared";
import { AlertTriangle, MapPin, PauseCircle, PlayCircle, Plus, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { refreshVenueCache } from "@/app/actions/refresh-venue";
import { cn } from "@/lib/utils";
import { ImageUploader } from "./image-uploader";
import { LocationPicker } from "./location-picker";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

type Row = Pitch & { dirty?: boolean };

export function PitchManager({ venue }: { venue: Venue }) {
  const tr = useT();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(venue.pitches);
  const [hours, setHours] = useState({ openHour: venue.openHour, closeHour: venue.closeHour, phone: venue.phone });
  const [busy, setBusy] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>(venue.images ?? []);
  const imagesDirty = images.join() !== (venue.images ?? []).join();
  const [loc, setLoc] = useState({ province: venue.province, ward: venue.ward, address: venue.address, pos: [venue.lat, venue.lng] as [number, number] | null });
  const locDirty = loc.province !== venue.province || loc.ward !== venue.ward || loc.address !== venue.address || loc.pos?.[0] !== venue.lat || loc.pos?.[1] !== venue.lng;
  const wards = provinceByCode(loc.province)?.wards ?? [];
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [typedName, setTypedName] = useState("");
  const paused = venue.status === "PAUSED";

  async function saveLocation() {
    if (!loc.pos) return toast.error(tr("Hãy chọn vị trí trên bản đồ"));
    if (loc.address.trim().length < 5) return toast.error(tr("Nhập địa chỉ chi tiết"));
    setBusy("loc");
    try {
      await api(`/venue/owner/venues/${venue.id}`, { method: "PUT", body: { province: loc.province, ward: loc.ward, address: loc.address.trim(), lat: loc.pos[0], lng: loc.pos[1] } });
      toast.success(tr("Đã cập nhật vị trí cụm sân"));
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  /** Lỗi "còn lượt đặt sắp tới" → hỏi chủ sân có muốn xóa luôn và hủy các lượt đó không. */
  const [blocked, setBlocked] = useState<{ target: string; message: string } | null>(null);

  async function removePitch(r: Row, force = false) {
    setBusy(`del-${r.id}`);
    try {
      const res = await api<{ cancelled: number }>(`/venue/owner/pitches/${r.id}${force ? "?force=1" : ""}`, { method: "DELETE" });
      setRows((all) => all.filter((x) => x.id !== r.id));
      toast.success(res.cancelled ? tr("Đã xóa {0} và hủy {1} lượt đặt (khách đã được báo)", r.name, res.cancelled) : tr("Đã xóa {0}", r.name));
      setBlocked(null);
      setConfirmDel(null);
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === "HAS_UPCOMING_BOOKINGS") setBlocked({ target: r.id, message: e.message });
      else { toast.error((e as Error).message, { duration: 8000 }); setConfirmDel(null); }
    }
    setBusy(null);
  }

  async function togglePause() {
    setBusy("pause");
    try {
      await api(`/venue/owner/venues/${venue.id}/pause`, { method: "POST", body: { paused: !paused } });
      toast.success(paused ? tr("Cụm sân đã mở lại nhận đặt") : tr("Đã tạm ngừng nhận đặt cho cả cụm sân"));
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  async function removeVenue(force = false) {
    setBusy("del-venue");
    try {
      const res = await api<{ cancelled: number }>(`/venue/owner/venues/${venue.id}${force ? "?force=1" : ""}`, { method: "DELETE" });
      toast.success(res.cancelled ? tr("Đã xóa cụm sân {0} và hủy {1} lượt đặt (khách đã được báo)", venue.name, res.cancelled) : tr("Đã xóa cụm sân {0}", venue.name));
      router.push("/quan-ly");
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === "HAS_UPCOMING_BOOKINGS") setBlocked({ target: "venue", message: e.message });
      else toast.error((e as Error).message, { duration: 10000 });
      setBusy(null);
    }
  }

  const ForceBox = ({ onForce, onCancel, loading }: { onForce: () => void; onCancel: () => void; loading: boolean }) => (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
      <p>{blocked?.message}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="danger" loading={loading} onClick={onForce}><Trash2 className="size-4" /> {tr("Vẫn xóa và hủy các lượt đặt này")}</Button>
        <Button size="sm" variant="outline" onClick={onCancel}>{tr("Không xóa nữa")}</Button>
      </div>
    </div>
  );

  async function saveImages() {
    if (images.length < MIN_VENUE_IMAGES) return toast.error(tr("Cần ít nhất {0} ảnh", MIN_VENUE_IMAGES));
    setBusy("images");
    try {
      await api(`/venue/owner/venues/${venue.id}`, { method: "PUT", body: { images } });
      toast.success(tr("Đã cập nhật ảnh cụm sân"));
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  const set = (id: string, patch: Partial<Pitch>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch, dirty: true } : r)));

  async function save(r: Row) {
    setBusy(r.id);
    try {
      const body = { name: r.name, type: r.type, pricePerHour: r.pricePerHour, peakPricePerHour: r.peakPricePerHour, weekendSurcharge: r.weekendSurcharge, isActive: r.isActive };
      const updated = await api<Pitch>(`/venue/owner/pitches/${r.id}`, { method: "PUT", body });
      setRows((all) => all.map((x) => (x.id === r.id ? updated : x)));
      toast.success(tr("Đã lưu {0}", r.name));
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  async function add() {
    setBusy("new");
    try {
      const p = await api<Pitch>(`/venue/owner/venues/${venue.id}/pitches`, {
        method: "POST", body: { name: `Sân ${rows.length + 1}`, type: "SAN_7", pricePerHour: 450000, peakPricePerHour: 600000, weekendSurcharge: 10 },
      });
      setRows((all) => [...all, p]);
      toast.success(tr("Đã thêm sân mới — hãy chỉnh giá rồi bấm Lưu"));
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  async function saveVenue() {
    setBusy("venue");
    try {
      await api(`/venue/owner/venues/${venue.id}`, { method: "PUT", body: hours });
      toast.success(tr("Đã cập nhật thông tin cụm sân"));
      await refreshVenueCache(venue.id); router.refresh();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  const num = "h-10 w-full rounded-lg border border-ink-200 px-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
  return (
    <div className="mt-8 space-y-6">
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{tr("Ảnh cụm sân")}</h2>
            <p className="text-sm text-ink-500">{tr("Ảnh đầu tiên hiển thị ở kết quả tìm kiếm.")}</p>
          </div>
          <Button disabled={!imagesDirty} loading={busy === "images"} onClick={saveImages}><Save className="size-4" /> {tr("Lưu ảnh")}</Button>
        </div>
        <ImageUploader images={images} onChange={setImages} />
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-bold">{tr("Giờ mở cửa & liên hệ")}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1.5fr_auto] sm:items-end">
          <label className="space-y-1.5 text-sm font-medium">{tr("Mở cửa")}
            <Select className={num} value={hours.openHour} onChange={(e) => setHours({ ...hours, openHour: +e.target.value })}>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{i}:00</option>)}
            </Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">{tr("Đóng cửa")}
            <Select className={num} value={hours.closeHour} onChange={(e) => setHours({ ...hours, closeHour: +e.target.value })}>
              {Array.from({ length: 8 }, (_, i) => i + 17).map((h) => <option key={h} value={h}>{h}:00</option>)}
            </Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">{tr("Số điện thoại")}
            <input className={num} value={hours.phone} onChange={(e) => setHours({ ...hours, phone: e.target.value })} />
          </label>
          <Button loading={busy === "venue"} onClick={saveVenue}><Save className="size-4" /> {tr("Lưu")}</Button>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><MapPin className="size-5 text-brand-600" /> {tr("Vị trí & bản đồ")}</h2>
            <p className="text-sm text-ink-500">{tr("Sửa địa chỉ, rồi dán link Google Maps hoặc bấm “Tôi đang ở sân” để cập nhật điểm trên bản đồ.")}</p>
          </div>
          <Button disabled={!locDirty} loading={busy === "loc"} onClick={saveLocation}><Save className="size-4" /> {tr("Lưu vị trí")}</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium">{tr("Tỉnh/Thành phố")}
            <Select className={num} value={loc.province} onChange={(e) => setLoc({ ...loc, province: e.target.value, ward: provinceByCode(e.target.value)?.wards[0]?.name ?? "" })}>
              {PROVINCES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">{tr("Phường/Xã")}
            <Select className={num} value={loc.ward} onChange={(e) => setLoc({ ...loc, ward: e.target.value })}>
              {!wards.some((w) => w.name === loc.ward) && <option value={loc.ward}>{loc.ward}</option>}
              {wards.map((w) => <option key={w.name} value={w.name}>{w.name}</option>)}
            </Select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">{tr("Số nhà, tên đường")}
            <input className={num} value={loc.address} onChange={(e) => setLoc({ ...loc, address: e.target.value })} />
          </label>
        </div>
        <LocationPicker value={loc.pos} onChange={(pos) => setLoc({ ...loc, pos })} />
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-6 pb-4">
          <div>
            <h2 className="text-lg font-bold">{tr("Sân con & bảng giá")}</h2>
            <p className="text-sm text-ink-500">{tr("Giá theo đồng/giờ. Tắt \"Hoạt động\" để tạm ngưng nhận đặt (bảo trì).")}</p>
          </div>
          <Button variant="outline" size="sm" loading={busy === "new"} onClick={add}><Plus className="size-4" /> {tr("Thêm sân")}</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr><th className="px-6 py-3">{tr("Tên")}</th><th className="px-2 py-3">{tr("Loại")}</th><th className="px-2 py-3">{tr("Giờ thường")}</th><th className="px-2 py-3">{tr("Giờ vàng")}</th><th className="px-2 py-3">{tr("Cuối tuần %")}</th><th className="px-2 py-3">{tr("Hoạt động")}</th><th className="px-6 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((r) => (
                <Fragment key={r.id}>
                <tr className={cn(!r.isActive && "bg-ink-50/60 text-ink-400", blocked?.target === r.id && "bg-amber-50/40")}>
                  <td className="px-6 py-3"><input className={num} value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} /></td>
                  <td className="px-2 py-3">
                    <Select className={cn(num, "min-w-32")} value={r.type} onChange={(e) => set(r.id, { type: e.target.value as FieldType })}>
                      {FIELD_TYPES.map((t) => <option key={t} value={t}>{tr(FIELD_TYPE_LABEL[t])}</option>)}
                    </Select>
                  </td>
                  <td className="px-2 py-3"><input type="number" step={10000} className={num} value={r.pricePerHour} onChange={(e) => set(r.id, { pricePerHour: +e.target.value })} /></td>
                  <td className="px-2 py-3"><input type="number" step={10000} className={num} value={r.peakPricePerHour} onChange={(e) => set(r.id, { peakPricePerHour: +e.target.value })} /></td>
                  <td className="px-2 py-3"><input type="number" min={0} max={100} className={num} value={r.weekendSurcharge} onChange={(e) => set(r.id, { weekendSurcharge: +e.target.value })} /></td>
                  <td className="px-2 py-3">
                    <button onClick={() => set(r.id, { isActive: !r.isActive })} aria-label={tr("Bật/tắt")}
                      className={cn("relative h-6 w-11 rounded-full transition", r.isActive ? "bg-brand-500" : "bg-ink-300")}>
                      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition", r.isActive ? "left-[22px]" : "left-0.5")} />
                    </button>
                  </td>
                  <td className="px-6 py-3 text-right">
                    {blocked?.target === r.id ? (
                      <span className="text-xs font-semibold text-amber-700">{tr("Xem bên dưới")} ↓</span>
                    ) : confirmDel === r.id ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-red-600">{tr("Xóa sân này?")}</span>
                        <Button size="sm" variant="danger" loading={busy === `del-${r.id}`} onClick={() => removePitch(r)}>{tr("Xóa")}</Button>
                        <Button size="sm" variant="outline" onClick={() => setConfirmDel(null)}>{tr("Hủy")}</Button>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <Button size="sm" variant={r.dirty ? "primary" : "outline"} disabled={!r.dirty} loading={busy === r.id} onClick={() => save(r)}>{tr("Lưu")}</Button>
                        <button onClick={() => setConfirmDel(r.id)} title={tr("Xóa sân con")} aria-label={tr("Xóa sân con")}
                          className="grid size-9 place-items-center rounded-lg text-ink-400 transition hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="size-4" />
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
                {blocked?.target === r.id && (
                  <tr className="bg-amber-50/40">
                    <td colSpan={7} className="px-6 pb-4 pt-0">
                      <ForceBox loading={busy === `del-${r.id}`} onForce={() => removePitch(r, true)} onCancel={() => { setBlocked(null); setConfirmDel(null); }} />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="border-red-200 p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-red-700"><AlertTriangle className="size-5" /> {tr("Ngừng hoạt động / xóa cụm sân")}</h2>
        <div className="mt-4 divide-y divide-ink-100">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="max-w-xl">
              <p className="font-semibold">{paused ? tr("Cụm sân đang tạm ngừng nhận đặt") : tr("Tạm ngừng nhận đặt")}</p>
              <p className="text-sm text-ink-500">{tr("Khách vẫn xem được trang sân nhưng không đặt được. Các lượt đã đặt vẫn giữ nguyên. Mở lại bất cứ lúc nào.")}</p>
            </div>
            <Button variant={paused ? "primary" : "outline"} loading={busy === "pause"} onClick={togglePause}>
              {paused ? <><PlayCircle className="size-4" /> {tr("Mở lại nhận đặt")}</> : <><PauseCircle className="size-4" /> {tr("Tạm ngừng|btn")}</>}
            </Button>
          </div>
          <div className="space-y-3 pt-4">
            <div className="max-w-xl">
              <p className="font-semibold">{tr("Xóa hẳn cụm sân")}</p>
              <p className="text-sm text-ink-500">{tr("Xóa cụm sân, toàn bộ sân con và đánh giá. Không thể hoàn tác. Nếu còn lượt đặt sắp tới, bạn sẽ được hỏi có hủy các lượt đó không.")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input className={cn(num, "max-w-xs")} value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder={tr("Gõ “{0}” để xác nhận", venue.name)} />
              <Button variant="danger" disabled={typedName.trim() !== venue.name} loading={busy === "del-venue"} onClick={() => removeVenue()}>
                <Trash2 className="size-4" /> {tr("Xóa cụm sân")}
              </Button>
            </div>
            {blocked?.target === "venue" && (
              <div className="max-w-xl"><ForceBox loading={busy === "del-venue"} onForce={() => removeVenue(true)} onCancel={() => setBlocked(null)} /></div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
