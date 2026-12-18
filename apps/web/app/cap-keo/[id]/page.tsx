import { DEAL_LABEL, FIELD_TYPE_LABEL, type MatchPost, type MatchRequest, provinceByCode, type Team, type TeamRole } from "@sanbong/shared";
import { CalendarClock, ChevronLeft, Coins, LandPlot, MapPin, StickyNote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LevelBadge, MatchStatus, Reputation, TeamLogo } from "@/components/community";
import { slotText } from "@/lib/format";
import { MatchActions } from "@/components/match-actions";
import { Card } from "@/components/ui/card";
import { fetchService, ServiceError } from "@/lib/services";
import { ReportButton } from "@/components/report-button";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Chi tiết kèo") };
}

export type PostDetail = MatchPost & {
  isHost: boolean; isOpponent: boolean; viewerTeamIds: string[]; requests: MatchRequest[]; myRequest: MatchRequest | null;
  contacts: { teamName: string; name: string; phone: string }[];
  reviews: { teamId: string; goalsFor: number; goalsAgainst: number; rating: number; comment: string; opponentShowedUp: boolean }[];
};

export default async function MatchPostPage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const [{ id }, session] = await Promise.all([params, getSession()]);
  let post: PostDetail;
  try {
    post = await fetchService<PostDetail>("match", `/posts/${id}`, { token: session?.token });
  } catch (e) {
    if (e instanceof ServiceError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
  const myTeams = session ? await fetchService<(Team & { myRole: TeamRole })[]>("team", "/me/teams", { token: session.token }).catch(() => []) : [];
  const managed = myTeams.filter((t) => t.myRole !== "MEMBER");
  const T = ({ t, label }: { t: NonNullable<MatchPost["opponent"]>; label: string }) => (
    <Link href={`/doi-bong/${t.id}`} className="flex flex-1 flex-col items-center gap-2 text-center">
      <TeamLogo name={t.name} src={t.logoUrl} className="size-20" />
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</p>
      <p className="text-lg font-bold text-white hover:underline">{t.name}</p>
      <div className="flex flex-wrap justify-center gap-2"><LevelBadge level={t.level} /><Reputation team={t} className="text-ink-300 [&_b]:text-white" /></div>
    </Link>
  );
  const info = [
    { icon: CalendarClock, label: tr("Thời gian"), value: slotText(post.date, post.startHour, post.duration, tr) },
    { icon: MapPin, label: tr("Khu vực"), value: `${post.area || tr("Bất kỳ")}, ${provinceByCode(post.province)?.name}` },
    { icon: LandPlot, label: tr("Sân"), value: `${tr(FIELD_TYPE_LABEL[post.pitchType])}${post.hasVenue ? ` · ${post.venueName || tr("Đã đặt sân")}` : tr(" · Chưa đặt sân")}` },
    { icon: Coins, label: tr("Kèo"), value: tr(DEAL_LABEL[post.deal]) },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/cap-keo" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Bảng kèo")}</Link>
        {!post.isHost && <ReportButton targetType="POST" targetId={post.id} loggedIn={!!session} />}
      </div>

      <div className="relative mt-3 overflow-hidden rounded-3xl bg-ink-900 p-6 sm:p-8">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative">
          <div className="flex justify-center"><MatchStatus status={post.status} /></div>
          <div className="mt-5 flex items-center gap-4">
            <T t={post.team} label={tr("Đội đăng kèo")} />
            <span className="font-display text-3xl font-bold italic text-volt">VS</span>
            {post.opponent ? <T t={post.opponent} label={tr("Đội khách")} /> : (
              <div className="flex flex-1 flex-col items-center gap-2 text-center">
                <div className="grid size-20 place-items-center rounded-full border-2 border-dashed border-white/25 text-3xl text-white/40">?</div>
                <p className="text-lg font-bold text-white/70">{tr("Đang tìm đối")}</p>
                <p className="text-xs text-ink-300">{post.requestCount} {tr("đội đã nhận kèo")}</p>
              </div>
            )}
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
          {post.note && (
            <Card className="flex gap-3 p-5">
              <StickyNote className="size-5 shrink-0 text-amber-500" />
              <p className="whitespace-pre-line text-ink-700">{post.note}</p>
            </Card>
          )}
          {post.reviews.length > 0 && (
            <Card className="p-5">
              <h2 className="font-bold">{tr("Kết quả & đánh giá sau trận")}</h2>
              <ul className="mt-3 space-y-3">
                {post.reviews.map((r) => {
                  const t = r.teamId === post.team.id ? post.team : post.opponent;
                  return (
                    <li key={r.teamId} className="rounded-xl bg-ink-50 p-4 text-sm">
                      <p><b>{t?.name}</b> {tr("báo tỷ số")} <b>{r.goalsFor} – {r.goalsAgainst}</b> {tr("· chấm đội bạn")} <b>{r.opponentShowedUp ? `${r.rating}★` : tr("bùng kèo (1★)")}</b></p>
                      {r.comment && <p className="mt-1 text-ink-600">“{r.comment}”</p>}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
        <MatchActions post={post} managedTeams={managed} loggedIn={!!session} />
      </div>
    </div>
  );
}
