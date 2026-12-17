import type { TeamDetail, TeamRole } from "@sanbong/shared";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TeamForm } from "@/components/community-forms";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Sửa thông tin đội") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const [{ id }, session] = await Promise.all([params, getSession()]);
  if (!session) redirect(`/dang-nhap?next=/doi-bong/${id}/sua`);
  const team = await fetchService<TeamDetail & { myRole: TeamRole | null }>("team", `/teams/${id}`, { token: session.token }).catch(() => null);
  if (!team) notFound();
  if (team.myRole === "MEMBER" || !team.myRole) redirect(`/doi-bong/${id}`);
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Link href={`/doi-bong/${id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {team.name}</Link>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{tr("Sửa thông tin đội")}</h1>
      <div className="mt-6"><TeamForm team={team} /></div>
    </div>
  );
}
