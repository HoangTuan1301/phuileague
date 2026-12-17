"use client";

import { slotStart, type TeamDetail, type Tournament, type TournamentEntry, type TournamentMatch } from "@sanbong/shared";
import { CalendarCheck, Check, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { MyTeam } from "@/lib/teams";
import { cn } from "@/lib/utils";
import { TeamLogo } from "./community";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";
import { roundLabel } from "@/lib/i18n/core";
import { Select } from "@/components/ui/select";

type Detail = Tournament & { entries: TournamentEntry[]; isOrganizer: boolean };

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast.success(ok); router.refresh(); } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  };
  return { busy, run };
}

/** Khối bên phải: đăng ký cho đội trưởng, bảng điều khiển cho BTC. */
export function TournamentSidePanel({ t, myTeams, loggedIn }: { t: Detail; myTeams: MyTeam[]; loggedIn: boolean }) {
  const tr = useT();
  const { busy, run } = useRun();
  const managed = myTeams.filter((m) => m.myRole !== "MEMBER");
  const mine = t.entries.filter((e) => myTeams.some((m) => m.id === e.teamId));
  const available = managed.filter((m) => !t.entries.some((e) => e.teamId === m.id && (e.status === "PENDING" || e.status === "APPROVED")));
  const [teamId, setTeamId] = useState(available[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [reserve, setReserve] = useState(true);
  const open = t.status === "REGISTERING" && t.regDeadline >= new Date().toISOString().slice(0, 10);
  const approved = t.entries.filter((e) => e.status === "APPROVED").length;

  const blocks: React.ReactNode[] = [];

  if (t.isOrganizer && t.status === "REGISTERING") {
    blocks.push(
      <Card key="org" className="space-y-3 border-volt p-5 ring-2 ring-volt/40">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{tr("Ban tổ chức")}</p>
          <h2 className="font-bold">{tr("Chốt danh sách & xếp lịch")}</h2>
          <p className="mt-1 text-sm text-ink-500">{tr("Đã duyệt")} <b>{approved}</b>/{t.maxTeams} {tr("đội")}{t.pendingCount ? tr(" · {0} đội chờ duyệt (tab Đội tham gia)", t.pendingCount) : ""}.</p>
        </div>
        {t.venueId && (
          <label className="flex items-start gap-2 rounded-xl bg-ink-50 p-3 text-sm">
            <input type="checkbox" checked={reserve} onChange={(e) => setReserve(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
            <span>{tr("Tự động")} <b>{tr("giữ sân")}</b> {tr("cho từng trận tại")} {t.venueName} (qua Booking Service)</span>
          </label>
        )}
        <Button className="w-full" size="lg" disabled={approved < 3} loading={busy === "schedule"} onClick={() => {
          if (!confirm(tr("Chốt {0} đội và xếp lịch? Sau bước này không thể thêm / bớt đội.", approved))) return;
          run("schedule", async () => {
            const r = await api<{ matchCount: number; reserved: number; failed: number; venueUsed: boolean }>(`/tournament/tournaments/${t.id}/schedule`, { method: "POST", body: { reserveVenue: reserve } });
            if (r.venueUsed) toast.info(tr("Đã giữ sân {0}/{1} trận{2}", r.reserved, r.reserved + r.failed, r.failed ? ` · ${r.failed} trận cần BTC tự đặt sân` : ""));
          }, tr("Đã xếp lịch! Các đội đã nhận thông báo."));
        }}><CalendarCheck className="size-5" /> {tr("Xếp lịch thi đấu")}</Button>
        {approved < 3 && <p className="text-xs text-ink-500">{tr("Cần ít nhất 3 đội đã duyệt.")}</p>}
      </Card>,
    );
  }

  if (mine.length) {
    blocks.push(
      <Card key="mine" className="p-5">
        <h2 className="font-bold">{tr("Đội của bạn")}</h2>
        <ul className="mt-3 space-y-2">
          {mine.map((e) => (
            <li key={e.teamId} className="flex items-center gap-3 rounded-xl bg-ink-50 p-3">
              <TeamLogo name={e.team.name} src={e.team.logoUrl} className="size-9" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{e.team.name}</p>
                <p className={cn("text-xs font-semibold", e.status === "APPROVED" ? "text-brand-700" : e.status === "PENDING" ? "text-amber-700" : "text-ink-500")}>
                  {{ APPROVED: tr("✓ Đã được duyệt"), PENDING: tr("Chờ BTC duyệt"), REJECTED: tr("Không được duyệt"), WITHDRAWN: tr("Đã rút") }[e.status]}
                </p>
              </div>
              {t.status === "REGISTERING" && e.status !== "REJECTED" && managed.some((m) => m.id === e.teamId) && (
                <button className="text-xs text-ink-500 hover:text-red-600" disabled={!!busy}
                  onClick={() => confirm(tr("Rút đội khỏi giải?")) && run("wd" + e.teamId, () => api(`/tournament/tournaments/${t.id}/entries/${e.teamId}/withdraw`, { method: "POST" }), tr("Đã rút đội"))}>{tr("Rút")}</button>
              )}
            </li>
          ))}
        </ul>
      </Card>,
    );
  }

  if (open && !t.isOrganizer || (open && t.isOrganizer && available.length)) {
    if (!loggedIn) {
      blocks.push(
        <Card key="login" className="p-5 text-center">
          <p className="font-semibold">{tr("Đội bạn muốn tham gia?")}</p>
          <Link href={`/dang-nhap?next=/giai-dau/${t.id}`} className={buttonVariants({ className: "mt-3 w-full" })}>{tr("Đăng nhập để đăng ký")}</Link>
        </Card>,
      );
    } else if (!managed.length) {
      blocks.push(
        <Card key="noteam" className="p-5 text-center text-sm">
          <p className="font-semibold">{tr("Đăng ký tham gia")}</p>
          <p className="mt-1 text-ink-500">{tr("Chỉ đội trưởng / đội phó mới đăng ký được.")}</p>
          <Link href="/doi-bong/tao-moi" className={buttonVariants({ variant: "outline", className: "mt-3 w-full" })}>{tr("Tạo đội bóng")}</Link>
        </Card>,
      );
    } else if (available.length) {
      blocks.push(
        <Card key="reg" className="space-y-3 p-5">
          <h2 className="font-bold">{tr("Đăng ký tham gia")}</h2>
          <Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm">
            {available.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder={tr("Lời nhắn cho BTC (không bắt buộc)")}
            className="w-full rounded-xl border border-ink-200 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
          <Button className="w-full" size="lg" loading={busy === "reg"} disabled={t.teamCount >= t.maxTeams}
            onClick={() => run("reg", () => api(`/tournament/tournaments/${t.id}/register`, { method: "POST", body: { teamId, note } }), tr("Đã gửi đăng ký! BTC sẽ được thông báo."))}>
            {t.teamCount >= t.maxTeams ? tr("Giải đã đủ đội") : tr("Gửi đăng ký")}
          </Button>
        </Card>,
      );
    }
  }

  if (t.isOrganizer && (t.status === "REGISTERING" || t.status === "ONGOING")) {
    blocks.push(
      <Button key="cancel" variant="ghost" className="w-full text-red-600 hover:bg-red-50" loading={busy === "cancel"}
        onClick={() => confirm(tr("Hủy giải đấu? Các đội sẽ nhận thông báo.")) && run("cancel", () => api(`/tournament/tournaments/${t.id}/cancel`, { method: "POST" }), tr("Đã hủy giải"))}>
        <Trash2 className="size-4" /> {tr("Hủy giải")}
      </Button>,
    );
  }
  return blocks.length ? <div className="space-y-4">{blocks}</div> : null;
}

export function EntryActions({ tournamentId, teamId }: { tournamentId: string; teamId: string }) {
  const tr = useT();
  const { busy, run } = useRun();
  return (
    <div className="flex gap-1.5">
      <Button size="sm" loading={busy === "a"} onClick={() => run("a", () => api(`/tournament/tournaments/${tournamentId}/entries/${teamId}/approve`, { method: "POST" }), tr("Đã duyệt đội"))}><Check className="size-4" /> {tr("Duyệt")}</Button>
      <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("r", () => api(`/tournament/tournaments/${tournamentId}/entries/${teamId}/reject`, { method: "POST" }), tr("Đã từ chối"))} aria-label={tr("Từ chối")}><X className="size-4" /></Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Nhập kết quả                                                         */
/* ------------------------------------------------------------------ */
export function ResultButton({ tournamentId, match, knockout }: { tournamentId: string; match: TournamentMatch; knockout: boolean }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  if (!match.home || !match.away || match.status === "BYE") return null;
  if (slotStart(match.date, match.startHour) > new Date()) return null;
  return (
    <>
      <button onClick={(e) => { e.preventDefault(); setOpen(true); }}
        className={cn("inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold",
          match.status === "FINISHED" ? "text-ink-500 hover:bg-ink-100" : "bg-volt text-ink-950 shadow-sm hover:bg-volt-dark")}>
        {match.status === "FINISHED" ? <><Pencil className="size-3.5" /> {tr("Sửa")}</> : <><Plus className="size-3.5" /> {tr("Nhập KQ")}</>}
      </button>
      {open && <ResultDialog tournamentId={tournamentId} match={match} knockout={knockout} onClose={() => setOpen(false)} />}
    </>
  );
}

type ScorerDraft = { teamId: string; playerId: string | null; playerName: string; goals: number };

function ResultDialog({ tournamentId, match, knockout, onClose }: { tournamentId: string; match: TournamentMatch; knockout: boolean; onClose: () => void }) {
  const tr = useT();
  const router = useRouter();
  const home = match.home!, away = match.away!;
  const [hs, setHs] = useState(match.homeScore ?? 0);
  const [as, setAs] = useState(match.awayScore ?? 0);
  const [hp, setHp] = useState(match.homePens ?? 0);
  const [ap, setAp] = useState(match.awayPens ?? 0);
  const [scorers, setScorers] = useState<ScorerDraft[]>(match.scorers);
  const [rosters, setRosters] = useState<Record<string, { id: string; name: string }[]>>({});
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Lấy danh sách cầu thủ của 2 đội từ Team Service
    Promise.all([home.id, away.id].map((id) => api<TeamDetail>(`/team/teams/${id}`).then((t) => [id, t.members.map((m) => ({ id: m.userId, name: m.fullName }))] as const).catch(() => [id, []] as const)))
      .then((r) => setRosters(Object.fromEntries(r)));
  }, [home.id, away.id]);

  const goalsOf = (teamId: string) => scorers.filter((s) => s.teamId === teamId).reduce((n, s) => n + s.goals, 0);
  function bump(teamId: string, playerId: string | null, playerName: string, d: number) {
    setScorers((list) => {
      const i = list.findIndex((s) => s.teamId === teamId && s.playerName === playerName);
      if (i < 0) return d > 0 ? [...list, { teamId, playerId, playerName, goals: 1 }] : list;
      const goals = list[i].goals + d;
      return goals <= 0 ? list.filter((_, j) => j !== i) : list.map((s, j) => (j === i ? { ...s, goals } : s));
    });
  }

  async function save() {
    if (goalsOf(home.id) > hs || goalsOf(away.id) > as) return toast.error(tr("Số bàn của cầu thủ nhiều hơn tỷ số"));
    const pens = knockout && hs === as;
    if (pens && hp === ap) return toast.error(tr("Loạt luân lưu không được hòa"));
    setLoading(true);
    try {
      await api(`/tournament/tournaments/${tournamentId}/matches/${match.id}/result`, {
        method: "POST", body: { homeScore: hs, awayScore: as, homePens: pens ? hp : null, awayPens: pens ? ap : null, scorers },
      });
      toast.success(tr("Đã cập nhật kết quả. Hai đội đã nhận thông báo."));
      onClose();
      router.refresh();
    } catch (e) { toast.error((e as Error).message); setLoading(false); }
  }

  const Num = ({ v, set }: { v: number; set: (n: number) => void }) => (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => set(Math.max(0, v - 1))} className="grid size-9 place-items-center rounded-lg bg-ink-100 hover:bg-ink-200"><Minus className="size-4" /></button>
      <span className="font-display w-10 text-center text-3xl font-bold">{v}</span>
      <button type="button" onClick={() => set(Math.min(50, v + 1))} className="grid size-9 place-items-center rounded-lg bg-ink-100 hover:bg-ink-200"><Plus className="size-4" /></button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center overflow-y-auto bg-ink-950/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl animate-fade-up rounded-2xl bg-white p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div><h2 className="text-lg font-bold">{tr("Kết quả trận đấu")}</h2><p className="text-sm text-ink-500">{roundLabel(match.roundName, tr)}</p></div>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-ink-100" aria-label={tr("Đóng")}><X className="size-5" /></button>
        </div>
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamLogo name={home.name} src={home.logoUrl} className="size-12" />
            <p className="text-sm font-semibold">{home.name}</p>
            <Num v={hs} set={setHs} />
          </div>
          <span className="font-display text-2xl font-bold text-ink-300">–</span>
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamLogo name={away.name} src={away.logoUrl} className="size-12" />
            <p className="text-sm font-semibold">{away.name}</p>
            <Num v={as} set={setAs} />
          </div>
        </div>
        {knockout && hs === as && (
          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-center">
            <p className="text-sm font-semibold text-amber-800">{tr("Hòa — nhập tỷ số luân lưu")}</p>
            <div className="mt-2 flex items-center justify-center gap-4"><Num v={hp} set={setHp} /><span className="font-bold">–</span><Num v={ap} set={setAp} /></div>
          </div>
        )}
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[home, away].map((t) => (
            <div key={t.id} className="rounded-xl border border-ink-100 p-3">
              <p className="text-sm font-bold">{tr("Ghi bàn ·")} {t.name} <span className="font-normal text-ink-400">({goalsOf(t.id)}/{t.id === home.id ? hs : as})</span></p>
              <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                {[...(rosters[t.id] ?? []), ...scorers.filter((s) => s.teamId === t.id && !(rosters[t.id] ?? []).some((r) => r.name === s.playerName)).map((s) => ({ id: s.playerId ?? "", name: s.playerName }))]
                  .map((p) => {
                    const g = scorers.find((s) => s.teamId === t.id && s.playerName === p.name)?.goals ?? 0;
                    return (
                      <li key={p.name} className={cn("flex items-center justify-between rounded-lg px-2 py-1 text-sm", g && "bg-brand-50")}>
                        <span className="truncate">{p.name}</span>
                        <span className="flex items-center gap-1">
                          {g > 0 && <button onClick={() => bump(t.id, p.id || null, p.name, -1)} className="grid size-6 place-items-center rounded bg-white ring-1 ring-ink-200"><Minus className="size-3" /></button>}
                          {g > 0 && <b className="w-4 text-center">{g}</b>}
                          <button onClick={() => bump(t.id, p.id || null, p.name, 1)} className="grid size-6 place-items-center rounded bg-white ring-1 ring-ink-200" aria-label={tr("Thêm bàn cho {0}", p.name)}>⚽</button>
                        </span>
                      </li>
                    );
                  })}
                {!rosters[t.id] && <li className="text-xs text-ink-400">{tr("Đang tải danh sách cầu thủ…")}</li>}
              </ul>
              <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const n = (extra[t.id] ?? "").trim(); if (n) { bump(t.id, null, n, 1); setExtra({ ...extra, [t.id]: "" }); } }}>
                <input value={extra[t.id] ?? ""} onChange={(e) => setExtra({ ...extra, [t.id]: e.target.value })} placeholder={tr("Cầu thủ khác (đá mượn)…")} className="h-8 min-w-0 flex-1 rounded-lg border border-ink-200 px-2 text-xs" />
                <button className="rounded-lg bg-ink-900 px-2 text-xs font-semibold text-white">{tr("Thêm")}</button>
              </form>
            </div>
          ))}
        </div>
        <Button className="mt-5 w-full" size="lg" loading={loading} onClick={save}>{tr("Lưu kết quả")}</Button>
      </div>
    </div>
  );
}
