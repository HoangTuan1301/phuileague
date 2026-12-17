import { PERMISSIONS, SUPER_ROLE, type AuditInput } from "@sanbong/shared";
import type { AuthUser } from "@sanbong/shared/server";
import { eq } from "drizzle-orm";
import { adminRoles, auditLogs, db, users } from "./db";

type UserRow = typeof users.$inferSelect;

/** Bị khóa và chưa hết hạn khóa (khóa có thời hạn tự hết khi qua lockedUntil). */
export const isLocked = (u: Pick<UserRow, "status" | "lockedUntil">) =>
  u.status === "LOCKED" && (!u.lockedUntil || u.lockedUntil.getTime() > Date.now());

export function lockMessage(u: Pick<UserRow, "lockedUntil" | "lockReason">) {
  const until = u.lockedUntil
    ? `đến ${u.lockedUntil.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}`
    : "vĩnh viễn";
  return `Tài khoản của bạn đã bị khóa ${until}.${u.lockReason ? ` Lý do: ${u.lockReason.replace(/[.!]?$/, ".")}` : ""} Liên hệ hỗ trợ nếu bạn cho rằng đây là nhầm lẫn.`;
}

/** Quyền của một vai trò quản trị (SUPER luôn có toàn quyền). */
export async function permsOf(adminRole: string | null) {
  if (!adminRole) return [];
  if (adminRole === SUPER_ROLE) return [...PERMISSIONS];
  const r = await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, adminRole) });
  return r?.permissions ?? [];
}

/** Dữ liệu ký vào JWT. */
export async function sessionUser(u: UserRow): Promise<AuthUser> {
  const admin = u.role === "ADMIN";
  return {
    id: u.id, email: u.email, fullName: u.fullName, role: u.role, avatarUrl: u.avatarUrl,
    adminRole: admin ? (u.adminRole ?? SUPER_ROLE) : null,
    perms: admin ? await permsOf(u.adminRole ?? SUPER_ROLE) : [],
    tv: u.tokenVersion,
  };
}

/** Ghi nhật ký (chỉ thêm — không có API sửa / xóa). */
export async function audit(e: AuditInput) {
  await db.insert(auditLogs).values({ ...e, ip: e.ip ? e.ip.split(",")[0].trim() : null });
}
