"use client";

import { type MatchPost, slotStart, type Team } from "@sanbong/shared";
import { Check, Phone, Search, Star, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { PostDetail } from "@/app/cap-keo/[id]/page";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { LevelBadge, Reputation, TeamLogo } from "./community";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";

const field = "w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";

export function MatchActions({ post, managedTeams, loggedIn }: { post: PostDetail; managedTeams: Team[]; loggedIn: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const ended = slotStart(post.date, post.startHour + post.duration) <= new Date();
  const started = slotStart(post.date, post.startHour) <= new Date();

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast.success(ok); router.refresh(); } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  if (!loggedIn) {
    return (
      <Card className="h-fit p-5 text-center">
        <p className="font-semibold">{tr("Muốn nhận kèo này?")}</p>
        <p className="mt-1 text-sm text-ink-500">{tr("Đăng nhập và chọn đội của bạn để gửi lời nhận kèo.")}</p>
        <Link href={`/dang-nhap?next=/cap-keo/${post.id}`} className={buttonVariants({ className: "mt-4 w-full" })}>{tr("Đăng nhập để nhận kèo")}</Link>
      </Card>
    );
  }

  const myTeamId = post.isHost ? post.team.id : post.isOpponent ? post.opponent?.id : null;
  const reviewed = post.reviews.some((r) => r.teamId === myTeamId);
  const blocks: React.ReactNode[] = [];

  // Liên hệ sau khi chốt kèo
  if (post.contacts.length) {
    blocks.push(
      <Card key="contacts" className="p-5">
        <h2 className="font-bold">{tr("Liên hệ đội trưởng")}</h2>
        <p className="text-xs text-ink-500">{tr("Chỉ 2 đội trong kèo nhìn thấy.")}</p>
        <ul className="mt-3 space-y-2">
          {post.contacts.map((c) => (
            <li key={c.teamName} className="flex items-center justify-between gap-2 rounded-xl bg-ink-50 p-3 text-sm">
              <div><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-500">{c.teamName}</p></div>
              <a href={`tel:${c.phone}`} className={buttonVariants({ size: "sm", variant: "outline" })}><Phone className="size-4" /> {c.phone}</a>
            </li>
          ))}
        </ul>
      </Card>,
    );
  }

  // Báo kết quả & đánh giá
  if ((post.isHost || post.isOpponent) && post.opponent && ended && !reviewed && ["MATCHED", "COMPLETED"].includes(post.status)) {
    blocks.push(<ReviewForm key="review" post={post} teamId={myTeamId!} opponentName={post.isHost ? post.opponent.name : post.team.name} onDone={() => router.refresh()} />);
  } else if ((post.isHost || post.isOpponent) && reviewed) {
    blocks.push(<Card key="reviewed" className="p-5 text-sm text-ink-600">{tr("✓ Đội của bạn đã báo kết quả trận này.")}</Card>);
  }

  if (post.isHost) {
    if (post.status === "OPEN" && !started) {
      blocks.push(
        <Card key="requests" className="p-5">
          <h2 className="font-bold">{tr("Đội xin nhận kèo (")}{post.requests.filter((r) => r.status === "PENDING").length})</h2>
          <p className="text-xs text-ink-500">{tr("Xem uy tín & số trận của từng đội rồi chọn 1 đội để chốt kèo.")}</p>
          <ul className="mt-3 space-y-3">
            {post.requests.map((r) => (
              <li key={r.id} className={cn("rounded-xl border p-3", r.status === "PENDING" ? "border-ink-200" : "border-transparent bg-ink-50 opacity-60")}>
                <Link href={`/doi-bong/${r.team.id}`} className="flex items-center gap-3">
                  <TeamLogo name={r.team.name} src={r.team.logoUrl} className="size-10" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold hover:underline">{r.team.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5"><LevelBadge level={r.team.level} /><Reputation team={r.team} /></div>
                  </div>
                </Link>
                {r.message && <p className="mt-2 text-sm text-ink-600">“{r.message}”</p>}
                {r.status === "PENDING" ? (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1" loading={busy === r.id} onClick={() => run(r.id, () => api(`/match/posts/${post.id}/requests/${r.id}/accept`, { method: "POST" }), tr("Đã chốt kèo với {0}!", r.team.name))}><Check className="size-4" /> {tr("Chọn đội này")}</Button>
                    <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(r.id + "x", () => api(`/match/posts/${post.id}/requests/${r.id}/reject`, { method: "POST" }), tr("Đã từ chối"))}><X className="size-4" /></Button>
                  </div>
                ) : <p className="mt-2 text-xs font-semibold text-ink-500">{r.status === "REJECTED" ? tr("Đã từ chối") : r.status}</p>}
              </li>
            ))}
            {!post.requests.length && <li className="rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-500">{tr("Chưa có đội nào nhận kèo. Hệ thống đã thông báo cho các đội phù hợp trong khu vực.")}</li>}
          </ul>
        </Card>,
      );
    }
    if (!post.hasVenue && ["OPEN", "MATCHED"].includes(post.status) && !started) {
      blocks.push(
        <Link key="venue" href={`/san?province=${post.province}&date=${post.date}&hour=${post.startHour}&type=${post.pitchType}`} className={buttonVariants({ variant: "volt", className: "w-full" })}>
          <Search className="size-4" /> {tr("Tìm sân trống lúc")} {post.startHour}:00
        </Link>,
      );
    }
    if (["OPEN", "MATCHED"].includes(post.status) && !started) {
      blocks.push(
        <Button key="cancel" variant="ghost" className="w-full text-red-600 hover:bg-red-50" loading={busy === "cancel"}
          onClick={() => confirm(tr("Hủy kèo này? Các đội liên quan sẽ được thông báo.")) && run("cancel", () => api(`/match/posts/${post.id}/cancel`, { method: "POST" }), tr("Đã hủy kèo"))}>
          {tr("Hủy kèo")}
        </Button>,
      );
    }
  } else if (!post.isOpponent) {
    if (post.myRequest) {
      const r = post.myRequest;
      blocks.push(
        <Card key="mine" className="p-5">
          <p className="text-sm text-ink-500">{tr("Đội của bạn đã nhận kèo:")}</p>
          <p className="mt-1 font-bold">{r.team.name}</p>
          <p className={cn("mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", r.status === "PENDING" ? "bg-amber-100 text-amber-800" : "bg-ink-100 text-ink-600")}>
            {r.status === "PENDING" ? tr("Đang chờ đội đăng kèo chọn") : r.status === "REJECTED" ? tr("Đội bạn đã chọn đối khác") : r.status}
          </p>
          {r.status === "PENDING" && (
            <Button size="sm" variant="outline" className="mt-3 w-full" loading={busy === "wd"} onClick={() => run("wd", () => api(`/match/posts/${post.id}/requests/${r.id}/withdraw`, { method: "POST" }), tr("Đã rút lời nhận kèo"))}>{tr("Rút lại")}</Button>
          )}
        </Card>,
      );
    } else if (post.status === "OPEN" && !started) {
      blocks.push(<RequestForm key="req" post={post} teams={managedTeams.filter((t) => t.id !== post.team.id)} onDone={() => router.refresh()} />);
    } else {
      blocks.push(<Card key="closed" className="p-5 text-sm text-ink-600">{tr("Kèo này không còn nhận đối.")} <Link href="/cap-keo" className="font-semibold text-brand-700">{tr("Xem kèo khác →")}</Link></Card>);
    }
  }

  return <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">{blocks}</div>;
}

