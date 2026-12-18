/** Tuyển người: đội thiếu người đăng tin, cầu thủ lẻ ứng tuyển, đội trưởng duyệt. */
import { createRoute, type OpenAPIHono, z } from "@hono/zod-openapi";
import {
  Application, ApplicationInput, type PlayerPublic, POSITION_LABEL, POSITIONS, PROVINCE_CODES, RecruitPost, RecruitPostInput, todayVN,
} from "@sanbong/shared";
import { type AppEnv, badRequest, bearer, callService, conflict, errors, json, notFound, optionalAuth, requireAuth } from "@sanbong/shared/server";
import { and, asc, desc, eq, gte, isNull, sql, type SQL } from "drizzle-orm";
import { applications, db, recruits } from "./db";
import { brief, fmtDate, getTeam, getUsers, hhmm, isPast, notify, requireTeamManager } from "./lib";

type Row = typeof recruits.$inferSelect;
const counts = {
  accepted: sql<number>`(select count(*)::int from "match"."applications" a where a.post_id = "match"."recruits"."id" and a.status = 'ACCEPTED')`,
  applicants: sql<number>`(select count(*)::int from "match"."applications" a where a.post_id = "match"."recruits"."id" and a.status <> 'WITHDRAWN')`,
};
const toRecruit = (r: Row, accepted = 0, applicantCount = 0): RecruitPost => ({
  id: r.id, team: r.team, captainId: r.captainId, province: r.province, area: r.area, date: r.date, startHour: r.startHour,
  positions: r.positions as RecruitPost["positions"], slots: r.slots, fee: r.fee, level: r.level, venueName: r.venueName, note: r.note,
  status: r.status === "OPEN" && isPast(r.date, r.startHour) ? "CLOSED" : r.status, accepted, applicantCount, createdAt: r.createdAt.toISOString(),
});
const toApp = (a: typeof applications.$inferSelect): Application => ({
  id: a.id, postId: a.postId, userId: a.userId, fullName: a.fullName, avatarUrl: a.avatarUrl, position: a.position, level: a.level,
  message: a.message, status: a.status, createdAt: a.createdAt.toISOString(),
});
async function load(id: string) {
  const [r] = await db.select({ r: recruits, ...counts }).from(recruits).where(eq(recruits.id, id));
  if (!r) throw notFound("Không tìm thấy tin tuyển người");
  return r;
}

