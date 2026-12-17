"use client";

import { type AdminRole, type AdminUser, PERMISSION_GROUPS, SUPER_ROLE } from "@sanbong/shared";
import { AlertTriangle, Check, Lock, Mail, Plus, Trash2, UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/admin/modal";
import { Chip, Initials, lockChip, PageHead, SELECT, vnDate } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const SWATCHES = ["#6d4aff", "#c46a00", "#0b5cad", "#7a2e8a", "#0b7a3e", "#b42318", "#344568"];
const tint = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

export function RoleManager({ roles: initial, admins, byRole, me, invite, initialRole }: {
  roles: AdminRole[]; admins: AdminUser[]; byRole: Record<string, number>; me: string; invite: boolean; initialRole?: string;
}) {
  const tr = useT();
  const router = useRouter();
  const [roles, setRoles] = useState(initial);
  const editable = roles.filter((r) => r.key !== SUPER_ROLE);
  const [sel, setSel] = useState(initialRole && editable.some((r) => r.key === initialRole) ? initialRole : editable[0]?.key ?? SUPER_ROLE);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [inviting, setInviting] = useState(invite);

  const permsOf = (r: AdminRole) => draft[r.key] ?? r.permissions;
  const dirtyKeys = useMemo(() => Object.keys(draft).filter((k) => {
    const r = roles.find((x) => x.key === k);
    return r && (r.permissions.length !== draft[k].length || draft[k].some((p) => !r.permissions.includes(p)));
  }), [draft, roles]);
  const changes = dirtyKeys.reduce((a, k) => {
    const r = roles.find((x) => x.key === k)!;
    return a + draft[k].filter((p) => !r.permissions.includes(p)).length + r.permissions.filter((p) => !draft[k].includes(p)).length;
  }, 0);
  const current = roles.find((r) => r.key === sel)!;

  function toggle(role: AdminRole, perm: string) {
    if (role.key === SUPER_ROLE) return;
    if (role.key !== sel) setSel(role.key);
    const now = permsOf(role);
    setDraft((d) => ({ ...d, [role.key]: now.includes(perm) ? now.filter((p) => p !== perm) : [...now, perm] }));
  }
  async function save() {
    setSaving(true);
    try {
      let latest = roles;
      for (const k of dirtyKeys) {
        const r = roles.find((x) => x.key === k)!;
        latest = await api<AdminRole[]>(`/auth/admin/roles/${k}`, { method: "PUT", body: { name: r.name, description: r.description, color: r.color, permissions: draft[k] } });
      }
      setRoles(latest);
      setDraft({});
      toast.success(tr("Đã lưu phân quyền. Quyền mới có hiệu lực ngay với các quản trị viên đang đăng nhập."));
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function removeRole() {
    try {
      setRoles(await api<AdminRole[]>(`/auth/admin/roles/${current.key}`, { method: "DELETE" }));
      setSel(editable.find((r) => r.key !== current.key)?.key ?? SUPER_ROLE);
      toast.success(tr("Đã xóa vai trò"));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Người dùng & quyền")} title={tr("Phân quyền")}
        sub={tr("Mỗi quản trị viên chỉ làm đúng phần việc của vai trò mình. Menu và nút bấm tự ẩn theo quyền.")}
        right={<>
          <Button variant="outline" onClick={() => setCreating(true)}><Plus className="size-4" /> {tr("Tạo vai trò")}</Button>
          <Button variant="admin" onClick={save} loading={saving} disabled={!changes}><Check className="size-4" /> {tr("Lưu thay đổi")}</Button>
        </>}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="flex flex-col gap-2.5 p-4">
          <h2 className="mb-1 text-base font-bold text-ink-900">{tr("Vai trò quản trị")}</h2>
          {roles.map((r) => {
            const on = r.key === sel;
            const isSuper = r.key === SUPER_ROLE;
            return (
              <button key={r.key} type="button" onClick={() => !isSuper && setSel(r.key)} aria-pressed={on}
                className={cn("flex flex-col gap-1 rounded-2xl border bg-white px-4 py-3 text-left transition",
                  on ? "border-2 border-ink-900 px-[15px] py-[11px]" : "border-ink-100 hover:border-ink-300", isSuper && "cursor-default")}>
                <span className="flex w-full items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                  <span className="text-[15px] font-extrabold text-ink-900">{tr(r.name)}</span>
                  {isSuper && <Lock className="ml-auto size-[15px] text-ink-400" aria-label={tr("Vai trò hệ thống, không sửa được")} />}
                  {draft[r.key] && dirtyKeys.includes(r.key) && <span className="ml-auto size-2 rounded-full bg-amber-500" title={tr("Có thay đổi chưa lưu")} />}
                </span>
                <span className="text-[13px] text-ink-500">{tr(r.description)}</span>
                <span className="text-[12.5px] font-bold text-ink-500">{tr("{0} thành viên", r.members)} · {tr("{0} quyền", permsOf(r).length)}</span>
              </button>
            );
          })}
          <div className="mt-1 space-y-2 border-t border-dashed border-ink-200 pt-3">
            <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-ink-500">{tr("Vai trò người dùng")}</p>
            <p className="flex items-center justify-between gap-2 text-sm"><Chip tone="green">{tr("Chủ sân")}</Chip><span className="text-ink-500">{tr("{0} người · quyền cố định", byRole.OWNER ?? 0)}</span></p>
            <p className="flex items-center justify-between gap-2 text-sm"><Chip>{tr("Khách hàng")}</Chip><span className="text-ink-500">{tr("{0} người · quyền cố định", byRole.CUSTOMER ?? 0)}</span></p>
          </div>
        </Card>

        <Card className="min-w-0 space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-ink-900">{tr("Ma trận quyền")}</h2>
              <p className="mt-1 text-[13px] text-ink-500">
                {tr("Đang sửa cột")} <b style={{ color: current.color }}>{tr(current.name)}</b> · {tr("bấm ô để bật/tắt quyền")}
                {!current.system && current.members === 0 && (
                  <button type="button" onClick={removeRole} className="ml-2 inline-flex items-center gap-1 font-bold text-red-700 hover:underline"><Trash2 className="size-3.5" /> {tr("Xóa vai trò")}</button>
                )}
              </p>
            </div>
            {changes > 0 && (
              <span className="inline-flex items-center gap-2 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-800">
                <AlertTriangle className="size-4" /> {tr("{0} thay đổi chưa lưu", changes)}
              </span>
            )}
          </div>

          {PERMISSION_GROUPS.map((g) => (
            <div key={g.label}>
              <h3 className="mb-2 text-sm font-extrabold text-ink-900">{tr(g.label)}</h3>
              <div className="overflow-x-auto rounded-xl border border-ink-100">
                <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-500">
                      <th scope="col" className="w-[40%] border-b border-ink-100 bg-ink-50/70 px-3.5 py-2.5 text-left">{tr("Quyền")}</th>
                      {roles.map((r) => (
                        <th key={r.key} scope="col" className="border-b border-ink-100 px-2 py-2.5 text-center"
                          style={{ background: r.key === sel ? tint(r.color, 0.09) : "rgb(248 249 252 / 0.7)", color: r.key === sel ? r.color : undefined }}>
                          {tr(r.name)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((p, i) => (
                      <tr key={p.key}>
                        <th scope="row" className={cn("px-3.5 py-2.5 text-left font-semibold text-ink-900", i < g.items.length - 1 && "border-b border-ink-100")}>
                          {tr(p.label)}
                          {p.soon && <span className="ml-2 whitespace-nowrap rounded bg-ink-100 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-ink-500">{tr("Sắp có")}</span>}
                        </th>
                        {roles.map((r) => {
                          const on = permsOf(r).includes(p.key);
                          const isSuper = r.key === SUPER_ROLE;
                          return (
                            <td key={r.key} className={cn("px-2 py-2 text-center", i < g.items.length - 1 && "border-b border-ink-100")}
                              style={{ background: r.key === sel ? tint(r.color, 0.06) : undefined }}>
                              <button type="button" role="checkbox" aria-checked={on} disabled={isSuper} onClick={() => toggle(r, p.key)}
                                aria-label={`${tr(r.name)}: ${tr(p.label)}`}
                                className={cn("inline-grid size-7 place-items-center rounded-lg border-[1.5px] transition disabled:cursor-not-allowed",
                                  on ? "border-transparent text-white" : "bg-white hover:border-ink-400")}
                                style={on ? { background: r.key === sel ? r.color : "#0b1426" } : { borderColor: r.key === sel ? tint(r.color, 0.55) : "#c9d1e3" }}>
                                {on && <Check className="size-4" strokeWidth={3} />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          <p className="text-xs text-ink-500">{tr("Quyền có nhãn “Sắp có” thuộc tính năng của giai đoạn sau: bật trước thì khi tính năng ra mắt, vai trò có quyền ngay.")}</p>
        </Card>
      </div>

      <AdminMembers admins={admins} roles={roles} me={me} onInvite={() => setInviting(true)} />

      <Modal open={creating} onClose={() => setCreating(false)} label={tr("Tạo vai trò quản trị")} className="max-w-[520px]">
        <CreateRole copyFrom={current} onDone={(next, key) => { setRoles(next); setSel(key); setCreating(false); }} />
      </Modal>
      <Modal open={inviting} onClose={() => setInviting(false)} label={tr("Mời quản trị viên")} className="max-w-[520px]">
        <InviteAdmin roles={roles} onDone={() => { setInviting(false); router.refresh(); }} />
      </Modal>
    </div>
  );
}

function AdminMembers({ admins, roles, me, onInvite }: { admins: AdminUser[]; roles: AdminRole[]; me: string; onInvite: () => void }) {
  const tr = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  async function change(id: string, adminRole: string | null) {
    setBusy(id);
    try {
      await api(`/auth/admin/admins/${id}`, { method: "PATCH", body: { adminRole } });
      toast.success(adminRole ? tr("Đã đổi vai trò quản trị") : tr("Đã thu hồi quyền quản trị"));
      setAsking(null);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  const when = (iso: string | null) => (iso ? vnDate(iso, { time: true }) : tr("Chưa đăng nhập"));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-5">
        <div>
          <h2 className="text-[17px] font-bold text-ink-900">{tr("Thành viên quản trị")}</h2>
          <p className="mt-1 text-[13px] text-ink-500">{tr("{0} người · đổi vai trò ở cột Vai trò, quyền mới có hiệu lực ngay", admins.length)}</p>
        </div>
        <Button variant="dark" onClick={onInvite}><Mail className="size-4" /> {tr("Mời quản trị viên")}</Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="bg-ink-50/70 text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-500">
              <th scope="col" className="px-5 py-3">{tr("Thành viên")}</th>
              <th scope="col" className="py-3 pr-3">{tr("Vai trò")}</th>
              <th scope="col" className="py-3 pr-3">{tr("Đăng nhập gần nhất")}</th>
              <th scope="col" className="py-3 pr-3">{tr("Trạng thái")}</th>
              <th scope="col" className="py-3 pr-5 text-right"><span className="sr-only">{tr("Thao tác")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Initials name={a.fullName} src={a.avatarUrl} size={32} />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink-900">{a.fullName}{a.id === me && <span className="ml-1.5 text-xs font-semibold text-admin">({tr("bạn")})</span>}</p>
                      <p className="truncate text-[12.5px] text-ink-500">{a.email}</p>
                    </div>
                  </div>
                </td>
                <td className="w-[230px] py-3 pr-3">
                  {a.id === me ? <Chip tone="violet">{tr(roles.find((r) => r.key === a.adminRole)?.name ?? "")}</Chip> : (
                    <Select className={cn(SELECT, "h-10")} value={a.adminRole ?? SUPER_ROLE} onChange={(e) => change(a.id, e.target.value)} disabled={busy === a.id} aria-label={tr("Vai trò của {0}", a.fullName)}>
                      {roles.map((r) => <option key={r.key} value={r.key}>{tr(r.name)}</option>)}
                    </Select>
                  )}
                </td>
                <td className="py-3 pr-3 text-ink-600">{when(a.lastLoginAt)}</td>
                <td className="py-3 pr-3">{lockChip(a, tr)}</td>
                <td className="py-3 pr-5 text-right">
                  {a.id !== me && (asking === a.id ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="text-[13px] text-ink-600">{tr("Chuyển về tài khoản khách?")}</span>
                      <Button size="sm" variant="outline" onClick={() => setAsking(null)}>{tr("Không")}</Button>
                      <Button size="sm" variant="dangerSoft" loading={busy === a.id} onClick={() => change(a.id, null)}>{tr("Thu hồi")}</Button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setAsking(a.id)} className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-red-700 hover:underline">
                      <UserMinus className="size-4" /> {tr("Thu hồi quyền")}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function CreateRole({ copyFrom, onDone }: { copyFrom: AdminRole; onDone: (roles: AdminRole[], key: string) => void }) {
  const tr = useT();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(SWATCHES[4]);
  const [copy, setCopy] = useState(true);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error(tr("Nhập tên vai trò"));
    setBusy(true);
    try {
      const roles = await api<AdminRole[]>("/auth/admin/roles", { method: "POST", body: { name, description, color, permissions: copy ? copyFrom.permissions : [] } });
      const created = roles.find((r) => r.name === name.trim());
      toast.success(tr("Đã tạo vai trò {0}", name.trim()));
      onDone(roles, created?.key ?? roles[roles.length - 1].key);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-[13px] font-bold text-ink-900">{tr("Tên vai trò")}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={tr("VD: Chăm sóc chủ sân")}
          className="mt-1.5 h-11 w-full rounded-xl border border-ink-200 px-3 text-sm font-normal outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
      </label>
      <label className="block text-[13px] font-bold text-ink-900">{tr("Mô tả ngắn")}
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} placeholder={tr("Vai trò này làm những việc gì")}
          className="mt-1.5 h-11 w-full rounded-xl border border-ink-200 px-3 text-sm font-normal outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
      </label>
      <div>
        <p className="text-[13px] font-bold text-ink-900">{tr("Màu nhận diện")}</p>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label={tr("Màu nhận diện")}>
          {SWATCHES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)}
              className={cn("size-8 rounded-full ring-offset-2 transition", color === c && "ring-2 ring-ink-900")} style={{ background: c }} />
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2.5 text-sm text-ink-700">
        <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} className="size-4 accent-admin" />
        {tr("Bắt đầu với các quyền của vai trò {0}", tr(copyFrom.name))}
      </label>
      <div className="flex justify-end"><Button type="submit" variant="admin" loading={busy}><Plus className="size-4" /> {tr("Tạo vai trò")}</Button></div>
    </form>
  );
}

function InviteAdmin({ roles, onDone }: { roles: AdminRole[]; onDone: () => void }) {
  const tr = useT();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState(roles.find((r) => r.key !== SUPER_ROLE)?.key ?? SUPER_ROLE);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/auth/admin/admins", { method: "POST", body: { email: email.trim(), adminRole: role } });
      toast.success(tr("Đã cấp quyền quản trị và gửi thông báo cho người được mời"));
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-600">{tr("Người được mời cần có sẵn tài khoản PhuiLeague (khách hàng). Họ nhận thông báo và vào được Trang quản trị ngay.")}</p>
      <label className="block text-[13px] font-bold text-ink-900">{tr("Email tài khoản")}
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@email.com"
          className="mt-1.5 h-11 w-full rounded-xl border border-ink-200 px-3 text-sm font-normal outline-none focus:border-admin focus:ring-2 focus:ring-admin/15" />
      </label>
      <div>
        <label className="text-[13px] font-bold text-ink-900" htmlFor="invite-role">{tr("Vai trò quản trị")}</label>
        <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value)} className={cn(SELECT, "mt-1.5")}>
          {roles.map((r) => <option key={r.key} value={r.key}>{tr(r.name)}</option>)}
        </Select>
        <p className="mt-1.5 text-xs text-ink-500">{tr(roles.find((r) => r.key === role)?.description ?? "")}</p>
      </div>
      <div className="flex justify-end"><Button type="submit" variant="admin" loading={busy}><Mail className="size-4" /> {tr("Cấp quyền")}</Button></div>
    </form>
  );
}
