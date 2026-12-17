/**
 * CHẾ ĐỘ CHẠY NHẸ (cho máy ít RAM): chạy cả 9 service trong MỘT tiến trình Node,
 * mỗi service vẫn nghe ở cổng riêng (4001–4009) như khi chạy độc lập, rồi bật giao diện web.
 * Kiến trúc không đổi: các service vẫn gọi nhau qua HTTP. Khi deploy, mỗi service là 1 project Vercel riêng.
 *
 * Tiến trình service chạy dưới `tsx watch`: sửa code service / packages/shared là service tự khởi động lại,
 * không cần tắt bật `pnpm dev:lite`. Giao diện web (Next.js) tự cập nhật như bình thường.
 *
 * Dùng: pnpm dev:lite            (service + web)
 *       pnpm dev:lite --no-web   (chỉ service)
 */
import { serve } from "@hono/node-server";
import { spawn } from "node:child_process";

const services = [
  ["auth", 4001], ["venue", 4002], ["booking", 4003], ["payment", 4004],
  ["notification", 4005], ["media", 4006], ["team", 4007], ["match", 4008], ["tournament", 4009],
] as const;

if (process.argv.includes("--services")) {
  // Tiến trình con: chỉ chạy các service (được tsx watch theo dõi để tự khởi động lại)
  for (const [name, port] of services) {
    const mod = await import(`../apps/${name}-service/src/app.ts`);
    serve({ fetch: mod.default.fetch, port }, () => console.log(`✅ ${name}-service  http://localhost:${port}/swagger`));
  }
} else {
  const children = [
    spawn("pnpm", ["exec", "tsx", "watch", "--clear-screen=false", "--env-file-if-exists=.env", "scripts/dev-all.mts", "--services"], { stdio: "inherit", shell: true }),
  ];
  if (!process.argv.includes("--no-web")) {
    console.log("▶ Đang bật giao diện web (http://localhost:3000)…");
    children.push(spawn("pnpm", ["--filter", "@sanbong/web", "dev"], { stdio: "inherit", shell: true }));
  }
  const stop = () => { children.forEach((c) => c.kill()); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
