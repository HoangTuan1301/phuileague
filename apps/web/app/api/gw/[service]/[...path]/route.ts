/**
 * API GATEWAY — cửa ngõ duy nhất từ trình duyệt vào các service.
 *  - Định tuyến: /api/gw/<service>/<đường-dẫn>  →  <SERVICE_URL>/<đường-dẫn>
 *  - Xác thực: lấy JWT từ cookie httpOnly, gắn vào header Authorization
 *  - Bảo mật: chặn truy cập các API nội bộ (/internal/*) từ bên ngoài
 */
import { SERVICE_NAMES, type ServiceName } from "@sanbong/shared";
import { NextResponse, type NextRequest } from "next/server";
import { serviceUrl } from "@/lib/services";
import { checkToken, SESSION_COOKIE } from "@/lib/session";

const COOKIE = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 24 * 3600 };

/** Token còn hiệu lực không, và có được cấp lại không (vai trò / quyền vừa bị đổi). */
async function sessionToken(raw: string | undefined): Promise<{ token: string | null; renewed?: string | null; dropped?: boolean }> {
  if (!raw) return { token: null };
  const s = await checkToken(raw);
  if (!s) return { token: null, dropped: true };
  return { token: s.token, renewed: s.renewed };
}

type Ctx = { params: Promise<{ service: string; path: string[] }> };

async function proxy(req: NextRequest, ctx: Ctx) {
  const { service, path } = await ctx.params;
  if (!SERVICE_NAMES.includes(service as ServiceName))
    return NextResponse.json({ error: { code: "UNKNOWN_SERVICE", message: `Không có service "${service}"` } }, { status: 404 });
  if (path[0] === "internal")
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "API nội bộ không được truy cập từ bên ngoài" } }, { status: 403 });

  const target = `${serviceUrl(service as ServiceName)}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const session = await sessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  const token = session.token;
  // Giữ nguyên content-type (JSON hoặc multipart khi tải ảnh) và chuyển body dạng nhị phân
  const headers = new Headers({ "content-type": req.headers.get("content-type") ?? "application/json" });
  if (token) headers.set("authorization", `Bearer ${token}`);
  const ip = req.headers.get("x-forwarded-for");
  if (ip) headers.set("x-forwarded-for", ip);

  try {
    const res = await fetch(target, {
      method: req.method,
      headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : await req.arrayBuffer(),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const outHeaders = new Headers({ "content-type": res.headers.get("content-type") ?? "application/json", "x-served-by": `${service}-service` });
    const disposition = res.headers.get("content-disposition");
    if (disposition) outHeaders.set("content-disposition", disposition);
    const out = new NextResponse(res.body, { status: res.status, headers: outHeaders });
    if (session.renewed) out.cookies.set(SESSION_COOKIE, session.renewed, COOKIE);
    if (session.dropped) out.cookies.delete(SESSION_COOKIE);
    return out;
  } catch {
    return NextResponse.json(
      { error: { code: "SERVICE_UNAVAILABLE", message: `${service}-service đang không phản hồi, vui lòng thử lại` } },
      { status: 503 },
    );
  }
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
