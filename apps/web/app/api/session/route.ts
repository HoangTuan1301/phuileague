/** Đăng nhập / đăng ký / đăng xuất: lưu JWT vào cookie httpOnly (JavaScript phía trình duyệt không đọc được). */
import type { User } from "@sanbong/shared";
import { NextResponse, type NextRequest } from "next/server";
import { fetchService, ServiceError } from "@/lib/services";
import { SESSION_COOKIE } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { action, ...body } = await req.json();
  try {
    const data = await fetchService<{ token: string; user: User }>("auth", action === "register" ? "/register" : "/login", {
      method: "POST", body,
    });
    const res = NextResponse.json({ user: data.user });
    res.cookies.set(SESSION_COOKIE, data.token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 24 * 3600,
    });
    return res;
  } catch (e) {
    const err = e instanceof ServiceError ? e : new ServiceError(503, "AUTH_UNAVAILABLE", "Không kết nối được Auth Service");
    return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  }
}

/** Làm mới token (vd: vừa được admin duyệt làm chủ sân => vai trò đổi từ CUSTOMER sang OWNER). */
export async function PUT(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Bạn cần đăng nhập" } }, { status: 401 });
  try {
    const data = await fetchService<{ token: string; user: User }>("auth", "/refresh", { method: "POST", token });
    const res = NextResponse.json({ user: data.user });
    res.cookies.set(SESSION_COOKIE, data.token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 24 * 3600,
    });
    return res;
  } catch (e) {
    const err = e instanceof ServiceError ? e : new ServiceError(503, "AUTH_UNAVAILABLE", "Không kết nối được Auth Service");
    return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
