import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Đặt lại mật khẩu") };
}

/** Trang mở từ link đặt lại mật khẩu mà bộ phận hỗ trợ gửi vào hộp thông báo. */
export default async function ResetPasswordPage() {
  const tr = await getT();
  return (
    <AuthShell title={tr("Đặt mật khẩu mới")} subtitle={tr("Link chỉ dùng được một lần, trong 24 giờ kể từ khi được gửi.")}>
      <Suspense><ResetPasswordForm /></Suspense>
    </AuthShell>
  );
}
