"use client";

import { DEMO_PASSWORD, DEMO_USERS, LoginInput, RegisterInput } from "@sanbong/shared";
import { ShieldCheck, Store, User } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useT } from "@/lib/i18n/client";

const QUICK = [
  { user: DEMO_USERS[0], icon: User, label: "Khách hàng" },
  { user: DEMO_USERS[1], icon: Store, label: "Chủ sân" },
  { user: DEMO_USERS[2], icon: ShieldCheck, label: "Admin" },
];

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const tr = useT();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [loading, setLoading] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(body: Record<string, string>, key = "form") {
    const schema = mode === "register" ? RegisterInput : LoginInput;
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setLoading(key);
    const res = await fetch("/api/session", { method: "POST", body: JSON.stringify({ action: mode, ...parsed.data }) });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error?.message ?? tr("Có lỗi xảy ra"));
      setLoading(null);
      return;
    }
    toast.success(tr("Xin chào, {0}!", data.user.fullName));
    const dest = next || (data.user.role === "CUSTOMER" ? "/san" : "/quan-ly");
    router.push(dest);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
        }}
      >
        {mode === "register" && (
          <>
            <Input name="fullName" label={tr("Họ và tên")} placeholder={tr("Nguyễn Văn A")} error={errors.fullName} />
            <Input name="phone" label={tr("Số điện thoại")} placeholder="0901234567" inputMode="tel" error={errors.phone} />
          </>
        )}
        <Input name="email" type="email" label="Email" placeholder="ban@email.com" autoComplete="email" error={errors.email} />
        <Input name="password" type="password" label={tr("Mật khẩu")} placeholder="••••••" autoComplete={mode === "login" ? "current-password" : "new-password"} error={errors.password} />
        <Button type="submit" className="w-full" size="lg" loading={loading === "form"}>
          {mode === "login" ? tr("Đăng nhập") : tr("Tạo tài khoản")}
        </Button>
      </form>

      {mode === "login" && (
        <div>
          <div className="relative my-2 text-center text-xs font-medium text-ink-400">
            <span className="relative z-10 bg-ink-50 px-3">{tr("Đăng nhập nhanh tài khoản demo")}</span>
            <div className="absolute inset-x-0 top-1/2 h-px bg-ink-200" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {QUICK.map(({ user, icon: Icon, label }) => (
              <Button
                key={user.email}
                variant="outline"
                className="h-auto flex-col gap-1 py-3"
                loading={loading === user.email}
                onClick={() => submit({ email: user.email, password: DEMO_PASSWORD }, user.email)}
              >
                <Icon className="size-5 text-brand-700" />
                <span className="text-xs">{label}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      <p className="text-center text-sm text-ink-600">
        {mode === "login" ? (
          <>{tr("Chưa có tài khoản?")} <Link href="/dang-ky" className="font-semibold text-brand-700 hover:underline">{tr("Đăng ký")}</Link></>
        ) : (
          <>{tr("Đã có tài khoản?")} <Link href="/dang-nhap" className="font-semibold text-brand-700 hover:underline">{tr("Đăng nhập")}</Link></>
        )}
      </p>
    </div>
  );
}
