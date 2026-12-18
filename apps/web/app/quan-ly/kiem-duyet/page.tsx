import type { ReportGroup } from "@sanbong/shared";
import type { Metadata } from "next";
import { ModerationView } from "@/components/admin/moderation-view";
import { NoAccess } from "@/components/admin/no-access";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Kiểm duyệt nội dung") };
}

type Res = { items: ReportGroup[]; open: number };

/** Báo cáo nằm ở service sở hữu nội dung (Venue, Match, Team) → hỏi song song rồi gộp lại. */
export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [sp, session] = await Promise.all([searchParams, getSession()]);
  const { token, user } = session!;
  if (!can(user, "content.moderate")) return <NoAccess />;
  const status = sp.status === "HIDDEN" || sp.status === "DISMISSED" ? sp.status : "OPEN";
  const empty: Res = { items: [], open: 0 };
  const results = await Promise.all(
    (["venue", "match", "team"] as const).map((s) =>
      fetchService<Res>(s, `/admin/reports?status=${status}`, { token }).then((r) => ({ ...r, ok: true })).catch(() => ({ ...empty, ok: false, service: s }))),
  );
  const items = results.flatMap((r) => r.items).sort((a, b) => (status === "OPEN" ? b.count - a.count : 0) || b.lastAt.localeCompare(a.lastAt));
  const down = results.filter((r) => !r.ok).map((r) => (r as { service?: string }).service ?? "");
  return (
    <ModerationView
      items={items} status={status} open={results.reduce((a, r) => a + r.open, 0)} down={down}
      canLock={can(user, "users.lock")}
    />
  );
}
