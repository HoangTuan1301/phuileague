import { DEMO_PASSWORD, DEMO_PLAYERS, DEMO_USERS, SUPER_ROLE } from "@sanbong/shared";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { ensureDefaultRoles } from "../admin";
import { auditLogs, db, passwordResets, users } from "./index";

const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
const DAY = 86400_000;
/** Ngày (hôm nay - days) lúc `hour` giờ Việt Nam; không vượt quá hiện tại. */
const ago = (days: number, hour = 9) => {
  const d = new Date(Date.now() + 7 * 3600_000);
  d.setUTCHours(hour, 0, 0, 0);
  let t = d.getTime() - 7 * 3600_000 - days * DAY;
  if (t > Date.now()) t -= DAY;
  return new Date(t);
};
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Nhân sự quản trị mẫu — mỗi người một vai trò để thử phân quyền. */
const STAFF = [
  { id: uid(201), fullName: "Lê Minh", email: "kiemduyet@demo.vn", phone: "0901000201", adminRole: "MODERATOR" },
  { id: uid(202), fullName: "Nguyễn Thảo", email: "hotro@demo.vn", phone: "0901000202", adminRole: "SUPPORT" },
  { id: uid(203), fullName: "Trần Thu Hà", email: "ketoan@demo.vn", phone: "0901000203", adminRole: "FINANCE" },
];

await ensureDefaultRoles();

const base = [...DEMO_USERS, ...DEMO_PLAYERS];
/** Tỉnh của các chủ sân mẫu (để lọc khi gửi thông báo hàng loạt theo tỉnh). */
const OWNER_PROVINCE: Record<string, string> = {
  "chusan@demo.vn": "ha-noi", "chusan.hanoi@demo.vn": "ha-noi", "danhba@demo.vn": "ha-noi",
  "chusan.haiphong@demo.vn": "hai-phong", "chusan.dongbac@demo.vn": "quang-ninh", "chusan.taybac@demo.vn": "lao-cai",
};
for (const [i, u] of base.entries()) {
  // Ngày tham gia rải trong ~6 tuần để biểu đồ "người dùng mới theo tuần" có số liệu
  const createdAt = ago(u.role === "CUSTOMER" ? 2 + ((i * 5) % 40) : 60 + i, 8 + (i % 12));
  const values = {
    ...u, province: u.province ?? OWNER_PROVINCE[u.email] ?? null, passwordHash, createdAt, lastLoginAt: ago(i % 9, 7 + (i % 14)),
    adminRole: u.role === "ADMIN" ? SUPER_ROLE : null, status: "ACTIVE" as const, lockedUntil: null, lockReason: null, tokenVersion: 0,
  };
  await db.insert(users).values(values).onConflictDoUpdate({ target: users.id, set: values });
}
for (const [i, s] of STAFF.entries()) {
  const values = { ...s, role: "ADMIN" as const, passwordHash, createdAt: ago(120 - i * 10), lastLoginAt: ago(i, 20 - i * 3), status: "ACTIVE" as const, lockedUntil: null, lockReason: null, tokenVersion: 0 };
  await db.insert(users).values(values).onConflictDoUpdate({ target: users.id, set: values });
}

// Hai tài khoản bị khóa để thử tab "Đang bị khóa"
const [p5, p12] = [DEMO_PLAYERS[4], DEMO_PLAYERS[11]];
// Khóa đến 23:59 (giờ Việt Nam) của 5 ngày sau
const endOfDay = new Date(Date.now() + 7 * 3600_000 + 5 * DAY);
endOfDay.setUTCHours(23, 59, 0, 0);
const lock5 = { reason: "Đặt sân rồi bỏ không đến 3 lần trong tháng 12", until: new Date(endOfDay.getTime() - 7 * 3600_000) };
const lock12 = { reason: "Đăng tin tuyển người lừa đảo, thu tiền cọc rồi chặn liên lạc" };
await db.update(users).set({ status: "LOCKED", lockedUntil: lock5.until, lockReason: lock5.reason }).where(eq(users.id, p5.id));
await db.update(users).set({ status: "LOCKED", lockedUntil: null, lockReason: lock12.reason }).where(eq(users.id, p12.id));

// Nhật ký mẫu
await db.delete(auditLogs);
await db.delete(passwordResets);
const admin = DEMO_USERS[2];
const [mod, sup, fin] = STAFF;
const at = (days: number, hour: number, min = 0) => new Date(ago(days, hour).getTime() + min * 60_000);
await db.insert(auditLogs).values([
  { actorId: admin.id, actorName: admin.fullName, action: "ROLE_UPDATE", targetType: "role", targetId: "MODERATOR", targetLabel: "Vai trò Kiểm duyệt viên", reason: "Bật: Gửi thông báo hàng loạt", ip: "113.161.42.7", createdAt: at(0, 0, 4) },
  { actorId: sup.id, actorName: sup.fullName, action: "USER_LOCK", targetType: "user", targetId: p5.id, targetLabel: `${p5.fullName} (7 ngày)`, reason: lock5.reason, ip: "14.232.18.90", createdAt: at(2, 21, 30) },
  { actorId: admin.id, actorName: admin.fullName, action: "VENUE_APPROVE", targetType: "venue", targetId: null, targetLabel: "Sân bóng Bộ Công An", reason: "Đủ giấy phép kinh doanh, ảnh thật", ip: "113.161.42.7", createdAt: at(1, 20, 12) },
  { actorId: mod.id, actorName: mod.fullName, action: "USER_LOCK", targetType: "user", targetId: p12.id, targetLabel: `${p12.fullName} (vĩnh viễn)`, reason: lock12.reason, ip: "27.72.101.3", createdAt: at(1, 18, 47) },
  { actorId: sup.id, actorName: sup.fullName, action: "USER_RESET_LINK", targetType: "user", targetId: DEMO_PLAYERS[2].id, targetLabel: DEMO_PLAYERS[2].email, reason: null, ip: "14.232.18.90", createdAt: at(1, 16, 5) },
  { actorId: admin.id, actorName: admin.fullName, action: "ADMIN_INVITE", targetType: "user", targetId: fin.id, targetLabel: `${fin.fullName} → Kế toán`, reason: null, ip: "113.161.42.7", createdAt: at(3, 10, 20) },
  { actorId: null, actorName: "Không rõ", action: "LOGIN_FAILED", targetType: "user", targetId: admin.id, targetLabel: admin.email, reason: "Sai mật khẩu 5 lần · tạm chặn 15 phút", ip: "103.21.150.44", createdAt: at(3, 22, 41) },
  { actorId: sup.id, actorName: sup.fullName, action: "USER_UNLOCK", targetType: "user", targetId: DEMO_PLAYERS[6].id, targetLabel: DEMO_PLAYERS[6].fullName, reason: "Khách đã giải thích, mở khóa sớm", ip: "14.232.18.90", createdAt: at(4, 9, 15) },
  { actorId: admin.id, actorName: admin.fullName, action: "USER_ROLE", targetType: "user", targetId: DEMO_USERS[7].id, targetLabel: `${DEMO_USERS[7].fullName}: Chủ sân → Khách hàng`, reason: "Cụm sân bị từ chối, trả về tài khoản khách", ip: "113.161.42.7", createdAt: at(5, 14, 2) },
]);

console.log(`✅ auth: đã tạo ${base.length + STAFF.length} tài khoản demo (mật khẩu: ${DEMO_PASSWORD}), 4 vai trò quản trị, nhật ký mẫu`);
process.exit(0);
