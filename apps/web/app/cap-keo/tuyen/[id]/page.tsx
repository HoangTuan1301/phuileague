import { type Application, formatVND, POSITION_LABEL, provinceByCode, type RecruitPost } from "@sanbong/shared";
import { CalendarClock, ChevronLeft, Coins, MapPin, StickyNote, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LevelBadge, Reputation, TeamLogo } from "@/components/community";
import { slotText } from "@/lib/format";
import { RecruitActions } from "@/components/recruit-actions";
import { Card } from "@/components/ui/card";
import { fetchService, ServiceError } from "@/lib/services";
import { ReportButton } from "@/components/report-button";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tuyển người") };
}

export type RecruitDetail = RecruitPost & {
  isManager: boolean; applications: Application[]; myApplication: Application | null;
  contacts: { userId: string; name: string; phone: string }[];
};

export default async function RecruitPage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const [{ id }, session] = await Promise.all([params, getSession()]);
  let post: RecruitDetail;
  try {
    post = await fetchService<RecruitDetail>("match", `/recruits/${id}`, { token: session?.token });
  } catch (e) {
    if (e instanceof ServiceError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
  const left = post.slots - post.accepted;
  const info = [
    { icon: CalendarClock, label: tr("Thời gian"), value: slotText(post.date, post.startHour, 1, tr) },
    { icon: MapPin, label: tr("Địa điểm"), value: `${post.venueName || post.area || "—"}, ${provinceByCode(post.province)?.name}` },
    { icon: Coins, label: tr("Chi phí"), value: post.fee ? tr("{0} / người", formatVND(post.fee)) : tr("Miễn phí") },
    { icon: Users, label: tr("Số lượng"), value: tr("Cần {0} · đã nhận {1}", post.slots, post.accepted) },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/cap-keo?tab=tuyen" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Tuyển người")}</Link>
        {!post.isManager && <ReportButton targetType="RECRUIT" targetId={post.id} loggedIn={!!session} />}
      </div>
      <div className="relative mt-3 overflow-hidden rounded-3xl bg-ink-900 p-6 sm:p-8">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Link href={`/doi-bong/${post.team.id}`}><TeamLogo name={post.team.name} src={post.team.logoUrl} className="size-20" /></Link>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-semibold uppercase tracking-wider text-volt">{tr("Đang tuyển ·")} {post.status === "OPEN" ? tr("còn {0} suất", left) : post.status === "FULL" ? tr("Đã đủ người") : tr("Đã đóng")}</p>
            <Link href={`/doi-bong/${post.team.id}`} className="mt-1 block text-2xl font-bold text-white hover:underline sm:text-3xl">{post.team.name}</Link>
            <div className="mt-2 flex flex-wrap items-center gap-2"><LevelBadge level={post.level} /><Reputation team={post.team} className="text-ink-300 [&_b]:text-white" /></div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {post.positions.map((p) => <span key={p} className="rounded-full bg-volt px-3 py-1 text-sm font-bold text-ink-950">{tr(POSITION_LABEL[p])}</span>)}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            {info.map((i) => (
              <div key={i.label} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><i.icon className="size-5" /></span>
                <div><p className="text-xs text-ink-500">{i.label}</p><p className="font-semibold">{i.value}</p></div>
              </div>
            ))}
          </Card>
          {post.note && <Card className="flex gap-3 p-5"><StickyNote className="size-5 shrink-0 text-amber-500" /><p className="whitespace-pre-line text-ink-700">{post.note}</p></Card>}
        </div>
        <RecruitActions post={post} loggedIn={!!session} />
      </div>
    </div>
  );
}
