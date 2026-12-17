import {
  FIELD_TYPE_LABEL, formatVND, LEVEL_LABEL, provinceByCode, type StandingRow, type TopScorer, type Tournament, type TournamentEntry,
  TOURNAMENT_FORMAT_LABEL, type TournamentMatch, weekdayLabel,
} from "@sanbong/shared";
import { CalendarDays, ChevronLeft, Clock, Coins, Gift, LandPlot, MapPin, Shield, Trophy, UserRound, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, LevelBadge, Reputation, TeamLogo } from "@/components/community";
import { Photo } from "@/components/photo";
import { EntryActions, TournamentSidePanel } from "@/components/tournament-actions";
import { fmtFull, TournamentStatusBadge } from "@/components/tournament-ui";
import { Bracket, MatchList, ScorerList, StandingsTable } from "@/components/tournament-views";
import { Card } from "@/components/ui/card";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getMyTeams } from "@/lib/teams";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";
import { roundLabel } from "@/lib/i18n/core";

type Detail = Tournament & { entries: TournamentEntry[]; isOrganizer: boolean };
const DAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const tr = await getT();
  const t = await fetchService<Detail>("tournament", `/tournaments/${(await params).id}`).catch(() => null);
  return { title: t?.name ?? tr("Giải đấu") };
}

