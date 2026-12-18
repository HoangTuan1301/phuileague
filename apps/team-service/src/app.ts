import { createRoute, z } from "@hono/zod-openapi";
import { LEVELS, PROVINCE_CODES, Team, TEAM_ROLES, TeamDetail, TeamInput, type TeamMember, type PlayerPublic } from "@sanbong/shared";
import {
  badRequest, bearer, callService, conflict, createServiceApp, errors, forbidden, internal, json, notFound,
  mountModeration, optionalAuth, requireAuth, requireInternal, requirePerm,
} from "@sanbong/shared/server";
import { and, desc, eq, ilike, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, members, reports, teams } from "./db";

const app = createServiceApp("team", "Đội bóng: tạo đội, thành viên, link mời, thành tích thắng/hòa/thua và điểm uy tín.");

type TeamRow = typeof teams.$inferSelect;
const newCode = () => randomBytes(5).toString("base64url").replace(/[-_]/g, "x").slice(0, 7).toUpperCase();
const countSql = sql<number>`(select count(*)::int from "team"."members" m where m.team_id = "team"."teams"."id")`;

const toTeam = (t: TeamRow & { memberCount: number }): Team => ({
  id: t.id, name: t.name, logoUrl: t.logoUrl, province: t.province, ward: t.ward, level: t.level, description: t.description,
  homeDays: t.homeDays, captainId: t.captainId, memberCount: t.memberCount, reputation: t.reputation, reputationCount: t.reputationCount,
  played: t.wins + t.draws + t.losses, wins: t.wins, draws: t.draws, losses: t.losses, createdAt: t.createdAt.toISOString(),
});

async function loadTeam(id: string) {
  const [t] = await db.select({ t: teams, memberCount: countSql }).from(teams).where(eq(teams.id, id));
  if (!t) throw notFound("Không tìm thấy đội bóng");
  return { ...t.t, memberCount: t.memberCount };
}
async function myRole(teamId: string, userId?: string) {
  if (!userId) return null;
  const m = await db.query.members.findFirst({ where: and(eq(members.teamId, teamId), eq(members.userId, userId)) });
  return m?.role ?? null;
}

