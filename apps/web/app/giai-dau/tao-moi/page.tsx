import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TournamentForm } from "@/components/tournament-form";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tạo giải đấu") };
}

export default async function Page() {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/giai-dau/tao-moi");
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Link href="/giai-dau" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Giải đấu")}</Link>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{tr("Tạo giải đấu")}</h1>
      <p className="mt-1 text-ink-500">{tr("Bạn sẽ là ban tổ chức. Sau khi tạo, các đội trưởng đăng ký trên trang giải, bạn duyệt rồi bấm xếp lịch.")}</p>
      <div className="mt-6"><TournamentForm /></div>
    </div>
  );
}
