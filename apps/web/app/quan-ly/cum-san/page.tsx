import type { Venue } from "@sanbong/shared";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VenueTable } from "@/components/venue-table";
import type { ConsoleStats } from "@/lib/console";
import { getLang, getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Cụm sân của tôi") };
}

export default async function MyVenuesPage() {
  const [tr, lang, session] = await Promise.all([getT(), getLang(), getSession()]);
  const { token } = session!;
  const [venues, stats] = await Promise.all([
    fetchService<Venue[]>("venue", "/me/venues", { token }),
    fetchService<ConsoleStats>("booking", "/stats?period=30d", { token }),
  ]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold">{tr("Cụm sân của tôi")}</h1>
          <p className="text-ink-500">{tr("Lấp đầy và doanh thu 30 ngày qua. Bấm “Quản lý” để sửa giá, sân con, ảnh, vị trí hoặc tạm ngừng / xóa cụm sân.")}</p>
        </div>
        <Link href="/chu-san/dang-ky" className={buttonVariants({ size: "sm" })}><Plus className="size-4" /> {tr("Thêm cụm sân")}</Link>
      </div>
      <Card className="p-5 sm:p-6"><VenueTable venues={venues} stats={stats} lang={lang} tr={tr} /></Card>
    </div>
  );
}
