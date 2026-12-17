import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Đăng nhập") };
}

export default async function LoginPage() {
  const tr = await getT();
  return (
    <AuthShell title={tr("Chào mừng trở lại 👋")} subtitle={tr("Đăng nhập để đặt sân và quản lý lịch đá của bạn.")}>
      <Suspense><AuthForm mode="login" /></Suspense>
    </AuthShell>
  );
}
