import { buildCommunity, DEMO_USERS, todayVN } from "@sanbong/shared";
import { eq } from "drizzle-orm";
import { broadcasts, db, inbox } from "./index";

const { inbox: items } = buildCommunity(todayVN());
await db.delete(inbox).where(eq(inbox.userId, DEMO_USERS[0].id));
await db.insert(inbox).values(items.map(({ minutesAgo, ...i }) => ({ ...i, createdAt: new Date(Date.now() - minutesAgo * 60_000) })));
// Lịch sử thông báo hàng loạt mẫu (chỉ ghi lịch sử, không gửi lại vào chuông)
await db.delete(broadcasts);
await db.insert(broadcasts).values([
  { audience: "OWNER", province: "ha-noi", title: "Cập nhật giá giờ vàng dịp Tết", body: "Từ 20/01, chủ sân có thể đặt giá riêng cho các ngày Tết trong mục Cụm sân của tôi → Giá.", link: "/quan-ly/cum-san",
    recipients: 2, sentById: DEMO_USERS[2].id, sentByName: DEMO_USERS[2].fullName, createdAt: new Date(Date.now() - 2 * 86400_000) },
  { audience: "ALL", province: null, title: "Bảo trì hệ thống 23h00 – 23h30", body: "PhuiLeague bảo trì định kỳ. Trong thời gian này bạn có thể chưa đặt sân hoặc thanh toán được. Xin lỗi vì sự bất tiện!", link: null,
    recipients: 24, sentById: DEMO_USERS[2].id, sentByName: DEMO_USERS[2].fullName, createdAt: new Date(Date.now() - 5 * 86400_000) },
]);
console.log(`✅ notification: đã tạo ${items.length} thông báo mẫu cho khach@demo.vn`);
process.exit(0);
