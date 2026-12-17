import { addDays, type Venue } from "@sanbong/shared";

/** Dữ liệu thống kê do Booking Service trả về (GET /stats). */
export type Totals = { totalRevenue: number; totalBookings: number; cancelRate: number; bookedSlots: number };
export type ConsoleStats = Totals & {
  from: string; to: string; days: number;
  prev: Totals & { from: string; to: string };
  revenueByDay: { date: string; revenue: number; bookings: number; prevRevenue: number }[];
  bookingsByHour: { hour: number; count: number }[];
  venues: { venueId: string; venueName: string; revenue: number; bookings: number; slots: number }[];
  heat: { dow: number; hour: number; slots: number }[];
  today: {
    date: string; bookings: number; revenue: number; held: number; slots: number;
    next: { code: string; date: string; slots: number[]; pitchName: string; venueName: string; userName: string; status: string; totalAmount: number } | null;
  };
};

export const PERIODS = [
  { value: "7d", label: "7 ngày" },
  { value: "30d", label: "30 ngày" },
  { value: "month", label: "Tháng này" },
  { value: "year", label: "Năm nay" },
] as const;
export type Period = (typeof PERIODS)[number]["value"];
export const asPeriod = (p?: string): Period => (PERIODS.some((x) => x.value === p) ? (p as Period) : "30d");

/** 1.440.390.000 → "1,44 tỷ" / "1.44B"; 48.515.000 → "48,5tr" / "48.5M"; 820.000 → "820k". */
export function money(n: number, lang: string) {
  const en = lang === "en";
  const fmt = (x: number, d: number) => (en ? x.toFixed(d) : x.toFixed(d).replace(".", ","));
  if (Math.abs(n) >= 1e9) return `${fmt(n / 1e9, 2)}${en ? "B" : " tỷ"}`;
  if (Math.abs(n) >= 1e6) return `${fmt(n / 1e6, 1)}${en ? "M" : "tr"}`;
  return `${Math.round(n / 1000)}k`;
}

/** % thay đổi so với kỳ trước (null nếu kỳ trước không có số liệu). */
export const change = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

/** Số ô 30 phút có thể bán mỗi ngày của các cụm sân (sân con đang hoạt động × giờ mở cửa). */
export const slotsPerDay = (venues: Venue[]) =>
  venues.reduce((s, v) => s + v.pitches.filter((p) => p.isActive).length * (v.closeHour - v.openHour) * 2, 0);

/** Đếm số lần xuất hiện của từng thứ (1 = T2 … 7 = CN) trong khoảng ngày. */
export function weekdayCounts(from: string, to: string) {
  const c = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let d = from; d <= to; d = addDays(d, 1)) c[((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1]++;
  return c;
}

export function greeting(lang: string) {
  const h = (new Date().getUTCHours() + 7) % 24;
  if (lang === "en") return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return h < 11 ? "Chào buổi sáng" : h < 13 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}
