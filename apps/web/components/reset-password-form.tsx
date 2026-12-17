"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

export function ResetPasswordForm() {
  const tr = useT();
  const token = useSearchParams().get("token") ?? "";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (pw.length < 6) return setErr(tr("Mật khẩu tối thiểu 6 ký tự"));
    if (pw !== pw2) return setErr(tr("Hai mật khẩu chưa khớp nhau"));
    setBusy(true);
    try {
      await api("/auth/password/reset", { method: "POST", body: { token, newPassword: pw } });
      await fetch("/api/session", { method: "DELETE" });
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!token) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{tr("Link không hợp lệ. Hãy mở đúng link trong thông báo bạn nhận được.")}</p>;
  if (done) return (
    <div className="space-y-4 text-center">
      <CheckCircle2 className="mx-auto size-12 text-brand-600" />
      <p className="font-semibold text-ink-900">{tr("Đã đặt mật khẩu mới. Các thiết bị khác đã được đăng xuất.")}</p>
      <Link href="/dang-nhap" className={buttonVariants({ className: "w-full" })}>{tr("Đăng nhập")}</Link>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input type="password" label={tr("Mật khẩu mới")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required />
      <Input type="password" label={tr("Nhập lại mật khẩu mới")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
      {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <Button type="submit" loading={busy} className="w-full">{tr("Lưu mật khẩu mới")}</Button>
    </form>
  );
}
