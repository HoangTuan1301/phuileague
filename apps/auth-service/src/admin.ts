import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AdminRole, AdminUser, AdminUserDetail, AUDIT_ACTIONS, AUDIT_LABELS, AuditInput, AuditLog, DEFAULT_ADMIN_ROLES, maskIp,
  PERMISSIONS, PROVINCE_CODES, SUPER_ROLE, type AuditAction,
} from "@sanbong/shared";
import {
  badRequest, bearer, callService, conflict, errors, forbidden, hasPerm, internal, json, notFound, requirePerm,
  type AppEnv, type AuthUser,
} from "@sanbong/shared/server";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import type { Context } from "hono";
import { audit, isLocked, permsOf } from "./access";
import { adminRoles, auditLogs, db, passwordResets, users } from "./db";

type App = OpenAPIHono<AppEnv>;
type UserRow = typeof users.$inferSelect;

const lockedSql = sql`(${users.status} = 'LOCKED' and (${users.lockedUntil} is null or ${users.lockedUntil} > now()))`;

const toAdminUser = (u: UserRow): AdminUser => {
  const locked = isLocked(u);
  return {
    id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role,
    adminRole: u.role === "ADMIN" ? (u.adminRole ?? SUPER_ROLE) : null, avatarUrl: u.avatarUrl, province: u.province,
    status: locked ? "LOCKED" : "ACTIVE", lockedUntil: locked ? (u.lockedUntil?.toISOString() ?? null) : null,
    lockReason: locked ? u.lockReason : null, lastLoginAt: u.lastLoginAt?.toISOString() ?? null, createdAt: u.createdAt.toISOString(),
  };
};
const toDetail = (u: UserRow): AdminUserDetail => ({
  ...toAdminUser(u), birthday: u.birthday, bio: u.bio, position: u.position, foot: u.foot, level: u.level,
  playFrequency: u.playFrequency, lookingForTeam: u.lookingForTeam,
});
const toLog = (r: typeof auditLogs.$inferSelect): AuditLog => ({
  id: r.id, actorId: r.actorId, actorName: r.actorName, action: r.action, targetType: r.targetType, targetId: r.targetId,
  targetLabel: r.targetLabel, reason: r.reason, ip: maskIp(r.ip), createdAt: r.createdAt.toISOString(),
});

const actorOf = (c: Context<AppEnv>) => {
  const u = c.get("user");
  return { actorId: u.id, actorName: u.fullName, ip: c.req.header("x-forwarded-for") ?? null };
};
const log = (c: Context<AppEnv>, action: AuditAction, target: { type: string; id?: string | null; label: string }, reason: string | null = null) =>
  audit({ ...actorOf(c), action, targetType: target.type, targetId: target.id ?? null, targetLabel: target.label, reason });

const notify = (userIds: string[], title: string, body: string, link: string | null = null) =>
  callService("notification", "/internal/inbox", { method: "POST", timeoutMs: 5000, body: { userIds, type: "ACCOUNT", title, body, link } })
    .catch((e) => console.warn("[auth] gửi thông báo thất bại:", e.message));

async function loadUser(id: string) {
  const u = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!u) throw notFound("Không tìm thấy người dùng");
  return u;
}
/** Chặn tự thao tác lên chính mình và thao tác lên quản trị viên khi không có quyền phân quyền. */
function guardTarget(actor: AuthUser, u: UserRow) {
  if (u.id === actor.id) throw badRequest("Bạn không thể thực hiện thao tác này với chính tài khoản của mình");
  if (u.role === "ADMIN" && !hasPerm(actor, "roles.manage")) throw forbidden("Chỉ người có quyền phân quyền mới thao tác được với quản trị viên");
}
const fmtDay = (d: Date) => d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

