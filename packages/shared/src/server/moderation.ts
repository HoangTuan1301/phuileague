/**
 * BÁO CÁO VI PHẠM — dùng chung cho các service sở hữu nội dung (Venue: đánh giá, Match: kèo & tin tuyển, Team: đội bóng).
 * Mỗi service tự lưu báo cáo của nội dung mình trong schema riêng; admin xem gộp ở web.
 * Ẩn nội dung = service đó đặt hidden_at; mọi danh sách công khai bỏ qua nội dung đã ẩn.
 */
import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { index, type PgSchema, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { REPORT_REASONS, REPORT_TARGETS, ReportGroup, ReportInput, type ReportTarget } from "../admin";
import { badRequest, conflict, notFound } from "./errors";
import { callService } from "./http";
import type { AppEnv } from "./middleware";
import { requireAuth, requirePerm } from "./middleware";
import { bearer, errors, json } from "./respond";

export function reportsTable(schema: PgSchema) {
  return schema.table(
    "reports",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      targetType: text("target_type").notNull(),
      targetId: uuid("target_id").notNull(),
      reason: text("reason").notNull(),
      note: text("note").notNull().default(""),
      reporterId: uuid("reporter_id").notNull(),
      reporterName: text("reporter_name").notNull(),
      /** OPEN: chờ xử lý · HIDDEN: đã ẩn nội dung · DISMISSED: giữ lại (không vi phạm) */
      status: text("status", { enum: ["OPEN", "HIDDEN", "DISMISSED"] }).notNull().default("OPEN"),
      resolvedById: uuid("resolved_by_id"),
      resolvedByName: text("resolved_by_name"),
      resolution: text("resolution"),
      resolvedAt: timestamp("resolved_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      index("reports_status_idx").on(t.status, t.createdAt),
      uniqueIndex("reports_once_uq").on(t.targetType, t.targetId, t.reporterId),
    ],
  );
}
type Table = ReturnType<typeof reportsTable>;

/** Cách một service đọc / ẩn nội dung của mình. */
export type TargetAdapter = {
  find: (id: string) => Promise<{
    label: string; excerpt: string; link: string; ownerId: string | null; ownerName: string; hidden: boolean;
  } | null | undefined>;
  setHidden: (id: string, hidden: boolean) => Promise<void>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

const audit = (body: Record<string, unknown>) =>
  callService("auth", "/internal/audit", { method: "POST", timeoutMs: 5000, body })
    .catch((e) => console.warn("[moderation] ghi nhật ký thất bại:", e.message));
const notify = (userIds: string[], title: string, body: string, link: string | null = null) =>
  userIds.length
    ? callService("notification", "/internal/inbox", { method: "POST", timeoutMs: 5000, body: { userIds, type: "MODERATION", title, body, link } })
      .catch((e) => console.warn("[moderation] gửi thông báo thất bại:", e.message))
    : Promise.resolve();

const TYPE_VI: Record<ReportTarget, string> = { REVIEW: "đánh giá", POST: "kèo", RECRUIT: "tin tuyển người", TEAM: "đội bóng" };

export function mountModeration(app: OpenAPIHono<AppEnv>, db: Db, table: Table, targets: Partial<Record<ReportTarget, TargetAdapter>>) {
  const types = Object.keys(targets) as ReportTarget[];

  app.use("/reports", requireAuth());
  app.openapi(
    createRoute({
      method: "post", path: "/reports", tags: ["Báo cáo vi phạm"], security: bearer, summary: "Báo cáo một nội dung vi phạm",
      request: { body: { content: { "application/json": { schema: ReportInput } } } },
      responses: { 201: json(z.object({ ok: z.boolean() })), 400: errors[400], 401: errors[401], 404: errors[404], 409: errors[409] },
    }),
    async (c) => {
      const input = c.req.valid("json");
      const adapter = targets[input.targetType];
      if (!adapter) throw badRequest("Service này không nhận báo cáo loại nội dung đó");
      const target = await adapter.find(input.targetId);
      if (!target) throw notFound("Không tìm thấy nội dung");
      const user = c.get("user");
      if (target.ownerId === user.id) throw badRequest("Bạn không thể báo cáo nội dung của chính mình");
      const [row] = await db.insert(table).values({ ...input, note: input.note.trim(), reporterId: user.id, reporterName: user.fullName })
        .onConflictDoNothing().returning();
      if (!row) throw conflict("Bạn đã báo cáo nội dung này rồi, quản trị viên sẽ sớm xem xét", "ALREADY_REPORTED");
      return c.json({ ok: true }, 201);
    },
  );

  app.use("/admin/reports", requirePerm("content.moderate"));
  app.use("/admin/reports/*", requirePerm("content.moderate"));
  app.openapi(
    createRoute({
      method: "get", path: "/admin/reports", tags: ["Báo cáo vi phạm"], security: bearer,
      summary: "Báo cáo gộp theo từng nội dung (OPEN: chờ xử lý, HIDDEN: đã ẩn, DISMISSED: đã giữ lại)",
      request: { query: z.object({ status: z.enum(["OPEN", "HIDDEN", "DISMISSED"]).default("OPEN") }) },
      responses: { 200: json(z.object({ items: z.array(ReportGroup), open: z.number() })), 401: errors[401], 403: errors[403] },
    }),
    async (c) => {
      const { status } = c.req.valid("query");
      const [rows, [{ open }]] = await Promise.all([
        db.select().from(table).where(and(eq(table.status, status), inArray(table.targetType, types))).orderBy(desc(table.createdAt)).limit(500),
        db.select({ open: sql<number>`count(distinct (${table.targetType}, ${table.targetId}))::int` }).from(table)
          .where(and(eq(table.status, "OPEN"), inArray(table.targetType, types))),
      ]);
      const groups = new Map<string, (typeof table.$inferSelect)[]>();
      for (const r of rows as (typeof table.$inferSelect)[]) {
        const k = `${r.targetType}:${r.targetId}`;
        groups.set(k, [...(groups.get(k) ?? []), r]);
      }
      const items: ReportGroup[] = [];
      for (const [, rs] of groups) {
        const first = rs[0];
        const t = await targets[first.targetType as ReportTarget]!.find(first.targetId);
        const reasons: Record<string, number> = {};
        for (const r of rs) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
        items.push({
          key: `${first.targetType}:${first.targetId}`, targetType: first.targetType as ReportTarget, targetId: first.targetId,
          label: t?.label ?? "(Nội dung đã bị xóa)", excerpt: t?.excerpt ?? "", link: t?.link ?? null,
          ownerId: t?.ownerId ?? null, ownerName: t?.ownerName ?? "", status, count: rs.length, reasons,
          reports: rs.map((r) => ({ reporterName: r.reporterName, reason: r.reason, note: r.note, createdAt: r.createdAt.toISOString() })),
          lastAt: rs[0].createdAt.toISOString(),
          resolvedByName: first.resolvedByName, resolution: first.resolution, resolvedAt: first.resolvedAt?.toISOString() ?? null,
        });
      }
      items.sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt));
      return c.json({ items, open }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post", path: "/admin/reports/resolve", tags: ["Báo cáo vi phạm"], security: bearer,
      summary: "Xử lý mọi báo cáo của một nội dung: HIDE (ẩn), DISMISS (giữ lại), RESTORE (hiện lại nội dung đã ẩn)",
      request: { body: { content: { "application/json": { schema: z.object({
        targetType: z.enum(REPORT_TARGETS), targetId: z.uuid(), action: z.enum(["HIDE", "DISMISS", "RESTORE"]),
        note: z.string().trim().max(300).default(""),
      }) } } } },
      responses: { 200: json(z.object({ ok: z.boolean(), ownerId: z.string().nullable() })), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
    }),
    async (c) => {
      const { targetType, targetId, action, note } = c.req.valid("json");
      const adapter = targets[targetType];
      if (!adapter) throw badRequest("Service này không quản lý loại nội dung đó");
      const t = await adapter.find(targetId);
      if (!t) throw notFound("Không tìm thấy nội dung");
      const actor = c.get("user");
      const from = action === "RESTORE" ? "HIDDEN" : "OPEN";
      const to = action === "HIDE" ? "HIDDEN" : "DISMISSED";
      const done = await db.update(table)
        .set({ status: to, resolvedById: actor.id, resolvedByName: actor.fullName, resolution: note || null, resolvedAt: new Date() })
        .where(and(eq(table.targetType, targetType), eq(table.targetId, targetId), eq(table.status, from))).returning({ reporterId: table.reporterId });
      if (action === "HIDE") await adapter.setHidden(targetId, true);
      if (action === "RESTORE") await adapter.setHidden(targetId, false);

      const what = TYPE_VI[targetType];
      await audit({
        actorId: actor.id, actorName: actor.fullName,
        action: action === "HIDE" ? "CONTENT_HIDE" : action === "RESTORE" ? "CONTENT_RESTORE" : "REPORT_DISMISS",
        targetType: targetType.toLowerCase(), targetId, targetLabel: `${what[0].toUpperCase()}${what.slice(1)}: ${t.label}`,
        reason: note || (done.length ? `${done.length} báo cáo` : null), ip: c.req.header("x-forwarded-for") ?? null,
      });
      if (action === "HIDE") {
        await notify(t.ownerId ? [t.ownerId] : [], `${what[0].toUpperCase()}${what.slice(1)} của bạn đã bị ẩn`,
          `“${t.label}” vi phạm quy định cộng đồng PhuiLeague nên đã bị ẩn.${note ? ` Lý do: ${note}` : ""}`);
        await notify([...new Set<string>(done.map((d: { reporterId: string }) => d.reporterId))], "Cảm ơn bạn đã báo cáo",
          `Nội dung bạn báo cáo (“${t.label}”) đã được kiểm tra và ẩn đi.`);
      }
      return c.json({ ok: true, ownerId: t.ownerId }, 200);
    },
  );
}

export { REPORT_REASONS };
