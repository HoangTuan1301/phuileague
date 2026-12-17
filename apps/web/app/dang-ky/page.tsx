import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Đăng ký") };
}

export default async function RegisterPage() {
  const tr = await getT();
  return (
    <AuthShell title={tr("Tạo tài khoản")} subtitle={tr("Chỉ mất 30 giây — đặt sân ngay sau khi đăng ký.")}>
      <Suspense><AuthForm mode="register" /></Suspense>
    </AuthShell>
  );
}