export default async function TournamentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const tr = await getT();
  const [{ id }, { tab: wanted }, session] = await Promise.all([params, searchParams, getSession()]);
  const t = await fetchService<Detail>("tournament", `/tournaments/${id}`, { token: session?.token }).catch(() => null);
  if (!t) notFound();
  const ko = t.format === "KNOCKOUT";
  const [matches, standings, scorers, myTeams] = await Promise.all([
    fetchService<TournamentMatch[]>("tournament", `/tournaments/${id}/matches`).catch(() => []),
    fetchService<StandingRow[]>("tournament", `/tournaments/${id}/standings`).catch(() => []),
    fetchService<TopScorer[]>("tournament", `/tournaments/${id}/scorers`).catch(() => []),
    session ? getMyTeams(session.token) : Promise.resolve([]),
  ]);

  const TABS = [
    { key: "tong-quan", label: tr("Tổng quan") },
    { key: "lich", label: tr("Lịch & kết quả") },
    ko ? { key: "nhanh", label: tr("Nhánh đấu") } : { key: "bxh", label: tr("Bảng xếp hạng") },
    { key: "ghi-ban", label: tr("Vua phá lưới") },
    { key: "doi", label: tr("Đội tham gia ({0})", t.teamCount) },
  ];
  const tab = TABS.find((x) => x.key === wanted)?.key ?? "tong-quan";
  const approved = t.entries.filter((e) => e.status === "APPROVED");
  const pending = t.entries.filter((e) => e.status === "PENDING");
  const played = matches.filter((m) => m.status === "FINISHED");
  const upcoming = matches.filter((m) => m.status === "SCHEDULED").sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour);
  const goalsTotal = played.reduce((n, m) => n + (m.homeScore ?? 0) + (m.awayScore ?? 0), 0);
  const needResult = t.isOrganizer ? upcoming.filter((m) => m.home && m.away && new Date(`${m.date}T${String(m.startHour).padStart(2, "0")}:00:00+07:00`) < new Date()).length : 0;

  const facts = [
    { icon: Trophy, label: tr("Thể thức"), value: `${tr(TOURNAMENT_FORMAT_LABEL[t.format])}${!ko && t.legs === 2 ? tr(" · 2 lượt") : ""}` },
    { icon: LandPlot, label: tr("Sân"), value: `${tr(FIELD_TYPE_LABEL[t.pitchType])}${t.venueName ? ` · ${t.venueName}` : ""}` },
    { icon: CalendarDays, label: tr("Lịch thi đấu"), value: `${t.matchDays.map((d) => DAYS[d]).join(", ")} · ${t.hours.map((h) => `${h}h`).join(", ")}` },
    { icon: Clock, label: t.status === "REGISTERING" ? tr("Hạn đăng ký") : tr("Thời gian"), value: t.status === "REGISTERING" ? tr("{0} · khai mạc {1}", fmtFull(t.regDeadline), fmtFull(t.startDate)) : `${fmtFull(t.startDate)}${t.endDate ? ` – ${fmtFull(t.endDate)}` : ""}` },
    { icon: Coins, label: tr("Lệ phí"), value: t.entryFee ? tr("{0} / đội", formatVND(t.entryFee)) : tr("Miễn phí") },
    { icon: Users, label: tr("Số đội"), value: `${t.teamCount} / ${t.maxTeams}${t.level ? ` · ${tr(LEVEL_LABEL[t.level])}` : ""}` },
  ];

  return (
    <div>
      {/* ===== Hero ===== */}
      <section className="relative overflow-hidden bg-ink-950">
        <div className="absolute inset-0 opacity-40"><Photo src={t.coverUrl} alt="" width={1600} ratio={3} eager /></div>
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/30" />
        <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6">
          <Link href="/giai-dau" className="inline-flex items-center gap-1 text-sm font-medium text-ink-300 hover:text-white"><ChevronLeft className="size-4" /> {tr("Giải đấu")}</Link>
          <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2"><TournamentStatusBadge status={t.status} /><span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">{tr(TOURNAMENT_FORMAT_LABEL[t.format])}</span></div>
              <h1 className="mt-3 text-3xl font-bold text-white sm:text-5xl">{t.name}</h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-300">
                <span className="flex items-center gap-1"><MapPin className="size-4" /> {t.venueName || provinceByCode(t.province)?.name}</span>
                <span className="flex items-center gap-1"><UserRound className="size-4" /> BTC: {t.organizerName}{t.isOrganizer && <b className="ml-1 rounded bg-volt px-1.5 text-[11px] text-ink-950">{tr("BẠN")}</b>}</span>
              </p>
            </div>
            {t.champion ? (
              <div className="flex items-center gap-3 rounded-2xl border border-volt/40 bg-volt/10 p-4 backdrop-blur">
                <Trophy className="size-10 text-volt" />
                <div><p className="text-xs font-bold uppercase tracking-wider text-volt">{tr("Nhà vô địch")}</p><p className="text-lg font-bold text-white">{t.champion.name}</p></div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 text-center">
                {[[t.teamCount, tr("đội")], [played.length, tr("trận đã đá")], [goalsTotal, tr("bàn thắng")]].map(([v, l]) => (
                  <div key={l} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10"><p className="font-display text-2xl font-bold text-white">{v}</p><p className="text-xs text-ink-400">{l}</p></div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="sticky top-16 z-20 border-b border-ink-200 bg-ink-50/95 backdrop-blur">
        <nav className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {TABS.map((x) => (
            <Link key={x.key} href={`/giai-dau/${id}?tab=${x.key}`} scroll={false}
              className={cn("relative shrink-0 border-b-2 px-4 py-3 text-sm font-semibold", tab === x.key ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800")}>
              {x.label}
              {x.key === "doi" && t.isOrganizer && pending.length > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{pending.length}</span>}
              {x.key === "lich" && needResult > 0 && <span className="ml-1.5 rounded-full bg-volt px-1.5 text-[10px] font-bold text-ink-950">{needResult}</span>}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {tab === "tong-quan" && (
            <>
              {needResult > 0 && (
                <Link href={`/giai-dau/${id}?tab=lich`} className="flex items-center justify-between gap-3 rounded-2xl bg-ink-900 p-4 text-white">
                  <span><b className="text-volt">{needResult} {tr("trận")}</b> {tr("đã đá xong đang chờ bạn nhập kết quả")}</span><span className="font-semibold text-volt">{tr("Nhập ngay →")}</span>
                </Link>
              )}
              <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                {facts.map((f) => (
                  <div key={f.label} className="flex gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><f.icon className="size-5" /></span>
                    <div className="min-w-0"><p className="text-xs text-ink-500">{f.label}</p><p className="font-semibold">{f.value}</p></div>
                  </div>
                ))}
              </Card>
              {t.prize && <Card className="flex items-center gap-3 border-amber-200 bg-amber-50 p-5"><Gift className="size-6 shrink-0 text-amber-600" /><div><p className="text-xs font-bold uppercase tracking-wide text-amber-700">{tr("Giải thưởng")}</p><p className="font-semibold">{t.prize}</p></div></Card>}
              {t.description && <Card className="p-5"><h2 className="font-bold">{tr("Giới thiệu & điều lệ")}</h2><p className="mt-2 whitespace-pre-line text-ink-700">{t.description}</p></Card>}
              {upcoming.length > 0 && (
                <div>
                  <div className="flex items-center justify-between"><h2 className="font-bold">{tr("Trận sắp tới")}</h2><Link href={`/giai-dau/${id}?tab=lich`} className="text-sm font-semibold text-brand-700">{tr("Xem tất cả →")}</Link></div>
                  <div className="mt-2"><MatchList matches={upcoming.slice(0, 3)} tournamentId={id} organizer={t.isOrganizer} knockout={ko} /></div>
                </div>
              )}
              {!ko && played.length > 0 && <Card className="p-5"><div className="flex items-center justify-between"><h2 className="font-bold">{tr("Bảng xếp hạng")}</h2><Link href={`/giai-dau/${id}?tab=bxh`} className="text-sm font-semibold text-brand-700">{tr("Chi tiết →")}</Link></div><div className="mt-2"><StandingsTable rows={standings.slice(0, 5)} compact /></div></Card>}
              {ko && matches.length > 0 && <Bracket matches={matches} champion={t.champion} />}
            </>
          )}

          {tab === "lich" && (matches.length
            ? <MatchList matches={matches} tournamentId={id} organizer={t.isOrganizer} knockout={ko} />
            : <EmptyState icon="📅" title={tr("Chưa có lịch thi đấu")}>{tr("Lịch sẽ được tạo tự động khi BTC chốt danh sách đội.")}</EmptyState>)}

          {tab === "bxh" && (
            <Card className="p-4 sm:p-5">
              <StandingsTable rows={standings} />
              <p className="mt-3 text-xs text-ink-500">{tr("Thắng 3 điểm · Hòa 1 · Thua 0. Bằng điểm xét hiệu số, rồi số bàn thắng.")}</p>
            </Card>
          )}

          {tab === "nhanh" && (matches.length ? <Bracket matches={matches} champion={t.champion} /> : <EmptyState icon="🏆" title={tr("Nhánh đấu sẽ có khi BTC xếp lịch")}>{tr("Hạt giống xếp theo điểm uy tín của đội.")}</EmptyState>)}

          {tab === "ghi-ban" && <ScorerList rows={scorers} />}

          {tab === "doi" && (
            <div className="space-y-6">
              {t.isOrganizer && pending.length > 0 && (
                <Card className="border-amber-200 p-5">
                  <h2 className="font-bold">{tr("Chờ duyệt (")}{pending.length})</h2>
                  <ul className="mt-3 space-y-3">
                    {pending.map((e) => (
                      <li key={e.teamId} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 p-3">
                        <Link href={`/doi-bong/${e.teamId}`} className="flex min-w-0 flex-1 items-center gap-3">
                          <TeamLogo name={e.team.name} src={e.team.logoUrl} />
                          <div className="min-w-0"><p className="truncate font-semibold hover:underline">{e.team.name}</p><div className="flex flex-wrap items-center gap-2"><LevelBadge level={e.team.level} /><Reputation team={e.team} /></div>
                            {e.note && <p className="mt-1 text-sm text-ink-600">“{e.note}”</p>}</div>
                        </Link>
                        {t.status === "REGISTERING" && <EntryActions tournamentId={id} teamId={e.teamId} />}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {approved.map((e) => (
                  <Link key={e.teamId} href={`/doi-bong/${e.teamId}`} className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 hover:border-brand-300">
                    {e.seed && <span className="font-display grid size-7 shrink-0 place-items-center rounded-md bg-ink-900 text-xs font-bold text-volt" title={tr("Hạt giống")}>{e.seed}</span>}
                    <TeamLogo name={e.team.name} src={e.team.logoUrl} />
                    <div className="min-w-0"><p className="truncate font-semibold">{e.team.name}</p><div className="flex flex-wrap items-center gap-2"><LevelBadge level={e.team.level} /><Reputation team={e.team} /></div></div>
                    {t.championId === e.teamId && <Trophy className="ml-auto size-5 shrink-0 text-amber-500" />}
                  </Link>
                ))}
                {!approved.length && <p className="text-sm text-ink-500">{tr("Chưa có đội nào được duyệt.")}</p>}
              </div>
              {!t.isOrganizer && pending.length > 0 && <p className="text-sm text-ink-500">{pending.length} {tr("đội đang chờ BTC duyệt:")} {pending.map((e) => e.team.name).join(", ")}.</p>}
              {ko && approved.some((e) => e.seed) && <p className="flex items-center gap-1.5 text-xs text-ink-500"><Shield className="size-3.5" /> {tr("Số hạt giống xếp theo điểm uy tín — hạt giống 1 và 2 chỉ có thể gặp nhau ở chung kết.")}</p>}
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <TournamentSidePanel t={t} myTeams={myTeams} loggedIn={!!session} />
          {upcoming[0] && tab !== "tong-quan" && (
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{tr("Trận kế tiếp")}</p>
              <p className="mt-2 font-semibold">{upcoming[0].home?.name ?? "?"} <span className="text-ink-400">vs</span> {upcoming[0].away?.name ?? "?"}</p>
              <p className="text-sm text-ink-500">{roundLabel(upcoming[0].roundName, tr)} · {tr(weekdayLabel(upcoming[0].date))} {fmtFull(upcoming[0].date)} · {upcoming[0].startHour}:00</p>
            </Card>
          )}
          {!ko && tab !== "bxh" && tab !== "tong-quan" && standings.some((r) => r.played) && (
            <Card className="p-4"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-500">{tr("Bảng xếp hạng")}</p><StandingsTable rows={standings.slice(0, 5)} compact /></Card>
          )}
        </aside>
      </div>
    </div>
  );
}
