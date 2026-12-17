import { defineConfig } from "tsup";

// Đóng gói src/app.ts + @sanbong/shared thành 1 file để chạy trên Vercel Functions.
export default defineConfig({
  entry: { app: "src/app.ts" },
  format: ["esm"],
  target: "node20",
  outDir: "dist",
  clean: true,
  noExternal: [/^@sanbong\//],
});
