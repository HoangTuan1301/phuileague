"use client";

import {
  DEAL_LABEL, FIELD_TYPE_LABEL, formatVND, LEVEL_LABEL, type Level, MATCH_STATUS_LABEL, type MatchPost, type PlayerPublic,
  PLAY_FREQUENCY_LABEL, type PlayFrequency, POSITION_LABEL, provinceByCode, type RecruitPost, type TeamBrief, weekdayLabel,
} from "@sanbong/shared";
import { CalendarClock, MapPin, ShieldCheck, Star, Users } from "lucide-react";
import Link from "next/link";
import { imgUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { useT } from "@/lib/i18n/client";
import { slotText } from "@/lib/format";

const HUES = ["#16bd5c", "#14b8a6", "#0ea5e9", "#6366f1", "#f59e0b", "#ef4444", "#a855f7", "#84cc16"];

/** Logo đội: ảnh nếu có, không thì huy hiệu lục giác với chữ viết tắt. */
export function TeamLogo({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) return <img src={imgUrl(src, 160, 160)} alt={name} className={cn("size-12 shrink-0 rounded-xl bg-ink-100 object-cover", className)} />;
  const initials = name.split(" ").filter((w) => w.length > 1 && w !== "FC").slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "FC";
  const hue = HUES[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % HUES.length];
  return (
    <svg viewBox="0 0 48 48" className={cn("size-12 shrink-0", className)} aria-label={name}>
      <path d="M24 2 44 13.5v21L24 46 4 34.5v-21Z" fill="#0b1426" stroke={hue} strokeWidth="3" strokeLinejoin="round" />
      <text x="24" y="29.5" textAnchor="middle" fontSize="14" fontWeight="800" fill={hue} fontFamily="Chakra Petch, sans-serif">{initials}</text>
    </svg>
  );
}

export function LevelBadge({ level, className }: { level: Level | null; className?: string }) {
  const tr = useT();
  if (!level) return null;
  const tone = { CASUAL: "bg-sky-50 text-sky-800", AVERAGE: "bg-brand-50 text-brand-800", GOOD: "bg-amber-50 text-amber-800", SEMI_PRO: "bg-red-50 text-red-700" }[level];
  return <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", tone, className)}>{tr(LEVEL_LABEL[level])}</span>;
}

export function Reputation({ team, className }: { team: Pick<TeamBrief, "reputation" | "reputationCount" | "played">; className?: string }) {
  const tr = useT();
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs text-ink-500", className)} title={tr("Uy tín do các đội đã đá cùng chấm")}>
      <ShieldCheck className="size-3.5 text-brand-600" />
      <b className="text-ink-800">{team.reputationCount ? team.reputation.toFixed(1) : tr("Mới")}</b>
      {team.reputationCount > 0 && <Star className="size-3 fill-amber-400 text-amber-400" />}
      <span>· {team.played} {tr("trận")}</span>
    </span>
  );
}


const statusTone: Record<string, string> = {
  OPEN: "bg-volt text-ink-950", MATCHED: "bg-sky-500 text-white", COMPLETED: "bg-ink-100 text-ink-600", CANCELLED: "bg-red-50 text-red-600", EXPIRED: "bg-ink-100 text-ink-500",
};
export function MatchStatus({ status }: { status: MatchPost["status"] }) {
  const tr = useT();
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", statusTone[status])}>{tr(MATCH_STATUS_LABEL[status])}</span>;
}

