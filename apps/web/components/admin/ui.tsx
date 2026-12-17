import type { AdminUser } from "@sanbong/shared";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Bảng màu nhãn trạng thái dùng chung trong trang quản trị (chữ đủ tương phản trên nền nhạt). */
const TONES: Record<string, string> = {
  green: "bg-[#e3fbeb] text-[#0b7a3e]",
  red: "bg-[#fff1f1] text-[#b42318]",
  amber: "bg-[#fff2e0] text-[#9a4d00]",
  blue: "bg-[#e6f1ff] text-[#0b5cad]",
  violet: "bg-admin-50 text-admin",
  purple: "bg-[#f8e9fb] text-[#7a2e8a]",
  gray: "bg-[#eef1f7] text-[#22314f]",
};
export const toneClass = (tone: string) => TONES[tone] ?? TONES.gray;

export function Chip({ tone = "gray", className, children }: { tone?: string; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12.5px] font-bold", toneClass(tone), className)}>
      {children}
    </span>
  );
}

/** Màu của từng loại hành động trong nhật ký. */
export function auditTone(action: string) {
  if (["USER_LOCK", "LOGIN_FAILED", "LOGIN_BLOCKED", "VENUE_REJECT", "VENUE_SUSPEND", "ROLE_DELETE"].includes(action)) return "red";
  if (["USER_UNLOCK", "VENUE_APPROVE"].includes(action)) return "green";
  if (["USER_ROLE", "ADMIN_INVITE", "ADMIN_ROLE", "ROLE_UPDATE", "ROLE_CREATE"].includes(action)) return "violet";
  if (["USER_RESET_LINK", "USER_LOGOUT_ALL"].includes(action)) return "blue";
  return "gray";
}

export function PageHead({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-admin">{eyebrow}</p>
        <h1 className="mt-1.5 font-display text-[28px] font-bold leading-tight text-ink-900 sm:text-[34px]">{title}</h1>
        {sub && <p className="mt-1 text-[14.5px] text-ink-500">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2.5">{right}</div>}
    </div>
  );
}

/** Kiểu ô chọn (Select) dùng chung trong trang quản trị. */
export const SELECT = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm font-semibold text-ink-900";

export { Initials } from "./initials";

export const ROLE_LABEL: Record<string, string> = { CUSTOMER: "Khách hàng", OWNER: "Chủ sân", ADMIN: "Quản trị" };
export const ROLE_TONE: Record<string, string> = { CUSTOMER: "gray", OWNER: "green", ADMIN: "violet" };

/** Nhãn trạng thái tài khoản: Hoạt động / Khóa đến ngày… / Khóa vĩnh viễn. */
export function lockChip(u: Pick<AdminUser, "status" | "lockedUntil">, tr: (k: string, ...a: (string | number)[]) => string) {
  if (u.status !== "LOCKED") return <Chip tone="green">● {tr("Hoạt động")}</Chip>;
  const until = u.lockedUntil ? vnDate(u.lockedUntil) : null;
  return <Chip tone="red"><Lock className="size-3" /> {until ? tr("Khóa đến {0}", until) : tr("Khóa vĩnh viễn")}</Chip>;
}


/** Ngày giờ theo giờ Việt Nam, dạng 17/12 · 20:12 (dd/mm luôn có dấu gạch chéo). */
export function vnDate(iso: string | Date, opts: { time?: boolean; year?: boolean } = {}) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  const date = `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}${opts.year ? `/${d.getUTCFullYear()}` : ""}`;
  return opts.time ? `${date} · ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : date;
}
