import Link from "next/link";
import { BRAND } from "@/lib/utils";
import { Logo } from "./logo";
import { getT } from "@/lib/i18n/server";

export async function Footer() {
  const tr = await getT();
  return (
    <footer className="mt-24 bg-ink-950 text-ink-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            {tr(BRAND.tagline)}{tr(". Đặt sân trong 30 giây, cáp kèo không cần chờ duyệt bài, tổ chức giải đấu dễ dàng.")}
          </p>
          <p className="mt-4 font-display text-sm font-semibold uppercase tracking-wider text-volt">{tr("Đặt sân · Cáp kèo · Giải đấu")}</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{tr("Người chơi")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/san" className="hover:text-volt">{tr("Tìm sân")}</Link></li>
            <li><Link href="/san?province=ha-noi" className="hover:text-volt">{tr("Sân ở Hà Nội")}</Link></li>
            <li><Link href="/cap-keo" className="hover:text-volt">{tr("Cáp kèo")}</Link></li>
            <li><Link href="/giai-dau" className="hover:text-volt">{tr("Giải đấu")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{tr("Chủ sân")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/chu-san" className="hover:text-volt">{tr("Đăng sân lên PhuiLeague")}</Link></li>
            <li><Link href="/quan-ly" className="hover:text-volt">{tr("Trang quản lý")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{tr("Hệ thống")}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/kien-truc" className="hover:text-volt">{tr("Kiến trúc hướng dịch vụ")}</Link></li>
            <li><Link href="/kien-truc#api" className="hover:text-volt">{tr("Tài liệu API (Swagger)")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs sm:px-6">
          © {new Date().getFullYear()} {BRAND.name} {tr("· Đồ án môn Phát triển phần mềm hướng dịch vụ — Nhóm 14 · Tên và địa chỉ sân lấy từ danh bạ công khai; giá, lịch trống và ảnh là dữ liệu minh họa.")}
        </p>
      </div>
    </footer>
  );
}
