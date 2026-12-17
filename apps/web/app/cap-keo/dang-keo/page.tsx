import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { MatchPostForm } from "@/components/community-forms";
import { getSession } from "@/lib/session";
import { getMyTeams } from "@/lib/teams";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Đăng kèo tìm đối") };
}

export default async function Page() {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/cap-keo/dang-keo");
  const teams = (await getMyTeams(session.token)).filter((t) => t.myRole !== "MEMBER");
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Link href="/cap-keo" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Cáp kèo")}</Link>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{tr("Đăng kèo tìm đối")}</h1>
      <p className="mt-1 text-ink-500">{tr("Hệ thống sẽ tự báo cho đội trưởng các đội cùng khu vực, trình độ tương đương.")}</p>
      <div className="mt-6"><MatchPostForm teams={teams} /></div>
    </div>
  );
}
