import { SUPER_ROLE, todayVN, type Venue } from "@sanbong/shared";
import { redirect } from "next/navigation";
import { ConsoleSidebar } from "@/components/console-sidebar";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";
import { openReports } from "@/lib/reports";

/** Kênh chủ sân / quản trị: thanh bên cố định + nội dung. Mọi trang /quan-ly/* dùng chung bố cục này. */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/quan-ly");
  if (session.user.role === "CUSTOMER") redirect("/chu-san");
  const { token, user } = session;
  const role = user.role as "OWNER" | "ADMIN";
  const admin = role === "ADMIN";
  const today = todayVN();
  const none = <T,>(v: T) => Promise.resolve(v);

  // Số nhỏ trên thanh bên — lỗi thì bỏ qua, không làm hỏng trang
  const [venues, todayBookings, reviews, pending, users] = await Promise.all([
    !admin ? fetchService<Venue[]>("venue", "/me/venues", { token }).catch(() => []) : none([] as Venue[]),
    !admin || can(user, "bookings.view")
      ? fetchService<unknown[]>("booking", `/bookings?from=${today}&to=${today}&status=CONFIRMED&limit=500`, { token }).catch(() => []) : none([]),
    !admin ? fetchService<{ unreplied: number }>("venue", "/owner/reviews?limit=1", { token }).catch(() => ({ unreplied: 0 })) : none({ unreplied: 0 }),
    can(user, "venues.approve", "venues.suspend") ? fetchService<Venue[]>("venue", "/admin/venues?status=PENDING", { token }).catch(() => []) : none([] as Venue[]),
    can(user, "users.view") ? fetchService<{ total: number }>("auth", "/admin/stats", { token }).catch(() => ({ total: 0 })) : none({ total: 0 }),
  ]);
  const reports = can(user, "content.moderate") ? await openReports(token) : 0;

  return (
    <div className="mx-auto max-w-[1480px] lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <ConsoleSidebar
        role={role}
        badges={{ venues: venues.length, today: todayBookings.length, reviews: reviews.unreplied, pending: pending.length, users: users.total, reports }}
        admin={admin ? { perms: user.perms ?? [], roleName: session.roleName, roleColor: session.roleColor, isSuper: user.adminRole === SUPER_ROLE } : undefined}
      />
      <div className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</div>
    </div>
  );
}
