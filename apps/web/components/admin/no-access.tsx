import { ShieldOff } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getT } from "@/lib/i18n/server";

/** Hiện khi vai trò quản trị không có quyền xem trang này. */
export async function NoAccess() {
  const tr = await getT();
  return (
    <Card className="mx-auto mt-6 max-w-lg p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-admin-50 text-admin"><ShieldOff className="size-6" /></span>
      <h1 className="mt-4 text-xl font-bold text-ink-900">{tr("Bạn chưa có quyền xem trang này")}</h1>
      <p className="mt-2 text-sm text-ink-500">{tr("Vai trò quản trị của bạn không bao gồm quyền này. Hãy liên hệ Quản trị viên cao nhất nếu bạn cần.")}</p>
      <Link href="/quan-ly" className={buttonVariants({ variant: "dark", className: "mt-5" })}>{tr("Về Tổng quan")}</Link>
    </Card>
  );
}
