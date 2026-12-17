import { index, jsonb, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const notification = pgSchema("notification");

export const logs = notification.table("logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  channel: text("channel").notNull().default("EMAIL"),
  status: text("status", { enum: ["SENT", "LOGGED", "FAILED"] }).notNull(),
  data: jsonb("data").$type<Record<string, unknown>>(),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Thông báo trong web (biểu tượng chuông). */
export const inbox = notification.table(
  "inbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inbox_user_idx").on(t.userId, t.createdAt)],
);
