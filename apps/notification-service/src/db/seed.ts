import { buildCommunity, DEMO_USERS, todayVN } from "@sanbong/shared";
import { eq } from "drizzle-orm";
import { db, inbox } from "./index";

const { inbox: items } = buildCommunity(todayVN());
await db.delete(inbox).where(eq(inbox.userId, DEMO_USERS[0].id));
await db.insert(inbox).values(items.map(({ minutesAgo, ...i }) => ({ ...i, createdAt: new Date(Date.now() - minutesAgo * 60_000) })));
console.log(`✅ notification: đã tạo ${items.length} thông báo mẫu cho khach@demo.vn`);
process.exit(0);
