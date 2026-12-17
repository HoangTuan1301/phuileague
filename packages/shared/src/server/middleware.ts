import { createMiddleware } from "hono/factory";
import type { Role } from "../constants";
import { forbidden, unauthorized } from "./errors";
import { verifyToken, type AuthUser } from "./jwt";

export type AppEnv = { Variables: { user: AuthUser; viewer?: AuthUser | null } };

/** Bắt buộc có JWT hợp lệ ở header Authorization: Bearer <token>. */
export const requireAuth = (...roles: Role[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
    const user = token ? await verifyToken(token) : null;
    if (!user) throw unauthorized();
    if (roles.length && !roles.includes(user.role)) throw forbidden();
    c.set("user", user);
    await next();
  });

/** API nội bộ: chỉ các service khác (có INTERNAL_API_KEY) được gọi. */
export const requireInternal = createMiddleware(async (c, next) => {
  const key = process.env.INTERNAL_API_KEY;
  if (!key || c.req.header("x-internal-key") !== key) throw forbidden("API nội bộ, chỉ dành cho các service");
  await next();
});

/** Không bắt buộc đăng nhập: nếu có token hợp lệ thì gắn vào c.get("viewer"). */
export const optionalAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  c.set("viewer", token ? await verifyToken(token) : null);
  await next();
});

/** ADMIN có ít nhất một trong các quyền đã cho (quyền nằm trong JWT do Auth Service ký). */
export const hasPerm = (user: AuthUser | null | undefined, ...perms: string[]) =>
  !!user && user.role === "ADMIN" && perms.some((p) => user.perms?.includes(p));

export const requirePerm = (...perms: string[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
    const user = token ? await verifyToken(token) : null;
    if (!user) throw unauthorized();
    if (!hasPerm(user, ...perms)) throw forbidden("Vai trò quản trị của bạn không có quyền này");
    c.set("user", user);
    await next();
  });
