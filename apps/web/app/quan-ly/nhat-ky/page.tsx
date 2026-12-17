import type { AuditLog } from "@sanbong/shared";
import type { Metadata } from "next";
import { AuditView } from "@/components/admin/audit-view";
import { NoAccess } from "@/components/admin/no-access";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { can, getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Nhật ký hoạt động") };
}

type Res = {
  items: AuditLog[]; total: number; summary: { week: number; locks: number; roles: number; alerts: number };
  actors: { id: string; name: string }[];
};
type SP = { q?: string; actor?: string; action?: string; days?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [sp, session] = await Promise.all([searchParams, getSession()]);
  const { token, user } = session!;
  if (!can(user, "audit.view")) return <NoAccess />;
  const days = ["1", "7", "30", "all"].includes(sp.days ?? "") ? sp.days! : "7";
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ days, page: String(page), limit: "20" });
  if (sp.q) qs.set("q", sp.q);
  if (sp.actor) qs.set("actorId", sp.actor);
  if (sp.action) qs.set("action", sp.action);
  const data = await fetchService<Res>("auth", `/admin/audit?${qs}`, { token });
  return <AuditView data={data} filters={{ q: sp.q ?? "", actor: sp.actor ?? "", action: sp.action ?? "", days, page }} />;
}
