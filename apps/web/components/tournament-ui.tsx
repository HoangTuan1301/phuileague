import {
  FIELD_TYPE_LABEL, formatVND, LEVEL_LABEL, provinceByCode, type Tournament, TOURNAMENT_FORMAT_LABEL, TOURNAMENT_STATUS_LABEL, type TournamentStatus,
} from "@sanbong/shared";
import { CalendarDays, MapPin, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TeamLogo } from "./community";
import { Photo } from "./photo";
import { getT } from "@/lib/i18n/server";

export const fmtDay = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
export const fmtFull = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

const tone: Record<TournamentStatus, string> = {
  REGISTERING: "bg-volt text-ink-950", ONGOING: "bg-sky-500 text-white", FINISHED: "bg-ink-200 text-ink-700", CANCELLED: "bg-red-100 text-red-700",
};
export async function TournamentStatusBadge({ status, className }: { status: TournamentStatus; className?: string }) {
  const tr = await getT();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", tone[status], className)}>
      {status === "ONGOING" && <span className="size-1.5 animate-pulse rounded-full bg-white" />}
      {tr(TOURNAMENT_STATUS_LABEL[status])}
    </span>
  );
}

export async function TournamentCard({ t }: { t: Tournament }) {
  const tr = await getT();
  const full = t.teamCount >= t.maxTeams;
  return (
    <Link href={`/giai-dau/${t.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-ink-900/5">
      <div className="relative aspect-[16/8] overflow-hidden bg-ink-900">
        <Photo src={t.coverUrl} alt="" width={640} ratio={2} className="opacity-80 transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/30 to-transparent" />
        <TournamentStatusBadge status={t.status} className="absolute left-4 top-4" />
        <span className="absolute right-4 top-4 rounded-full bg-ink-950/70 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">{tr(TOURNAMENT_FORMAT_LABEL[t.format])}</span>
        <h3 className="absolute inset-x-4 bottom-3 line-clamp-2 text-lg font-bold leading-snug text-white">{t.name}</h3>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4 text-sm text-ink-700">
        <p className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-brand-600" />
          {t.status === "REGISTERING" ? <>{tr("Hạn đăng ký")} <b>{fmtDay(t.regDeadline)}</b> {tr("· khai mạc")} {fmtDay(t.startDate)}</> : <>{fmtDay(t.startDate)}{t.endDate ? ` – ${fmtDay(t.endDate)}` : ""}</>}
        </p>
        <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-brand-600" /><span className="truncate">{t.venueName || provinceByCode(t.province)?.name}</span></p>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold">{tr(FIELD_TYPE_LABEL[t.pitchType])}</span>
          {t.level && <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold">{tr(LEVEL_LABEL[t.level])}</span>}
          <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold">{t.entryFee ? tr("Lệ phí {0}", formatVND(t.entryFee)) : tr("Miễn lệ phí")}</span>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-ink-100 pt-3">
          {t.champion ? (
            <span className="flex min-w-0 items-center gap-2 font-semibold text-amber-700"><Trophy className="size-4 shrink-0" /><TeamLogo name={t.champion.name} src={t.champion.logoUrl} className="size-6" /><span className="truncate">{t.champion.name}</span></span>
          ) : (
            <span className="flex items-center gap-1.5"><Users className="size-4 text-ink-400" /><b>{t.teamCount}</b>/{t.maxTeams} {tr("đội")}{t.status === "REGISTERING" && full && <span className="text-xs text-red-600">{tr("· đủ")}</span>}</span>
          )}
          <span className="font-semibold text-brand-700 group-hover:underline">{tr("Xem giải →")}</span>
        </div>
      </div>
    </Link>
  );
}
