import type { Venue } from "@sanbong/shared";
import type { Metadata } from "next";
import { DaySchedule } from "@/components/day-schedule";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { NoAccess } from "@/components/admin/no-access";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Lịch đặt sân") };
}

export default async function SchedulePage() {
  const [tr, session] = await Promise.all([getT(), getSession()]);
  const { token, user } = session!;
  if (user.role === "ADMIN" && !can(user, "bookings.view")) return <NoAccess />;
  // Admin: xem lịch của mọi cụm sân đang hoạt động; chủ sân: các cụm sân của mình
  const venues = user.role === "ADMIN"
    ? await fetchService<Venue[]>("venue", "/admin/venues?status=APPROVED", { token }).catch(() => [])
    : await fetchService<Venue[]>("venue", "/me/venues", { token });
  const usable = venues.filter((v) => v.status === "APPROVED" || v.status === "PAUSED");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{tr("Lịch đặt sân")}</h1>
        <p className="text-ink-500">{tr("Xem nhanh sân nào đã có khách theo từng giờ trong ngày. Bấm vào một lượt đặt để xem chi tiết.")}</p>
      </div>
      <DaySchedule venues={usable.map((v) => ({ id: v.id, name: v.name, openHour: v.openHour, closeHour: v.closeHour, pitches: v.pitches.map((p) => ({ id: p.id, name: p.name, isActive: p.isActive })) }))} />
    </div>
  );
}
