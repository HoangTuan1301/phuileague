/** Cáp kèo: đăng kèo tìm đối, nhận kèo, chốt kèo, kết quả & uy tín. */
import { createRoute, type OpenAPIHono, z } from "@hono/zod-openapi";
import {
  FIELD_TYPE_LABEL, FIELD_TYPES, LEVELS, MATCH_STATUSES, MatchPost, MatchPostInput, MatchRequest, MatchRequestInput,
  MatchReviewInput, PROVINCE_CODES, todayVN,
} from "@sanbong/shared";
import {
  type AppEnv, badRequest, bearer, callService, conflict, errors, forbidden, json, notFound, optionalAuth, requireAuth,
} from "@sanbong/shared/server";
import { and, asc, desc, eq, gte, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db, matchReviews, posts, requests } from "./db";
import { brief, fmtDate, getTeam, getUsers, hhmm, isPast, nearbyLevels, notify, requireTeamManager } from "./lib";

type PostRow = typeof posts.$inferSelect;
// Ghi rõ tên bảng: trong truy vấn con, cột "id" không ghi tên bảng sẽ bị hiểu nhầm là requests.id
const reqCount = sql<number>`(select count(*)::int from "match"."requests" r where r.post_id = "match"."posts"."id" and r.status = 'PENDING')`;

const toPost = (p: PostRow, requestCount = 0): MatchPost => ({
  id: p.id, team: p.team, captainId: p.captainId, province: p.province, area: p.area, date: p.date, startHour: p.startHour,
  duration: p.duration, pitchType: p.pitchType, deal: p.deal, hasVenue: p.hasVenue, venueName: p.venueName, note: p.note,
  // Kèo OPEN đã qua giờ đá => coi như hết hạn (không cần cron job)
  status: p.status === "OPEN" && isPast(p.date, p.startHour) ? "EXPIRED" : p.status,
  opponent: p.opponent ?? null, requestCount, createdAt: p.createdAt.toISOString(),
});
const toRequest = (r: typeof requests.$inferSelect): MatchRequest => ({
  id: r.id, postId: r.postId, team: r.team, captainId: r.captainId, message: r.message, status: r.status, createdAt: r.createdAt.toISOString(),
});

async function loadPost(id: string) {
  const p = await db.query.posts.findFirst({ where: eq(posts.id, id) });
  if (!p) throw notFound("Không tìm thấy kèo");
  return p;
}

const Contact = z.object({ teamName: z.string(), name: z.string(), phone: z.string() });
const PostDetail = MatchPost.extend({
  viewerTeamIds: z.array(z.string()).describe("Các đội của người xem có quyền quản lý liên quan tới kèo"),
  isHost: z.boolean(), isOpponent: z.boolean(),
  requests: z.array(MatchRequest).describe("Chỉ đội đăng kèo thấy"),
  myRequest: MatchRequest.nullable(),
  contacts: z.array(Contact).describe("SĐT 2 đội trưởng — chỉ hiện với 2 đội sau khi chốt kèo"),
  reviews: z.array(z.object({ teamId: z.string(), goalsFor: z.number(), goalsAgainst: z.number(), rating: z.number(), comment: z.string(), opponentShowedUp: z.boolean() })),
});

