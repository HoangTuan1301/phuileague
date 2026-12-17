import type { AdminUser } from "@sanbong/shared";
import type { Metadata } from "next";
import { NoAccess } from "@/components/admin/no-access";
import { UserManager } from "@/components/admin/user-manager";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Người dùng") };
}

type ListRes = { items: AdminUser[]; total: number; counts: Record<string, number> };
type SP = { tab?: string; q?: string; province?: string; joined?: string; sort?: string; page?: string; status?: string; open?: string };

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [sp, session] = await Promise.all([searchParams, getSession()]);
  const { token, user } = session!;
  if (!can(user, "users.view")) return <NoAccess />;

  const tab = sp.status === "LOCKED" ? "LOCKED" : ["CUSTOMER", "OWNER", "ADMIN", "LOCKED"].includes(sp.tab ?? "") ? sp.tab! : "all";
  const qs = new URLSearchParams({ limit: "20", page: String(Math.max(1, Number(sp.page) || 1)), sort: sp.sort ?? "new" });
  if (tab === "LOCKED") qs.set("status", "LOCKED");
  else if (tab !== "all") qs.set("role", tab);
  if (sp.q) qs.set("q", sp.q);
  if (sp.province) qs.set("province", sp.province);
  if (sp.joined) qs.set("joined", sp.joined);

  const list = await fetchService<ListRes>("auth", `/admin/users?${qs}`, { token });
  const ids = list.items.map((u) => u.id).join(",");
  // Mỗi số liệu do service sở hữu nó trả về: lượt đặt (Booking), cụm sân & đánh giá (Venue)
  const [bookings, venues] = ids
    ? await Promise.all([
        fetchService<Record<string, { bookings: number; cancelled: number }>>("booking", `/admin/user-stats?ids=${ids}`, { token }).catch(() => ({})),
        fetchService<Record<string, { venues: number; reviews: number }>>("venue", `/admin/user-stats?ids=${ids}`, { token }).catch(() => ({})),
      ])
    : [{}, {}];
  const roleNames = can(user, "roles.manage")
    ? await fetchService<{ key: string; name: string; color: string }[]>("auth", "/admin/roles", { token }).catch(() => [])
    : [];

  return (
    <UserManager
      list={list}
      activity={Object.fromEntries(list.items.map((u) => [u.id, {
        bookings: (bookings as Record<string, { bookings: number }>)[u.id]?.bookings ?? 0,
        venues: (venues as Record<string, { venues: number }>)[u.id]?.venues ?? 0,
      }]))}
      filters={{ tab, q: sp.q ?? "", province: sp.province ?? "", joined: sp.joined ?? "", sort: sp.sort ?? "new", page: Number(sp.page) || 1 }}
      perms={user.perms ?? []}
      me={user.id}
      roleNames={Object.fromEntries(roleNames.map((r) => [r.key, r.name]))}
      openId={sp.open ?? null}
    />
  );
}
