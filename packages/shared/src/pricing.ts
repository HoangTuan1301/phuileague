import { PEAK_END, PEAK_START } from "./constants";

export interface PriceTable {
  pricePerHour: number;
  peakPricePerHour: number;
  weekendSurcharge: number; // phần trăm, ví dụ 10 = +10%
}

export function isPeakHour(hour: number) {
  return hour >= PEAK_START && hour < PEAK_END;
}

/** date dạng YYYY-MM-DD */
export function isWeekend(date: string) {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
}

/** Giá của một khung giờ. Làm tròn tới 1.000đ. */
export function priceForSlot(table: PriceTable, date: string, hour: number) {
  let price = isPeakHour(hour) ? table.peakPricePerHour : table.pricePerHour;
  if (isWeekend(date)) price = price * (1 + table.weekendSurcharge / 100);
  return Math.round(price / 1000) * 1000;
}

/** Giá của một ô 30 phút = nửa giá giờ tương ứng (giờ vàng tính theo giờ chứa ô đó). */
export function priceForHalfHour(table: PriceTable, date: string, slot: number) {
  return Math.round(priceForSlot(table, date, Math.floor(slot / 2)) / 2 / 1000) * 1000;
}

export function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN").format(amount) + "đ";
}