export function registerPosts(app: OpenAPIHono<AppEnv>) {
  app.openapi(
    createRoute({
      method: "get", path: "/posts", tags: ["Cáp kèo"], summary: "Bảng kèo đang tìm đối (mặc định: từ hôm nay trở đi)",
      request: {
        query: z.object({
          province: z.enum(PROVINCE_CODES).optional(), date: z.string().optional(), level: z.enum(LEVELS).optional(),
          pitchType: z.enum(FIELD_TYPES).optional(), teamId: z.string().optional(), status: z.enum(MATCH_STATUSES).default("OPEN"),
          limit: z.coerce.number().int().min(1).max(100).default(40),
        }),
      },
      responses: { 200: json(z.array(MatchPost)) },
    }),
    async (c) => {
      const q = c.req.valid("query");
      const where: SQL[] = [eq(posts.status, q.status), gte(posts.date, todayVN()), isNull(posts.hiddenAt)];
      if (q.province) where.push(eq(posts.province, q.province));
      if (q.date) where.push(eq(posts.date, q.date));
      if (q.level) where.push(sql`${posts.team}->>'level' = ${q.level}`);
      if (q.pitchType) where.push(eq(posts.pitchType, q.pitchType));
      if (q.teamId) where.push(eq(posts.teamId, q.teamId));
      const rows = await db.select({ p: posts, n: reqCount }).from(posts).where(and(...where)).orderBy(asc(posts.date), asc(posts.startHour)).limit(q.limit);
      return c.json(rows.map((r) => toPost(r.p, r.n)).filter((p) => q.status !== "OPEN" || p.status === "OPEN"), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "get", path: "/teams/{teamId}/matches", tags: ["Cáp kèo"], summary: "Lịch sử & lịch thi đấu của một đội (đã chốt đối)",
      request: { params: z.object({ teamId: z.uuid() }) },
      responses: { 200: json(z.array(MatchPost.extend({ score: z.tuple([z.number(), z.number()]).nullable() }))) },
    }),
    async (c) => {
      const { teamId } = c.req.valid("param");
      const rows = await db.select({ p: posts, n: reqCount }).from(posts)
        .where(and(or(eq(posts.teamId, teamId), eq(posts.opponentTeamId, teamId)), inArray(posts.status, ["MATCHED", "COMPLETED"])))
        .orderBy(desc(posts.date), desc(posts.startHour)).limit(20);
      const ids = rows.map((r) => r.p.id);
      const revs = ids.length ? await db.select().from(matchReviews).where(inArray(matchReviews.postId, ids)) : [];
      return c.json(rows.map(({ p, n }) => {
        // Ưu tiên tỷ số do đội chủ báo; quy về góc nhìn đội chủ (host – khách)
        const host = revs.find((r) => r.postId === p.id && r.teamId === p.teamId);
        const guest = revs.find((r) => r.postId === p.id && r.teamId !== p.teamId);
        const score: [number, number] | null = host ? [host.goalsFor, host.goalsAgainst] : guest ? [guest.goalsAgainst, guest.goalsFor] : null;
        return { ...toPost(p, n), score };
      }), 200);
    },
  );

  app.use("/posts/:id", optionalAuth);
  app.openapi(
    createRoute({
      method: "get", path: "/posts/{id}", tags: ["Cáp kèo"], summary: "Chi tiết kèo (đội đăng thấy danh sách đội xin nhận kèo)",
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(PostDetail), 404: errors[404] },
    }),
    async (c) => {
      const p = await loadPost(c.req.valid("param").id);
      const viewer = c.get("viewer");
      if (p.hiddenAt && viewer?.role !== "ADMIN" && viewer?.id !== p.captainId) throw notFound("Kèo này đã bị ẩn do vi phạm quy định cộng đồng");
      const [host, opp, reqs, reviews] = await Promise.all([
        viewer ? getTeam(p.teamId).catch(() => null) : null,
        viewer && p.opponentTeamId ? getTeam(p.opponentTeamId).catch(() => null) : null,
        db.select().from(requests).where(eq(requests.postId, p.id)).orderBy(desc(requests.createdAt)),
        db.select().from(matchReviews).where(eq(matchReviews.postId, p.id)),
      ]);
      const isHost = !!viewer && !!host?.managerIds.includes(viewer.id);
      const isOpponent = !!viewer && !!opp?.managerIds.includes(viewer.id);
      const myRequest = viewer ? reqs.find((r) => r.captainId === viewer.id && r.status !== "WITHDRAWN") ?? null : null;
      let contacts: z.infer<typeof Contact>[] = [];
      if ((isHost || isOpponent) && p.opponentCaptainId && p.status !== "CANCELLED") {
        const us = await getUsers([p.captainId, p.opponentCaptainId]);
        contacts = [[p.captainId, p.team.name], [p.opponentCaptainId, p.opponent?.name ?? ""]].map(([id, teamName]) => {
          const u = us.find((x) => x.id === id);
          return { teamName, name: u?.fullName ?? "", phone: u?.phone ?? "" };
        });
      }
      return c.json({
        ...toPost(p, reqs.filter((r) => r.status === "PENDING").length),
        viewerTeamIds: [isHost ? p.teamId : null, isOpponent ? p.opponentTeamId : null].filter((x): x is string => !!x),
        isHost, isOpponent,
        requests: isHost ? reqs.filter((r) => r.status !== "WITHDRAWN").map(toRequest) : [],
        myRequest: myRequest ? toRequest(myRequest) : null,
        contacts,
        reviews: reviews.map((r) => ({ teamId: r.teamId, goalsFor: r.goalsFor, goalsAgainst: r.goalsAgainst, rating: r.rating, comment: r.comment, opponentShowedUp: r.opponentShowedUp })),
      }, 200);
    },
  );

  app.use("/posts", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));
  app.use("/posts/*", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));

  app.openapi(
    createRoute({
      method: "post", path: "/posts", tags: ["Cáp kèo"], security: bearer,
      summary: "Đăng kèo tìm đối — hệ thống tự thông báo cho các đội cùng khu vực, trình độ gần nhau",
      request: { body: { content: { "application/json": { schema: MatchPostInput } } } },
      responses: { 201: json(MatchPost.extend({ notified: z.number() })), 400: errors[400], 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const input = c.req.valid("json");
      const user = c.get("user");
      if (isPast(input.date, input.startHour)) throw badRequest("Giờ đá phải ở tương lai");
      const team = await requireTeamManager(input.teamId, user.id);
      const open = await db.select({ n: sql<number>`count(*)::int` }).from(posts)
        .where(and(eq(posts.teamId, team.id), eq(posts.status, "OPEN"), gte(posts.date, todayVN())));
      if (open[0].n >= 5) throw badRequest("Mỗi đội chỉ mở tối đa 5 kèo cùng lúc");
      const { teamId: _t, ...rest } = input;
      const [p] = await db.insert(posts).values({ ...rest, teamId: team.id, team: brief(team), captainId: team.captainId }).returning();

      // GHÉP TỰ ĐỘNG: báo cho đội trưởng các đội cùng tỉnh, trình độ ±1 bậc (thay cho việc đăng bài lên group rồi chờ)
      const candidates = await callService<{ id: string; captainId: string }[]>(
        "team", `/internal/teams?province=${p.province}&levels=${nearbyLevels(team.level).join(",")}&excludeId=${team.id}`,
      ).catch(() => []);
      const targets = [...new Set(candidates.map((t) => t.captainId).filter((id) => !team.memberIds.includes(id)))];
      await notify(
        targets, "MATCH_SUGGESTED",
        `Kèo mới phù hợp: ${team.name} tìm đối`,
        `${FIELD_TYPE_LABEL[p.pitchType]} · ${hhmm(p.startHour)} ngày ${fmtDate(p.date)}${p.area ? ` · ${p.area}` : ""}`, `/cap-keo/${p.id}`,
      );
      return c.json({ ...toPost(p), notified: targets.length }, 201);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/posts/{id}/requests", tags: ["Cáp kèo"], summary: "Nhận kèo (gửi lời mời đá cho đội đăng kèo)", security: bearer,
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: MatchRequestInput } } } },
      responses: { 201: json(MatchRequest), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
    }),
    async (c) => {
      const p = await loadPost(c.req.valid("param").id);
      const { teamId, message } = c.req.valid("json");
      if (p.status !== "OPEN" || isPast(p.date, p.startHour)) throw badRequest("Kèo này không còn nhận đối", "POST_CLOSED");
      if (teamId === p.teamId) throw badRequest("Không thể tự nhận kèo của đội mình");
      const team = await requireTeamManager(teamId, c.get("user").id);
      const [r] = await db.insert(requests).values({ postId: p.id, teamId: team.id, team: brief(team), captainId: c.get("user").id, message })
        .onConflictDoUpdate({ target: [requests.postId, requests.teamId], set: { status: "PENDING", message, createdAt: new Date() }, where: eq(requests.status, "WITHDRAWN") })
        .returning();
      if (!r) throw conflict("Đội của bạn đã nhận kèo này rồi", "ALREADY_REQUESTED");
      const host = await getTeam(p.teamId);
      await notify(host.managerIds, "MATCH_REQUEST", `${team.name} muốn nhận kèo của ${p.team.name}`,
        `Uy tín ${team.reputation.toFixed(1)}★ · ${team.played} trận${message ? ` · “${message}”` : ""}`, `/cap-keo/${p.id}`);
      return c.json(toRequest(r), 201);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/posts/{id}/requests/{rid}/{action}", tags: ["Cáp kèo"], security: bearer,
      summary: "Đội đăng kèo chọn đối (accept) hoặc từ chối (reject); đội nhận kèo rút lại (withdraw)",
      request: { params: z.object({ id: z.uuid(), rid: z.uuid(), action: z.enum(["accept", "reject", "withdraw"]) }) },
      responses: { 200: json(MatchPost), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { id, rid, action } = c.req.valid("param");
      const user = c.get("user");
      const p = await loadPost(id);
      const r = await db.query.requests.findFirst({ where: and(eq(requests.id, rid), eq(requests.postId, id)) });
      if (!r) throw notFound("Không tìm thấy lời nhận kèo");

      if (action === "withdraw") {
        const t = await requireTeamManager(r.teamId, user.id);
        if (r.status !== "PENDING") throw badRequest("Chỉ rút được lời nhận kèo đang chờ");
        await db.update(requests).set({ status: "WITHDRAWN" }).where(eq(requests.id, rid));
        void t;
        return c.json(toPost(await loadPost(id)), 200);
      }

      const host = await requireTeamManager(p.teamId, user.id);
      if (r.status !== "PENDING") throw badRequest("Lời nhận kèo này đã được xử lý");
      if (action === "reject") {
        await db.update(requests).set({ status: "REJECTED" }).where(eq(requests.id, rid));
        await notify([r.captainId], "MATCH_REJECTED", `${p.team.name} đã chọn đối khác`, `Kèo ${hhmm(p.startHour)} ngày ${fmtDate(p.date)}. Xem các kèo khác nhé!`, "/cap-keo");
        return c.json(toPost(p), 200);
      }

      if (p.status !== "OPEN" || isPast(p.date, p.startHour)) throw badRequest("Kèo này đã chốt hoặc đã hết hạn", "POST_CLOSED");
      const others = await db.transaction(async (tx) => {
        const [u] = await tx.update(posts)
          .set({ status: "MATCHED", opponentTeamId: r.teamId, opponent: r.team, opponentCaptainId: r.captainId })
          .where(and(eq(posts.id, id), eq(posts.status, "OPEN"))).returning();
        if (!u) throw conflict("Kèo vừa được chốt bởi người khác", "POST_CLOSED");
        await tx.update(requests).set({ status: "ACCEPTED" }).where(eq(requests.id, rid));
        return tx.update(requests).set({ status: "REJECTED" })
          .where(and(eq(requests.postId, id), ne(requests.id, rid), eq(requests.status, "PENDING"))).returning({ captainId: requests.captainId });
      });
      const opp = await getTeam(r.teamId).catch(() => null);
      await Promise.all([
        notify(opp?.managerIds ?? [r.captainId], "MATCH_ACCEPTED", `🎉 Chốt kèo với ${host.name}!`,
          `${hhmm(p.startHour)} ngày ${fmtDate(p.date)}. Xem SĐT đội trưởng để liên hệ.`, `/cap-keo/${p.id}`),
        notify(others.map((o) => o.captainId), "MATCH_REJECTED", `${p.team.name} đã chọn đối khác`, `Kèo ${hhmm(p.startHour)} ngày ${fmtDate(p.date)}.`, "/cap-keo"),
      ]);
      return c.json(toPost(await loadPost(id)), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/posts/{id}/cancel", tags: ["Cáp kèo"], summary: "Hủy kèo (đội đăng kèo)", security: bearer,
      request: { params: z.object({ id: z.uuid() }) },
      responses: { 200: json(MatchPost), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const p = await loadPost(c.req.valid("param").id);
      await requireTeamManager(p.teamId, c.get("user").id);
      if (!["OPEN", "MATCHED"].includes(p.status) || isPast(p.date, p.startHour)) throw badRequest("Không thể hủy kèo này");
      const [u] = await db.update(posts).set({ status: "CANCELLED" }).where(eq(posts.id, p.id)).returning();
      const pending = await db.update(requests).set({ status: "REJECTED" }).where(and(eq(requests.postId, p.id), eq(requests.status, "PENDING"))).returning({ captainId: requests.captainId });
      await notify([p.opponentCaptainId ?? "", ...pending.map((x) => x.captainId)], "MATCH_CANCELLED", `${p.team.name} đã hủy kèo`, `Kèo ${hhmm(p.startHour)} ngày ${fmtDate(p.date)}.`, `/cap-keo/${p.id}`);
      return c.json(toPost(u), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/posts/{id}/review", tags: ["Cáp kèo"], security: bearer,
      summary: "Sau trận: báo tỷ số & chấm uy tín đội bạn (bùng kèo => 1 sao). Team Service cập nhật thành tích & uy tín",
      request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: MatchReviewInput } } } },
      responses: { 200: json(MatchPost), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
    }),
    async (c) => {
      const p = await loadPost(c.req.valid("param").id);
      const input = c.req.valid("json");
      if (!p.opponentTeamId || !["MATCHED", "COMPLETED"].includes(p.status)) throw badRequest("Kèo chưa được chốt");
      if (![p.teamId, p.opponentTeamId].includes(input.teamId)) throw forbidden("Đội của bạn không tham gia kèo này");
      if (!isPast(p.date, p.startHour + p.duration)) throw badRequest("Bạn có thể báo kết quả sau khi trận đấu kết thúc", "NOT_PLAYED");
      await requireTeamManager(input.teamId, c.get("user").id);
      const otherId = input.teamId === p.teamId ? p.opponentTeamId : p.teamId;

      const [row] = await db.insert(matchReviews).values({ ...input, postId: p.id }).onConflictDoNothing().returning();
      if (!row) throw conflict("Đội của bạn đã gửi kết quả trận này rồi", "ALREADY_REVIEWED");
      const result = !input.opponentShowedUp ? "W" : input.goalsFor > input.goalsAgainst ? "W" : input.goalsFor < input.goalsAgainst ? "L" : "D";
      // Đội bạn bùng kèo => chỉ 1 sao uy tín, đội mình tính thắng
      const rating = input.opponentShowedUp ? input.rating : 1;
      await Promise.all([
        callService("team", `/internal/teams/${input.teamId}/match-result`, { method: "POST", body: { result, rating: null } }),
        callService("team", `/internal/teams/${otherId}/match-result`, { method: "POST", body: { result: null, rating } }),
      ]);
      await db.update(posts).set({ status: "COMPLETED" }).where(eq(posts.id, p.id));
      const other = await getTeam(otherId).catch(() => null);
      await notify(other?.managerIds ?? [], "MATCH_REVIEWED", `Đội bạn đã báo kết quả trận ${p.team.name} – ${p.opponent?.name}`,
        `Tỷ số ${input.goalsFor}-${input.goalsAgainst} · chấm ${rating}★ uy tín cho đội bạn. Hãy báo kết quả & đánh giá lại nhé.`, `/cap-keo/${p.id}`);
      return c.json(toPost(await loadPost(p.id)), 200);
    },
  );

  app.use("/me/*", requireAuth());
  app.openapi(
    createRoute({
      method: "get", path: "/me/posts", tags: ["Cáp kèo"], summary: "Kèo của các đội tôi quản lý + kèo đội tôi đã nhận", security: bearer,
      request: { query: z.object({ teamIds: z.string().describe("id các đội của tôi, phân tách bằng dấu phẩy") }) },
      responses: { 200: json(z.object({ hosting: z.array(MatchPost), requested: z.array(MatchPost.extend({ myRequestStatus: z.string(), myTeamId: z.string() })) })), 401: errors[401] },
    }),
    async (c) => {
      const ids = c.req.valid("query").teamIds.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x));
      if (!ids.length) return c.json({ hosting: [], requested: [] }, 200);
      const [hosting, reqs] = await Promise.all([
        db.select({ p: posts, n: reqCount }).from(posts).where(or(inArray(posts.teamId, ids), inArray(posts.opponentTeamId, ids))).orderBy(desc(posts.date)).limit(50),
        db.select({ r: requests, p: posts }).from(requests).innerJoin(posts, eq(posts.id, requests.postId))
          .where(and(inArray(requests.teamId, ids), ne(requests.status, "WITHDRAWN"))).orderBy(desc(posts.date)).limit(50),
      ]);
      return c.json({
        hosting: hosting.map((h) => toPost(h.p, h.n)),
        requested: reqs.filter((x) => x.r.status !== "ACCEPTED").map((x) => ({ ...toPost(x.p), myRequestStatus: x.r.status, myTeamId: x.r.teamId })),
      }, 200);
    },
  );
}
