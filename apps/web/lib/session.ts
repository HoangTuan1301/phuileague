import "server-only";
import { verifyToken, type AuthUser } from "@sanbong/shared/jwt";
import { cookies } from "next/headers";
import { cache } from "react";
import { serviceUrl } from "./services";

export const SESSION_COOKIE = "sb_token";

type Live = { tv: number; locked: boolean; role: AuthUser["role"]; adminRole: string | null; perms: string[]; roleName: string | null; roleColor: string | null };

/**
 * Trạng thái phiên mới nhất từ Auth Service (mỗi lượt tải trang hỏi một lần — `getSession` được ghi nhớ trong cùng lượt).
 * Nhờ vậy: bị khóa / bị "đăng xuất mọi thiết bị" thì token cũ hết hiệu lực,
 * và quyền quản trị vừa sửa ở trang Phân quyền có tác dụng ngay mà không cần đăng nhập lại.
 */
async function liveSession(id: string): Promise<Live | null> {
  try {
    const res = await fetch(`${serviceUrl("auth")}/internal/session/${id}`, {
      headers: { "x-internal-key": process.env.INTERNAL_API_KEY ?? "" },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    return res.ok ? ((await res.json()) as Live) : null;
  } catch {
    return null; // Auth Service tạm không phản hồi: vẫn dùng token
  }
}

async function renew(token: string) {
  const res = await fetch(`${serviceUrl("auth")}/refresh`, { method: "POST", headers: { authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as { token: string }).token : null;
}

const sameList = (a: string[] = [], b: string[] = []) => a.length === b.length && a.every((x) => b.includes(x));

/** Xác minh token và đối chiếu với trạng thái mới nhất. `stale`: token cần được cấp lại (vai trò/quyền đã đổi). */
export async function checkToken(token: string | undefined) {
  if (!token) return null;
  const user = await verifyToken(token);
  if (!user) return null;
  const live = await liveSession(user.id);
  if (!live) return { user, token, stale: false, renewed: null as string | null, roleName: null as string | null, roleColor: null as string | null };
  if (live.locked || live.tv !== (user.tv ?? 0)) return null;
  const stale = live.role !== user.role || (live.adminRole ?? null) !== (user.adminRole ?? null) || !sameList(live.perms, user.perms);
  // Vai trò / quyền vừa đổi: xin Auth Service cấp token mới để các service nhận đúng quyền ngay
  const fresh = stale ? await renew(token) : null;
  return {
    user: { ...user, role: live.role, adminRole: live.adminRole, perms: live.perms }, token: fresh ?? token,
    stale, renewed: fresh, roleName: live.roleName, roleColor: live.roleColor,
  };
}

/** Đọc và xác minh JWT trong cookie httpOnly. */
export const getSession = cache(async () => checkToken((await cookies()).get(SESSION_COOKIE)?.value));

/** Quản trị viên có ít nhất một trong các quyền. */
export const can = (user: AuthUser | null | undefined, ...perms: string[]) =>
  !!user && user.role === "ADMIN" && perms.some((p) => user.perms?.includes(p));
