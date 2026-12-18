import { AUDIT_LABELS, type AuditAction, type AuditLog, formatDateVN, PLATFORM_FEE_RATE, type Venue } from "@sanbong/shared";
import { AlertTriangle, ArrowRight, CalendarCheck, ClipboardCheck, Flag, Lock, MapPin, ShieldCheck, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { AdminSearch } from "@/components/admin/admin-search";
import { auditTone, Chip, PageHead, toneClass, vnDate } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { change, type ConsoleStats, money } from "@/lib/console";
import { getLang, getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { openReports } from "@/lib/reports";
import { can, getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

type UserStats = { total: number; byRole: Record<string, number>; locked: number; newThisWeek: number; weekly: { week: string; count: number }[] };
type VenueStats = { byStatus: Record<string, number>; provinces: number; pitches: number };
type AuditRes = { items: AuditLog[]; total: number; summary: { week: number; locks: number; roles: number; alerts: number } };

/** Trang Tổng quan dành cho quản trị viên (mỗi khối chỉ hiện khi vai trò có quyền xem). */
export async function AdminOverview() {
  const [tr, lang, session] = await Promise.all([getT(), getLang(), getSession()]);
  const { token, user } = session!;
  const canUsers = can(user, "users.view"), canMoney = can(user, "finance.view"), canBookings = can(user, "bookings.view", "finance.view");
  const canVenues = can(user, "venues.approve", "venues.suspend"), canAudit = can(user, "audit.view"), canModerate = can(user, "content.moderate");
  const skip = <T,>(v: T) => Promise.resolve(v);

  const [us, vs, stats, audit, alerts, pending] = await Promise.all([
    canUsers ? fetchService<UserStats>("auth", "/admin/stats", { token }).catch(() => null) : skip(null),
    fetchService<VenueStats>("venue", "/admin/venue-stats", { token }).catch(() => null),
    canBookings ? fetchService<ConsoleStats>("booking", "/stats?period=30d", { token }).catch(() => null) : skip(null),
    canAudit ? fetchService<AuditRes>("auth", "/admin/audit?days=30&limit=5", { token }).catch(() => null) : skip(null),
    canAudit ? fetchService<AuditRes>("auth", "/admin/audit?days=7&action=LOGIN_FAILED&limit=1", { token }).catch(() => null) : skip(null),
    canVenues ? fetchService<Venue[]>("venue", "/admin/venues?status=PENDING", { token }).catch(() => []) : skip([] as Venue[]),
  ]);

  const reports = canModerate ? await openReports(token) : 0;
  const n = (v: number) => v.toLocaleString(lang === "en" ? "en-US" : "vi-VN");
  const approved = vs?.byStatus.APPROVED ?? 0;
  const delta = stats ? change(stats.totalBookings, stats.prev.totalBookings) : null;

  const kpis = [
    us && { icon: Users, label: "Người dùng", value: n(us.total), note: tr("+{0} trong 7 ngày", us.newThisWeek), tone: "green" },
    vs && { icon: MapPin, label: "Cụm sân đang hoạt động", value: n(approved), note: tr("{0} cụm chờ duyệt", vs.byStatus.PENDING ?? 0), tone: (vs.byStatus.PENDING ?? 0) ? "amber" : "gray" },
    stats && { icon: CalendarCheck, label: "Lượt đặt (30 ngày)", value: n(stats.totalBookings),
      note: delta == null ? tr("Chưa có số liệu kỳ trước") : `${delta >= 0 ? "+" : ""}${delta.toFixed(1).replace(".", lang === "en" ? "." : ",")}% ${tr("so với kỳ trước")}`,
      tone: delta == null ? "gray" : delta >= 0 ? "green" : "red" },
    stats && canMoney && { icon: Wallet, label: "Phí nền tảng thu được", value: money(stats.totalRevenue * PLATFORM_FEE_RATE, lang),
      note: tr("{0}% trên {1} giao dịch", PLATFORM_FEE_RATE * 100, money(stats.totalRevenue, lang)), tone: "violet" },
  ].filter(Boolean) as { icon: typeof Users; label: string; value: string; note: string; tone: string }[];

  const alertCount = alerts?.items.length ? alerts.total : 0;
  const todos = [
    canVenues && { icon: ClipboardCheck, tone: "amber", n: pending.length, title: tr("{0} cụm sân chờ duyệt", pending.length),
      desc: pending.length ? tr("Cũ nhất: {0} · gửi {1}", pending[pending.length - 1].name, formatDateVN(pending[pending.length - 1].createdAt.slice(0, 10))) : tr("Không có cụm sân nào đang chờ"),
      href: "/quan-ly/duyet", cta: "Duyệt ngay" },
    canModerate && { icon: Flag, tone: "red", n: reports, title: tr("{0} nội dung bị báo cáo vi phạm", reports),
      desc: tr("Đánh giá, kèo, tin tuyển người hoặc đội bóng bị người dùng báo cáo"), href: "/quan-ly/kiem-duyet", cta: "Xử lý" },
    canUsers && us && { icon: Lock, tone: "red", n: us.locked, title: tr("{0} tài khoản đang bị khóa", us.locked),
      desc: tr("Xem lại lý do, mở khóa sớm nếu khách đã giải thích"), href: "/quan-ly/nguoi-dung?status=LOCKED", cta: "Xem danh sách" },
    canAudit && { icon: AlertTriangle, tone: "red", n: alertCount, title: tr("{0} lần đăng nhập sai trong 7 ngày", alertCount),
      desc: tr("Có thể ai đó đang dò mật khẩu — kiểm tra email và địa chỉ IP"), href: "/quan-ly/nhat-ky?action=LOGIN_FAILED", cta: "Kiểm tra" },
    canBookings && stats && { icon: CalendarCheck, tone: "blue", n: stats.today.held, title: tr("{0} lượt đặt đang giữ chỗ", stats.today.held),
      desc: tr("Khách đã chọn giờ hôm nay nhưng chưa thanh toán"), href: "/quan-ly/lich-dat", cta: "Xem lịch" },
  ].filter(Boolean) as { icon: typeof Users; tone: string; n: number; title: string; desc: string; href: string; cta: string }[];
  const waiting = todos.reduce((a, t) => a + (t.n > 0 ? t.n : 0), 0);

  const weekMax = Math.max(1, ...(us?.weekly.map((w) => w.count) ?? [1]));
  const roles = us ? [
    { label: "Khách hàng", n: us.byRole.CUSTOMER ?? 0, color: "#22314f" },
    { label: "Chủ sân", n: us.byRole.OWNER ?? 0, color: "#16bd5c" },
    { label: "Quản trị", n: us.byRole.ADMIN ?? 0, color: "#6d4aff" },
  ] : [];
  const time = (iso: string) => (vnDate(iso) === vnDate(new Date()) ? vnDate(iso, { time: true }).split(" · ")[1] : vnDate(iso, { time: true }));

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Quản trị hệ thống")} title={tr("Tổng quan nền tảng")}
        sub={stats ? `${tr("Số liệu từ {0} – {1}", formatDateVN(stats.from), formatDateVN(stats.to))} · ${tr("toàn bộ {0} tỉnh/thành miền Bắc", vs?.provinces ?? 15)}` : tr("Chào {0}, đây là tình hình PhuiLeague hôm nay.", user.fullName)}
        right={canUsers ? <AdminSearch /> : null}
      />

      {!!kpis.length && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
          {kpis.map((k) => (
            <Card key={k.label} className="p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-admin-50 text-admin"><k.icon className="size-[18px]" /></span>
                <span className="text-sm font-semibold text-ink-500">{tr(k.label)}</span>
              </div>
              <p className="mt-3 font-display text-[32px] font-bold leading-none text-ink-900">{k.value}</p>
              <Chip tone={k.tone} className="mt-3">{k.note}</Chip>
            </Card>
          ))}
        </div>
      )}

      <div className={cn("grid gap-4 [&>*]:min-w-0", canAudit && audit && "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold text-ink-900">{tr("Việc cần xử lý")}</h2>
            {waiting > 0 ? <Chip tone="red">{tr("{0} việc đang chờ", waiting)}</Chip> : <Chip tone="green">{tr("Đã xử lý hết")}</Chip>}
          </div>
          <p className="mt-1 text-[13px] text-ink-500">{tr("Chỉ hiện những việc vai trò của bạn được phép làm.")}</p>
          <div className="mt-2 divide-y divide-ink-100">
            {todos.map((t) => (
              <div key={t.href} className="flex items-center gap-3.5 py-3.5">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", toneClass(t.tone))}><t.icon className="size-[19px]" /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-bold", t.n ? "text-ink-900" : "text-ink-500")}>{t.title}</p>
                  <p className="truncate text-[13px] text-ink-500">{t.desc}</p>
                </div>
                <Link href={t.href} className="inline-flex shrink-0 items-center gap-1 text-[13.5px] font-bold text-admin hover:text-admin-700">
                  {tr(t.cta)} <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </Card>

        {canAudit && audit && (
          <Card className="flex flex-col p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-ink-900">{tr("Hoạt động quản trị gần đây")}</h2>
              <Link href="/quan-ly/nhat-ky" className="text-[13.5px] font-bold text-admin hover:text-admin-700">{tr("Xem nhật ký")} →</Link>
            </div>
            <div className="mt-2 divide-y divide-ink-100">
              {audit.items.map((a) => (
                <div key={a.id} className="flex items-start gap-3 py-3">
                  <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-extrabold", a.actorId ? "bg-admin-50 text-admin" : "bg-ink-100 text-ink-500")}>
                    {a.actorId ? a.actorName.split(" ").slice(-2).map((w) => w[0]).join("") : "?"}
                  </span>
                  <p className="min-w-0 flex-1 text-[13.5px] leading-snug text-ink-700">
                    <b className="text-ink-900">{a.actorName === "Không rõ" ? tr("Không rõ") : a.actorName}</b>{" "}
                    <Chip tone={auditTone(a.action)} className="mx-0.5 align-middle">{tr(AUDIT_LABELS[a.action as AuditAction] ?? a.action)}</Chip>{" "}
                    <b className="text-ink-900">{a.targetLabel}</b>
                  </p>
                  <span className="shrink-0 text-[12.5px] text-ink-500">{time(a.createdAt)}</span>
                </div>
              ))}
              {!audit.items.length && <p className="py-6 text-center text-sm text-ink-500">{tr("Chưa có hoạt động nào.")}</p>}
            </div>
          </Card>
        )}
      </div>

      {us && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] [&>*]:min-w-0">
          <Card className="p-5 sm:p-6">
            <h2 className="text-[17px] font-bold text-ink-900">{tr("Người dùng mới theo tuần")}</h2>
            <p className="mt-1 text-[13px] text-ink-500">{tr("6 tuần gần nhất · tính theo ngày đăng ký tài khoản")}</p>
            <div className="mt-5 flex h-52 items-end gap-3 sm:gap-5">
              {us.weekly.map((w, i) => (
                <div key={w.week} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[12.5px] font-bold text-ink-900">{w.count}</span>
                  <div className={cn("w-full max-w-[46px] rounded-t-lg rounded-b-sm", i === us.weekly.length - 1 ? "bg-admin" : "bg-admin-100")}
                    style={{ height: `${Math.max(4, (w.count / weekMax) * 140)}px` }} />
                  <span className="text-xs text-ink-500">{formatDateVN(w.week).slice(0, 5)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="flex flex-col gap-4 p-5 sm:p-6">
            <div>
              <h2 className="text-[17px] font-bold text-ink-900">{tr("Phân bổ vai trò")}</h2>
              <p className="mt-1 text-[13px] text-ink-500">{tr("{0} tài khoản · {1} tài khoản đang bị khóa", n(us.total), us.locked)}</p>
            </div>
            {roles.map((r) => (
              <div key={r.label}>
                <div className="flex justify-between text-sm"><span className="font-semibold text-ink-800">{tr(r.label)}</span><span className="font-bold text-ink-900">{n(r.n)}</span></div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-100">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(2, (r.n / Math.max(1, us.total)) * 100)}%`, background: r.color }} />
                </div>
              </div>
            ))}
            {can(user, "roles.manage") && (
              <Link href="/quan-ly/phan-quyen" className="mt-auto inline-flex items-center gap-1.5 text-[13.5px] font-bold text-admin hover:text-admin-700">
                <ShieldCheck className="size-4" /> {tr("Quản lý phân quyền")} →
              </Link>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