function RequestForm({ post, teams, onDone }: { post: MatchPost; teams: Team[]; onDone: () => void }) {
  const tr = useT();
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  if (!teams.length) {
    return (
      <Card className="p-5">
        <p className="font-semibold">{tr("Nhận kèo này")}</p>
        <p className="mt-1 text-sm text-ink-500">{tr("Bạn cần là")} <b>{tr("đội trưởng hoặc đội phó")}</b> {tr("của một đội để nhận kèo.")}</p>
        <Link href="/doi-bong/tao-moi" className={buttonVariants({ className: "mt-4 w-full" })}>{tr("Tạo đội bóng")}</Link>
      </Card>
    );
  }
  return (
    <Card className="space-y-3 p-5">
      <h2 className="font-bold">{tr("Nhận kèo này")}</h2>
      <label className="block space-y-1.5 text-sm font-medium">{tr("Đội của bạn")}
        <Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className={cn(field, "h-11")}>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
      </label>
      <label className="block space-y-1.5 text-sm font-medium">{tr("Lời nhắn (không bắt buộc)")}
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={300} placeholder={tr("VD: Đội mình áo đỏ, đá đúng giờ…")} className={cn(field, "p-3")} />
      </label>
      <Button className="w-full" size="lg" loading={loading} onClick={async () => {
        setLoading(true);
        try {
          await api(`/match/posts/${post.id}/requests`, { method: "POST", body: { teamId, message } });
          toast.success(tr("Đã gửi lời nhận kèo! Đội bạn sẽ được thông báo ngay."));
          onDone();
        } catch (e) { toast.error((e as Error).message); }
        setLoading(false);
      }}>{tr("Gửi lời nhận kèo")}</Button>
    </Card>
  );
}

