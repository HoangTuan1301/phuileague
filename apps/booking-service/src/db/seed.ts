/**
 * Sinh lịch đặt sân: 30 ngày trước (để dashboard có số liệu) và 7 ngày tới (để lưới giờ có ô "đã đặt").
 * Chạy lại sẽ làm mới toàn bộ dữ liệu đặt sân.
 */
import { addDays, DEMO_DIRECTORY_ID, DEMO_OWNER_ID, DEMO_PLAYERS, DEMO_USERS, DEMO_VENUES, priceForHalfHour, todayVN } from "@sanbong/shared";
import { randomUUID } from "node:crypto";
import { bookings, bookingSlots, db } from "./index";

let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const customers = DEMO_PLAYERS; // lịch sử đặt sân chung do 12 cầu thủ mẫu tạo ra
const khach = DEMO_USERS[0];
const today = todayVN();

type B = typeof bookings.$inferInsert;
type S = typeof bookingSlots.$inferInsert;
const bRows: B[] = [];
const sRows: S[] = [];
let n = 0;

for (const v of DEMO_VENUES.filter((x) => x.status === "APPROVED")) {
  // Số lượt thử xếp mỗi sân con mỗi ngày: sân của chủ sân demo đông khách (tối gần kín, như thực tế), cuối tuần đông hơn
  const busy = v.ownerId === DEMO_OWNER_ID ? 9 : v.province === "ha-noi" ? 2.5 : 1.6;
  // Sân thuộc tài khoản danh bạ: chỉ sinh lịch 7 ngày tới; sân của các chủ sân demo có thêm lịch sử 60 ngày (để so sánh doanh thu 30 ngày này với 30 ngày trước)
  const fromDay = v.ownerId === DEMO_DIRECTORY_ID ? 0 : -60;
  for (const p of v.pitches) {
    for (let d = fromDay; d <= 7; d++) {
      const date = addDays(today, d);
      const taken = new Set<number>(); // các ô 30 phút đã có người đặt
      const weekend = [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
      const count = Math.floor(rand() * busy * (weekend ? 1.3 : 1)) + (d <= 0 && v.ownerId === DEMO_OWNER_ID ? 2 : 0);
      for (let i = 0; i < count; i++) {
        // Giờ tối đông khách hơn; bắt đầu ở giờ chẵn hoặc giờ rưỡi; đá 1 giờ, 1 giờ rưỡi hoặc 2 giờ
        const hour = rand() < 0.65 ? 17 + Math.floor(rand() * 5) : v.openHour + Math.floor(rand() * (17 - v.openHour));
        const start = hour * 2 + (rand() < 0.3 ? 1 : 0);
        const len = [2, 2, 2, 3, 4][Math.floor(rand() * 5)];
        const slots = Array.from({ length: len }, (_, k) => start + k).filter((s) => s < v.closeHour * 2);
        if (!slots.length || slots.some((s) => taken.has(s))) continue;
        slots.forEach((s) => taken.add(s));
        const id = randomUUID();
        const c = customers[n % customers.length];
        const status = d < 0 ? (rand() < 0.07 ? "CANCELLED" : "COMPLETED") : "CONFIRMED";
        bRows.push({
          id, code: `SB${(200000 + n).toString(36).toUpperCase()}`, userId: c.id, userName: c.fullName, userEmail: c.email,
          pitchId: p.id, pitchName: p.name, venueId: v.id, venueName: v.name, ownerId: v.ownerId, date, slots,
          totalAmount: slots.reduce((sum, s) => sum + priceForHalfHour(p, date, s), 0), status, createdAt: new Date(Date.now() + (d - 2) * 86400_000),
        });
        if (status !== "CANCELLED") slots.forEach((slot) => sRows.push({ bookingId: id, pitchId: p.id, date, slot }));
        n++;
      }
    }
  }
}

// Tài khoản khach@demo.vn: vài trận đã đá (để thử Đánh giá) + vài trận sắp tới — giống người dùng thật
const hn = DEMO_VENUES.filter((v) => v.province === "ha-noi" && v.status === "APPROVED");
// [ngày, cụm sân, ô bắt đầu, số ô] — VD ô 38 = 19:00, 3 ô = 1 giờ 30 phút
const mine: [number, number, number, number][] = [[-12, 0, 38, 2], [-8, 3, 40, 3], [-5, 6, 37, 2], [-2, 9, 38, 4], [2, 1, 39, 3], [5, 4, 40, 2]];
for (const [d, vi, start, len] of mine) {
  const v = hn[vi], p = v.pitches[0], date = addDays(today, d);
  const slots = Array.from({ length: len }, (_, k) => start + k);
  // nhường các ô cho lượt đặt của khach
  for (let k = sRows.length - 1; k >= 0; k--) if (sRows[k].pitchId === p.id && sRows[k].date === date && slots.includes(sRows[k].slot)) sRows.splice(k, 1);
  const id = randomUUID();
  bRows.push({
    id, code: `SBK${String(n).padStart(4, "0")}`, userId: khach.id, userName: khach.fullName, userEmail: khach.email,
    pitchId: p.id, pitchName: p.name, venueId: v.id, venueName: v.name, ownerId: v.ownerId, date, slots,
    totalAmount: slots.reduce((sum, s) => sum + priceForHalfHour(p, date, s), 0), status: d < 0 ? "COMPLETED" : "CONFIRMED", createdAt: new Date(Date.now() + (d - 3) * 86400_000),
  });
  slots.forEach((slot) => sRows.push({ bookingId: id, pitchId: p.id, date, slot }));
  n++;
}

await db.delete(bookings);
for (let i = 0; i < bRows.length; i += 1000) await db.insert(bookings).values(bRows.slice(i, i + 1000));
for (let i = 0; i < sRows.length; i += 2000) await db.insert(bookingSlots).values(sRows.slice(i, i + 2000));
console.log(`✅ booking: đã tạo ${bRows.length} lượt đặt demo`);
process.exit(0);
