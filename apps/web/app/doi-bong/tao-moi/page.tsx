import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TeamForm } from "@/components/community-forms";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tạo đội bóng") };
}

export default async function Page() {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/doi-bong/tao-moi");
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Link href="/doi-bong" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Đội bóng")}</Link>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{tr("Tạo đội bóng")}</h1>
      <p className="mt-1 text-ink-500">{tr("Bạn sẽ là đội trưởng. Sau khi tạo, gửi link mời cho anh em để vào đội.")}</p>
      <div className="mt-6"><TeamForm /></div>
    </div>
  );
}
