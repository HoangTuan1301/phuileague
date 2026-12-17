import { boolean, date, index, integer, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Auth Service sở hữu riêng schema "auth" — không service nào khác truy cập trực tiếp. */
export const auth = pgSchema("auth");

export const users = auth.table("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["CUSTOMER", "OWNER", "ADMIN"] }).notNull().default("CUSTOMER"),
  // Hồ sơ cá nhân
  avatarUrl: text("avatar_url"),
  birthday: date("birthday", { mode: "string" }),
  province: text("province"),
  bio: text("bio"),
  // Hồ sơ cầu thủ (dùng cho Cáp kèo / tuyển người)
  position: text("position", { enum: ["GK", "DF", "MF", "FW", "ANY"] }),
  foot: text("foot", { enum: ["RIGHT", "LEFT", "BOTH"] }),
  level: text("level", { enum: ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] }),
  lookingForTeam: boolean("looking_for_team").notNull().default(false),
  playFrequency: text("play_frequency", { enum: ["RARELY", "WEEKLY_1", "WEEKLY_2_3", "WEEKLY_4_PLUS"] }),
  // Quản trị: vai trò quản trị (chỉ với ADMIN), khóa tài khoản, phiên đăng nhập
  adminRole: text("admin_role"),
  status: text("status", { enum: ["ACTIVE", "LOCKED"] }).notNull().default("ACTIVE"),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lockReason: text("lock_reason"),
  tokenVersion: integer("token_version").notNull().default(0),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Ma trận phân quyền: mỗi vai trò quản trị là một tập quyền. */
export const adminRoles = auth.table("admin_roles", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("#6d4aff"),
  permissions: text("permissions").array().notNull().default([]),
  system: boolean("system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Nhật ký hoạt động quản trị — chỉ thêm, không sửa, không xóa. */
export const auditLogs = auth.table(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    targetLabel: text("target_label").notNull(),
    reason: text("reason"),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_action_idx").on(t.action)],
);

/** Link đặt lại mật khẩu (dùng một lần, hết hạn sau 24 giờ). */
export const passwordResets = auth.table("password_resets", {
  token: text("token").primaryKey(),
  userId: uuid("user_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
