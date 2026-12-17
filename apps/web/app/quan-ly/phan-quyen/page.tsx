import type { AdminRole, AdminUser } from "@sanbong/shared";
import type { Metadata } from "next";
import { NoAccess } from "@/components/admin/no-access";
import { RoleManager } from "@/components/admin/role-manager";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Phân quyền") };
}

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ invite?: string; role?: string }> }) {
  const [sp, session] = await Promise.all([searchParams, getSession()]);
  const { token, user } = session!;
  if (!can(user, "roles.manage")) return <NoAccess />;
  const [roles, admins, stats] = await Promise.all([
    fetchService<AdminRole[]>("auth", "/admin/roles", { token }),
    fetchService<AdminUser[]>("auth", "/admin/admins", { token }),
    fetchService<{ byRole: Record<string, number> }>("auth", "/admin/stats", { token }).catch(() => ({ byRole: {} as Record<string, number> })),
  ]);
  return <RoleManager roles={roles} admins={admins} byRole={stats.byRole} me={user.id} invite={sp.invite === "1"} initialRole={sp.role} />;
}
