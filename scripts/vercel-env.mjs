// Tạo file vercel-env.txt (KHÔNG đưa lên GitHub) chứa các biến môi trường để dán vào Vercel.
// Chạy: node scripts/vercel-env.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!existsSync(".env")) {
  console.error("❌ Không thấy file .env. Hãy chạy lệnh này ở thư mục gốc của dự án.");
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split(/\r?\n/)
    .filter((l) => /^\s*[A-Z_]+=/.test(l))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }),
);
const need = ["DATABASE_URL", "JWT_SECRET", "INTERNAL_API_KEY"];
const missing = need.filter((k) => !env[k]);
if (missing.length) {
  console.error(`❌ File .env đang thiếu: ${missing.join(", ")}`);
  process.exit(1);
}

const SERVICES = ["auth", "venue", "booking", "payment", "notification", "media", "team", "match", "tournament"];
const lines = [
  ...need.map((k) => `${k}=${env[k]}`),
  ...SERVICES.map((s) => `${s.toUpperCase()}_SERVICE_URL=https://phuileague-${s}.vercel.app`),
  "APP_URL=https://phuileague.vercel.app",
];
writeFileSync("vercel-env.txt", lines.join("\n") + "\n");

console.log("✅ Đã tạo file vercel-env.txt ở thư mục gốc dự án.");
console.log("   Mở file đó, bấm Ctrl+A rồi Ctrl+C, sau đó dán vào ô Environment Variables trên Vercel.");
if (!/-pooler/.test(env.DATABASE_URL)) {
  console.log("⚠️  DATABASE_URL chưa phải chuỗi 'Pooled' của Neon (không có chữ -pooler).");
  console.log("   Vẫn chạy được, nhưng nên lấy chuỗi Pooled trong trang Neon cho ổn định hơn.");
}
console.log("🔒 Không gửi file này cho ai. File đã được loại khỏi GitHub (.gitignore).");
