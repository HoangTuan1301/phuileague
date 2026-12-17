import { createRoute, z } from "@hono/zod-openapi";
import { badRequest, bearer, createServiceApp, errors, json, notFound, requireAuth } from "@sanbong/shared/server";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db, files } from "./db";

const app = createServiceApp("media", "Tải ảnh lên (ảnh sân, ảnh đại diện). Vercel Blob khi deploy, ổ đĩa khi chạy local.");

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const FOLDERS = ["venues", "avatars", "teams", "tournaments"] as const;
const LOCAL_DIR = path.resolve(process.env.MEDIA_LOCAL_DIR || "uploads");
const selfUrl = () => (process.env.MEDIA_SERVICE_URL || `http://localhost:${process.env.PORT ?? 4006}`).replace(/\/$/, "");

async function store(name: string, data: Buffer, contentType: string) {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // Deploy: lưu lên Vercel Blob (CDN toàn cầu)
    const { put } = await import("@vercel/blob");
    const blob = await put(name, data, { access: "public", contentType, addRandomSuffix: false });
    return { url: blob.url, storage: "BLOB" as const };
  }
  if (process.env.VERCEL) throw badRequest("Chưa cấu hình BLOB_READ_WRITE_TOKEN cho Media Service trên Vercel", "STORAGE_NOT_CONFIGURED");
  // Local: lưu vào thư mục uploads của service
  const file = path.join(LOCAL_DIR, name);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  return { url: `${selfUrl()}/files/${name}`, storage: "LOCAL" as const };
}

app.use("/upload", requireAuth());
app.openapi(
  createRoute({
    method: "post", path: "/upload", tags: ["Ảnh"], security: bearer,
    summary: "Tải 1 ảnh lên (JPG/PNG/WebP, tối đa 5 MB) — trả về URL công khai",
    request: {
      body: {
        content: {
          "multipart/form-data": {
            schema: z.object({
              file: z.any().openapi({ type: "string", format: "binary" }),
              folder: z.enum(FOLDERS).default("venues"),
            }),
          },
        },
      },
    },
    responses: { 201: json(z.object({ id: z.string(), url: z.string(), size: z.number() }), "Đã tải lên"), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File)) throw badRequest("Thiếu file ảnh (trường 'file')");
    const ext = TYPES[file.type];
    if (!ext) throw badRequest("Chỉ nhận ảnh JPG, PNG hoặc WebP", "INVALID_TYPE");
    if (file.size > MAX_BYTES) throw badRequest("Ảnh tối đa 5 MB", "TOO_LARGE");
    const folder = FOLDERS.includes(body.folder as never) ? (body.folder as string) : "venues";

    const name = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
    const { url, storage } = await store(name, Buffer.from(await file.arrayBuffer()), file.type);
    const [row] = await db.insert(files).values({ ownerId: c.get("user").id, folder, url, storage, contentType: file.type, size: file.size }).returning();
    return c.json({ id: row.id, url, size: file.size }, 201);
  },
);

/** Phục vụ ảnh khi chạy local (trên Vercel ảnh nằm ở Vercel Blob nên không qua đây). */
app.get("/files/*", async (c) => {
  const rel = c.req.path.replace(/^\/files\//, "");
  const file = path.resolve(LOCAL_DIR, rel);
  if (!file.startsWith(LOCAL_DIR + path.sep)) throw notFound();
  const data = await readFile(file).catch(() => null);
  if (!data) throw notFound("Không tìm thấy ảnh");
  const ext = path.extname(file).slice(1);
  const type = Object.entries(TYPES).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
  return c.body(new Uint8Array(data), 200, { "content-type": type, "cache-control": "public, max-age=31536000, immutable" });
});

export default app;
