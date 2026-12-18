import { z } from "zod";
import { ROLES } from "./constants";

/**
 * PHÂN QUYỀN QUẢN TRỊ (RBAC)
 * Tài khoản ADMIN có thêm một "vai trò quản trị" (adminRole). Mỗi vai trò là một tập quyền (permission).
 * Auth Service lưu ma trận quyền và ký danh sách quyền vào JWT; các service khác chỉ cần kiểm tra quyền trong token.
 */
export const PERMISSIONS = [
  "users.view", "users.lock", "users.role", "users.session",
  "venues.approve", "venues.suspend", "content.moderate",
  "bookings.view", "bookings.cancel", "finance.view", "finance.refund",
  "notify.broadcast", "roles.manage", "audit.view", "settings.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_GROUPS: { label: string; items: { key: Permission; label: string; soon?: boolean }[] }[] = [
  { label: "Người dùng", items: [
    { key: "users.view", label: "Xem danh sách & chi tiết người dùng" },
    { key: "users.lock", label: "Khóa / mở khóa tài khoản" },
    { key: "users.role", label: "Đổi vai trò (khách ↔ chủ sân)" },
    { key: "users.session", label: "Đăng xuất mọi thiết bị, gửi link đặt lại mật khẩu" },
  ] },
  { label: "Cụm sân & nội dung", items: [
    { key: "venues.approve", label: "Duyệt cụm sân mới" },
    { key: "venues.suspend", label: "Tạm khóa cụm sân vi phạm" },
    { key: "content.moderate", label: "Ẩn đánh giá, kèo, tin tuyển người bị báo cáo" },
  ] },
  { label: "Đặt sân & tiền", items: [
    { key: "bookings.view", label: "Xem mọi đơn đặt sân" },
    { key: "bookings.cancel", label: "Hủy đơn giúp khách" },
    { key: "finance.view", label: "Xem doanh thu toàn nền tảng" },
    { key: "finance.refund", label: "Hoàn tiền, đối soát với chủ sân", soon: true },
  ] },
  { label: "Hệ thống", items: [
    { key: "notify.broadcast", label: "Gửi thông báo hàng loạt" },
    { key: "roles.manage", label: "Phân quyền, tạo vai trò, mời quản trị viên" },
    { key: "audit.view", label: "Xem nhật ký hoạt động" },
    { key: "settings.manage", label: "Cài đặt hệ thống (phí nền tảng, giờ vàng…)", soon: true },
  ] },
];

/** Vai trò quản trị mặc định. SUPER là vai trò hệ thống: luôn có toàn quyền, không sửa được. */
export const SUPER_ROLE = "SUPER";
export const DEFAULT_ADMIN_ROLES: { key: string; name: string; description: string; color: string; permissions: Permission[] }[] = [
  { key: SUPER_ROLE, name: "Quản trị viên cao nhất", description: "Toàn quyền, kể cả phân quyền cho người khác", color: "#6d4aff", permissions: [...PERMISSIONS] },
  { key: "MODERATOR", name: "Kiểm duyệt viên", description: "Duyệt cụm sân, xử lý báo cáo vi phạm", color: "#c46a00",
    permissions: ["users.view", "users.lock", "venues.approve", "venues.suspend", "content.moderate", "bookings.view", "notify.broadcast"] },
  { key: "SUPPORT", name: "Hỗ trợ khách hàng", description: "Xem người dùng, đơn đặt; hủy đơn giúp khách", color: "#0b5cad",
    permissions: ["users.view", "users.session", "bookings.view", "bookings.cancel"] },
  { key: "FINANCE", name: "Kế toán", description: "Doanh thu, đối soát, hoàn tiền", color: "#7a2e8a",
    permissions: ["users.view", "bookings.view", "finance.view", "finance.refund", "audit.view"] },
];

export const AdminRole = z.object({
  key: z.string(), name: z.string(), description: z.string(), color: z.string(),
  permissions: z.array(z.string()), system: z.boolean(), members: z.number(),
});
export type AdminRole = z.infer<typeof AdminRole>;

export const USER_STATUSES = ["ACTIVE", "LOCKED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const AdminUser = z.object({
  id: z.string(), fullName: z.string(), email: z.string(), phone: z.string(),
  role: z.enum(ROLES), adminRole: z.string().nullable(), avatarUrl: z.string().nullable(),
  province: z.string().nullable(), status: z.enum(USER_STATUSES),
  lockedUntil: z.string().nullable(), lockReason: z.string().nullable(),
  lastLoginAt: z.string().nullable(), createdAt: z.string(),
});
export type AdminUser = z.infer<typeof AdminUser>;

export const AdminUserDetail = AdminUser.extend({
  birthday: z.string().nullable(), bio: z.string().nullable(),
  position: z.string().nullable(), foot: z.string().nullable(), level: z.string().nullable(),
  playFrequency: z.string().nullable(), lookingForTeam: z.boolean(),
});
export type AdminUserDetail = z.infer<typeof AdminUserDetail>;

