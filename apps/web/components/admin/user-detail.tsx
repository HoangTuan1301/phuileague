"use client";

import {
  type AdminUserDetail, type Booking, BOOKING_STATUS_LABEL, FOOT_LABEL, formatDateVN, LEVEL_LABEL, PLAY_FREQUENCY_LABEL,
  POSITION_LABEL, provinceByCode, slotRange, type Team, TEAM_ROLE_LABEL,
} from "@sanbong/shared";
import { KeyRound, Loader2, LogOut, Shield } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { LockForm, UnlockForm } from "@/components/admin/lock-form";
import { Chip, Initials, lockChip, ROLE_LABEL, ROLE_TONE, SELECT, vnDate } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

type Data = {
  u: AdminUserDetail; bookings: number; cancelled: number; venues: number; reviews: number;
  recent: Booking[]; teams: (Team & { myRole: keyof typeof TEAM_ROLE_LABEL })[];
};
const vnTime = (iso: string) => vnDate(iso, { time: true, year: true });

/** Nội dung cửa sổ "Chi tiết tài khoản": thông tin, hoạt động và các thao tác quản trị. */
export function UserDetail({ id, perms, me, roleNames, onChanged }: { id: string; perms: string[]; me: string; roleNames: Record<string, string>; onChanged: () => void }) {
  const tr = useT();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const can = (p: string) => perms.includes(p);

  const load = useCallback(async () => {
    try {
      const [u, bs, vs, recent, teams] = await Promise.all([
        api<AdminUserDetail>(`/auth/admin/users/${id}`),
        api<Record<string, { bookings: number; cancelled: number }>>(`/booking/admin/user-stats?ids=${id}`).catch(() => ({} as Record<string, { bookings: number; cancelled: number }>)),
        api<Record<string, { venues: number; reviews: number }>>(`/venue/admin/user-stats?ids=${id}`).catch(() => ({} as Record<string, { venues: number; reviews: number }>)),
        api<Booking[]>(`/booking/admin/users/${id}/bookings?limit=5`).catch(() => []),
        api<Data["teams"]>(`/team/admin/users/${id}/teams`).catch(() => []),
      ]);
      setD({ u, bookings: bs[id]?.bookings ?? 0, cancelled: bs[id]?.cancelled ?? 0, venues: vs[id]?.venues ?? 0, reviews: vs[id]?.reviews ?? 0, recent, teams });
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const changed = () => { load(); onChanged(); };

  if (err) return <p className="py-10 text-center text-sm text-red-700">{err}</p>;
  if (!d) return <div className="grid place-items-center py-20 text-ink-400"><Loader2 className="size-6 animate-spin" /></div>;
  const { u } = d;
  const self = u.id === me;
  const protectedAdmin = u.role === "ADMIN" && !can("roles.manage");
  const blocked = self ? tr("Đây là tài khoản của bạn.") : protectedAdmin ? tr("Chỉ người có quyền phân quyền mới thao tác được với quản trị viên.") : null;
  const stats: [number, string][] = u.role === "OWNER"
    ? [[d.venues, "Cụm sân"], [d.bookings, "Lượt đặt"], [d.reviews, "Đánh giá"]]
    : [[d.bookings, "Lượt đặt"], [d.cancelled, "Đã hủy"], [d.reviews, "Đánh giá"]];
  const info: [string, string][] = [
    ["Họ và tên", u.fullName], ["Số điện thoại", u.phone],
    ["Ngày sinh", u.birthday ? formatDateVN(u.birthday) : "—"], ["Khu vực", u.province ? provinceByCode(u.province)?.name ?? "—" : "—"],
    ["Ngày tham gia", formatDateVN(u.createdAt.slice(0, 10))], ["Đăng nhập gần nhất", u.lastLoginAt ? vnTime(u.lastLoginAt) : tr("Chưa đăng nhập")],
  ];
  const player: [string, string | null][] = [
    ["Vị trí", u.position ? tr(POSITION_LABEL[u.position as keyof typeof POSITION_LABEL]) : null],
    ["Trình độ", u.level ? tr(LEVEL_LABEL[u.level as keyof typeof LEVEL_LABEL]) : null],
    ["Chân thuận", u.foot ? tr(FOOT_LABEL[u.foot as keyof typeof FOOT_LABEL]) : null],
    ["Tần suất chơi", u.playFrequency ? tr(PLAY_FREQUENCY_LABEL[u.playFrequency as keyof typeof PLAY_FREQUENCY_LABEL]) : null],
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Initials name={u.fullName} src={u.avatarUrl} size={56} />
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold text-ink-900">{u.fullName}</p>
          <p className="truncate text-[13px] text-ink-500">{u.email} · {u.phone}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {lockChip(u, tr)}
            {u.role === "ADMIN" ? <Chip tone="violet">{tr(roleNames[u.adminRole ?? ""] ?? "Quản trị")}</Chip> : <Chip tone={ROLE_TONE[u.role]}>{tr(ROLE_LABEL[u.role])}</Chip>}
            {u.lookingForTeam && <Chip tone="blue">{tr("Đang tìm đội")}</Chip>}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* Cột trái: thông tin + vai trò + phiên đăng nhập */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex gap-2">
            {stats.map(([v, l]) => (
              <div key={l} className="flex-1 rounded-xl bg-ink-50 px-3 py-2.5">
                <p className="font-display text-xl font-bold text-ink-900">{v}</p>
                <p className="text-xs text-ink-500">{tr(l)}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-ink-100 p-4">
            <h3 className="text-[13px] font-bold text-ink-900">{tr("Thông tin cá nhân")}</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13.5px]">
              {info.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-ink-500">{tr(k)}</dt>
                  <dd className="truncate font-semibold text-ink-900">{v}</dd>
                </div>
              ))}
            </dl>
            {u.bio && <p className="mt-3 rounded-xl bg-ink-50 px-3 py-2 text-[13px] text-ink-700">“{u.bio}”</p>}
          </section>

          {u.role !== "ADMIN" && can("users.role") && !self && <RoleForm u={u} onDone={changed} />}

          {can("users.session") && (
            <div className="flex flex-col gap-2">
              <ActionButton icon={LogOut} title="Đăng xuất khỏi mọi thiết bị" desc="Thu hồi tất cả phiên đăng nhập hiện tại" disabled={!!blocked}
                confirm="Người dùng sẽ phải đăng nhập lại trên mọi thiết bị. Tiếp tục?"
                run={() => api(`/auth/admin/users/${u.id}/logout-all`, { method: "POST" }).then(() => tr("Đã đăng xuất người dùng khỏi mọi thiết bị"))} onDone={changed} />
              <ActionButton icon={KeyRound} title="Gửi link đặt lại mật khẩu" desc={tr("Gửi vào hộp thông báo của {0} · admin không xem được mật khẩu", u.email)} disabled={!!blocked}
                run={() => api(`/auth/admin/users/${u.id}/reset-link`, { method: "POST" }).then(() => tr("Đã gửi link (hiệu lực 24 giờ)"))} onDone={changed} />
            </div>
          )}
          {blocked && <p className="flex items-center gap-2 rounded-xl bg-admin-50 px-3 py-2 text-[13px] text-admin-700"><Shield className="size-4 shrink-0" /> {blocked}</p>}
        </div>

        {/* Cột phải: khóa / mở khóa + hồ sơ cầu thủ + hoạt động */}
        <div className="flex min-w-0 flex-col gap-4">
          {can("users.lock") && !blocked && (u.status === "LOCKED"
            ? <UnlockForm userId={u.id} until={u.lockedUntil} reason={u.lockReason} onDone={changed} />
            : <LockForm userId={u.id} onDone={changed} />)}
          {u.status === "LOCKED" && (!can("users.lock") || blocked) && (
            <p className="rounded-2xl border border-red-200 bg-[#fffbfa] p-4 text-[13.5px] text-red-800">
              {u.lockedUntil ? tr("Đang bị khóa đến {0}", vnTime(u.lockedUntil)) : tr("Đang bị khóa vĩnh viễn")}{u.lockReason ? ` · ${u.lockReason}` : ""}
            </p>
          )}

          {u.role !== "ADMIN" && (
            <section className="rounded-2xl border border-ink-100 p-4">
              <h3 className="text-[13px] font-bold text-ink-900">{tr("Hồ sơ cầu thủ & đội bóng")}</h3>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13.5px] sm:grid-cols-4">
                {player.map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-xs text-ink-500">{tr(k)}</dt>
                    <dd className="truncate font-semibold text-ink-900">{v ?? "—"}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 space-y-2">
                {d.teams.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-ink-50 px-3 py-2.5 text-[13.5px]">
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-ink-900">{t.name}</span>
                      <span className="text-[12.5px] text-ink-500">{tr(TEAM_ROLE_LABEL[t.myRole])} · {tr("{0} thành viên", t.memberCount)}</span>
                    </span>
                    {t.reputationCount > 0 && <span className="shrink-0 text-[12.5px] font-bold text-ink-600">{tr("Uy tín {0}★", t.reputation.toFixed(1).replace(".", ","))}</span>}
                  </div>
                ))}
                {!d.teams.length && <p className="text-[13px] text-ink-500">{tr("Chưa tham gia đội bóng nào.")}</p>}
              </div>
            </section>
          )}

          <section>
            <h3 className="text-[13px] font-bold text-ink-900">{tr("Lượt đặt gần đây")}</h3>
            <div className="mt-1 divide-y divide-ink-100">
              {d.recent.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                  <span className="min-w-0 truncate text-ink-800">{b.pitchName} · {b.venueName}</span>
                  <span className="flex shrink-0 items-center gap-2 text-ink-500">
                    {formatDateVN(b.date).slice(0, 5)} {slotRange(b.slots)}
                    <Chip tone={b.status === "CANCELLED" || b.status === "EXPIRED" ? "red" : b.status === "PENDING" ? "amber" : "green"}>{tr(BOOKING_STATUS_LABEL[b.status])}</Chip>
                  </span>
                </div>
              ))}
              {!d.recent.length && <p className="py-2 text-[13px] text-ink-500">{tr("Chưa có lượt đặt nào.")}</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function RoleForm({ u, onDone }: { u: AdminUserDetail; onDone: () => void }) {
  const tr = useT();
  const [role, setRole] = useState<string>(u.role);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = role !== u.role;
  async function save() {
    if (reason.trim().length < 5) return toast.error(tr("Nhập lý do (ít nhất 5 ký tự)"));
    setBusy(true);
    try {
      await api(`/auth/admin/users/${u.id}/role`, { method: "POST", body: { role, reason } });
      toast.success(tr("Đã đổi vai trò"));
      setReason("");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-bold text-ink-900" htmlFor={`role-${u.id}`}>{tr("Vai trò")}</label>
      <Select className={SELECT} id={`role-${u.id}`} value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="CUSTOMER">{tr("Khách hàng")}</option>
        <option value="OWNER">{tr("Chủ sân")}</option>
      </Select>
      {dirty ? (
        <div className="mt-1 flex flex-col gap-2 rounded-xl bg-admin-50 p-3">
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} aria-label={tr("Lý do đổi vai trò")}
            placeholder={tr("Lý do đổi vai trò (bắt buộc)")}
            className="h-10 rounded-[10px] border border-ink-200 bg-white px-3 text-[13.5px] outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setRole(u.role)}>{tr("Hủy")}</Button>
            <Button type="button" size="sm" variant="admin" loading={busy} onClick={save}>{tr("Lưu vai trò")}</Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-ink-500">{tr("Đổi vai trò cần nhập lý do và được ghi vào nhật ký.")}</p>
      )}
    </div>
  );
}

function ActionButton({ icon: Icon, title, desc, run, onDone, disabled, confirm }: {
  icon: typeof LogOut; title: string; desc: string; run: () => Promise<string>; onDone: () => void; disabled?: boolean; confirm?: string;
}) {
  const tr = useT();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  async function go() {
    if (confirm && !asking) return setAsking(true);
    setAsking(false);
    setBusy(true);
    try {
      toast.success(await run());
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-xl border border-ink-200">
      <button type="button" onClick={go} disabled={disabled || busy}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? <Loader2 className="size-[18px] shrink-0 animate-spin" /> : <Icon className="size-[18px] shrink-0 text-ink-700" />}
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink-900">{tr(title)}</span>
          <span className="block truncate text-[12.5px] text-ink-500">{tr(desc)}</span>
        </span>
      </button>
      {asking && confirm && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 bg-amber-50/60 px-3 py-2 text-[13px] text-ink-800">
          {tr(confirm)}
          <span className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>{tr("Không")}</Button>
            <Button type="button" size="sm" variant="dark" onClick={go}>{tr("Đồng ý")}</Button>
          </span>
        </div>
      )}
    </div>
  );
}
