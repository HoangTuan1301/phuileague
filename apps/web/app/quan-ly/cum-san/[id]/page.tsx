import type { Venue } from "@sanbong/shared";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PitchManager } from "@/components/pitch-manager";
import { Badge } from "@/components/ui/badge";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export default async function ManageVenuePage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/quan-ly");
  const { id } = await params;
  const venue = (await fetchService<Venue[]>("venue", "/me/venues", { token: session.token }).catch(() => [])).find((v) => v.id === id);
  if (!venue) notFound();

  return (
    <div className="max-w-5xl">
      <Link href="/quan-ly/cum-san" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Cụm sân của tôi")}</Link>
      <h1 className="mt-3 flex flex-wrap items-center gap-3 text-3xl font-bold tracking-tight">
        {venue.name}
        {venue.status === "PAUSED" && <Badge tone="gray">{tr("Tạm ngừng")}</Badge>}
      </h1>
      <p className="mt-1 text-ink-600">{venue.address}, {venue.ward}, {venue.provinceName} · <Link href={`/san/${venue.id}`} className="font-semibold text-brand-700">{tr("Xem trang công khai →")}</Link></p>
      <PitchManager venue={venue} />
    </div>
  );
}
