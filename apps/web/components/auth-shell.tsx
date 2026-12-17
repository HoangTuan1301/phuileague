import { FullLogo } from "./logo";
import { getT } from "@/lib/i18n/server";

export async function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const tr = await getT();
  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-ink-900" />
        <div className="pitch-pattern absolute inset-0" />
        <div className="absolute inset-0 grid place-items-center px-12 pb-32"><FullLogo priority className="w-full max-w-md drop-shadow-[0_0_30px_rgba(124,252,58,0.25)]" /></div>
        <div className="absolute bottom-0 p-12 text-white">
          <p className="font-display text-3xl font-bold italic leading-tight">{tr("Đặt sân ·")} <span className="text-volt">{tr("Cáp kèo")}</span> {tr("· Giải đấu")}</p>
          <p className="mt-3 text-ink-300">{tr("Nền tảng bóng đá phong trào cho anh em miền Bắc.")}</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-zinc-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