function ReviewForm({ post, teamId, opponentName, onDone }: { post: MatchPost; teamId: string; opponentName: string; onDone: () => void }) {
  const tr = useT();
  const [v, setV] = useState({ goalsFor: 0, goalsAgainst: 0, opponentShowedUp: true, rating: 0, comment: "" });
  const [loading, setLoading] = useState(false);
  return (
    <Card className="space-y-4 border-volt p-5 ring-2 ring-volt/40">
      <div>
        <h2 className="font-bold">{tr("Báo kết quả & đánh giá đội bạn")}</h2>
        <p className="text-xs text-ink-500">{tr("Điểm uy tín giúp cộng đồng biết đội nào đá đẹp, đúng giờ.")}</p>
      </div>
      <div className="flex items-center justify-center gap-3">
        <div className="text-center"><p className="text-xs text-ink-500">{tr("Đội bạn ghi")}</p>
          <input type="number" min={0} max={50} value={v.goalsFor} onChange={(e) => setV({ ...v, goalsFor: +e.target.value })} className={cn(field, "h-14 w-20 text-center text-2xl font-bold")} /></div>
        <span className="pt-4 text-2xl font-bold text-ink-300">–</span>
        <div className="text-center"><p className="text-xs text-ink-500">{opponentName}</p>
          <input type="number" min={0} max={50} value={v.goalsAgainst} onChange={(e) => setV({ ...v, goalsAgainst: +e.target.value })} className={cn(field, "h-14 w-20 text-center text-2xl font-bold")} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!v.opponentShowedUp} onChange={(e) => setV({ ...v, opponentShowedUp: !e.target.checked })} className="size-4 accent-red-600" />
        {tr("Đội bạn")} <b className="text-red-600">{tr("bùng kèo")}</b> {tr("(không đến)")}
      </label>
      {v.opponentShowedUp && (
        <div>
          <p className="text-sm font-medium">{tr("Uy tín của")} {opponentName}{tr(": đúng giờ, fair-play")}</p>
          <div className="mt-1 flex gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} onClick={() => setV({ ...v, rating: i })} aria-label={`${i} sao`}>
                <Star className={cn("size-8", i <= v.rating ? "fill-amber-400 text-amber-400" : "fill-ink-100 text-ink-200")} />
              </button>
            ))}
          </div>
        </div>
      )}
      <textarea value={v.comment} onChange={(e) => setV({ ...v, comment: e.target.value })} rows={2} maxLength={300} placeholder={tr("Nhận xét ngắn (không bắt buộc)")} className={cn(field, "p-3")} />
      <Button className="w-full" loading={loading} onClick={async () => {
        if (v.opponentShowedUp && !v.rating) return toast.error(tr("Hãy chấm sao uy tín cho đội bạn"));
        setLoading(true);
        try {
          await api(`/match/posts/${post.id}/review`, { method: "POST", body: { ...v, rating: v.rating || 1, teamId } });
          toast.success(tr("Đã ghi nhận kết quả. Cảm ơn bạn!"));
          onDone();
        } catch (e) { toast.error((e as Error).message); }
        setLoading(false);
      }}>{tr("Gửi kết quả")}</Button>
    </Card>
  );
}
