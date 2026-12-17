import { LEVEL_LABEL, LEVELS, PROVINCES, provinceByCode, type Team } from "@sanbong/shared";
import { Plus, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, LevelBadge, Reputation, TeamLogo } from "@/components/community";
import { buttonVariants } from "@/components/ui/button";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getMyTeams } from "@/lib/teams";
import { getT } from "@/lib/i18n/server";
import { Select } from "@/components/ui/select";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Đội bóng") };
}

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ province?: string; level?: string; q?: string }> }) {
  const tr = await getT();
  const [sp, session] = await Promise.all([searchParams, getSession()]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const [teams, mine] = await Promise.all([
    fetchService<Team[]>("team", `/teams?limit=60&${qs}`).catch(() => []),
    session ? getMyTeams(session.token) : [],
  ]);
  const sel = "h-11 rounded-xl border border-ink-200 bg-white px-3 text-sm font-medium";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{tr("Đội bóng")}</h1>
          <p className="mt-1 text-ink-500">{tr("Các đội phủi trên PhuiLeague: thành tích, uy tín do chính đối thủ chấm.")}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/doi-bong/tham-gia" className={buttonVariants({ variant: "outline" })}>{tr("Nhập mã mời")}</Link>
          <Link href="/doi-bong/tao-moi" className={buttonVariants()}><Plus className="size-4" /> {tr("Tạo đội")}</Link>
        </div>
      </div>

      {mine.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">{tr("Đội của tôi")}</h2>
          <div className="no-scrollbar mt-2 flex gap-3 overflow-x-auto pb-1">
            {mine.map((t) => (
              <Link key={t.id} href={`/doi-bong/${t.id}`} className="flex shrink-0 items-center gap-3 rounded-2xl bg-ink-900 py-2.5 pl-2.5 pr-5 text-white hover:bg-ink-800">
                <TeamLogo name={t.name} src={t.logoUrl} className="size-10" />
                <div><p className="font-semibold">{t.name}</p><p className="text-xs text-volt">{t.myRole === "CAPTAIN" ? tr("Đội trưởng") : t.myRole === "VICE" ? tr("Đội phó") : tr("Thành viên")}</p></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <form className="mt-6 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-3 size-5 text-ink-400" />
          <input name="q" defaultValue={sp.q} placeholder={tr("Tìm theo tên đội…")} className="h-11 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-3 text-sm" />
        </div>
        <Select name="province" defaultValue={sp.province ?? ""} className={sel}><option value="">{tr("Toàn miền Bắc")}</option>{PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select>
        <Select name="level" defaultValue={sp.level ?? ""} className={sel}><option value="">{tr("Mọi trình độ")}</option>{LEVELS.map((l) => <option key={l} value={l}>{tr(LEVEL_LABEL[l])}</option>)}</Select>
        <button className={buttonVariants({ variant: "dark" })}>{tr("Lọc")}</button>
      </form>

      {teams.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <Link key={t.id} href={`/doi-bong/${t.id}`} className="flex gap-4 rounded-2xl border border-ink-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-ink-900/5">
              <TeamLogo name={t.name} src={t.logoUrl} className="size-16" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold">{t.name}</p>
                <p className="text-sm text-ink-500">{t.ward ? `${t.ward}, ` : ""}{provinceByCode(t.province)?.name}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><LevelBadge level={t.level} /><Reputation team={t} /></div>
                <div className="mt-3 flex items-center gap-4 text-sm">
                  <span className="flex items-center gap-1 text-ink-600"><Users className="size-4" /> {t.memberCount}</span>
                  <span className="font-semibold"><span className="text-brand-700">{t.wins}T</span> · <span className="text-ink-500">{t.draws}H</span> · <span className="text-red-600">{t.losses}B</span></span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : <div className="mt-6"><EmptyState title={tr("Không tìm thấy đội nào")} /></div>}
    </div>
  );
}