export function registerRecruits(app: OpenAPIHono<AppEnv>) {
  app.openapi(
    createRoute({
      method: "get", path: "/recruits", tags: ["Tuyển người"], summary: "Tin tuyển người đang mở",
      request: {
        query: z.object({
          province: z.enum(PROVINCE_CODES).optional(), position: z.enum(POSITIONS).optional(), date: z.string().optional(),
          teamId: z.string().optional(), limit: z.coerce.number().int().min(1).max(100).default(40),
        }),
      },
      responses: { 200: json(z.array(RecruitPost)) },
    }),
    async (c) => {
      const q = c.req.valid("query");
      const where: SQL[] = [eq(recruits.status, "OPEN"), gte(recruits.date, todayVN()), isNull(recruits.hiddenAt)];
      if (q.province) where.push(eq(recruits.province, q.province));
      if (q.date) where.push(eq(recruits.date, q.date));
      if (q.teamId) where.push(eq(recruits.teamId, q.teamId));
      if (q.position) where.push(sql`(${recruits.positions} ? ${q.position} or ${recruits.positions} ? 'ANY')`);
      const rows = await db.select({ r: recruits, ...counts }).from(recruits).where(and(...where)).orderBy(asc(recruits.date), asc(recruits.startHour)).limit(q.limit);
      return c.json(rows.map((x) => toRecruit(x.r, x.accepted, x.applicants)).filter((x) => x.status === "OPEN"), 200);
    },
  );

  app.use("/recruits/:id", optionalAuth);
  const Contact = z.object({ userId: z.string(), name: z.string(), phone: z.string() });
  app.openapi(
    createRoute({
      method: "get", path: "/recruits/{id}", tags: ["Tuyển người"], summary: "Chi tiết tin tuyển + đơn ứng tuyển (đội trưởng thấy tất cả)",
      request: { params: z.object({ id: z.uuid() }) },
      responses: {
        200: json(RecruitPost.extend({ isManager: z.boolean(), applications: z.array(Application), myApplication: Application.nullable(), contacts: z.array(Contact) })),
        404: errors[404],
      },
    }),
    async (c) => {
      const x = await load(c.req.valid("param").id);
      const viewer = c.get("viewer");
      if (x.r.hiddenAt && viewer?.role !== "ADMIN" && viewer?.id !== x.r.captainId) throw notFound("Tin tuyển này đã bị ẩn do vi phạm quy định cộng đồng");
      const team = viewer ? await getTeam(x.r.teamId).catch(() => null) : null;
      const isManager = !!viewer && !!team?.managerIds.includes(viewer.id);
      const apps = await db.select().from(applications).where(eq(applications.postId, x.r.id)).orderBy(desc(applications.createdAt));
      const mine = viewer ? apps.find((a) => a.userId === viewer.id) ?? null : null;
      // Liên hệ: đội trưởng thấy SĐT người được nhận; người được nhận thấy SĐT đội trưởng
      let contacts: z.infer<typeof Contact>[] = [];
      const acceptedIds = apps.filter((a) => a.status === "ACCEPTED").map((a) => a.userId);
      if (isManager && acceptedIds.length) contacts = (await getUsers(acceptedIds)).map((u) => ({ userId: u.id, name: u.fullName, phone: u.phone }));
      else if (mine?.status === "ACCEPTED") contacts = (await getUsers([x.r.captainId])).map((u) => ({ userId: u.id, name: u.fullName, phone: u.phone }));
      return c.json({
        ...toRecruit(x.r, x.accepted, x.applicants), isManager,
        applications: isManager ? apps.filter((a) => a.status !== "WITHDRAWN").map(toApp) : [],
        myApplication: mine ? toApp(mine) : null, contacts,
      }, 200);
    },
  );

  app.use("/recruits", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));
  app.use("/recruits/*", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));

  app.openapi(
    createRoute({
      method: "post", path: "/recruits", tags: ["Tuyển người"], security: bearer,
      summary: "Đăng tin tuyển người — tự báo cho cầu thủ đang tìm đội cùng khu vực, đúng vị trí",
      request: { body: { content: { "application/json": { schema: RecruitPostInput } } } },
      responses: { 201: json(RecruitPost.extend({ notified: z.number() })), 400: errors[400], 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const input = c.req.valid("json");
      if (isPast(input.date, input.startHour)) throw badRequest("Giờ đá phải ở tương lai");
      const team = await requireTeamManager(input.teamId, c.get("user").id);
      const { teamId: _t, ...rest } = input;
      const [r] = await db.insert(recruits).values({ ...rest, teamId: team.id, team: brief(team), captainId: team.captainId }).returning();

      // Báo cho cầu thủ đang bật "Đang tìm đội" ở cùng tỉnh, đúng vị trí cần tuyển
      const wanted = input.positions.includes("ANY") ? [undefined] : input.positions;
      const found = (await Promise.all(wanted.map((pos) =>
        callService<PlayerPublic[]>("auth", `/players?province=${input.province}${pos ? `&position=${pos}` : ""}&limit=50`).catch(() => []),
      ))).flat().filter((p) => !team.memberIds.includes(p.id));
      await notify(found.map((p) => p.id), "RECRUIT_SUGGESTED", `${team.name} đang tuyển ${input.positions.map((p) => POSITION_LABEL[p]).join(", ")}`,
        `${hhmm(r.startHour)} ngày ${fmtDate(r.date)}${r.area ? ` · ${r.area}` : ""}${r.fee ? ` · ${r.fee / 1000}k/người` : " · Miễn phí"}`, `/cap-keo/tuyen/${r.id}`);
      return c.json({ ...toRecruit(r), notified: new Set(found.map((p) => p.id)).size }, 201);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/recruits/{id}/apply", tags: ["Tuyển người"], summary: "Ứng tuyển", security: bearer,
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: ApplicationInput } } } },
      responses: { 201: json(Application), 400: errors[400], 401: errors[401], 404: errors[404], 409: errors[409] },
    }),
    async (c) => {
      const x = await load(c.req.valid("param").id);
      const user = c.get("user");
      const r = toRecruit(x.r, x.accepted, x.applicants);
      if (r.status !== "OPEN") throw badRequest("Tin tuyển đã đủ người hoặc đã đóng", "RECRUIT_CLOSED");
      const team = await getTeam(x.r.teamId);
      if (team.memberIds.includes(user.id)) throw badRequest("Bạn đã ở trong đội này");
      const [me] = await getUsers([user.id]);
      const input = c.req.valid("json");
      const [a] = await db.insert(applications).values({
        postId: x.r.id, userId: user.id, fullName: user.fullName, avatarUrl: user.avatarUrl ?? null, position: input.position, level: me?.level ?? null, message: input.message,
      }).onConflictDoUpdate({ target: [applications.postId, applications.userId], set: { status: "PENDING", position: input.position, message: input.message }, where: eq(applications.status, "WITHDRAWN") })
        .returning();
      if (!a) throw conflict("Bạn đã ứng tuyển tin này rồi", "ALREADY_APPLIED");
      await notify(team.managerIds, "RECRUIT_APPLY", `${user.fullName} muốn đá cho ${team.name}`,
        `Vị trí: ${POSITION_LABEL[input.position]}${input.message ? ` · “${input.message}”` : ""}`, `/cap-keo/tuyen/${x.r.id}`);
      return c.json(toApp(a), 201);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/recruits/{id}/applications/{aid}/{action}", tags: ["Tuyển người"], security: bearer,
      summary: "Đội trưởng nhận / từ chối; người ứng tuyển rút đơn (withdraw). Nhận + addToTeam => thêm vào đội qua Team Service",
      request: {
        params: z.object({ id: z.uuid(), aid: z.uuid(), action: z.enum(["accept", "reject", "withdraw"]) }),
        body: { content: { "application/json": { schema: z.object({ addToTeam: z.boolean().default(false) }) } }, required: false },
      },
      responses: { 200: json(Application), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { id, aid, action } = c.req.valid("param");
      const body = await c.req.json().catch(() => ({}));
      const user = c.get("user");
      const x = await load(id);
      const a = await db.query.applications.findFirst({ where: and(eq(applications.id, aid), eq(applications.postId, id)) });
      if (!a) throw notFound("Không tìm thấy đơn ứng tuyển");
      if (action === "withdraw") {
        if (a.userId !== user.id) throw badRequest("Bạn chỉ rút được đơn của mình");
        const [u] = await db.update(applications).set({ status: "WITHDRAWN" }).where(eq(applications.id, aid)).returning();
        return c.json(toApp(u), 200);
      }
      const team = await requireTeamManager(x.r.teamId, user.id);
      if (a.status !== "PENDING") throw badRequest("Đơn này đã được xử lý");
      if (action === "accept" && x.accepted >= x.r.slots) throw badRequest("Đã nhận đủ người");
      const [u] = await db.update(applications).set({ status: action === "accept" ? "ACCEPTED" : "REJECTED" }).where(eq(applications.id, aid)).returning();
      if (action === "accept") {
        if (x.accepted + 1 >= x.r.slots) await db.update(recruits).set({ status: "FULL" }).where(eq(recruits.id, id));
        if (body?.addToTeam) await callService("team", `/internal/teams/${team.id}/members`, { method: "POST", body: { userId: a.userId } });
        await notify([a.userId], "RECRUIT_ACCEPTED", `✅ ${team.name} đã nhận bạn!`,
          `${hhmm(x.r.startHour)} ngày ${fmtDate(x.r.date)}${body?.addToTeam ? " · Bạn đã được thêm vào đội" : ""}. Xem SĐT đội trưởng để liên hệ.`, `/cap-keo/tuyen/${id}`);
      } else {
        await notify([a.userId], "RECRUIT_REJECTED", `${team.name} đã đủ người`, "Xem các tin tuyển người khác nhé!", "/cap-keo?tab=tuyen");
      }
      return c.json(toApp(u), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/recruits/{id}/close", tags: ["Tuyển người"], summary: "Đóng tin tuyển", security: bearer,
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(RecruitPost), 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const x = await load(c.req.valid("param").id);
      await requireTeamManager(x.r.teamId, c.get("user").id);
      const [u] = await db.update(recruits).set({ status: "CLOSED" }).where(eq(recruits.id, x.r.id)).returning();
      return c.json(toRecruit(u, x.accepted, x.applicants), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "get", path: "/me/applications", tags: ["Tuyển người"], summary: "Các đơn ứng tuyển của tôi", security: bearer,
      responses: { 200: json(z.array(RecruitPost.extend({ myApplication: Application }))), 401: errors[401] },
    }),
    async (c) => {
      const rows = await db.select({ a: applications, r: recruits }).from(applications).innerJoin(recruits, eq(recruits.id, applications.postId))
        .where(eq(applications.userId, c.get("user").id)).orderBy(desc(recruits.date)).limit(50);
      return c.json(rows.filter((x) => x.a.status !== "WITHDRAWN").map((x) => ({ ...toRecruit(x.r), myApplication: toApp(x.a) })), 200);
    },
  );
}
