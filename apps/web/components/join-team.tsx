"use client";

import { provinceByCode, type Team } from "@sanbong/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { LevelBadge, Reputation, TeamLogo } from "./community";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";

export function JoinTeam({ code, team, loggedIn }: { code: string; team: Team | null; loggedIn: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [input, setInput] = useState(code);
  const [loading, setLoading] = useState(false);

  if (!team) {
    return (
      <Card className="p-6 text-center">
        <h1 className="text-xl font-bold">{tr("Nhập mã mời vào đội")}</h1>
        {code && <p className="mt-2 text-sm text-red-600">{tr("Mã “")}{code}{tr("” không đúng hoặc đã được đổi.")}</p>}
        <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); router.push(`/doi-bong/tham-gia?code=${input.trim().toUpperCase()}`); }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="VD: DEMO001" className="font-display h-12 flex-1 rounded-xl border border-ink-200 px-4 text-center text-lg font-bold uppercase tracking-widest" />
          <Button size="lg" type="submit">Xem</Button>
        </form>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <div className="relative bg-ink-900 px-6 pb-6 pt-8 text-center">
        <div className="pitch-pattern absolute inset-0" />
        <div className="relative">
          <p className="text-sm text-ink-300">{tr("Bạn được mời vào đội")}</p>
          <TeamLogo name={team.name} src={team.logoUrl} className="mx-auto mt-4 size-24" />
          <h1 className="mt-3 text-2xl font-bold text-white">{team.name}</h1>
          <p className="text-sm text-ink-300">{provinceByCode(team.province)?.name} · {team.memberCount} {tr("thành viên")}</p>
          <div className="mt-2 flex justify-center gap-2"><LevelBadge level={team.level} /><Reputation team={team} className="text-ink-300 [&_b]:text-white" /></div>
        </div>
      </div>
      <div className="p-6">
        {loggedIn ? (
          <Button size="lg" className="w-full" loading={loading} onClick={async () => {
            setLoading(true);
            try {
              const t = await api<Team>("/team/teams/join", { method: "POST", body: { code: input } });
              toast.success(tr("Chào mừng bạn đến với {0}!", t.name));
              router.push(`/doi-bong/${t.id}`);
            } catch (e) {
              const err = e as Error & { status?: number };
              if (err.status === 409) router.push(`/doi-bong/${team.id}`);
              toast.error(err.message);
              setLoading(false);
            }
          }}>{tr("Vào đội")}</Button>
        ) : (
          <Link href={`/dang-nhap?next=${encodeURIComponent(`/doi-bong/tham-gia?code=${code}`)}`} className={buttonVariants({ size: "lg", className: "w-full" })}>{tr("Đăng nhập để vào đội")}</Link>
        )}
      </div>
    </Card>
  );
}
