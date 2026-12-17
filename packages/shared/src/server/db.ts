import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/**
 * Tạo kết nối Drizzle. Trên Vercel (serverless) mỗi instance chỉ giữ 1 kết nối
 * và tắt prepared statements để tương thích với connection pooler của Neon.
 * Kết nối được tái sử dụng giữa các request trong cùng một instance.
 */
export function createDb<TSchema extends Record<string, unknown>>(schema: TSchema, url = process.env.DATABASE_URL) {
  if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");
  const g = globalThis as unknown as { __sql?: postgres.Sql };
  g.__sql ??= postgres(url, {
    max: process.env.VERCEL ? 1 : 5,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(g.__sql, { schema });
}
