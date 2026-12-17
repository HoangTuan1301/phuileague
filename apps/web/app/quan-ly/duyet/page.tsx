import type { Venue } from "@sanbong/shared";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminReview } from "@/components/admin-review";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { NoAccess } from "@/components/admin/no-access";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Duyệt cụm sân") };
}

export default async function ApprovePage() {
  const [tr, session] = await Promise.all([getT(), getSession()]);
  if (session!.user.role !== "ADMIN") redirect("/quan-ly");
  if (!can(session!.user, "venues.approve", "venues.suspend")) return <NoAccess />;
  const pending = await fetchService<Venue[]>("venue", "/admin/venues?status=PENDING", { token: session!.token });
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold">{tr("Duyệt cụm sân")}</h1>
          <p className="text-ink-500">{tr("Kiểm tra thông tin chủ sân gửi lên trước khi cho hiển thị công khai.")}</p>
        </div>
        <Badge tone={pending.length ? "amber" : "green"}>{pending.length} {tr("chờ duyệt")}</Badge>
      </div>
      <Card className="p-6"><AdminReview venues={pending} /></Card>
    </div>
  );
}
