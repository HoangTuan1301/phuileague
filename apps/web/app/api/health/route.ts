/** Kiểm tra sức khỏe toàn bộ service — dùng cho trang "Kiến trúc hệ thống". */
import { SERVICE_NAMES } from "@sanbong/shared";
import { NextResponse } from "next/server";
import { serviceUrl } from "@/lib/services";

export const dynamic = "force-dynamic";

export async function GET() {
  const results = await Promise.all(
    SERVICE_NAMES.map(async (name) => {
      const started = performance.now();
      try {
        const res = await fetch(`${serviceUrl(name)}/health`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
        return { name, up: res.ok, latencyMs: Math.round(performance.now() - started) };
      } catch {
        return { name, up: false, latencyMs: null };
      }
    }),
  );
  return NextResponse.json({ checkedAt: new Date().toISOString(), services: results });
}
