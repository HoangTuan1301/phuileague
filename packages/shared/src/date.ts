/** Mọi ngày giờ nghiệp vụ tính theo giờ Việt Nam (UTC+7). */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Ngày hiện tại ở Việt Nam, dạng YYYY-MM-DD. */
export function todayVN(now = new Date()) {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Thời điểm bắt đầu của khung giờ (theo giờ VN) dưới dạng Date tuyệt đối. */
export function slotStart(date: string, hour: number) {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + hour * 3600_000 - VN_OFFSET_MS);
}

/** Thời điểm bắt đầu của ô 30 phút số `slot` (0 = 0:00, 37 = 18:30). */
export function slotStartAt(date: string, slot: number) {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + slot * 30 * 60_000 - VN_OFFSET_MS);
}

/** Ô 37 → "18:30"; ô 48 → "24:00". */
export function slotTime(slot: number) {
  return `${Math.floor(slot / 2)}:${slot % 2 ? "30" : "00"}`;
}

/** Danh sách ô liên tiếp → "18:30 – 20:00". */
export function slotRange(slots: number[]) {
  if (!slots.length) return "";
  return `${slotTime(Math.min(...slots))} – ${slotTime(Math.max(...slots) + 1)}`;
}

/** Số phút → "1 giờ 30 phút" / "30 phút" / "2 giờ". */
export function durationLabel(slotCount: number) {
  const h = Math.floor(slotCount / 2), m = slotCount % 2 ? 30 : 0;
  return [h ? `${h} giờ` : "", m ? `${m} phút` : ""].filter(Boolean).join(" ");
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export function weekdayLabel(date: string) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

export function formatDateVN(date: string) {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}
