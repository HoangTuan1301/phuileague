import { createRoute, z } from "@hono/zod-openapi";
import { ChangePasswordInput, LEVELS, LoginInput, PlayerPublic, POSITIONS, PROVINCE_CODES, RegisterInput, UpdateProfileInput, User } from "@sanbong/shared";
import {
  AppError, badRequest, bearer, conflict, createServiceApp, errors, internal, json, notFound, requireAuth, requireInternal, signToken, unauthorized,
} from "@sanbong/shared/server";
import bcrypt from "bcryptjs";
import { and, desc, eq, gt, inArray, sql, type SQL } from "drizzle-orm";
import { mountAdmin } from "./admin";
import { audit, isLocked, lockMessage, sessionUser } from "./access";
import { auditLogs, db, users } from "./db";

const app = createServiceApp("auth", "Đăng ký, đăng nhập (JWT), quản lý người dùng và phân quyền.");

const AuthResult = z.object({ token: z.string(), user: User });
export const toUser = (u: typeof users.$inferSelect): User => ({
  id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role,
  avatarUrl: u.avatarUrl, birthday: u.birthday, province: u.province, bio: u.bio,
  position: u.position, foot: u.foot, level: u.level, lookingForTeam: u.lookingForTeam, playFrequency: u.playFrequency,
  createdAt: u.createdAt.toISOString(),
});

