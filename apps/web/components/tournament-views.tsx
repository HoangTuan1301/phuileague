import type { StandingRow, TopScorer, Tournament, TournamentMatch } from "@sanbong/shared";
import { weekdayLabel } from "@sanbong/shared";
import { MapPin, Trophy } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TeamLogo } from "./community";
import { ResultButton } from "./tournament-actions";
import { fmtDay } from "./tournament-ui";
import { getT } from "@/lib/i18n/server";
import { roundLabel } from "@/lib/i18n/core";

const FORM = { W: "bg-brand-600", D: "bg-ink-300", L: "bg-red-500" };

export async function StandingsTable({ rows, compact }: { rows: StandingRow[]; compact?: boolean }) {
  const tr = await getT();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-ink-100 text-left text-xs uppercase tracking-wide text-ink-500">
            <th className="w-8 py-2 pl-2">#</th><th className="py-2">{tr("Đội")}</th>
            <th className="px-2 text-center">Tr</th>
            {!compact && <><th className="px-2 text-center">T</th><th className="px-2 text-center">H</th><th className="px-2 text-center">B</th><th className="hidden px-2 text-center sm:table-cell">BT</th><th className="hidden px-2 text-center sm:table-cell">BB</th></>}
            <th className="px-2 text-center">HS</th><th className="px-2 text-center">{tr("Đ")}</th>
            {!compact && <th className="hidden px-2 md:table-cell">{tr("Phong độ")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team.id} className={cn("border-b border-ink-50 last:border-0", i === 0 && r.played > 0 && "bg-volt/10")}>
              <td className="py-2.5 pl-2"><span className={cn("font-display grid size-6 place-items-center rounded-md text-xs font-bold", i === 0 && r.played ? "bg-ink-900 text-volt" : "text-ink-500")}>{i + 1}</span></td>
              <td className="py-2.5"><Link href={`/doi-bong/${r.team.id}`} className="flex items-center gap-2 font-semibold hover:underline"><TeamLogo name={r.team.name} src={r.team.logoUrl} className="size-7" /><span className="truncate">{r.team.name}</span></Link></td>
              <td className="px-2 text-center">{r.played}</td>
              {!compact && <><td className="px-2 text-center">{r.won}</td><td className="px-2 text-center">{r.drawn}</td><td className="px-2 text-center">{r.lost}</td><td className="hidden px-2 text-center sm:table-cell">{r.goalsFor}</td><td className="hidden px-2 text-center sm:table-cell">{r.goalsAgainst}</td></>}
              <td className={cn("px-2 text-center", r.goalDiff > 0 ? "text-brand-700" : r.goalDiff < 0 ? "text-red-600" : "")}>{r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}</td>
              <td className="font-display px-2 text-center text-base font-bold">{r.points}</td>
              {!compact && <td className="hidden px-2 md:table-cell"><div className="flex gap-1">{r.form.map((f, j) => <span key={j} className={cn("grid size-5 place-items-center rounded text-[10px] font-bold text-white", FORM[f])}>{{ W: "T", D: "H", L: "B" }[f]}</span>)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Score({ m }: { m: TournamentMatch }) {
  const tr = await getT();
  if (m.status === "BYE") return <span className="text-xs text-ink-400">{tr("Miễn đấu")}</span>;
  if (m.homeScore === null) return <span className="font-display rounded-lg bg-ink-100 px-3 py-1 text-sm font-bold text-ink-700">{m.startHour}:00</span>;
  return (
    <span className="flex flex-col items-center">
      <span className="font-display rounded-lg bg-ink-900 px-3 py-1 text-lg font-bold text-white">{m.homeScore} – {m.awayScore}</span>
      {m.homePens !== null && <span className="mt-0.5 text-[11px] text-ink-500">pen {m.homePens}–{m.awayPens}</span>}
    </span>
  );
}

export async function MatchList({ matches, tournamentId, organizer, knockout }: { matches: TournamentMatch[]; tournamentId: string; organizer: boolean; knockout: boolean }) {
  const tr = await getT();
  const rounds = [...new Set(matches.map((m) => m.round))];
  return (
    <div className="space-y-6">
      {rounds.map((r) => {
        const ms = matches.filter((m) => m.round === r);
        return (
          <section key={r}>
            <h3 className="flex items-baseline gap-2 font-bold">{roundLabel(ms[0].roundName, tr)}<span className="text-sm font-normal text-ink-500">{tr(weekdayLabel(ms[0].date))} {fmtDay(ms[0].date)}</span></h3>
            <div className="mt-2 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white">
              {ms.map((m) => {
                const T = ({ t, right, win }: { t: TournamentMatch["home"]; right?: boolean; win: boolean }) => (
                  <div className={cn("flex min-w-0 flex-1 items-center gap-2", right && "flex-row-reverse text-right")}>
                    {t ? <TeamLogo name={t.name} src={t.logoUrl} className="size-8" /> : <span className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-ink-300 text-xs text-ink-400">?</span>}
                    <span className={cn("truncate text-sm", win ? "font-bold" : "font-medium", !t && "text-ink-400")}>{t?.name ?? (m.status === "BYE" ? "—" : tr("Chờ xác định"))}</span>
                  </div>
                );
                return (
                  <div key={m.id} className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <T t={m.home} win={!!m.winnerId && m.winnerId === m.home?.id} />
                      <Score m={m} />
                      <T t={m.away} right win={!!m.winnerId && m.winnerId === m.away?.id} />
                    </div>
                    {m.status !== "BYE" && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
                        <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {m.date !== ms[0].date && `${fmtDay(m.date)} · `}{m.startHour}:00 · {m.pitchName || tr("Sân do BTC thông báo")}
                          {m.bookingCode && <span className="ml-1 rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-800">{tr("✓ Đã giữ sân")} {m.bookingCode}</span>}
                        </span>
                        {organizer && <ResultButton tournamentId={tournamentId} match={m} knockout={knockout} />}
                      </div>
                    )}
                    {m.scorers.length > 0 && (
                      <div className="mt-2 grid grid-cols-2 gap-3 text-xs text-ink-600">
                        {[m.home?.id, m.away?.id].map((id, i) => (
                          <p key={i} className={cn(i === 1 && "text-right")}>{m.scorers.filter((s) => s.teamId === id).map((s) => `⚽ ${s.playerName}${s.goals > 1 ? ` ×${s.goals}` : ""}`).join("  ")}</p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Sơ đồ nhánh loại trực tiếp: mỗi vòng một cột, các trận căn giữa theo cặp ở vòng trước. */
export async function Bracket({ matches, champion }: { matches: TournamentMatch[]; champion: Tournament["champion"] }) {
  const tr = await getT();
  const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
  const Side = ({ t, score, pens, win }: { t: TournamentMatch["home"]; score: number | null; pens: number | null; win: boolean }) => (
    <div className={cn("flex items-center gap-2 px-3 py-2", win && "bg-volt/15")}>
      {t ? <TeamLogo name={t.name} src={t.logoUrl} className="size-6" /> : <span className="size-6 shrink-0 rounded-full border border-dashed border-white/20" />}
      <span className={cn("min-w-0 flex-1 truncate text-sm", win ? "font-bold text-white" : t ? "text-ink-200" : "text-ink-500")}>{t?.name ?? tr("Chờ xác định")}</span>
      <span className={cn("font-display text-sm font-bold", win ? "text-volt" : "text-ink-300")}>{score ?? ""}{pens !== null ? <sup className="ml-0.5 text-[10px]">({pens})</sup> : null}</span>
    </div>
  );
  return (
    <div className="overflow-x-auto rounded-3xl bg-ink-900 p-5 sm:p-6">
      <div className="flex min-w-max gap-5">
        {rounds.map((r) => {
          const ms = matches.filter((m) => m.round === r).sort((a, b) => a.slot - b.slot);
          return (
            <div key={r} className="flex w-48 flex-col">
              <p className="mb-3 text-center text-xs font-bold uppercase tracking-wider text-volt">{roundLabel(ms[0].roundName, tr)}</p>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {ms.map((m) => (
                  <div key={m.id} className="relative">
                    <div className={cn("overflow-hidden rounded-xl border bg-white/5", m.status === "FINISHED" ? "border-white/15" : "border-white/10", m.status === "BYE" && "opacity-50")}>
                      <Side t={m.home} score={m.homeScore} pens={m.homePens} win={!!m.winnerId && m.winnerId === m.home?.id} />
                      <div className="h-px bg-white/10" />
                      <Side t={m.away} score={m.awayScore} pens={m.awayPens} win={!!m.winnerId && m.winnerId === m.away?.id} />
                    </div>
                    <p className="mt-1 text-center text-[11px] text-ink-400">{m.status === "BYE" ? tr("Miễn đấu") : `${tr(weekdayLabel(m.date))} ${fmtDay(m.date)} · ${m.startHour}:00`}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div className="flex w-40 flex-col items-center justify-center">
          <div className={cn("grid w-full place-items-center rounded-2xl border p-5 text-center", champion ? "border-volt bg-volt/10" : "border-white/10")}>
            <Trophy className={cn("size-12", champion ? "text-volt" : "text-ink-600")} />
            {champion ? (
              <>
                <TeamLogo name={champion.name} src={champion.logoUrl} className="mt-3 size-12" />
                <p className="mt-2 font-bold text-white">{champion.name}</p>
                <p className="text-xs font-semibold uppercase tracking-wider text-volt">{tr("Vô địch")}</p>
              </>
            ) : <p className="mt-2 text-sm text-ink-400">{tr("Nhà vô địch")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export async function ScorerList({ rows }: { rows: TopScorer[] }) {
  const tr = await getT();
  if (!rows.length) return <p className="rounded-xl bg-ink-50 p-6 text-center text-sm text-ink-500">{tr("Chưa có bàn thắng nào được ghi nhận.")}</p>;
  return (
    <ol className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-white">
      {rows.map((s, i) => (
        <li key={`${s.team.id}-${s.playerName}`} className={cn("flex items-center gap-3 px-4 py-3", i === 0 && "bg-amber-50")}>
          <span className={cn("font-display grid size-7 shrink-0 place-items-center rounded-md text-sm font-bold", i === 0 ? "bg-amber-400 text-ink-950" : i < 3 ? "bg-ink-900 text-volt" : "text-ink-500")}>{i + 1}</span>
          <div className="min-w-0 flex-1">
            {s.playerId ? <Link href={`/cau-thu/${s.playerId}`} className="font-semibold hover:underline">{s.playerName}</Link> : <p className="font-semibold">{s.playerName}</p>}
            <p className="flex items-center gap-1.5 text-xs text-ink-500"><TeamLogo name={s.team.name} src={s.team.logoUrl} className="size-4" /> {s.team.name}</p>
          </div>
          <span className="font-display text-xl font-bold">{s.goals}</span><span className="text-xs text-ink-400">{tr("bàn")}</span>
        </li>
      ))}
    </ol>
  );
}
