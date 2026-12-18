import { createRoute, z } from "@hono/zod-openapi";
import { Broadcast, BROADCAST_AUDIENCE_LABEL, BroadcastInput, InboxItem, InboxPushInput, provinceByCode } from "@sanbong/shared";
import { badRequest, bearer, callService, createServiceApp, errors, internal, json, requireAuth, requireInternal, requirePerm } from "@sanbong/shared/server";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { broadcasts, db, inbox, logs } from "./db";
import { bookingConfirmed, type BookingConfirmedData } from "./templates";

const app = createServiceApp("notification", "Thông báo: email (Resend) và thông báo trong web (chuông) cho người dùng.");

async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { status: "LOGGED" as const };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM || "Sân Bóng <onboarding@resend.dev>", to, subject, html }),
  });
  if (!res.ok) return { status: "FAILED" as const, error: await res.text() };
  return { status: "SENT" as const };
}

const NotifyInput = z.object({
  type: z.enum(["BOOKING_CONFIRMED"]),
  to: z.email(),
  data: z.record(z.string(), z.unknown()),
});
const Log = z.object({
  id: z.string(), type: z.string(), to: z.string(), subject: z.string(), status: z.string(), createdAt: z.string(),
});

app.use("/internal/*", requireInternal);
app.openapi(
  createRoute({
    method: "post", path: "/internal/notify", tags: ["Nội bộ"], summary: "Gửi thông báo (service-to-service)", security: internal,
    request: { body: { content: { "application/json": { schema: NotifyInput } } } },
    responses: { 202: json(z.object({ id: z.string(), status: z.string() }), "Đã tiếp nhận"), 400: errors[400], 403: errors[403] },
  }),
  async (c) => {
    const { type, to, data } = c.req.valid("json");
    const { subject, html } = bookingConfirmed(data as unknown as BookingConfirmedData);
    const result = await sendEmail(to, subject, html).catch((e: Error) => ({ status: "FAILED" as const, error: e.message }));
    const [log] = await db.insert(logs).values({
      type, to, subject, data, status: result.status, error: "error" in result ? result.error : null,
    }).returning();
    if (result.status === "LOGGED") console.log(`📧 [LOG] ${to}: ${subject}`);
    return c.json({ id: log.id, status: log.status }, 202);
  },
);

