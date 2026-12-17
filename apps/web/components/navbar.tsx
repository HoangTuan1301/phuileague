import Link from "next/link";
import { getSession } from "@/lib/session";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { ConsoleLink, NavLinks } from "./nav-links";
import { NotificationBell } from "./notification-bell";
import { buttonVariants } from "./ui/button";
import { UserMenu } from "./user-menu";
import { getT } from "@/lib/i18n/server";

export async function Navbar() {
  const tr = await getT();
  const session = await getSession();
  return (
    <header className="sticky top-0 z-[1000] border-b border-white/10 bg-ink-900/95 backdrop-blur-lg">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2 xl:gap-8">
          <MobileNav guest={!session} role={session?.user.role} />
          <Logo />
          <NavLinks role={session?.user.role} />
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap sm:gap-2">
          <ConsoleLink role={session?.user.role} className="mr-1 hidden sm:flex xl:hidden" />
          <LanguageSwitcher />
          {session ? (
            <>
              <NotificationBell />
              <UserMenu user={session.user} />
            </>
          ) : (
            <>
              <Link href="/dang-nhap" className="hidden rounded-lg px-2.5 py-2 text-sm font-semibold text-white hover:bg-white/10 sm:block">{tr("Đăng nhập")}</Link>
              <Link href="/dang-ky" className={buttonVariants({ variant: "volt", size: "sm" })}>{tr("Đăng ký")}</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
