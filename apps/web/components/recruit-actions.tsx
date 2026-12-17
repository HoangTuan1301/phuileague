"use client";

import { type Position, POSITION_LABEL } from "@sanbong/shared";
import { Check, Phone, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { RecruitDetail } from "@/app/cap-keo/tuyen/[id]/page";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { LevelBadge } from "./community";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";

const STATUS: Record<string, [string, string]> = {
  PENDING: ["Đang chờ đội trưởng duyệt", "bg-amber-100 text-amber-800"],
  ACCEPTED: ["Đã được nhận 🎉", "bg-brand-100 text-brand-800"],
  REJECTED: ["Chưa phù hợp lần này", "bg-ink-100 text-ink-600"],
  WITHDRAWN: ["Đã rút đơn", "bg-ink-100 text-ink-600"],
};

export function RecruitActions({ post, loggedIn }: { post: RecruitDetail; loggedIn: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [addToTeam, setAddToTeam] = useState(false);
  const [position, setPosition] = useState<Position>(post.positions[0]);
  const [message, setMessage] = useState("");

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast.success(ok); router.refresh(); } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
  }

  const contacts = post.contacts.length > 0 && (
    <Card className="p-5">
      <h2 className="font-bold">{post.isManager ? tr("Cầu thủ đã nhận") : tr("Liên hệ đội trưởng")}</h2>
      <ul className="mt-3 space-y-2">
        {post.contacts.map((c) => (
          <li key={c.userId} className="flex items-center justify-between gap-2 rounded-xl bg-ink-50 p-3 text-sm">
            <span className="font-semibold">{c.name}</span>
            <a href={`tel:${c.phone}`} className={buttonVariants({ size: "sm", variant: "outline" })}><Phone className="size-4" /> {c.phone}</a>
          </li>
        ))}
      </ul>
    </Card>
  );

  if (post.isManager) {
    const pending = post.applications.filter((a) => a.status === "PENDING");
    return (
      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        {contacts}
        <Card className="p-5">
          <h2 className="font-bold">{tr("Đơn ứng tuyển (")}{pending.length})</h2>
          {post.status === "OPEN" && (
            <label className="mt-2 flex items-center gap-2 text-sm text-ink-600">
              <input type="checkbox" checked={addToTeam} onChange={(e) => setAddToTeam(e.target.checked)} className="size-4 accent-brand-600" />
              {tr("Thêm luôn vào đội khi nhận")}
            </label>
          )}
          <ul className="mt-3 space-y-3">
            {post.applications.map((a) => (
              <li key={a.id} className={cn("rounded-xl border p-3", a.status === "PENDING" ? "border-ink-200" : "border-transparent bg-ink-50")}>
                <Link href={`/cau-thu/${a.userId}`} className="flex items-center gap-3">
                  <Avatar name={a.fullName} src={a.avatarUrl} className="size-10" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold hover:underline">{a.fullName}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-ink-900 px-2 py-0.5 text-xs font-bold text-volt">{tr(POSITION_LABEL[a.position])}</span>
                      <LevelBadge level={a.level} />
                    </div>
                  </div>
                </Link>
                {a.message && <p className="mt-2 text-sm text-ink-600">“{a.message}”</p>}
                {a.status === "PENDING" && post.status === "OPEN" ? (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1" loading={busy === a.id} onClick={() => run(a.id, () => api(`/match/recruits/${post.id}/applications/${a.id}/accept`, { method: "POST", body: { addToTeam } }), tr("Đã nhận {0}", a.fullName))}><Check className="size-4" /> {tr("Nhận")}</Button>
                    <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(a.id + "x", () => api(`/match/recruits/${post.id}/applications/${a.id}/reject`, { method: "POST" }), tr("Đã từ chối"))}><X className="size-4" /></Button>
                  </div>
                ) : <p className={cn("mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold", STATUS[a.status][1])}>{a.status === "ACCEPTED" ? tr("Đã nhận") : tr(STATUS[a.status][0])}</p>}
              </li>
            ))}
            {!post.applications.length && <li className="rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-500">{tr("Chưa có ai ứng tuyển. Hệ thống đã báo cho cầu thủ “đang tìm đội” trong khu vực.")}</li>}
          </ul>
        </Card>
        {post.status === "OPEN" && (
          <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" loading={busy === "close"} onClick={() => run("close", () => api(`/match/recruits/${post.id}/close`, { method: "POST" }), tr("Đã đóng tin tuyển"))}>{tr("Đóng tin tuyển")}</Button>
        )}
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <Card className="h-fit p-5 text-center">
        <p className="font-semibold">{tr("Muốn đá cùng đội này?")}</p>
        <Link href={`/dang-nhap?next=/cap-keo/tuyen/${post.id}`} className={buttonVariants({ className: "mt-4 w-full" })}>{tr("Đăng nhập để ứng tuyển")}</Link>
      </Card>
    );
  }

  const mine = post.myApplication;
  return (
    <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
      {contacts}
      {mine ? (
        <Card className="p-5">
          <p className="text-sm text-ink-500">{tr("Đơn của bạn ·")} {tr(POSITION_LABEL[mine.position])}</p>
          <p className={cn("mt-2 inline-block rounded-full px-3 py-1 text-sm font-bold", STATUS[mine.status][1])}>{tr(STATUS[mine.status][0])}</p>
          {mine.status === "PENDING" && (
            <Button size="sm" variant="outline" className="mt-3 w-full" loading={busy === "wd"} onClick={() => run("wd", () => api(`/match/recruits/${post.id}/applications/${mine.id}/withdraw`, { method: "POST" }), tr("Đã rút đơn"))}>{tr("Rút đơn")}</Button>
          )}
        </Card>
      ) : post.status === "OPEN" ? (
        <Card className="space-y-3 p-5">
          <h2 className="font-bold">{tr("Ứng tuyển")}</h2>
          <div>
            <p className="text-sm font-medium">{tr("Vị trí bạn đá")}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {post.positions.map((p) => (
                <button key={p} onClick={() => setPosition(p)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold ring-1", position === p ? "bg-ink-900 text-volt ring-ink-900" : "bg-white text-ink-700 ring-ink-200")}>{tr(POSITION_LABEL[p])}</button>
              ))}
            </div>
          </div>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={300} placeholder={tr("Giới thiệu ngắn: tuổi, kinh nghiệm, có đến đúng giờ không…")} className="w-full rounded-xl border border-ink-200 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
          <Button className="w-full" size="lg" loading={busy === "apply"} onClick={() => run("apply", () => api(`/match/recruits/${post.id}/apply`, { method: "POST", body: { position, message } }), tr("Đã gửi đơn! Đội trưởng sẽ nhận thông báo."))}>{tr("Gửi đơn ứng tuyển")}</Button>
          <p className="text-xs text-ink-500">{tr("Đội trưởng sẽ xem hồ sơ cầu thủ của bạn.")} <Link href="/tai-khoan?tab=cau-thu" className="font-semibold text-brand-700">{tr("Cập nhật hồ sơ")}</Link></p>
        </Card>
      ) : <Card className="p-5 text-sm text-ink-600">{tr("Tin này đã")} {post.status === "FULL" ? tr("đủ người") : tr("đóng")}.</Card>}
    </div>
  );
}
