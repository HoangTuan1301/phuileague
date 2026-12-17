import { PROVINCES, type Tournament, type TournamentStatus } from "@sanbong/shared";
import { CalendarRange, Plus, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/community";
import { TournamentCard } from "@/components/tournament-ui";
import { buttonVariants } from "@/components/ui/button";
import { fetchService } from "@/lib/services";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";
import { Select } from "@/components/ui/select";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Giải đấu") };
}

const TABS: { key: TournamentStatus | ""; label: string }[] = [
  { key: "", label: "Tất cả" }, { key: "REGISTERING", label: "Đang nhận đăng ký" }, { key: "ONGOING", label: "Đang diễn ra" }, { key: "FINISHED", label: "Đã kết thúc" },
];

export default async function TournamentsPage({ searchParams }: { searchParams: Promise<{ status?: string; province?: string }> }) {
  const tr = await getT();
  const sp = await searchParams;
  const status = TABS.find((t) => t.key === sp.status)?.key ?? "";
  const qs = new URLSearchParams({ ...(status && { status }), ...(sp.province && { province: sp.province }) }).toString();
  const list = await fetchService<Tournament[]>("tournament", `/tournaments?${qs}`).catch(() => []);
  const href = (patch: Record<string, string>) => `/giai-dau?${new URLSearchParams({ ...(status && { status }), ...(sp.province && { province: sp.province }), ...patch })}`;

  return (
    <div>
      <section className="relative overflow-hidden bg-ink-900">
        <div className="pitch-pattern absolute inset-0" />
        <Trophy className="absolute -right-10 -top-6 size-72 rotate-12 text-volt/5" />
        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-wider text-volt">{tr("Giải đấu phong trào")}</p>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">{tr("Tổ chức giải")} <span className="italic text-volt">{tr("trong vài phút")}</span></h1>
            <p className="mt-2 max-w-xl text-ink-300">{tr("Nhận đăng ký, tự xếp lịch & giữ sân cho từng trận, cập nhật tỷ số, bảng xếp hạng và vua phá lưới ngay trên một trang.")}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/giai-dau/tao-moi" className={buttonVariants({ variant: "volt" })}><Plus className="size-4" /> {tr("Tạo giải đấu")}</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="no-scrollbar flex gap-2 overflow-x-auto">
            {TABS.map((t) => (
              <Link key={t.key} href={href({ status: t.key })} scroll={false}
                className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", status === t.key ? "bg-ink-900 text-volt" : "bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-ink-400")}>{tr(t.label)}</Link>
            ))}
          </nav>
          <form className="flex gap-2">
            {status && <input type="hidden" name="status" value={status} />}
            <Select name="province" defaultValue={sp.province ?? ""} className="h-10 rounded-xl border border-ink-200 bg-white px-3 text-sm font-medium">
              <option value="">{tr("Toàn miền Bắc")}</option>
              {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </Select>
            <button className={buttonVariants({ variant: "dark", size: "sm", className: "h-10" })}>{tr("Lọc")}</button>
          </form>
        </div>

        {list.length ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((t) => <TournamentCard key={t.id} t={t} />)}</div>
        ) : (
          <div className="mt-6"><EmptyState icon="🏆" title={tr("Chưa có giải nào phù hợp")}><Link href="/giai-dau/tao-moi" className="font-semibold text-brand-700">{tr("Tạo giải đầu tiên →")}</Link></EmptyState></div>
        )}

        <div className="mt-12 grid gap-4 rounded-3xl bg-white p-6 ring-1 ring-ink-100 md:grid-cols-3">
          {[
            ["1", tr("Tạo giải & nhận đăng ký"), tr("Chọn thể thức, cụm sân, ngày đá trong tuần. Đội trưởng đăng ký, BTC duyệt.")],
            ["2", tr("Tự xếp lịch & giữ sân"), tr("Một nút bấm: sinh lịch vòng tròn hoặc nhánh loại trực tiếp, tự đặt sân cho từng trận.")],
            ["3", tr("Cập nhật kết quả"), tr("Nhập tỷ số & người ghi bàn — BXH, nhánh đấu, vua phá lưới tự cập nhật, các đội nhận thông báo.")],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-3">
              <span className="font-display grid size-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-lg font-bold text-volt">{n}</span>
              <div><p className="font-bold">{t}</p><p className="text-sm text-ink-500">{d}</p></div>
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-400"><CalendarRange className="size-3.5" /> {tr("Giữ sân thực hiện qua Booking Service — khung giờ của giải sẽ hiện “đã đặt” trên lịch sân.")}</p>
      </div>
    </div>
  );
}
