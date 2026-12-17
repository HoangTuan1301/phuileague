import type { Team } from "@sanbong/shared";
import type { Metadata } from "next";
import { JoinTeam } from "@/components/join-team";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Tham gia đội") };
}

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const [{ code }, session] = await Promise.all([searchParams, getSession()]);
  const team = code ? await fetchService<Team>("team", `/invite/${encodeURIComponent(code)}`).catch(() => null) : null;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <JoinTeam code={code ?? ""} team={team} loggedIn={!!session} />
    </div>
  );
}
