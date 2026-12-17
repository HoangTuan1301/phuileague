/** Logo PhuiLeague — tách trực tiếp từ logo gốc (nền trong suốt, định dạng WebP). */
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export function LogoMark({ className }: { className?: string }) {
  return <img src="/brand/logo-mark.webp" alt="" width={288} height={320} className={cn("object-contain", className)} />;
}

/** Biểu tượng + chữ PHUI LEAGUE — dùng trên thanh menu, footer (nền tối). */
export async function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  const tr = await getT();
  return (
    <Link href={href} className="shrink-0 transition hover:opacity-90" aria-label={tr("PhuiLeague — trang chủ")}>
      <img src="/brand/logo-nav.webp" alt="PhuiLeague" width={303} height={112} className={cn("h-10 w-auto sm:h-11", className)} />
    </Link>
  );
}

/** Logo đầy đủ kèm khẩu hiệu — trang chủ, đăng nhập (nền tối). */
export async function FullLogo({ className, priority }: { className?: string; priority?: boolean }) {
  const tr = await getT();
  return (
    <img
      src="/brand/logo-full.webp" alt={tr("PhuiLeague — Nền tảng bóng đá phong trào: Đặt sân · Cáp kèo · Giải đấu")}
      width={879} height={400} className={cn("h-auto", className)} fetchPriority={priority ? "high" : undefined}
    />
  );
}
