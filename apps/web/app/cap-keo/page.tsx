import type { MatchPost, PlayerPublic, RecruitPost } from "@sanbong/shared";
import { Plus, Swords, UserPlus, UserSearch, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CommunityFilters } from "@/components/community-filters";
import { EmptyState, MatchPostCard, PlayerCard, RecruitCard } from "@/components/community";
import { buttonVariants } from "@/components/ui/button";
import { fetchService } from "@/lib/services";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Cáp kèo") };
}

type SP = { tab?: string; province?: string; date?: string; level?: string; pitchType?: string; position?: string };
const TABS = [
  { key: "keo", label: "Kèo tìm đối", icon: Swords },
  { key: "tuyen", label: "Tuyển người", icon: UserPlus },
  { key: "cau-thu", label: "Cầu thủ tìm đội", icon: UserSearch },
] as const;

export default async function MatchmakingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const tr = await getT();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "keo";
  const q = (keys: (keyof SP)[]) => new URLSearchParams(Object.fromEntries(keys.filter((k) => sp[k]).map((k) => [k, sp[k]!]))).toString();

  const [posts, recruits, players] = await Promise.all([
    tab === "keo" ? fetchService<MatchPost[]>("match", `/posts?${q(["province", "date", "level", "pitchType"])}`).catch(() => []) : [],
    tab === "tuyen" ? fetchService<RecruitPost[]>("match", `/recruits?${q(["province", "date", "position"])}`).catch(() => []) : [],
    tab === "cau-thu" ? fetchService<PlayerPublic[]>("auth", `/players?${q(["province", "position"])}`).catch(() => []) : [],
  ]);

  return (
    <div>
      <section className="relative overflow-hidden bg-ink-900">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-wider text-volt">{tr("Cáp kèo · Tuyển người")}</p>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">{tr("Tìm đối, tìm người")} <span className="italic text-volt">{tr("không cần chờ duyệt bài")}</span></h1>
            <p className="mt-2 max-w-xl text-ink-300">{tr("Đăng kèo xong, hệ thống tự báo cho các đội cùng khu vực, cùng trình độ. Không trôi bài, không phải lướt group.")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/cap-keo/dang-keo" className={buttonVariants({ variant: "volt" })}><Plus className="size-4" /> {tr("Đăng kèo tìm đối")}</Link>
            <Link href="/cap-keo/dang-tuyen" className={buttonVariants({ variant: "glass" })}><UserPlus className="size-4" /> {tr("Đăng tuyển người")}</Link>
            <Link href="/doi-bong" className={buttonVariants({ variant: "glass" })}><Users className="size-4" /> {tr("Đội bóng")}</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-ink-200">
          {TABS.map((t) => (
            <Link key={t.key} href={`/cap-keo?tab=${t.key}${sp.province ? `&province=${sp.province}` : ""}`} scroll={false}
              className={cn("flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition", tab === t.key ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800")}>
              <t.icon className="size-4" /> {tr(t.label)}
            </Link>
          ))}
        </nav>
        <div className="mt-5"><Suspense><CommunityFilters tab={tab} /></Suspense></div>

        <div className="mt-6">
          {tab === "keo" && (posts.length
            ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <MatchPostCard key={p.id} post={p} />)}</div>
            : <EmptyState title={tr("Chưa có kèo phù hợp")}><Link href="/cap-keo/dang-keo" className="font-semibold text-brand-700">{tr("Đăng kèo đầu tiên →")}</Link></EmptyState>)}
          {tab === "tuyen" && (recruits.length
            ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{recruits.map((r) => <RecruitCard key={r.id} post={r} />)}</div>
            : <EmptyState title={tr("Chưa có đội nào đang tuyển người")} />)}
          {tab === "cau-thu" && (
            <>
              <p className="mb-4 text-sm text-ink-500">{tr("Cầu thủ đã bật")} <b>{tr("“Đang tìm đội”")}</b> {tr("trong hồ sơ. Muốn có mặt ở đây? Bật trong")} <Link href="/tai-khoan?tab=cau-thu" className="font-semibold text-brand-700">{tr("Hồ sơ cầu thủ")}</Link>.</p>
              {players.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{players.map((p) => <PlayerCard key={p.id} player={p} />)}</div>
                : <EmptyState title={tr("Chưa có cầu thủ nào đang tìm đội ở khu vực này")} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