app.use("/logs", requireAuth("ADMIN", "OWNER"));
app.openapi(
  createRoute({
    method: "get", path: "/logs", tags: ["Quản trị"], summary: "Nhật ký thông báo gần đây", security: bearer,
    responses: { 200: json(z.array(Log)), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const rows = await db.select().from(logs).orderBy(desc(logs.createdAt)).limit(50);
    return c.json(rows.map((r) => ({ id: r.id, type: r.type, to: r.to, subject: r.subject, status: r.status, createdAt: r.createdAt.toISOString() })), 200);
  },
);

/* ------------------------------------------------------------------ */
/* Thông báo trong web                                                 */
/* ------------------------------------------------------------------ */
const toItem = (r: typeof inbox.$inferSelect): InboxItem => ({
  id: r.id, type: r.type, title: r.title, body: r.body, link: r.link,
  readAt: r.readAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString(),
});

app.openapi(
  createRoute({
    method: "post", path: "/internal/inbox", tags: ["Nội bộ"], summary: "Gửi thông báo trong web cho nhiều người (service-to-service)", security: internal,
    request: { body: { content: { "application/json": { schema: InboxPushInput } } } },
    responses: { 202: json(z.object({ sent: z.number() }), "Đã gửi"), 400: errors[400], 403: errors[403] },
  }),
  async (c) => {
    const { userIds, ...msg } = c.req.valid("json");
    const unique = [...new Set(userIds)];
    await db.insert(inbox).values(unique.map((userId) => ({ userId, ...msg })));
    return c.json({ sent: unique.length }, 202);
  },
);

app.use("/inbox", requireAuth());
app.use("/inbox/*", requireAuth());
app.openapi(
  createRoute({
    method: "get", path: "/inbox", tags: ["Thông báo"], summary: "Thông báo của tôi + số chưa đọc", security: bearer,
    request: { query: z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }) },
    responses: { 200: json(z.object({ unread: z.number(), items: z.array(InboxItem) })), 401: errors[401] },
  }),
  async (c) => {
    const uid = c.get("user").id;
    const [items, unread] = await Promise.all([
      db.select().from(inbox).where(eq(inbox.userId, uid)).orderBy(desc(inbox.createdAt)).limit(c.req.valid("query").limit),
      db.select({ n: sql<number>`count(*)::int` }).from(inbox).where(and(eq(inbox.userId, uid), isNull(inbox.readAt))),
    ]);
    return c.json({ unread: unread[0].n, items: items.map(toItem) }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/inbox/read", tags: ["Thông báo"], summary: "Đánh dấu đã đọc (1 thông báo hoặc tất cả)", security: bearer,
    request: { body: { content: { "application/json": { schema: z.object({ id: z.uuid().optional() }) } } } },
    responses: { 200: json(z.object({ ok: z.boolean() })), 401: errors[401] },
  }),
  async (c) => {
    const { id } = c.req.valid("json");
    const where = [eq(inbox.userId, c.get("user").id), isNull(inbox.readAt)];
    if (id) where.push(eq(inbox.id, id));
    await db.update(inbox).set({ readAt: new Date() }).where(and(...where));
    return c.json({ ok: true }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* Quản trị: thông báo hàng loạt                                        */
/* ------------------------------------------------------------------ */
const toBroadcast = (b: typeof broadcasts.$inferSelect): Broadcast => ({
  id: b.id, audience: b.audience, province: b.province, title: b.title, body: b.body, link: b.link,
  recipients: b.recipients, sentById: b.sentById, sentByName: b.sentByName, createdAt: b.createdAt.toISOString(),
});
/** Hỏi Auth Service (chủ sở hữu dữ liệu người dùng) danh sách người nhận. */
const recipients = (audience: string, province: string | null, countOnly: boolean) => {
  const qs = new URLSearchParams({ countOnly: countOnly ? "1" : "0" });
  if (audience !== "ALL") qs.set("role", audience);
  if (province) qs.set("province", province);
  return callService<{ count: number; ids: string[] }>("auth", `/internal/user-ids?${qs}`, { timeoutMs: 15000 });
};

app.use("/admin/broadcasts", requirePerm("notify.broadcast"));
app.use("/admin/broadcasts/*", requirePerm("notify.broadcast"));
app.openapi(
  createRoute({
    method: "get", path: "/admin/broadcasts", tags: ["Quản trị"], security: bearer, summary: "Lịch sử thông báo hàng loạt",
    responses: { 200: json(z.array(Broadcast)), 401: errors[401], 403: errors[403] },
  }),
  async (c) => c.json((await db.select().from(broadcasts).orderBy(desc(broadcasts.createdAt)).limit(50)).map(toBroadcast), 200),
);
app.openapi(
  createRoute({
    method: "get", path: "/admin/broadcasts/preview", tags: ["Quản trị"], security: bearer, summary: "Đếm số người sẽ nhận (trước khi gửi)",
    request: { query: z.object({ audience: z.enum(["ALL", "CUSTOMER", "OWNER", "ADMIN"]), province: z.string().optional() }) },
    responses: { 200: json(z.object({ count: z.number() })), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const q = c.req.valid("query");
    return c.json({ count: (await recipients(q.audience, q.province ?? null, true)).count }, 200);
  },
);
app.openapi(
  createRoute({
    method: "post", path: "/admin/broadcasts", tags: ["Quản trị"], security: bearer, summary: "Gửi thông báo vào chuông của nhiều người cùng lúc",
    request: { body: { content: { "application/json": { schema: BroadcastInput } } } },
    responses: { 201: json(Broadcast), 400: errors[400], 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const input = c.req.valid("json");
    if (input.province && !provinceByCode(input.province)) throw badRequest("Tỉnh/thành không hợp lệ");
    const { ids } = await recipients(input.audience, input.province, false);
    if (!ids.length) throw badRequest("Không có người nhận nào khớp đối tượng đã chọn");
    for (let i = 0; i < ids.length; i += 500) {
      await db.insert(inbox).values(ids.slice(i, i + 500).map((userId) => ({ userId, type: "BROADCAST", title: input.title, body: input.body, link: input.link })));
    }
    const user = c.get("user");
    const [b] = await db.insert(broadcasts).values({ ...input, recipients: ids.length, sentById: user.id, sentByName: user.fullName }).returning();
    const who = `${BROADCAST_AUDIENCE_LABEL[input.audience]}${input.province ? ` · ${provinceByCode(input.province)?.name}` : ""}`;
    await callService("auth", "/internal/audit", {
      method: "POST", timeoutMs: 5000,
      body: { actorId: user.id, actorName: user.fullName, action: "BROADCAST", targetType: "broadcast", targetId: b.id,
        targetLabel: `${who} (${ids.length} người)`, reason: input.title, ip: c.req.header("x-forwarded-for") ?? null },
    }).catch((e) => console.warn("[notification] ghi nhật ký thất bại:", e.message));
    return c.json(toBroadcast(b), 201);
  },
);

export default app;