/* ------------------------------------------------------------------ */
const UserQuery = z.object({
  q: z.string().max(100).optional(),
  role: z.enum(["CUSTOMER", "OWNER", "ADMIN"]).optional(),
  status: z.enum(["LOCKED"]).optional(),
  province: z.enum(PROVINCE_CODES).optional(),
  joined: z.enum(["7d", "30d", "90d"]).optional(),
  sort: z.enum(["new", "old", "name", "login"]).default("new"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
function userWhere(q: z.infer<typeof UserQuery>) {
  const w: SQL[] = [];
  if (q.q) {
    const k = `%${q.q.trim()}%`;
    w.push(or(ilike(users.fullName, k), ilike(users.email, k), ilike(users.phone, k))!);
  }
  if (q.role) w.push(eq(users.role, q.role));
  if (q.status === "LOCKED") w.push(lockedSql);
  if (q.province) w.push(eq(users.province, q.province));
  if (q.joined) w.push(gte(users.createdAt, new Date(Date.now() - Number.parseInt(q.joined) * 86400_000)));
  return w.length ? and(...w) : undefined;
}
const userOrder = (s: string) =>
  s === "old" ? asc(users.createdAt) : s === "name" ? asc(users.fullName) : s === "login" ? sql`${users.lastLoginAt} desc nulls last` : desc(users.createdAt);

const ROLE_VI: Record<string, string> = { CUSTOMER: "Khách hàng", OWNER: "Chủ sân", ADMIN: "Quản trị" };
const csv = (rows: (string | number | null)[][]) =>
  "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");

export function mountAdmin(app: App) {
  /* ---------- Nội bộ ---------- */
  app.openapi(
    createRoute({
      method: "get", path: "/internal/session/{id}", tags: ["Nội bộ"], security: internal,
      summary: "Trạng thái phiên mới nhất (web dùng để đăng xuất token cũ, cập nhật quyền ngay khi bị đổi)",
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(z.object({
        tv: z.number(), locked: z.boolean(), role: z.string(), adminRole: z.string().nullable(), perms: z.array(z.string()),
        roleName: z.string().nullable(), roleColor: z.string().nullable(),
      })), 404: errors[404] },
    }),
    async (c) => {
      const u = await loadUser(c.req.valid("param").id);
      const adminRole = u.role === "ADMIN" ? (u.adminRole ?? SUPER_ROLE) : null;
      const r = adminRole ? await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, adminRole) }) : null;
      return c.json({
        tv: u.tokenVersion, locked: isLocked(u), role: u.role, adminRole, perms: await permsOf(adminRole),
        roleName: r?.name ?? null, roleColor: r?.color ?? null,
      }, 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/internal/audit", tags: ["Nội bộ"], security: internal, summary: "Service khác ghi nhật ký quản trị (vd: duyệt cụm sân)",
      request: { body: { content: { "application/json": { schema: AuditInput } } } },
      responses: { 201: json(z.object({ ok: z.boolean() })), 403: errors[403] },
    }),
    async (c) => {
      await audit(c.req.valid("json"));
      return c.json({ ok: true }, 201);
    },
  );

  app.openapi(
    createRoute({
      method: "get", path: "/internal/user-ids", tags: ["Nội bộ"], security: internal,
      summary: "Danh sách id người nhận thông báo hàng loạt (theo vai trò, tỉnh; bỏ qua tài khoản đang bị khóa)",
      request: { query: z.object({ role: z.enum(["CUSTOMER", "OWNER", "ADMIN"]).optional(), province: z.string().optional(), countOnly: z.enum(["0", "1"]).default("0") }) },
      responses: { 200: json(z.object({ count: z.number(), ids: z.array(z.string()) })) },
    }),
    async (c) => {
      const q = c.req.valid("query");
      const w: SQL[] = [sql`not ${lockedSql}`];
      if (q.role) w.push(eq(users.role, q.role));
      if (q.province) w.push(eq(users.province, q.province));
      if (q.countOnly === "1") {
        const [{ n }] = await db.select({ n: count() }).from(users).where(and(...w));
        return c.json({ count: n, ids: [] }, 200);
      }
      const rows = await db.select({ id: users.id }).from(users).where(and(...w)).limit(50000);
      return c.json({ count: rows.length, ids: rows.map((r) => r.id) }, 200);
    },
  );

  /* ---------- Đặt lại mật khẩu (công khai, bằng link một lần) ---------- */
  app.openapi(
    createRoute({
      method: "post", path: "/password/reset", tags: ["Auth"], summary: "Đặt mật khẩu mới bằng link do quản trị viên gửi",
      request: { body: { content: { "application/json": { schema: z.object({ token: z.string().min(10), newPassword: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100) }) } } } },
      responses: { 200: json(z.object({ ok: z.boolean() })), 400: errors[400] },
    }),
    async (c) => {
      const { token, newPassword } = c.req.valid("json");
      const r = await db.query.passwordResets.findFirst({ where: eq(passwordResets.token, token) });
      if (!r || r.usedAt || r.expiresAt.getTime() < Date.now()) throw badRequest("Link đã hết hạn hoặc đã được dùng. Hãy liên hệ hỗ trợ để nhận link mới.", "RESET_INVALID");
      await db.update(users).set({ passwordHash: await bcrypt.hash(newPassword, 10), tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() }).where(eq(users.id, r.userId));
      await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.token, token));
      return c.json({ ok: true }, 200);
    },
  );

  /* ---------- Người dùng ---------- */
  app.use("/admin/users", requirePerm("users.view"));
  app.use("/admin/users/*", requirePerm("users.view"));
  app.use("/admin/stats", requirePerm("users.view"));

  app.openapi(
    createRoute({
      method: "get", path: "/admin/users", tags: ["Quản trị"], security: bearer, summary: "Tìm & lọc người dùng (có phân trang và số lượng theo từng tab)",
      request: { query: UserQuery },
      responses: { 200: json(z.object({ items: z.array(AdminUser), total: z.number(), counts: z.record(z.string(), z.number()) })), 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const q = c.req.valid("query");
      const where = userWhere(q);
      const [rows, [{ n }], byRole, [{ locked }]] = await Promise.all([
        db.select().from(users).where(where).orderBy(userOrder(q.sort)).limit(q.limit).offset((q.page - 1) * q.limit),
        db.select({ n: count() }).from(users).where(where),
        db.select({ role: users.role, n: count() }).from(users).groupBy(users.role),
        db.select({ locked: sql<number>`count(*) filter (where ${lockedSql})::int` }).from(users),
      ]);
      const counts: Record<string, number> = { all: byRole.reduce((a, r) => a + r.n, 0), LOCKED: locked };
      for (const r of byRole) counts[r.role] = r.n;
      return c.json({ items: rows.map(toAdminUser), total: n, counts }, 200);
    },
  );

  app.get("/admin/users.csv", requirePerm("users.view"), async (c) => {
    const q = UserQuery.parse({ ...c.req.query(), limit: 100 });
    const rows = await db.select().from(users).where(userWhere(q)).orderBy(userOrder(q.sort)).limit(5000);
    const body = csv([
      ["Họ tên", "Email", "Số điện thoại", "Vai trò", "Tỉnh", "Trạng thái", "Ngày tham gia", "Đăng nhập gần nhất"],
      ...rows.map((u) => {
        const a = toAdminUser(u);
        return [a.fullName, a.email, a.phone, ROLE_VI[a.role], a.province, a.status === "LOCKED" ? "Bị khóa" : "Hoạt động", fmtDay(u.createdAt), u.lastLoginAt ? fmtDay(u.lastLoginAt) : ""];
      }),
    ]);
    return c.body(body, 200, { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="nguoi-dung.csv"' });
  });

  app.openapi(
    createRoute({
      method: "get", path: "/admin/users/{id}", tags: ["Quản trị"], security: bearer, summary: "Chi tiết một người dùng",
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(AdminUserDetail), 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => c.json(toDetail(await loadUser(c.req.valid("param").id)), 200),
  );

  const LockBody = z.object({ days: z.union([z.literal(3), z.literal(7), z.literal(30)]).nullable(), reason: z.string().trim().min(5, "Nhập lý do (ít nhất 5 ký tự)").max(300) });
  async function lockOne(c: Context<AppEnv>, u: UserRow, days: number | null, reason: string) {
    guardTarget(c.get("user"), u);
    const until = days ? new Date(Date.now() + days * 86400_000) : null;
    const [r] = await db.update(users).set({ status: "LOCKED", lockedUntil: until, lockReason: reason, tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
      .where(eq(users.id, u.id)).returning();
    await log(c, "USER_LOCK", { type: "user", id: u.id, label: `${u.fullName} (${days ? `${days} ngày` : "vĩnh viễn"})` }, reason);
    await notify([u.id], "Tài khoản của bạn đã bị khóa", `${until ? `Khóa đến ${fmtDay(until)}` : "Khóa vĩnh viễn"}. Lý do: ${reason}`);
    return r;
  }
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/{id}/lock", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.lock")] as const,
      summary: "Khóa tài khoản (3, 7, 30 ngày hoặc vĩnh viễn) — đăng xuất người đó khỏi mọi thiết bị",
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: LockBody } } } },
      responses: { 200: json(AdminUser), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { days, reason } = c.req.valid("json");
      return c.json(toAdminUser(await lockOne(c, await loadUser(c.req.valid("param").id), days, reason)), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/bulk-lock", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.lock")] as const,
      summary: "Khóa nhiều tài khoản cùng lúc",
      request: { body: { content: { "application/json": { schema: LockBody.extend({ ids: z.array(z.uuid()).min(1).max(100) }) } } } },
      responses: { 200: json(z.object({ locked: z.number(), skipped: z.number() })), 400: errors[400], 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const { ids, days, reason } = c.req.valid("json");
      const rows = await db.select().from(users).where(inArray(users.id, ids));
      let locked = 0;
      for (const u of rows) {
        try { await lockOne(c, u, days, reason); locked++; } catch { /* bỏ qua tài khoản không được phép khóa */ }
      }
      return c.json({ locked, skipped: ids.length - locked }, 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/{id}/unlock", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.lock")] as const,
      summary: "Mở khóa tài khoản",
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ reason: z.string().trim().min(5, "Nhập lý do (ít nhất 5 ký tự)").max(300) }) } } } },
      responses: { 200: json(AdminUser), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const u = await loadUser(c.req.valid("param").id);
      guardTarget(c.get("user"), u);
      const [r] = await db.update(users).set({ status: "ACTIVE", lockedUntil: null, lockReason: null, updatedAt: new Date() }).where(eq(users.id, u.id)).returning();
      await log(c, "USER_UNLOCK", { type: "user", id: u.id, label: u.fullName }, c.req.valid("json").reason);
      await notify([u.id], "Tài khoản của bạn đã được mở khóa", "Bạn có thể đăng nhập và đặt sân như bình thường.");
      return c.json(toAdminUser(r), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/{id}/role", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.role")] as const,
      summary: "Đổi vai trò khách hàng ↔ chủ sân (quyền quản trị cấp ở trang Phân quyền)",
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ role: z.enum(["CUSTOMER", "OWNER"]), reason: z.string().trim().min(5, "Nhập lý do (ít nhất 5 ký tự)").max(300) }) } } } },
      responses: { 200: json(AdminUser), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { role, reason } = c.req.valid("json");
      const u = await loadUser(c.req.valid("param").id);
      guardTarget(c.get("user"), u);
      if (u.role === "ADMIN") throw badRequest("Quản trị viên được đổi vai trò ở trang Phân quyền");
      if (u.role === role) throw badRequest("Người dùng đã có vai trò này");
      const [r] = await db.update(users).set({ role, updatedAt: new Date() }).where(eq(users.id, u.id)).returning();
      await log(c, "USER_ROLE", { type: "user", id: u.id, label: `${u.fullName}: ${ROLE_VI[u.role]} → ${ROLE_VI[role]}` }, reason);
      await notify([u.id], "Vai trò tài khoản đã thay đổi", `Tài khoản của bạn giờ là ${ROLE_VI[role]}.`);
      return c.json(toAdminUser(r), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/{id}/logout-all", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.session")] as const,
      summary: "Đăng xuất khỏi mọi thiết bị (vô hiệu mọi JWT đã cấp)",
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(z.object({ ok: z.boolean() })), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const u = await loadUser(c.req.valid("param").id);
      guardTarget(c.get("user"), u);
      await db.update(users).set({ tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, u.id));
      await log(c, "USER_LOGOUT_ALL", { type: "user", id: u.id, label: u.fullName });
      return c.json({ ok: true }, 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/users/{id}/reset-link", tags: ["Quản trị"], security: bearer, middleware: [requirePerm("users.session")] as const,
      summary: "Gửi link đặt lại mật khẩu vào hộp thông báo của người dùng (quản trị viên không xem được mật khẩu)",
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(z.object({ ok: z.boolean(), expiresAt: z.string() })), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const u = await loadUser(c.req.valid("param").id);
      guardTarget(c.get("user"), u);
      const token = randomBytes(24).toString("base64url");
      const expiresAt = new Date(Date.now() + 24 * 3600_000);
      await db.insert(passwordResets).values({ token, userId: u.id, expiresAt });
      await notify([u.id], "Link đặt lại mật khẩu", "Bộ phận hỗ trợ PhuiLeague đã gửi cho bạn link đặt mật khẩu mới. Link dùng được một lần trong 24 giờ.", `/dat-lai-mat-khau?token=${token}`);
      await log(c, "USER_RESET_LINK", { type: "user", id: u.id, label: u.email });
      return c.json({ ok: true, expiresAt: expiresAt.toISOString() }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "get", path: "/admin/stats", tags: ["Quản trị"], security: bearer, summary: "Số liệu người dùng cho trang Tổng quan quản trị",
      responses: { 200: json(z.object({
        total: z.number(), byRole: z.record(z.string(), z.number()), locked: z.number(), newThisWeek: z.number(),
        weekly: z.array(z.object({ week: z.string(), count: z.number() })),
      })), 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const since = new Date(Date.now() - 42 * 86400_000);
      const [byRole, [{ locked }], weeks, [{ n }]] = await Promise.all([
        db.select({ role: users.role, n: count() }).from(users).groupBy(users.role),
        db.select({ locked: sql<number>`count(*) filter (where ${lockedSql})::int` }).from(users),
        db.select({ week: sql<string>`to_char(date_trunc('week', ${users.createdAt} at time zone 'Asia/Ho_Chi_Minh'), 'YYYY-MM-DD')`, n: count() })
          .from(users).where(gte(users.createdAt, since)).groupBy(sql`1`),
        db.select({ n: count() }).from(users).where(gte(users.createdAt, new Date(Date.now() - 7 * 86400_000))),
      ]);
      // 6 tuần gần nhất, kể cả tuần không có ai đăng ký
      const monday = new Date(Date.now() + 7 * 3600_000);
      monday.setUTCHours(0, 0, 0, 0);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      const weekly = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(monday.getTime() - (5 - i) * 7 * 86400_000).toISOString().slice(0, 10);
        return { week: d, count: weeks.find((w) => w.week === d)?.n ?? 0 };
      });
      const map = Object.fromEntries(byRole.map((r) => [r.role, r.n]));
      return c.json({ total: byRole.reduce((a, r) => a + r.n, 0), byRole: map, locked, newThisWeek: n, weekly }, 200);
    },
  );

  /* ---------- Phân quyền ---------- */
  app.use("/admin/roles", requirePerm("roles.manage"));
  app.use("/admin/roles/*", requirePerm("roles.manage"));
  app.use("/admin/admins", requirePerm("roles.manage"));
  app.use("/admin/admins/*", requirePerm("roles.manage"));

  async function rolesWithMembers(): Promise<AdminRole[]> {
    const [rows, mem] = await Promise.all([
      db.select().from(adminRoles).orderBy(asc(adminRoles.createdAt)),
      db.select({ k: sql<string>`coalesce(${users.adminRole}, ${SUPER_ROLE})`, n: count() }).from(users).where(eq(users.role, "ADMIN")).groupBy(sql`1`),
    ]);
    return rows.map((r) => ({
      key: r.key, name: r.name, description: r.description, color: r.color, system: r.system,
      permissions: r.key === SUPER_ROLE ? [...PERMISSIONS] : r.permissions, members: mem.find((m) => m.k === r.key)?.n ?? 0,
    }));
  }
  app.openapi(
    createRoute({
      method: "get", path: "/admin/roles", tags: ["Phân quyền"], security: bearer, summary: "Các vai trò quản trị và ma trận quyền",
      responses: { 200: json(z.array(AdminRole)), 401: errors[401], 403: errors[403] },
    }),
    async (c) => c.json(await rolesWithMembers(), 200),
  );
  const RoleBody = z.object({
    name: z.string().trim().min(2).max(40), description: z.string().trim().max(120).default(""),
    color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#0b5cad"), permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
  });
  app.openapi(
    createRoute({
      method: "put", path: "/admin/roles/{key}", tags: ["Phân quyền"], security: bearer, summary: "Sửa tên, mô tả, quyền của một vai trò",
      request: { params: z.object({ key: z.string() }), body: { content: { "application/json": { schema: RoleBody } } } },
      responses: { 200: json(z.array(AdminRole)), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { key } = c.req.valid("param");
      const body = c.req.valid("json");
      if (key === SUPER_ROLE) throw badRequest("Vai trò Quản trị viên cao nhất luôn có toàn quyền, không sửa được");
      const r = await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, key) });
      if (!r) throw notFound("Không tìm thấy vai trò");
      const on = body.permissions.filter((p) => !r.permissions.includes(p));
      const off = r.permissions.filter((p) => !body.permissions.includes(p as never));
      await db.update(adminRoles).set({ ...body }).where(eq(adminRoles.key, key));
      const label = (p: string) => PERM_LABEL[p] ?? p;
      const detail = [on.length ? `Bật: ${on.map(label).join(", ")}` : "", off.length ? `Tắt: ${off.map(label).join(", ")}` : "", r.name !== body.name ? `Đổi tên: ${r.name} → ${body.name}` : ""]
        .filter(Boolean).join(" · ");
      if (detail) await log(c, "ROLE_UPDATE", { type: "role", id: key, label: `Vai trò ${body.name}` }, detail);
      return c.json(await rolesWithMembers(), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post", path: "/admin/roles", tags: ["Phân quyền"], security: bearer, summary: "Tạo vai trò quản trị mới",
      request: { body: { content: { "application/json": { schema: RoleBody } } } },
      responses: { 201: json(z.array(AdminRole)), 400: errors[400], 401: errors[401], 403: errors[403], 409: errors[409] },
    }),
    async (c) => {
      const body = c.req.valid("json");
      const key = body.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || `ROLE_${Date.now()}`;
      if (await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, key) })) throw conflict("Đã có vai trò cùng tên");
      await db.insert(adminRoles).values({ key, ...body });
      await log(c, "ROLE_CREATE", { type: "role", id: key, label: `Vai trò ${body.name}` }, `${body.permissions.length} quyền`);
      return c.json(await rolesWithMembers(), 201);
    },
  );
  app.openapi(
    createRoute({
      method: "delete", path: "/admin/roles/{key}", tags: ["Phân quyền"], security: bearer, summary: "Xóa vai trò (chỉ khi không còn thành viên)",
      request: { params: z.object({ key: z.string() }) },
      responses: { 200: json(z.array(AdminRole)), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { key } = c.req.valid("param");
      const r = await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, key) });
      if (!r) throw notFound("Không tìm thấy vai trò");
      if (r.system) throw badRequest("Không xóa được vai trò mặc định của hệ thống");
      const [{ n }] = await db.select({ n: count() }).from(users).where(and(eq(users.role, "ADMIN"), eq(users.adminRole, key)));
      if (n) throw badRequest(`Vai trò còn ${n} thành viên, hãy chuyển họ sang vai trò khác trước`);
      await db.delete(adminRoles).where(eq(adminRoles.key, key));
      await log(c, "ROLE_DELETE", { type: "role", id: key, label: `Vai trò ${r.name}` });
      return c.json(await rolesWithMembers(), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "get", path: "/admin/admins", tags: ["Phân quyền"], security: bearer, summary: "Danh sách thành viên quản trị",
      responses: { 200: json(z.array(AdminUser)), 401: errors[401], 403: errors[403] },
    }),
    async (c) => c.json((await db.select().from(users).where(eq(users.role, "ADMIN")).orderBy(asc(users.createdAt))).map(toAdminUser), 200),
  );
  async function assertRole(key: string) {
    if (!(await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, key) }))) throw badRequest("Vai trò quản trị không tồn tại");
  }
  async function superCount() {
    const [{ n }] = await db.select({ n: count() }).from(users)
      .where(and(eq(users.role, "ADMIN"), or(eq(users.adminRole, SUPER_ROLE), isNull(users.adminRole))));
    return n;
  }
  app.openapi(
    createRoute({
      method: "post", path: "/admin/admins", tags: ["Phân quyền"], security: bearer, summary: "Cấp quyền quản trị cho một tài khoản (theo email)",
      request: { body: { content: { "application/json": { schema: z.object({ email: z.email("Email không hợp lệ"), adminRole: z.string() }) } } } },
      responses: { 200: json(AdminUser), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { email, adminRole } = c.req.valid("json");
      await assertRole(adminRole);
      const u = await db.query.users.findFirst({ where: eq(users.email, email.toLowerCase()) });
      if (!u) throw notFound("Chưa có tài khoản nào dùng email này. Người đó cần đăng ký trước.");
      if (u.role === "ADMIN") throw badRequest("Tài khoản này đã là quản trị viên");
      if (u.role === "OWNER") throw badRequest("Tài khoản chủ sân không thể làm quản trị viên. Hãy dùng một tài khoản riêng.");
      const [r] = await db.update(users).set({ role: "ADMIN", adminRole, updatedAt: new Date() }).where(eq(users.id, u.id)).returning();
      const role = await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, adminRole) });
      await log(c, "ADMIN_INVITE", { type: "user", id: u.id, label: `${u.fullName} → ${role?.name}` });
      await notify([u.id], "Bạn đã được cấp quyền quản trị", `Vai trò: ${role?.name}. Đăng nhập lại để vào Trang quản trị.`, "/quan-ly");
      return c.json(toAdminUser(r), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "patch", path: "/admin/admins/{id}", tags: ["Phân quyền"], security: bearer, summary: "Đổi vai trò quản trị, hoặc thu hồi quyền quản trị (adminRole = null)",
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ adminRole: z.string().nullable() }) } } } },
      responses: { 200: json(AdminUser), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { adminRole } = c.req.valid("json");
      const u = await loadUser(c.req.valid("param").id);
      if (u.role !== "ADMIN") throw badRequest("Tài khoản này không phải quản trị viên");
      if (u.id === c.get("user").id) throw badRequest("Bạn không thể tự đổi vai trò của mình");
      const wasSuper = (u.adminRole ?? SUPER_ROLE) === SUPER_ROLE;
      if (wasSuper && adminRole !== SUPER_ROLE && (await superCount()) <= 1) throw badRequest("Hệ thống phải còn ít nhất một Quản trị viên cao nhất");
      if (adminRole) await assertRole(adminRole);
      const [r] = await db.update(users).set(adminRole ? { adminRole, updatedAt: new Date() } : { role: "CUSTOMER", adminRole: null, updatedAt: new Date() })
        .where(eq(users.id, u.id)).returning();
      const role = adminRole ? await db.query.adminRoles.findFirst({ where: eq(adminRoles.key, adminRole) }) : null;
      await log(c, "ADMIN_ROLE", { type: "user", id: u.id, label: `${u.fullName} → ${role?.name ?? "Thu hồi quyền quản trị"}` });
      return c.json(toAdminUser(r), 200);
    },
  );

  /* ---------- Nhật ký ---------- */
  const AuditQuery = z.object({
    actorId: z.uuid().optional(), action: z.enum(AUDIT_ACTIONS).optional(), days: z.enum(["1", "7", "30", "all"]).default("7"),
    q: z.string().max(100).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  });
  function auditWhere(q: z.infer<typeof AuditQuery>) {
    const w: SQL[] = [];
    if (q.actorId) w.push(eq(auditLogs.actorId, q.actorId));
    if (q.action) w.push(eq(auditLogs.action, q.action));
    if (q.days !== "all") w.push(gte(auditLogs.createdAt, new Date(Date.now() - Number(q.days) * 86400_000)));
    if (q.q) { const k = `%${q.q.trim()}%`; w.push(or(ilike(auditLogs.targetLabel, k), ilike(auditLogs.reason, k), ilike(auditLogs.actorName, k))!); }
    return w.length ? and(...w) : undefined;
  }
  app.use("/admin/audit", requirePerm("audit.view"));
  app.use("/admin/audit/*", requirePerm("audit.view"));
  app.openapi(
    createRoute({
      method: "get", path: "/admin/audit", tags: ["Nhật ký"], security: bearer, summary: "Nhật ký hoạt động quản trị (chỉ đọc)",
      request: { query: AuditQuery },
      responses: { 200: json(z.object({
        items: z.array(AuditLog), total: z.number(),
        summary: z.object({ week: z.number(), locks: z.number(), roles: z.number(), alerts: z.number() }),
        actors: z.array(z.object({ id: z.string(), name: z.string() })),
      })), 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const q = c.req.valid("query");
      const where = auditWhere(q);
      const week = gte(auditLogs.createdAt, new Date(Date.now() - 7 * 86400_000));
      const [rows, [{ n }], [s], actors] = await Promise.all([
        db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(q.limit).offset((q.page - 1) * q.limit),
        db.select({ n: count() }).from(auditLogs).where(where),
        db.select({
          week: sql<number>`count(*) filter (where ${auditLogs.actorId} is not null)::int`,
          locks: sql<number>`count(*) filter (where ${auditLogs.action} in ('USER_LOCK','USER_UNLOCK'))::int`,
          roles: sql<number>`count(*) filter (where ${auditLogs.action} in ('ROLE_UPDATE','ROLE_CREATE','ROLE_DELETE','ADMIN_INVITE','ADMIN_ROLE'))::int`,
          alerts: sql<number>`count(distinct ${auditLogs.targetLabel}) filter (where ${auditLogs.action} = 'LOGIN_FAILED' and ${auditLogs.reason} like '%tạm chặn%')::int`,
        }).from(auditLogs).where(week),
        db.selectDistinct({ id: auditLogs.actorId, name: auditLogs.actorName }).from(auditLogs).where(sql`${auditLogs.actorId} is not null`).orderBy(auditLogs.actorName),
      ]);
      return c.json({ items: rows.map(toLog), total: n, summary: s, actors: actors.filter((a) => a.id).map((a) => ({ id: a.id!, name: a.name })) }, 200);
    },
  );
  app.get("/admin/audit.csv", requirePerm("audit.view"), async (c) => {
    const q = AuditQuery.parse(c.req.query());
    const rows = await db.select().from(auditLogs).where(auditWhere(q)).orderBy(desc(auditLogs.createdAt)).limit(10000);
    const body = csv([
      ["Thời gian", "Người thực hiện", "Hành động", "Đối tượng", "Lý do / chi tiết", "IP"],
      ...rows.map((r) => [r.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }), r.actorName, AUDIT_LABELS[r.action as AuditAction] ?? r.action, r.targetLabel, r.reason, maskIp(r.ip)]),
    ]);
    return c.body(body, 200, { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="nhat-ky.csv"' });
  });
}

const PERM_LABEL: Record<string, string> = {
  "users.view": "Xem người dùng", "users.lock": "Khóa tài khoản", "users.role": "Đổi vai trò", "users.session": "Đăng xuất / đặt lại mật khẩu",
  "venues.approve": "Duyệt cụm sân", "venues.suspend": "Tạm khóa cụm sân", "content.moderate": "Kiểm duyệt nội dung",
  "bookings.view": "Xem đơn đặt", "bookings.cancel": "Hủy đơn giúp khách", "finance.view": "Xem doanh thu", "finance.refund": "Hoàn tiền",
  "notify.broadcast": "Gửi thông báo hàng loạt", "roles.manage": "Phân quyền", "audit.view": "Xem nhật ký", "settings.manage": "Cài đặt hệ thống",
};

/** Seed: đưa các vai trò mặc định về đúng ma trận quyền ban đầu. */
export async function ensureDefaultRoles() {
  for (const r of DEFAULT_ADMIN_ROLES) {
    await db.insert(adminRoles).values({ ...r, system: true }).onConflictDoUpdate({ target: adminRoles.key, set: { ...r, system: true } });
  }
}