/** Mã hành động trong nhật ký. */
export const AUDIT_ACTIONS = [
  "USER_LOCK", "USER_UNLOCK", "USER_ROLE", "USER_LOGOUT_ALL", "USER_RESET_LINK",
  "ADMIN_INVITE", "ADMIN_ROLE", "ROLE_UPDATE", "ROLE_CREATE", "ROLE_DELETE",
  "VENUE_APPROVE", "VENUE_REJECT", "VENUE_SUSPEND", "LOGIN_FAILED", "LOGIN_BLOCKED",
  "CONTENT_HIDE", "CONTENT_RESTORE", "REPORT_DISMISS", "BROADCAST",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const AUDIT_LABELS: Record<AuditAction, string> = {
  USER_LOCK: "Khóa tài khoản", USER_UNLOCK: "Mở khóa", USER_ROLE: "Đổi vai trò", USER_LOGOUT_ALL: "Đăng xuất mọi thiết bị",
  USER_RESET_LINK: "Gửi link đặt lại mật khẩu", ADMIN_INVITE: "Cấp quyền quản trị", ADMIN_ROLE: "Đổi vai trò quản trị",
  ROLE_UPDATE: "Sửa phân quyền", ROLE_CREATE: "Tạo vai trò", ROLE_DELETE: "Xóa vai trò",
  VENUE_APPROVE: "Duyệt cụm sân", VENUE_REJECT: "Từ chối cụm sân", VENUE_SUSPEND: "Tạm khóa cụm sân",
  LOGIN_FAILED: "Đăng nhập thất bại", LOGIN_BLOCKED: "Chặn đăng nhập",
  CONTENT_HIDE: "Ẩn nội dung", CONTENT_RESTORE: "Hiện lại nội dung", REPORT_DISMISS: "Giữ lại nội dung", BROADCAST: "Gửi thông báo hàng loạt",
};

export const AuditLog = z.object({
  id: z.string(), actorId: z.string().nullable(), actorName: z.string(), action: z.string(),
  targetType: z.string(), targetId: z.string().nullable(), targetLabel: z.string(),
  reason: z.string().nullable(), ip: z.string().nullable(), createdAt: z.string(),
});
export type AuditLog = z.infer<typeof AuditLog>;

export const AuditInput = z.object({
  actorId: z.string().nullable(), actorName: z.string(), action: z.enum(AUDIT_ACTIONS),
  targetType: z.string(), targetId: z.string().nullable().default(null), targetLabel: z.string(),
  reason: z.string().max(500).nullable().default(null), ip: z.string().nullable().default(null),
});
export type AuditInput = z.infer<typeof AuditInput>;

/** Che bớt IP trong nhật ký hiển thị (113.161.42.7 → 113.161.x.x). */
export const maskIp = (ip: string | null) => (ip ? ip.split(",")[0].trim().replace(/^(\d+\.\d+)\.\d+\.\d+$/, "$1.x.x") : null);

/** Phí nền tảng PhuiLeague thu trên mỗi lượt đặt đã thanh toán (giả định của đồ án, dùng cho số liệu quản trị). */
export const PLATFORM_FEE_RATE = 0.05;

/* ---------- Báo cáo vi phạm ---------- */
export const REPORT_TARGETS = ["REVIEW", "POST", "RECRUIT", "TEAM"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
export const REPORT_TARGET_LABEL: Record<ReportTarget, string> = { REVIEW: "Đánh giá sân", POST: "Kèo", RECRUIT: "Tin tuyển người", TEAM: "Đội bóng" };
/** Service nào giữ loại nội dung nào. */
export const REPORT_SERVICE: Record<ReportTarget, "venue" | "match" | "team"> = { REVIEW: "venue", POST: "match", RECRUIT: "match", TEAM: "team" };

export const REPORT_REASONS = ["SPAM", "ABUSE", "SCAM", "FALSE_INFO", "OTHER"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  SPAM: "Spam / quảng cáo", ABUSE: "Ngôn từ xúc phạm", SCAM: "Lừa đảo", FALSE_INFO: "Thông tin sai sự thật", OTHER: "Lý do khác",
};

export const ReportInput = z.object({
  targetType: z.enum(REPORT_TARGETS), targetId: z.uuid(), reason: z.enum(REPORT_REASONS),
  note: z.string().max(500).default(""),
});
export type ReportInput = z.infer<typeof ReportInput>;

export const ReportGroup = z.object({
  key: z.string(), targetType: z.enum(REPORT_TARGETS), targetId: z.string(), label: z.string(), excerpt: z.string(),
  link: z.string().nullable(), ownerId: z.string().nullable(), ownerName: z.string(),
  status: z.enum(["OPEN", "HIDDEN", "DISMISSED"]), count: z.number(), reasons: z.record(z.string(), z.number()),
  reports: z.array(z.object({ reporterName: z.string(), reason: z.string(), note: z.string(), createdAt: z.string() })),
  lastAt: z.string(), resolvedByName: z.string().nullable(), resolution: z.string().nullable(), resolvedAt: z.string().nullable(),
});
export type ReportGroup = z.infer<typeof ReportGroup>;

/* ---------- Thông báo hàng loạt ---------- */
export const BROADCAST_AUDIENCES = ["ALL", "CUSTOMER", "OWNER", "ADMIN"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];
export const BROADCAST_AUDIENCE_LABEL: Record<BroadcastAudience, string> = {
  ALL: "Tất cả người dùng", CUSTOMER: "Khách hàng", OWNER: "Chủ sân", ADMIN: "Quản trị viên",
};
export const BroadcastInput = z.object({
  audience: z.enum(BROADCAST_AUDIENCES), province: z.string().nullable().default(null),
  title: z.string().trim().min(5, "Tiêu đề tối thiểu 5 ký tự").max(120), body: z.string().trim().min(10, "Nội dung tối thiểu 10 ký tự").max(500),
  link: z.string().trim().max(200).regex(/^(\/|https?:\/\/)/, "Link phải bắt đầu bằng / hoặc https://").nullable().default(null),
});
export type BroadcastInput = z.infer<typeof BroadcastInput>;
export const Broadcast = BroadcastInput.extend({
  id: z.string(), recipients: z.number(), sentById: z.string(), sentByName: z.string(), createdAt: z.string(),
});
export type Broadcast = z.infer<typeof Broadcast>;
