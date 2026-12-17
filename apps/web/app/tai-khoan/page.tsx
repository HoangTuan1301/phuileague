import { type Application, type Booking, LEVEL_LABEL, type MatchPost, type RecruitPost, POSITION_LABEL, provinceByCode, type Review, type User } from "@sanbong/shared";
import { CalendarCheck, KeyRound, Shield, Shirt, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { MyBookings } from "@/components/my-bookings";
import { MyCommunity, type MyCups } from "@/components/my-community";
import { getMyTeams, type MyTeam } from "@/lib/teams";
import { PasswordForm, PlayerForm, ProfileForm } from "@/components/profile-forms";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tài khoản của tôi") };
}

const TABS = [
  { key: "ho-so", label: "Hồ sơ", icon: UserRound },
  { key: "cau-thu", label: "Hồ sơ cầu thủ", icon: Shirt },
  { key: "lich-dat", label: "Lịch đặt sân", icon: CalendarCheck },
  { key: "doi", label: "Đội · kèo · giải", icon: Shield },
  { key: "mat-khau", label: "Đổi mật khẩu", icon: KeyRound },
] as const;

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/tai-khoan");
  const { tab: wanted } = await searchParams;
  const tab = TABS.find((t) => t.key === wanted)?.key ?? "ho-so";
  const { token } = session;

  // Hồ sơ từ Auth Service; lịch đặt từ Booking Service; đánh giá đã viết từ Venue Service
  const [me, bookings, myReviews] = await Promise.all([
    fetchService<User>("auth", "/me", { token }),
    tab === "lich-dat" ? fetchService<Booking[]>("booking", "/bookings/me", { token }).catch(() => []) : Promise.resolve([] as Booking[]),
    tab === "lich-dat" ? fetchService<Review[]>("venue", "/me/reviews", { token }).catch(() => []) : Promise.resolve([] as Review[]),
  ]);
  // Tab "Đội & kèo": Team Service cho danh sách đội, Match Service cho kèo / đơn ứng tuyển
  type Requested = MatchPost & { myRequestStatus: string; myTeamId: string };
  let community: { teams: MyTeam[]; hosting: MatchPost[]; requested: Requested[]; applications: (RecruitPost & { myApplication: Application })[]; cups: MyCups } | null = null;
  if (tab === "doi") {
    const teams = await getMyTeams(token);
    const [posts, applications, cups] = await Promise.all([
      teams.length
        ? fetchService<{ hosting: MatchPost[]; requested: Requested[] }>("match", `/me/posts?teamIds=${teams.map((t) => t.id).join(",")}`, { token }).catch(() => ({ hosting: [], requested: [] }))
        : { hosting: [], requested: [] },
      fetchService<(RecruitPost & { myApplication: Application })[]>("match", "/me/applications", { token }).catch(() => []),
      fetchService<MyCups>("tournament", `/me/tournaments?teamIds=${teams.map((t) => t.id).join(",")}`, { token }).catch(() => ({ organizing: [], playing: [] })),
    ]);
    community = { teams, ...posts, applications, cups };
  }
  const chips = [
    me.position && tr(POSITION_LABEL[me.position]), me.level && tr(LEVEL_LABEL[me.level]), me.province && provinceByCode(me.province)?.name,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-4">
        <Avatar name={me.fullName} src={me.avatarUrl} className="size-16 text-lg" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{me.fullName}</h1>
          <p className="mt-1 flex flex-wrap gap-1.5 text-sm text-ink-500">
            {chips.length ? chips.map((c) => <span key={c} className="rounded-full bg-ink-100 px-2.5 py-0.5 font-medium text-ink-700">{c}</span>) : tr("Hoàn thiện hồ sơ để các đội dễ tìm thấy bạn")}
          </p>
        </div>
      </div>

      <nav className="no-scrollbar mt-6 flex gap-1 overflow-x-auto border-b border-ink-200">
        {TABS.map((t) => (
          <Link key={t.key} href={`/tai-khoan?tab=${t.key}`} scroll={false}
            className={cn("flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition",
              tab === t.key ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-800")}>
            <t.icon className="size-4" /> {tr(t.label)}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "ho-so" && <ProfileForm user={me} />}
        {tab === "cau-thu" && <PlayerForm user={me} />}
        {tab === "lich-dat" && <MyBookings initial={bookings} reviewedIds={myReviews.map((r) => r.bookingId).filter((x): x is string => !!x)} />}
        {tab === "doi" && community && <MyCommunity {...community} />}
        {tab === "mat-khau" && <PasswordForm />}
      </div>
    </div>
  );
}