/* ------------------------------------------------------------------ */
/* Công khai                                                           */
/* ------------------------------------------------------------------ */
app.openapi(
  createRoute({
    method: "get", path: "/teams", tags: ["Đội bóng"], summary: "Danh sách đội bóng (lọc khu vực, trình độ, tên)",
    request: {
      query: z.object({
        province: z.enum(PROVINCE_CODES).optional(), level: z.enum(LEVELS).optional(), q: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(100).default(30),
      }),
    },
    responses: { 200: json(z.array(Team)) },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const where: SQL[] = [isNull(teams.hiddenAt)];
    if (q.province) where.push(eq(teams.province, q.province));
    if (q.level) where.push(eq(teams.level, q.level));
    if (q.q) where.push(ilike(teams.name, `%${q.q.trim()}%`));
    const rows = await db.select({ t: teams, memberCount: countSql }).from(teams).where(and(...where))
      .orderBy(desc(teams.reputationCount), desc(teams.createdAt)).limit(q.limit);
    return c.json(rows.map((r) => toTeam({ ...r.t, memberCount: r.memberCount })), 200);
  },
);

app.use("/teams/:id", optionalAuth);
app.openapi(
  createRoute({
    method: "get", path: "/teams/{id}", tags: ["Đội bóng"], summary: "Chi tiết đội + thành viên (link mời chỉ hiện với thành viên)",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(TeamDetail.extend({ myRole: z.enum(TEAM_ROLES).nullable() })), 404: errors[404] },
  }),
  async (c) => {
    const t = await loadTeam(c.req.valid("param").id);
    const ms = await db.select().from(members).where(eq(members.teamId, t.id));
    const viewer = c.get("viewer");
    if (t.hiddenAt && viewer?.role !== "ADMIN" && !ms.some((m) => m.userId === viewer?.id)) throw notFound("Đội bóng này đã bị ẩn do vi phạm quy định cộng đồng");
    // Ghép hồ sơ thành viên từ Auth Service (tên, ảnh, vị trí luôn mới nhất)
    const profiles = ms.length
      ? await callService<PlayerPublic[]>("auth", `/internal/users?ids=${ms.map((m) => m.userId).join(",")}`).catch(() => [])
      : [];
    const order = { CAPTAIN: 0, VICE: 1, MEMBER: 2 };
    const list: TeamMember[] = ms
      .map((m) => {
        const p = profiles.find((x) => x.id === m.userId);
        return { userId: m.userId, fullName: p?.fullName ?? "Cầu thủ", avatarUrl: p?.avatarUrl ?? null, position: p?.position ?? null, role: m.role, joinedAt: m.joinedAt.toISOString() };
      })
      .sort((a, b) => order[a.role] - order[b.role] || a.joinedAt.localeCompare(b.joinedAt));
    const role = await myRole(t.id, c.get("viewer")?.id);
    return c.json({ ...toTeam(t), members: list, inviteCode: role ? t.inviteCode : null, myRole: role }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* Người dùng                                                          */
/* ------------------------------------------------------------------ */
app.use("/me/*", requireAuth());
app.openapi(
  createRoute({
    method: "get", path: "/me/teams", tags: ["Đội bóng"], summary: "Các đội tôi tham gia", security: bearer,
    responses: { 200: json(z.array(Team.extend({ myRole: z.enum(TEAM_ROLES) }))), 401: errors[401] },
  }),
  async (c) => {
    const rows = await db.select({ t: teams, memberCount: countSql, role: members.role }).from(members)
      .innerJoin(teams, eq(teams.id, members.teamId)).where(eq(members.userId, c.get("user").id)).orderBy(teams.name);
    return c.json(rows.map((r) => ({ ...toTeam({ ...r.t, memberCount: r.memberCount }), myRole: r.role })), 200);
  },
);

app.use("/teams", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));
app.use("/teams/*", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));

app.openapi(
  createRoute({
    method: "post", path: "/teams", tags: ["Đội bóng"], summary: "Tạo đội — người tạo là đội trưởng", security: bearer,
    request: { body: { content: { "application/json": { schema: TeamInput } } } },
    responses: { 201: json(Team), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const user = c.get("user");
    const owned = await db.select({ n: sql<number>`count(*)::int` }).from(teams).where(eq(teams.captainId, user.id));
    if (owned[0].n >= 5) throw badRequest("Mỗi người làm đội trưởng tối đa 5 đội");
    const created = await db.transaction(async (tx) => {
      const [t] = await tx.insert(teams).values({ ...c.req.valid("json"), captainId: user.id, inviteCode: newCode() }).returning();
      await tx.insert(members).values({ teamId: t.id, userId: user.id, role: "CAPTAIN" });
      return t;
    });
    return c.json(toTeam({ ...created, memberCount: 1 }), 201);
  },
);

async function requireManager(teamId: string, userId: string, captainOnly = false) {
  const role = await myRole(teamId, userId);
  if (role !== "CAPTAIN" && (captainOnly || role !== "VICE")) throw forbidden(captainOnly ? "Chỉ đội trưởng làm được việc này" : "Chỉ đội trưởng / đội phó làm được việc này");
  return role;
}

app.openapi(
  createRoute({
    method: "put", path: "/teams/{id}", tags: ["Đội bóng"], summary: "Sửa thông tin đội (đội trưởng / đội phó)", security: bearer,
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: TeamInput.partial() } } } },
    responses: { 200: json(Team), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await loadTeam(id);
    await requireManager(id, c.get("user").id);
    await db.update(teams).set(c.req.valid("json")).where(eq(teams.id, id));
    return c.json(toTeam(await loadTeam(id)), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/teams/{id}/invite-code", tags: ["Đội bóng"], summary: "Tạo link mời mới (link cũ hết hiệu lực)", security: bearer,
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(z.object({ inviteCode: z.string() })), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await requireManager(id, c.get("user").id);
    const code = newCode();
    await db.update(teams).set({ inviteCode: code }).where(eq(teams.id, id));
    return c.json({ inviteCode: code }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/invite/{code}", tags: ["Đội bóng"], summary: "Xem đội từ mã mời (trước khi tham gia)",
    request: { params: z.object({ code: z.string() }) },
    responses: { 200: json(Team), 404: errors[404] },
  }),
  async (c) => {
    const t = await db.query.teams.findFirst({ where: eq(teams.inviteCode, c.req.valid("param").code.toUpperCase()) });
    if (!t) throw notFound("Link mời không hợp lệ hoặc đã được đổi");
    return c.json(toTeam(await loadTeam(t.id)), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/teams/join", tags: ["Đội bóng"], summary: "Tham gia đội bằng mã mời", security: bearer,
    request: { body: { content: { "application/json": { schema: z.object({ code: z.string().min(4) }) } } } },
    responses: { 200: json(Team), 401: errors[401], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const t = await db.query.teams.findFirst({ where: eq(teams.inviteCode, c.req.valid("json").code.trim().toUpperCase()) });
    if (!t) throw notFound("Link mời không hợp lệ hoặc đã được đổi");
    const [row] = await db.insert(members).values({ teamId: t.id, userId: c.get("user").id }).onConflictDoNothing().returning();
    if (!row) throw conflict("Bạn đã là thành viên của đội này", "ALREADY_MEMBER");
    return c.json(toTeam(await loadTeam(t.id)), 200);
  },
);

app.openapi(
  createRoute({
    method: "patch", path: "/teams/{id}/members/{userId}", tags: ["Đội bóng"], security: bearer,
    summary: "Đổi vai trò thành viên (đội trưởng). Chuyển CAPTAIN = nhường băng đội trưởng",
    request: {
      params: z.object({ id: z.uuid(), userId: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ role: z.enum(TEAM_ROLES) }) } } },
    },
    responses: { 200: json(z.object({ ok: z.boolean() })), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id, userId } = c.req.valid("param");
    const { role } = c.req.valid("json");
    const me = c.get("user").id;
    await requireManager(id, me, true);
    if (userId === me) throw badRequest("Không thể tự đổi vai trò của mình");
    if (!(await myRole(id, userId))) throw notFound("Người này không thuộc đội");
    await db.transaction(async (tx) => {
      if (role === "CAPTAIN") {
        await tx.update(members).set({ role: "VICE" }).where(and(eq(members.teamId, id), eq(members.userId, me)));
        await tx.update(teams).set({ captainId: userId }).where(eq(teams.id, id));
      }
      await tx.update(members).set({ role }).where(and(eq(members.teamId, id), eq(members.userId, userId)));
    });
    return c.json({ ok: true }, 200);
  },
);

app.openapi(
  createRoute({
    method: "delete", path: "/teams/{id}/members/{userId}", tags: ["Đội bóng"], security: bearer,
    summary: "Rời đội (chính mình) hoặc mời ra khỏi đội (đội trưởng)",
    request: { params: z.object({ id: z.uuid(), userId: z.uuid() }) },
    responses: { 200: json(z.object({ ok: z.boolean() })), 400: errors[400], 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const { id, userId } = c.req.valid("param");
    const me = c.get("user").id;
    const targetRole = await myRole(id, userId);
    if (!targetRole) throw notFound("Người này không thuộc đội");
    if (userId !== me) await requireManager(id, me, true);
    if (targetRole === "CAPTAIN") throw badRequest("Đội trưởng cần nhường băng đội trưởng cho người khác trước khi rời đội");
    await db.delete(members).where(and(eq(members.teamId, id), eq(members.userId, userId)));
    return c.json({ ok: true }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* API nội bộ — Match Service gọi                                      */
/* ------------------------------------------------------------------ */
app.use("/internal/*", requireInternal);
const InternalTeam = Team.extend({ memberIds: z.array(z.string()), managerIds: z.array(z.string()) });

app.openapi(
  createRoute({
    method: "get", path: "/internal/teams/{id}", tags: ["Nội bộ"], security: internal, summary: "Đội + danh sách id thành viên / ban cán sự",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(InternalTeam), 404: errors[404] },
  }),
  async (c) => {
    const t = await loadTeam(c.req.valid("param").id);
    const ms = await db.select().from(members).where(eq(members.teamId, t.id));
    return c.json({ ...toTeam(t), memberIds: ms.map((m) => m.userId), managerIds: ms.filter((m) => m.role !== "MEMBER").map((m) => m.userId) }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/internal/teams", tags: ["Nội bộ"], security: internal, summary: "Tìm đội phù hợp để gợi ý kèo (cùng khu vực, trình độ gần nhau)",
    request: { query: z.object({ province: z.string(), levels: z.string(), excludeId: z.string().optional() }) },
    responses: { 200: json(z.array(z.object({ id: z.string(), name: z.string(), captainId: z.string() }))) },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const levels = q.levels.split(",").filter((l): l is (typeof LEVELS)[number] => (LEVELS as readonly string[]).includes(l));
    const where: SQL[] = [eq(teams.province, q.province), inArray(teams.level, levels.length ? levels : [...LEVELS])];
    if (q.excludeId) where.push(ne(teams.id, q.excludeId));
    const rows = await db.select({ id: teams.id, name: teams.name, captainId: teams.captainId }).from(teams).where(and(...where)).limit(100);
    return c.json(rows, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/internal/teams/{id}/members", tags: ["Nội bộ"], security: internal, summary: "Thêm thành viên (khi duyệt đơn tuyển người)",
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ userId: z.uuid() }) } } } },
    responses: { 200: json(z.object({ added: z.boolean() })), 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await loadTeam(id);
    const [row] = await db.insert(members).values({ teamId: id, userId: c.req.valid("json").userId }).onConflictDoNothing().returning();
    return c.json({ added: !!row }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/internal/teams/{id}/match-result", tags: ["Nội bộ"], security: internal,
    summary: "Ghi kết quả trận (W/D/L) và điểm uy tín đối thủ chấm cho đội này",
    request: {
      params: z.object({ id: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ result: z.enum(["W", "D", "L"]).nullable(), rating: z.number().min(1).max(5).nullable() }) } } },
    },
    responses: { 200: json(Team), 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { result, rating } = c.req.valid("json");
    const t = await loadTeam(id);
    const patch: Partial<TeamRow> = {};
    if (result === "W") patch.wins = t.wins + 1;
    if (result === "D") patch.draws = t.draws + 1;
    if (result === "L") patch.losses = t.losses + 1;
    if (rating) {
      // Trung bình cộng dồn; đội mới bắt đầu ở 5 sao nhưng chưa có lượt nào
      const n = t.reputationCount;
      patch.reputation = Math.round(((t.reputation * n + rating) / (n + 1)) * 10) / 10;
      patch.reputationCount = n + 1;
    }
    if (Object.keys(patch).length) await db.update(teams).set(patch).where(eq(teams.id, id));
    return c.json(toTeam(await loadTeam(id)), 200);
  },
);

/* Báo cáo vi phạm: đội bóng */
mountModeration(app, db, reports, {
  TEAM: {
    find: async (id) => {
      const t = await db.query.teams.findFirst({ where: eq(teams.id, id) });
      return t && {
        label: t.name, excerpt: t.description || "(Chưa có giới thiệu)", link: `/doi-bong/${t.id}`,
        ownerId: t.captainId, ownerName: t.name, hidden: !!t.hiddenAt,
      };
    },
    setHidden: async (id, hidden) => { await db.update(teams).set({ hiddenAt: hidden ? new Date() : null }).where(eq(teams.id, id)); },
  },
});

/* Quản trị: các đội một người dùng đang tham gia */
app.use("/admin/*", requirePerm("users.view"));
app.openapi(
  createRoute({
    method: "get", path: "/admin/users/{id}/teams", tags: ["Quản trị"], security: bearer, summary: "Đội bóng của một người dùng",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(z.array(Team.extend({ myRole: z.enum(TEAM_ROLES) }))), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const rows = await db.select({ t: teams, memberCount: countSql, role: members.role }).from(members)
      .innerJoin(teams, eq(teams.id, members.teamId)).where(eq(members.userId, c.req.valid("param").id)).orderBy(teams.name);
    return c.json(rows.map((r) => ({ ...toTeam({ ...r.t, memberCount: r.memberCount }), myRole: r.role })), 200);
  },
);

export default app;
