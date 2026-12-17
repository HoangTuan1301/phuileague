/**
 * CÔNG CỤ DEV: nạp lại dữ liệu mẫu cho tất cả service (chạy `db:seed` của từng service) ngay từ trình duyệt.
 * Chỉ hoạt động khi chạy local ở chế độ dev (pnpm dev / pnpm dev:lite) và truy cập từ localhost.
 * Trên Vercel (production) route này luôn trả 404.
 *
 * Dùng: mở http://localhost:3000/api/dev/reseed?confirm=1  (thêm &push=1 để cập nhật cấu trúc bảng trước)
 */
import { spawn } from "node:child_process";
import path from "node:path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || !local) return new Response("Not found", { status: 404 });
  if (url.searchParams.get("confirm") !== "1") {
    return new Response("Mở lại với ?confirm=1 để nạp lại toàn bộ dữ liệu mẫu (xóa dữ liệu hiện có).", { headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  const root = path.resolve(process.cwd(), "../..");
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const write = (s: string) => { try { controller.enqueue(enc.encode(s)); } catch { /* trình duyệt đã đóng */ } };
      write(`▶ Đang nạp lại dữ liệu mẫu trong ${root}\n\n`);
      // ?push=1: cập nhật cấu trúc bảng (db:push, chỉ thêm cột/bảng mới) trước khi nạp dữ liệu
      const scripts = url.searchParams.get("push") === "1" ? "db:push" : null;
      const run = (script: string, next?: () => void) => {
        write(`\n▶ pnpm ${script}\n`);
        const child = spawn("pnpm", ["-r", "--workspace-concurrency=1", "--filter", "\"./apps/*-service\"", script], { cwd: root, shell: true, env: process.env });
        child.stdout.on("data", (d) => write(String(d)));
        child.stderr.on("data", (d) => write(String(d)));
        child.on("close", (code) => {
          if (code === 0 && next) return next();
          write(code === 0 ? "\n✅ XONG — quay lại http://localhost:3000/san\n" : `\n❌ Lỗi (mã ${code}) — xem log ở trên\n`);
          try { controller.close(); } catch { /* đã đóng */ }
        });
      };
      if (scripts) run(scripts, () => run("db:seed"));
      else run("db:seed");
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