export function MatchPostCard({ post }: { post: MatchPost }) {
  const tr = useT();
  return (
    <Link href={`/cap-keo/${post.id}`} className="group flex flex-col rounded-2xl border border-ink-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-ink-900/5">
      <div className="flex items-start gap-3">
        <TeamLogo name={post.team.name} src={post.team.logoUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink-900">{post.team.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2"><LevelBadge level={post.team.level} /><Reputation team={post.team} /></div>
        </div>
        <MatchStatus status={post.status} />
      </div>
      <div className="mt-4 space-y-1.5 text-sm text-ink-700">
        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="size-4 text-brand-600" /> {slotText(post.date, post.startHour, post.duration, tr)}</p>
        <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-600" /> {post.area || tr("Khu vực bất kỳ")}, {provinceByCode(post.province)?.name}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold text-ink-700">{tr(FIELD_TYPE_LABEL[post.pitchType])}</span>
        <span className="rounded-md bg-ink-50 px-2 py-0.5 text-xs font-semibold text-ink-700">{tr(DEAL_LABEL[post.deal])}</span>
        {post.hasVenue && <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">{tr("✓ Đã có sân")}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between pt-4 text-sm">
        {post.opponent ? <span className="font-semibold text-ink-700">vs {post.opponent.name}</span>
          : <span className="text-ink-500">{post.requestCount ? tr("{0} đội đã nhận kèo", post.requestCount) : tr("Chưa có đội nhận")}</span>}
        <span className="font-semibold text-brand-700 group-hover:underline">{tr("Xem kèo →")}</span>
      </div>
    </Link>
  );
}

export function RecruitCard({ post }: { post: RecruitPost }) {
  const tr = useT();
  const left = post.slots - post.accepted;
  return (
    <Link href={`/cap-keo/tuyen/${post.id}`} className="group flex flex-col rounded-2xl border border-ink-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-ink-900/5">
      <div className="flex items-start gap-3">
        <TeamLogo name={post.team.name} src={post.team.logoUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{post.team.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2"><LevelBadge level={post.level} /><Reputation team={post.team} /></div>
        </div>
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">{tr("Cần")} {left} {tr("người")}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {post.positions.map((p) => <span key={p} className="rounded-full bg-ink-900 px-2.5 py-1 text-xs font-bold text-volt">{tr(POSITION_LABEL[p])}</span>)}
      </div>
      <div className="mt-3 space-y-1.5 text-sm text-ink-700">
        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="size-4 text-brand-600" /> {slotText(post.date, post.startHour, 1, tr)}</p>
        <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-600" /> {post.venueName || post.area || "—"}, {provinceByCode(post.province)?.name}</p>
      </div>
      <div className="mt-auto flex items-center justify-between pt-4 text-sm">
        <span className="font-bold text-ink-900">{post.fee ? tr("{0}/người", formatVND(post.fee)) : tr("Miễn phí")}</span>
        <span className="flex items-center gap-1 text-ink-500"><Users className="size-4" /> {post.applicantCount} {tr("ứng tuyển")}</span>
      </div>
    </Link>
  );
}

export function PlayerCard({ player }: { player: PlayerPublic }) {
  const tr = useT();
  const age = player.birthday ? new Date().getFullYear() - +player.birthday.slice(0, 4) : null;
  return (
    <Link href={`/cau-thu/${player.id}`} className="flex gap-4 rounded-2xl border border-ink-100 bg-white p-4 transition hover:border-brand-300 hover:shadow-md">
      <Avatar name={player.fullName} src={player.avatarUrl} className="size-14 text-base" />
      <div className="min-w-0">
        <p className="font-bold">{player.fullName}{age ? <span className="font-normal text-ink-500"> · {age} {tr("tuổi")}</span> : null}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {player.position && <span className="rounded-full bg-ink-900 px-2 py-0.5 text-xs font-bold text-volt">{tr(POSITION_LABEL[player.position])}</span>}
          <LevelBadge level={player.level} />
          {player.province && <span className="text-xs text-ink-500">{provinceByCode(player.province)?.name}</span>}
          {player.playFrequency && <span className="text-xs text-ink-500">· {tr(PLAY_FREQUENCY_LABEL[player.playFrequency as PlayFrequency])}</span>}
        </div>
        {player.bio && <p className="mt-1.5 line-clamp-2 text-sm text-ink-600">{player.bio}</p>}
      </div>
    </Link>
  );
}

export function EmptyState({ icon = "⚽", title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center">
      <p className="text-4xl">{icon}</p>
      <p className="mt-3 font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-ink-500">{children}</div>}
    </div>
  );
}
