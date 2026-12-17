import { BadgeCheck, CreditCard, KeyRound, Mail, MapPin, Phone, Plus, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getT } from "@/lib/i18n/server";
import { getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Cài đặt") };
}

export default async function SettingsPage() {
  const [tr, session] = await Promise.all([getT(), getSession()]);
  const u = session!.user;
  const row = "flex items-center gap-3 border-t border-ink-100 py-3.5 text-sm first:border-0";
  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{tr("Cài đặt")}</h1>
        <p className="text-ink-500">{tr("Thông tin tài khoản chủ sân và các thiết lập chung.")}</p>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={u.fullName} src={u.avatarUrl} className="size-16" />
          <div className="flex-1">
            <p className="text-lg font-bold">{u.fullName}</p>
            <p className="flex items-center gap-1.5 text-sm text-brand-700"><BadgeCheck className="size-4" /> {u.role === "ADMIN" ? tr("Quản trị viên") : tr("Chủ sân")}</p>
          </div>
          <Link href="/tai-khoan?tab=ho-so" className={buttonVariants({ variant: "outline", size: "sm" })}><UserRound className="size-4" /> {tr("Sửa hồ sơ")}</Link>
        </div>
        <div className="mt-5">
          <div className={row}><Mail className="size-4 text-ink-400" /><span className="w-40 text-ink-500">{tr("Email đăng nhập")}</span><b>{u.email}</b></div>
          <div className={row}><Phone className="size-4 text-ink-400" /><span className="w-40 text-ink-500">{tr("Số điện thoại")}</span><span>{tr("Sửa trong hồ sơ")}</span></div>
          <div className={row}><KeyRound className="size-4 text-ink-400" /><span className="w-40 text-ink-500">{tr("Mật khẩu")}</span><span>••••••••</span></div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold"><CreditCard className="size-5 text-brand-600" /> {tr("Nhận tiền đặt sân")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          {tr("Khách thanh toán online qua cổng VNPay (môi trường thử nghiệm của đồ án). Tiền của mỗi lượt đặt được ghi vào doanh thu của cụm sân ngay khi thanh toán thành công — xem chi tiết ở mục Doanh thu.")}
        </p>
        <Link href="/quan-ly/doanh-thu" className="mt-3 inline-block text-sm font-bold text-brand-700 hover:underline">{tr("Xem doanh thu")} →</Link>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold"><MapPin className="size-5 text-brand-600" /> {tr("Cụm sân")}</h2>
        <p className="mt-2 text-sm text-ink-600">{tr("Giờ mở cửa, giá, sân con, ảnh, vị trí, tạm ngừng hoặc xóa: chỉnh riêng cho từng cụm sân.")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/quan-ly/cum-san" className={buttonVariants({ variant: "outline", size: "sm" })}>{tr("Cụm sân của tôi")}</Link>
          <Link href="/chu-san/dang-ky" className={buttonVariants({ size: "sm" })}><Plus className="size-4" /> {tr("Thêm cụm sân")}</Link>
        </div>
      </Card>
    </div>
  );
}
