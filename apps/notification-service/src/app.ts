import { createRoute, z } from "@hono/zod-openapi";
import { InboxItem, InboxPushInput } from "@sanbong/shared";
import { bearer, createServiceApp, errors, internal, json, requireAuth, requireInternal } from "@sanbong/shared/server";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, inbox, logs } from "./db";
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

export default app;
