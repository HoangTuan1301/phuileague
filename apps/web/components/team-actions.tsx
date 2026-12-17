"use client";

import { type TeamMember, type TeamRole } from "@sanbong/shared";
import { Check, Copy, MoreVertical, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { useT } from "@/lib/i18n/client";

export function InvitePanel({ teamId, code, canReset }: { teamId: string; code: string; canReset: boolean }) {
  const tr = useT();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}/doi-bong/tham-gia?code=${code}`;
  return (
    <Card className="p-5">
      <h2 className="font-bold">{tr("Mời anh em vào đội")}</h2>
      <p className="text-xs text-ink-500">{tr("Gửi link qua Zalo / Messenger, ai bấm vào sẽ vào đội.")}</p>
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-ink-50 p-2 pl-3">
        <span className="font-display flex-1 text-xl font-bold tracking-[0.2em]">{code}</span>
        <Button size="sm" variant={copied ? "primary" : "dark"} onClick={async () => {
          await navigator.clipboard.writeText(link).catch(() => {});
          setCopied(true); toast.success(tr("Đã sao chép link mời")); setTimeout(() => setCopied(false), 2000);
        }}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link</Button>
      </div>
      {canReset && (
        <button disabled={busy} className="mt-2 flex items-center gap-1 text-xs text-ink-500 hover:text-ink-800" onClick={async () => {
          if (!confirm(tr("Tạo mã mới? Link cũ sẽ hết hiệu lực."))) return;
          setBusy(true);
          try { await api(`/team/teams/${teamId}/invite-code`, { method: "POST" }); router.refresh(); } catch (e) { toast.error((e as Error).message); }
          setBusy(false);
        }}><RefreshCw className="size-3" /> {tr("Đổi mã mời")}</button>
      )}
    </Card>
  );
}

export function MemberMenu({ teamId, member, myRole, myId }: { teamId: string; member: TeamMember; myRole: TeamRole | null; myId?: string }) {
  const tr = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const self = member.userId === myId;
  const actions: { label: string; danger?: boolean; run: () => Promise<unknown>; confirm?: string; ok: string }[] = [];
  if (myRole === "CAPTAIN" && !self) {
    if (member.role === "MEMBER") actions.push({ label: tr("Bổ nhiệm đội phó"), run: () => api(`/team/teams/${teamId}/members/${member.userId}`, { method: "PATCH", body: { role: "VICE" } }), ok: tr("Đã bổ nhiệm đội phó") });
    if (member.role === "VICE") actions.push({ label: tr("Bỏ chức đội phó"), run: () => api(`/team/teams/${teamId}/members/${member.userId}`, { method: "PATCH", body: { role: "MEMBER" } }), ok: tr("Đã cập nhật") });
    actions.push({ label: tr("Nhường băng đội trưởng"), confirm: tr("Nhường đội trưởng cho {0}? Bạn sẽ thành đội phó.", member.fullName), run: () => api(`/team/teams/${teamId}/members/${member.userId}`, { method: "PATCH", body: { role: "CAPTAIN" } }), ok: tr("Đã nhường băng đội trưởng") });
  }
  if (!self && member.role !== "CAPTAIN" && (myRole === "CAPTAIN" || (myRole === "VICE" && member.role === "MEMBER"))) {
    actions.push({ label: tr("Mời ra khỏi đội"), danger: true, confirm: tr("Mời {0} ra khỏi đội?", member.fullName), run: () => api(`/team/teams/${teamId}/members/${member.userId}`, { method: "DELETE" }), ok: tr("Đã mời ra khỏi đội") });
  }
  if (self && member.role !== "CAPTAIN") {
    actions.push({ label: tr("Rời đội"), danger: true, confirm: tr("Bạn chắc chắn muốn rời đội?"), run: () => api(`/team/teams/${teamId}/members/${member.userId}`, { method: "DELETE" }), ok: tr("Đã rời đội") });
  }
  if (!actions.length) return null;

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="grid size-8 place-items-center rounded-lg text-ink-400 hover:bg-ink-100 hover:text-ink-800" aria-label={tr("Tùy chọn")}><MoreVertical className="size-4" /></button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-xl border border-ink-100 bg-white py-1 shadow-xl">
          {actions.map((a) => (
            <button key={a.label} className={`block w-full px-4 py-2 text-left text-sm hover:bg-ink-50 ${a.danger ? "text-red-600" : ""}`} onClick={async () => {
              setOpen(false);
              if (a.confirm && !confirm(a.confirm)) return;
              try { await a.run(); toast.success(a.ok); router.refresh(); } catch (e) { toast.error((e as Error).message); }
            }}>{a.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
