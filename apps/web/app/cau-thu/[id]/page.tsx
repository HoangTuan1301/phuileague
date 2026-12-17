import { FOOT_LABEL, type Foot, type PlayerPublic, PLAY_FREQUENCY_LABEL, type PlayFrequency, POSITION_LABEL, provinceByCode } from "@sanbong/shared";
import { CalendarClock, ChevronLeft, Footprints, MapPin, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { LevelBadge } from "@/components/community";
import { Card } from "@/components/ui/card";
import { fetchService } from "@/lib/services";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Hồ sơ cầu thủ") };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const p = await fetchService<PlayerPublic>("auth", `/players/${(await params).id}`).catch(() => null);
  if (!p) notFound();
  const age = p.birthday ? new Date().getFullYear() - +p.birthday.slice(0, 4) : null;
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <Link href="/cap-keo?tab=cau-thu" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Cầu thủ")}</Link>
      <Card className="mt-3 overflow-hidden">
        <div className="relative h-28 bg-ink-900"><div className="pitch-pattern absolute inset-0" /></div>
        <div className="px-6 pb-6">
          <Avatar name={p.fullName} src={p.avatarUrl} className="-mt-12 size-24 text-2xl ring-4 ring-white" />
          <h1 className="mt-3 text-2xl font-bold">{p.fullName}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-600">
            {p.position && <span className="rounded-full bg-ink-900 px-3 py-1 text-xs font-bold text-volt">{tr(POSITION_LABEL[p.position])}</span>}
            <LevelBadge level={p.level} />
            {age && <span>{age} {tr("tuổi")}</span>}
            {p.foot && <span className="flex items-center gap-1"><Footprints className="size-4" /> {tr(FOOT_LABEL[p.foot as Foot])}</span>}
            {p.playFrequency && <span className="flex items-center gap-1"><CalendarClock className="size-4" /> {tr(PLAY_FREQUENCY_LABEL[p.playFrequency as PlayFrequency])}</span>}
            {p.province && <span className="flex items-center gap-1"><MapPin className="size-4" /> {provinceByCode(p.province)?.name}</span>}
          </div>
          {p.lookingForTeam && <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-800"><Search className="size-4" /> {tr("Đang tìm đội")}</p>}
          {p.bio && <p className="mt-4 whitespace-pre-line text-ink-700">{p.bio}</p>}
          <p className="mt-6 rounded-xl bg-ink-50 p-3 text-xs text-ink-500">{tr("Số điện thoại chỉ được chia sẻ khi đội trưởng nhận cầu thủ qua tin tuyển người.")}</p>
        </div>
      </Card>
    </div>
  );
}
