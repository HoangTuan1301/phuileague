import { integer, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const media = pgSchema("media");

/** Nhật ký file đã tải lên (ai tải, lưu ở đâu, dung lượng). */
export const files = media.table("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  folder: text("folder").notNull(),
  url: text("url").notNull(),
  storage: text("storage", { enum: ["BLOB", "LOCAL"] }).notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
