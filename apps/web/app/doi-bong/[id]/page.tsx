import { type MatchPost, POSITION_LABEL, slotStart, type Tournament, provinceByCode, TEAM_ROLE_LABEL, type TeamDetail, type TeamRole } from "@sanbong/shared";
import { CalendarDays, ChevronLeft, MapPin, Pencil, Plus, Trophy, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { LevelBadge, TeamLogo } from "@/components/community";
import { slotText } from "@/lib/format";
import { InvitePanel, MemberMenu } from "@/components/team-actions";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fetchService } from "@/lib/services";
import { ReportButton } from "@/components/report-button";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

type Detail = TeamDetail & { myRole: TeamRole | null };
type MatchRow = MatchPost & { score: [number, number] | null };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const tr = await getT();
  const t = await fetchService<Detail>("team", `/teams/${(await params).id}`).catch(() => null);
  return { title: t?.name ?? tr("Đội bóng") };
}

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getT();
  const [{ id }, session] = await Promise.all([params, getSession()]);
  const [team, matches, cups] = await Promise.all([
    fetchService<Detail>("team", `/teams/${id}`, { token: session?.token }).catch(() => null),
    fetchService<MatchRow[]>("match", `/teams/${id}/matches`).catch(() => []),
    fetchService<Tournament[]>("tournament", `/teams/${id}/tournaments`).catch(() => []),
  ]);
  if (!team) notFound();
  const manager = team.myRole === "CAPTAIN" || team.myRole === "VICE";
  const winRate = team.played ? Math.round((team.wins / team.played) * 100) : 0;
  const order = { CAPTAIN: 0, VICE: 1, MEMBER: 2 };
  const members = [...team.members].sort((a, b) => order[a.role] - order[b.role]);
  const stats = [
    { label: tr("Uy tín"), value: team.reputationCount ? `${team.reputation.toFixed(1)}★` : tr("Mới"), sub: tr("{0} lượt chấm", team.reputationCount) },
    { label: tr("Trận"), value: team.played, sub: tr("Thắng {0}%", winRate) },
    { label: "T – H – B", value: `${team.wins}–${team.draws}–${team.losses}`, sub: tr("Thắng · Hòa · Bại") },
    { label: tr("Thành viên"), value: team.memberCount, sub: tr("cầu thủ") },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/doi-bong" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-ink-900"><ChevronLeft className="size-4" /> {tr("Đội bóng")}</Link>
        {!team.myRole && <ReportButton targetType="TEAM" targetId={team.id} loggedIn={!!session} />}
      </div>

      <div className="relative mt-3 overflow-hidden rounded-3xl bg-ink-900 p-6 sm:p-8">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <TeamLogo name={team.name} src={team.logoUrl} className="size-24 md:size-28" />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold text-white sm:text-4xl">{team.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-300">
              <LevelBadge level={team.level} />
              <span className="flex items-center gap-1"><MapPin className="size-4" /> {team.ward ? `${team.ward}, ` : ""}{provinceByCode(team.province)?.name}</span>
              {team.homeDays && <span className="flex items-center gap-1"><CalendarDays className="size-4" /> {team.homeDays}</span>}
            </div>
            {team.myRole && <p className="mt-3 inline-block rounded-full bg-volt px-3 py-0.5 text-xs font-bold text-ink-950">{tr("Bạn là")} {tr(TEAM_ROLE_LABEL[team.myRole]).toLowerCase()}</p>}
          </div>
          {manager && (
            <div className="flex flex-wrap gap-2">
              <Link href="/cap-keo/dang-keo" className={buttonVariants({ variant: "volt" })}><Plus className="size-4" /> {tr("Đăng kèo")}</Link>
              <Link href="/cap-keo/dang-tuyen" className={buttonVariants({ variant: "glass" })}><UserPlus className="size-4" /> {tr("Tuyển người")}</Link>
              <Link href={`/doi-bong/${team.id}/sua`} className={buttonVariants({ variant: "glass" })}><Pencil className="size-4" /> {tr("Sửa")}</Link>
            </div>
          )}
        </div>
        <div className="relative mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <p className="text-xs uppercase tracking-wide text-ink-400">{s.label}</p>
              <p className="font-display mt-1 text-2xl font-bold text-white">{s.value}</p>
              <p className="text-xs text-ink-400">{s.sub}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {team.description && <Card className="p-5"><h2 className="font-bold">{tr("Giới thiệu")}</h2><p className="mt-2 whitespace-pre-line text-ink-700">{team.description}</p></Card>}
          {cups.length > 0 && (
            <Card className="p-5">
              <h2 className="font-bold">{tr("Giải đấu")}</h2>
              <ul className="mt-3 space-y-2">
                {cups.map((c) => (
                  <li key={c.id}>
                    <Link href={`/giai-dau/${c.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-ink-50">
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", c.championId === team.id ? "bg-amber-400 text-ink-950" : "bg-ink-900 text-volt")}><Trophy className="size-4" /></span>
                      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name}</p><p className="text-xs text-ink-500">{c.status === "FINISHED" ? (c.championId === team.id ? tr("🏆 Vô địch") : tr("Vô địch: {0}", c.champion?.name ?? "—")) : c.status === "ONGOING" ? tr("Đang thi đấu") : tr("Sắp khởi tranh")}</p></div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="font-bold">{tr("Lịch & kết quả")}</h2>
            {matches.length ? (
              <ul className="mt-3 divide-y divide-ink-100">
                {matches.map((m) => {
                  const isHost = m.team.id === team.id;
                  const opp = isHost ? m.opponent : m.team;
                  const mine = m.score ? (isHost ? m.score : [m.score[1], m.score[0]]) : null;
                  const res = mine ? (mine[0] > mine[1] ? "T" : mine[0] < mine[1] ? "B" : "H") : null;
                  return (
                    <li key={m.id}>
                      <Link href={`/cap-keo/${m.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold",
                          res === "T" ? "bg-brand-600 text-white" : res === "B" ? "bg-red-500 text-white" : res === "H" ? "bg-ink-300 text-white" : "bg-volt text-ink-950")}>{res ?? "⏱"}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">vs {opp?.name ?? "—"}</p>
                          <p className="text-xs text-ink-500">{slotText(m.date, m.startHour, m.duration, tr)} · {isHost ? tr("Đội nhà") : tr("Đội khách")}</p>
                        </div>
                        <span className="font-display text-lg font-bold">{mine ? `${mine[0]} – ${mine[1]}` : slotStart(m.date, m.startHour) > new Date() ? tr("Sắp đá") : <span className="text-sm text-ink-400">{tr("Chờ kết quả")}</span>}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-3 rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-500">{tr("Chưa có trận nào trên PhuiLeague.")}</p>}
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {team.inviteCode && <InvitePanel teamId={team.id} code={team.inviteCode} canReset={manager} />}
          <Card className="p-5">
            <h2 className="font-bold">{tr("Thành viên (")}{team.memberCount})</h2>
            <ul className="mt-3 space-y-1">
              {members.map((m) => (
                <li key={m.userId} className="flex items-center gap-3 rounded-xl p-2 hover:bg-ink-50">
                  <Link href={`/cau-thu/${m.userId}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.fullName} src={m.avatarUrl} className="size-10" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{m.fullName}{m.userId === session?.user.id && <span className="font-normal text-ink-400"> {tr("(bạn)")}</span>}</p>
                      <p className="text-xs text-ink-500">{m.role !== "MEMBER" && <b className="text-brand-700">{tr(TEAM_ROLE_LABEL[m.role])} · </b>}{m.position ? tr(POSITION_LABEL[m.position]) : tr("Chưa chọn vị trí")}</p>
                    </div>
                  </Link>
                  <MemberMenu teamId={team.id} member={m} myRole={team.myRole} myId={session?.user.id} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
