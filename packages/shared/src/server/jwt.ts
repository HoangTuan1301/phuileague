import { jwtVerify, SignJWT } from "jose";
import type { Role } from "../constants";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  avatarUrl?: string | null;
  /** Chỉ có với ADMIN: vai trò quản trị (SUPER, MODERATOR…) và danh sách quyền. */
  adminRole?: string | null;
  perms?: string[];
  /** Phiên bản token: tăng khi bị khóa / đăng xuất mọi thiết bị để vô hiệu token cũ. */
  tv?: number;
}

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("Thiếu biến môi trường JWT_SECRET");
  return new TextEncoder().encode(s);
}

/** Chỉ Auth Service ký token. Các service khác chỉ xác minh (stateless). */
export async function signToken(user: AuthUser, expiresIn = "7d") {
  return new SignJWT({
    email: user.email, fullName: user.fullName, role: user.role, avatarUrl: user.avatarUrl ?? null,
    ...(user.role === "ADMIN" ? { adminRole: user.adminRole ?? null, perms: user.perms ?? [] } : {}),
    tv: user.tv ?? 0,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer("sanbong-auth")
    .setExpirationTime(expiresIn)
    .sign(secret());
}

export async function verifyToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: "sanbong-auth" });
    return {
      id: payload.sub!,
      email: payload.email as string,
      fullName: payload.fullName as string,
      role: payload.role as Role,
      avatarUrl: (payload.avatarUrl as string | null) ?? null,
      adminRole: (payload.adminRole as string | null) ?? null,
      perms: (payload.perms as string[] | undefined) ?? [],
      tv: (payload.tv as number | undefined) ?? 0,
    };
  } catch {
    return null;
  }
}