app.openapi(
  createRoute({
    method: "post", path: "/register", tags: ["Auth"], summary: "Đăng ký tài khoản khách hàng",
    request: { body: { content: { "application/json": { schema: RegisterInput } } } },
    responses: { 201: json(AuthResult, "Đăng ký thành công"), 400: errors[400], 409: errors[409] },
  }),
  async (c) => {
    const input = c.req.valid("json");
    const email = input.email.toLowerCase();
    const exists = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (exists) throw conflict("Email đã được sử dụng", "EMAIL_EXISTS");
    const [u] = await db
      .insert(users)
      .values({ ...input, email, passwordHash: await bcrypt.hash(input.password, 10) })
      .returning();
    const user = toUser(u);
    return c.json({ token: await signToken(await sessionUser(u)), user }, 201);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/login", tags: ["Auth"], summary: "Đăng nhập, nhận JWT",
    request: { body: { content: { "application/json": { schema: LoginInput } } } },
    responses: { 200: json(AuthResult), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const { email, password } = c.req.valid("json");
    const mail = email.toLowerCase();
    const ip = c.req.header("x-forwarded-for") ?? null;
    // Chống dò mật khẩu: sai 5 lần trong 15 phút thì tạm chặn email này 15 phút
    const since = new Date(Date.now() - 15 * 60_000);
    const [{ n: fails }] = await db.select({ n: sql<number>`count(*)::int` }).from(auditLogs)
      .where(and(eq(auditLogs.action, "LOGIN_FAILED"), eq(auditLogs.targetLabel, mail), gt(auditLogs.createdAt, since)));
    if (fails >= 5) throw new AppError(429, "TOO_MANY_ATTEMPTS", "Bạn nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau 15 phút.");
    const u = await db.query.users.findFirst({ where: eq(users.email, mail) });
    if (!u || !(await bcrypt.compare(password, u.passwordHash))) {
      if (u) {
        await audit({ actorId: null, actorName: "Không rõ", action: "LOGIN_FAILED", targetType: "user", targetId: u.id, targetLabel: mail,
          reason: fails + 1 >= 5 ? "Sai mật khẩu 5 lần · tạm chặn 15 phút" : `Sai mật khẩu lần ${fails + 1}`, ip });
      }
      throw unauthorized("Email hoặc mật khẩu không đúng");
    }
    if (isLocked(u)) throw new AppError(403, "ACCOUNT_LOCKED", lockMessage(u));
    const [fresh] = await db.update(users).set({ lastLoginAt: new Date(), ...(u.status === "LOCKED" ? { status: "ACTIVE", lockedUntil: null, lockReason: null } : {}) })
      .where(eq(users.id, u.id)).returning();
    return c.json({ token: await signToken(await sessionUser(fresh)), user: toUser(fresh) }, 200);
  },
);

app.use("/me", requireAuth());
app.openapi(
  createRoute({
    method: "get", path: "/me", tags: ["Auth"], summary: "Thông tin người dùng hiện tại", security: bearer,
    responses: { 200: json(User), 401: errors[401] },
  }),
  async (c) => {
    const u = await db.query.users.findFirst({ where: eq(users.id, c.get("user").id) });
    if (!u) throw notFound("Tài khoản không tồn tại");
    if (isLocked(u) || (c.get("user").tv ?? 0) !== u.tokenVersion) throw unauthorized("Phiên đăng nhập đã hết hiệu lực");
    return c.json(toUser(u), 200);
  },
);

app.use("/me/*", requireAuth());
app.openapi(
  createRoute({
    method: "patch", path: "/me", tags: ["Hồ sơ"], security: bearer,
    summary: "Cập nhật thông tin cá nhân & hồ sơ cầu thủ (trả về JWT mới vì tên/ảnh có trong token)",
    request: { body: { content: { "application/json": { schema: UpdateProfileInput } } } },
    responses: { 200: json(AuthResult), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const [u] = await db.update(users).set({ ...c.req.valid("json"), updatedAt: new Date() }).where(eq(users.id, c.get("user").id)).returning();
    if (!u) throw notFound("Tài khoản không tồn tại");
    const user = toUser(u);
    return c.json({ token: await signToken(await sessionUser(u)), user }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/me/password", tags: ["Hồ sơ"], summary: "Đổi mật khẩu", security: bearer,
    request: { body: { content: { "application/json": { schema: ChangePasswordInput } } } },
    responses: { 200: json(z.object({ ok: z.boolean() })), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const { currentPassword, newPassword } = c.req.valid("json");
    const u = await db.query.users.findFirst({ where: eq(users.id, c.get("user").id) });
    if (!u || !(await bcrypt.compare(currentPassword, u.passwordHash))) throw badRequest("Mật khẩu hiện tại không đúng", "WRONG_PASSWORD");
    if (currentPassword === newPassword) throw badRequest("Mật khẩu mới phải khác mật khẩu cũ");
    await db.update(users).set({ passwordHash: await bcrypt.hash(newPassword, 10), updatedAt: new Date() }).where(eq(users.id, u.id));
    return c.json({ ok: true }, 200);
  },
);

app.use("/refresh", requireAuth());
app.openapi(
  createRoute({
    method: "post", path: "/refresh", tags: ["Auth"], security: bearer,
    summary: "Cấp lại JWT theo vai trò mới nhất (vd: vừa được duyệt làm chủ sân)",
    responses: { 200: json(AuthResult), 401: errors[401] },
  }),
  async (c) => {
    const u = await db.query.users.findFirst({ where: eq(users.id, c.get("user").id) });
    if (!u) throw unauthorized("Tài khoản không tồn tại");
    if (isLocked(u) || (c.get("user").tv ?? 0) !== u.tokenVersion) throw unauthorized("Phiên đăng nhập đã hết hiệu lực");
    return c.json({ token: await signToken(await sessionUser(u)), user: toUser(u) }, 200);
  },
);

/* ---------- Cầu thủ (công khai, không lộ SĐT/email) ---------- */
const toPlayer = (u: typeof users.$inferSelect): PlayerPublic => ({
  id: u.id, fullName: u.fullName, avatarUrl: u.avatarUrl, province: u.province, position: u.position, foot: u.foot,
  level: u.level, bio: u.bio, lookingForTeam: u.lookingForTeam, birthday: u.birthday, playFrequency: u.playFrequency,
});
app.openapi(
  createRoute({
    method: "get", path: "/players", tags: ["Cầu thủ"], summary: "Cầu thủ đang tìm đội (lọc khu vực, vị trí, trình độ)",
    request: {
      query: z.object({
        province: z.enum(PROVINCE_CODES).optional(), position: z.enum(POSITIONS).optional(), level: z.enum(LEVELS).optional(),
        limit: z.coerce.number().int().min(1).max(100).default(30),
      }),
    },
    responses: { 200: json(z.array(PlayerPublic)) },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const where: SQL[] = [eq(users.lookingForTeam, true)];
    if (q.province) where.push(eq(users.province, q.province));
    if (q.position) where.push(eq(users.position, q.position));
    if (q.level) where.push(eq(users.level, q.level));
    const rows = await db.select().from(users).where(and(...where)).orderBy(desc(users.updatedAt)).limit(q.limit);
    return c.json(rows.map(toPlayer), 200);
  },
);
app.openapi(
  createRoute({
    method: "get", path: "/players/{id}", tags: ["Cầu thủ"], summary: "Hồ sơ công khai của một cầu thủ",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(PlayerPublic), 404: errors[404] },
  }),
  async (c) => {
    const u = await db.query.users.findFirst({ where: eq(users.id, c.req.valid("param").id) });
    if (!u) throw notFound("Không tìm thấy cầu thủ");
    return c.json(toPlayer(u), 200);
  },
);

/* API nội bộ — các service khác gọi (Venue: cấp quyền chủ sân; Team/Match: lấy hồ sơ, SĐT liên hệ) */
app.use("/internal/*", requireInternal);
const UserBrief = PlayerPublic.extend({ phone: z.string(), email: z.string() });
app.openapi(
  createRoute({
    method: "get", path: "/internal/users", tags: ["Nội bộ"], security: internal, summary: "Lấy hồ sơ nhiều người dùng theo danh sách id",
    request: { query: z.object({ ids: z.string().describe("Danh sách id, phân tách bằng dấu phẩy") }) },
    responses: { 200: json(z.array(UserBrief)), 403: errors[403] },
  }),
  async (c) => {
    const ids = c.req.valid("query").ids.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 200);
    if (!ids.length) return c.json([], 200);
    const rows = await db.select().from(users).where(inArray(users.id, ids));
    return c.json(rows.map((u) => ({ ...toPlayer(u), phone: u.phone, email: u.email })), 200);
  },
);
app.openapi(
  createRoute({
    method: "post", path: "/internal/users/{id}/promote-owner", tags: ["Nội bộ"], security: internal,
    summary: "Nâng tài khoản lên vai trò chủ sân (OWNER)",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(User), 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const id = c.req.valid("param").id;
    const u = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!u) throw notFound("Không tìm thấy người dùng");
    if (u.role === "CUSTOMER") {
      const [updated] = await db.update(users).set({ role: "OWNER" }).where(eq(users.id, id)).returning();
      return c.json(toUser(updated), 200);
    }
    return c.json(toUser(u), 200); // OWNER/ADMIN giữ nguyên
  },
);

mountAdmin(app);

export default app;
