import { type MatchPost, POSITION_LABEL, type RecruitPost, type Application, TEAM_ROLE_LABEL, type Tournament } from "@sanbong/shared";
import { TournamentStatusBadge } from "./tournament-ui";
import { Plus } from "lucide-react";
import Link from "next/link";
import type { MyTeam } from "@/lib/teams";
import { cn } from "@/lib/utils";
import { MatchStatus, Reputation, TeamLogo } from "./community";
import { slotText } from "@/lib/format";
import { buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { getT } from "@/lib/i18n/server";

type Requested = MatchPost & { myRequestStatus: string; myTeamId: string };
const REQ: Record<string, [string, string]> = {
  PENDING: ["Chờ đội chủ chọn", "bg-amber-100 text-amber-800"], ACCEPTED: ["Đã chốt", "bg-brand-100 text-brand-800"], REJECTED: ["Không được chọn", "bg-ink-100 text-ink-500"],
};
const APP: Record<string, [string, string]> = {
  PENDING: ["Chờ duyệt", "bg-amber-100 text-amber-800"], ACCEPTED: ["Được nhận", "bg-brand-100 text-brand-800"], REJECTED: ["Chưa phù hợp", "bg-ink-100 text-ink-500"],
};

export type MyCups = { organizing: Tournament[]; playing: (Tournament & { myTeamId: string; entryStatus: string })[] };

export async function MyCommunity({ teams, hosting, requested, applications, cups }: {
  teams: MyTeam[]; hosting: MatchPost[]; requested: Requested[]; applications: (RecruitPost & { myApplication: Application })[]; cups: MyCups;
}) {
  const tr = await getT();
  const ids = new Set(teams.map((t) => t.id));
  const Row = ({ p, right }: { p: MatchPost; right: React.ReactNode }) => {
    const mine = ids.has(p.team.id);
    const other = mine ? p.opponent : p.team;
    return (
      <Link href={`/cap-keo/${p.id}`} className="flex items-center gap-3 rounded-xl p-3 hover:bg-ink-50">
        <TeamLogo name={(mine ? p.team : p.opponent ?? p.team).name} src={(mine ? p.team : p.opponent ?? p.team).logoUrl} className="size-10" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{(mine ? p.team : p.opponent)?.name} <span className="font-normal text-ink-400">vs</span> {other?.name ?? tr("Đang tìm đối")}</p>
          <p className="text-xs text-ink-500">{slotText(p.date, p.startHour, p.duration, tr)}</p>
        </div>
        {right}
      </Link>
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{tr("Đội của tôi")}</h2>
          <Link href="/doi-bong/tao-moi" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus className="size-4" /> {tr("Tạo đội")}</Link>
        </div>
        {teams.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <Link key={t.id} href={`/doi-bong/${t.id}`} className="flex items-center gap-3 rounded-xl border border-ink-100 p-3 hover:border-brand-300">
                <TeamLogo name={t.name} src={t.logoUrl} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.name}</p>
                  <p className="text-xs font-semibold text-brand-700">{tr(TEAM_ROLE_LABEL[t.myRole])} · {t.memberCount} {tr("người")}</p>
                  <Reputation team={t} />
                </div>
              </Link>
            ))}
          </div>
        ) : <p className="mt-3 rounded-xl bg-ink-50 p-4 text-sm text-ink-500">{tr("Bạn chưa ở đội nào.")} <Link href="/doi-bong/tham-gia" className="font-semibold text-brand-700">{tr("Nhập mã mời")}</Link> {tr("hoặc")} <Link href="/doi-bong/tao-moi" className="font-semibold text-brand-700">{tr("tạo đội mới")}</Link>.</p>}
      </Card>

      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{tr("Giải đấu")}</h2>
          <Link href="/giai-dau/tao-moi" className={buttonVariants({ size: "sm", variant: "outline" })}><Plus className="size-4" /> {tr("Tạo giải")}</Link>
        </div>
        {cups.organizing.length + cups.playing.length ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...cups.organizing.map((c) => ({ c, role: tr("Ban tổ chức") })), ...cups.playing.map((c) => ({ c, role: tr("Thi đấu · {0}{1}", teams.find((t) => t.id === c.myTeamId)?.name ?? "", c.entryStatus === "PENDING" ? " (chờ duyệt)" : "") }))]
              .map(({ c, role }, i) => (
                <li key={c.id + i}>
                  <Link href={`/giai-dau/${c.id}`} className="flex items-center gap-3 rounded-xl border border-ink-100 p-3 hover:border-brand-300">
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name}</p><p className="truncate text-xs text-ink-500">{role}</p></div>
                    <TournamentStatusBadge status={c.status} />
                  </Link>
                </li>
              ))}
          </ul>
        ) : <p className="mt-3 rounded-xl bg-ink-50 p-4 text-sm text-ink-500">{tr("Chưa tham gia giải nào.")} <Link href="/giai-dau" className="font-semibold text-brand-700">{tr("Xem các giải đang mở →")}</Link></p>}
      </Card>

      <Card className="p-5">
        <h2 className="font-bold">{tr("Kèo của đội")}</h2>
        <p className="text-xs text-ink-500">{tr("Kèo đội bạn đăng hoặc đã chốt")}</p>
        <div className="mt-2 space-y-1">
          {hosting.length ? hosting.map((p) => <Row key={p.id} p={p} right={<MatchStatus status={p.status} />} />)
            : <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-500">{tr("Chưa có kèo.")} <Link href="/cap-keo/dang-keo" className="font-semibold text-brand-700">{tr("Đăng kèo →")}</Link></p>}
        </div>
      </Card>

      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="font-bold">{tr("Kèo đã xin nhận")}</h2>
          <div className="mt-2 space-y-1">
            {requested.length ? requested.map((p) => (
              <Row key={p.id} p={p} right={<span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", REQ[p.myRequestStatus]?.[1])}>{tr(REQ[p.myRequestStatus]?.[0] ?? p.myRequestStatus)}</span>} />
            )) : <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-500">{tr("Chưa nhận kèo nào.")} <Link href="/cap-keo" className="font-semibold text-brand-700">{tr("Xem bảng kèo →")}</Link></p>}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-bold">{tr("Đơn ứng tuyển của tôi")}</h2>
          <div className="mt-2 space-y-1">
            {applications.length ? applications.map((r) => (
              <Link key={r.id} href={`/cap-keo/tuyen/${r.id}`} className="flex items-center gap-3 rounded-xl p-3 hover:bg-ink-50">
                <TeamLogo name={r.team.name} src={r.team.logoUrl} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.team.name}</p>
                  <p className="text-xs text-ink-500">{tr(POSITION_LABEL[r.myApplication.position])} · {slotText(r.date, r.startHour, 1, tr)}</p>
                </div>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", APP[r.myApplication.status]?.[1])}>{tr(APP[r.myApplication.status]?.[0] ?? "")}</span>
              </Link>
            )) : <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-500">{tr("Chưa ứng tuyển.")} <Link href="/cap-keo?tab=tuyen" className="font-semibold text-brand-700">{tr("Xem tin tuyển →")}</Link></p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
