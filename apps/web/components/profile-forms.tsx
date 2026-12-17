"use client";

import {
  ChangePasswordInput, FEET, FOOT_LABEL, LEVEL_LABEL, LEVELS, PLAY_FREQUENCIES, PLAY_FREQUENCY_LABEL, POSITION_LABEL, POSITIONS, PROVINCES, UpdateProfileInput, type User,
} from "@sanbong/shared";
import { Camera, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, uploadImage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { useT } from "@/lib/i18n/client";
import { Select } from "@/components/ui/select";
import { DateInput } from "@/components/ui/date-input";

const sel = "h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15";
const label = "text-sm font-medium text-ink-700";

/** Lưu hồ sơ ở Auth Service, rồi xin JWT mới để tên/ảnh trên thanh menu cập nhật ngay. */
function useSaveProfile() {
  const router = useRouter();
  return async (patch: Record<string, unknown>) => {
    const parsed = UpdateProfileInput.safeParse(patch);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return false;
    }
    try {
      await api("/auth/me", { method: "PATCH", body: parsed.data });
      await fetch("/api/session", { method: "PUT" });
      router.refresh();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };
}

export function ProfileForm({ user }: { user: User }) {
  const tr = useT();
  const save = useSaveProfile();
  const [avatar, setAvatar] = useState(user.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function pickAvatar(f?: File) {
    if (!f) return;
    setUploading(true);
    try {
      const url = await uploadImage(f, "avatars");
      if (await save({ avatarUrl: url })) { setAvatar(url); toast.success(tr("Đã cập nhật ảnh đại diện")); }
    } catch (e) { toast.error((e as Error).message); }
    setUploading(false);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setLoading(true);
    if (await save({ fullName: f.fullName, phone: f.phone, birthday: f.birthday || null, province: f.province || null, bio: f.bio || null })) {
      toast.success(tr("Đã lưu thông tin cá nhân"));
    }
    setLoading(false);
  }

  return (
    <Card className="p-6">
      <div className="flex items-center gap-5">
        <button type="button" onClick={() => file.current?.click()} className="group relative" aria-label={tr("Đổi ảnh đại diện")}>
          <Avatar name={user.fullName} src={avatar} className="size-20 text-xl" />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition group-hover:opacity-100">
            <Camera className={cn("size-6", uploading && "animate-pulse")} />
          </span>
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pickAvatar(e.target.files?.[0])} />
        <div>
          <p className="text-lg font-bold">{user.fullName}</p>
          <p className="text-sm text-ink-500">{user.email}</p>
          <button type="button" onClick={() => file.current?.click()} className="mt-1 text-sm font-semibold text-brand-700 hover:underline">
            {uploading ? tr("Đang tải ảnh…") : tr("Đổi ảnh đại diện")}
          </button>
        </div>
      </div>

      <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <Input name="fullName" label={tr("Họ và tên")} defaultValue={user.fullName} />
        <Input name="phone" label={tr("Số điện thoại")} defaultValue={user.phone} inputMode="tel" />
        <DateInput name="birthday" label={tr("Ngày sinh")} defaultValue={user.birthday ?? ""} min="1950-01-01" max={new Date().toISOString().slice(0, 10)} clearable />
        <div className="space-y-1.5">
          <label className={label}>{tr("Khu vực hay đá")}</label>
          <Select name="province" defaultValue={user.province ?? ""} className={sel}>
            <option value="">{tr("— Chọn tỉnh/thành —")}</option>
            {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label className={label} htmlFor="bio">{tr("Giới thiệu bản thân")}</label>
          <textarea id="bio" name="bio" rows={3} maxLength={300} defaultValue={user.bio ?? ""} placeholder={tr("VD: Đá phủi tối thứ 3, thứ 5 ở Cầu Giấy, thích đá sân 7…")}
            className="w-full rounded-xl border border-ink-200 p-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15" />
        </div>
        <p className="text-sm text-ink-500 sm:col-span-2">{tr("Email đăng nhập:")} <b>{user.email}</b> {tr("(không đổi được)")}</p>
        <div className="sm:col-span-2"><Button type="submit" loading={loading}><Save className="size-4" /> {tr("Lưu thông tin")}</Button></div>
      </form>
    </Card>
  );
}

function Chips<T extends string>({ options, labels, value, onChange }: { options: readonly T[]; labels: Record<T, string>; value: T | null; onChange: (v: T) => void }) {
  const tr = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" onClick={() => onChange(o)}
          className={cn("rounded-full border px-3.5 py-2 text-sm font-semibold transition",
            value === o ? "border-ink-900 bg-ink-900 text-volt" : "border-ink-200 bg-white text-ink-700 hover:border-ink-400")}>
          {tr(labels[o])}
        </button>
      ))}
    </div>
  );
}

export function PlayerForm({ user }: { user: User }) {
  const tr = useT();
  const save = useSaveProfile();
  const [v, setV] = useState({ position: user.position, foot: user.foot, level: user.level, playFrequency: user.playFrequency, lookingForTeam: user.lookingForTeam });
  const [loading, setLoading] = useState(false);

  return (
    <Card className="space-y-6 p-6">
      <div>
        <h2 className="text-lg font-bold">{tr("Hồ sơ cầu thủ")}</h2>
        <p className="text-sm text-ink-500">{tr("Đội trưởng sẽ xem hồ sơ này khi bạn ứng tuyển vào đội hoặc tìm trong mục Cầu thủ tìm đội.")}</p>
      </div>
      <div className="space-y-2"><p className={label}>{tr("Vị trí sở trường")}</p><Chips options={POSITIONS} labels={POSITION_LABEL} value={v.position} onChange={(position) => setV({ ...v, position })} /></div>
      <div className="space-y-2"><p className={label}>{tr("Chân thuận")}</p><Chips options={FEET} labels={FOOT_LABEL} value={v.foot} onChange={(foot) => setV({ ...v, foot })} /></div>
      <div className="space-y-2"><p className={label}>{tr("Trình độ")}</p><Chips options={LEVELS} labels={LEVEL_LABEL} value={v.level} onChange={(level) => setV({ ...v, level })} /></div>
      <div className="space-y-2"><p className={label}>{tr("Tần suất chơi")}</p><Chips options={PLAY_FREQUENCIES} labels={PLAY_FREQUENCY_LABEL} value={v.playFrequency} onChange={(playFrequency) => setV({ ...v, playFrequency })} /></div>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-ink-50 p-4">
        <span>
          <span className="block font-semibold">{tr("Đang tìm đội")}</span>
          <span className="text-sm text-ink-500">{tr("Bật để các đội đang thiếu người tìm thấy và mời bạn.")}</span>
        </span>
        <button type="button" role="switch" aria-checked={v.lookingForTeam} onClick={() => setV({ ...v, lookingForTeam: !v.lookingForTeam })}
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition", v.lookingForTeam ? "bg-brand-500" : "bg-ink-300")}>
          <span className={cn("absolute top-0.5 size-6 rounded-full bg-white shadow transition", v.lookingForTeam ? "left-[22px]" : "left-0.5")} />
        </button>
      </label>
      <Button loading={loading} onClick={async () => { setLoading(true); if (await save(v)) toast.success(tr("Đã lưu hồ sơ cầu thủ")); setLoading(false); }}>
        <Save className="size-4" /> {tr("Lưu hồ sơ cầu thủ")}
      </Button>
    </Card>
  );
}

export function PasswordForm() {
  const tr = useT();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const errs: Record<string, string> = {};
    const parsed = ChangePasswordInput.safeParse(f);
    if (!parsed.success) for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
    if (f.newPassword !== f.confirm) errs.confirm = tr("Mật khẩu nhập lại không khớp");
    setErrors(errs);
    if (Object.keys(errs).length || !parsed.success) return;
    setLoading(true);
    try {
      await api("/auth/me/password", { method: "POST", body: parsed.data });
      toast.success(tr("Đã đổi mật khẩu"));
      form.reset();
    } catch (e) { toast.error((e as Error).message); }
    setLoading(false);
  }
  return (
    <Card className="max-w-lg p-6">
      <h2 className="text-lg font-bold">{tr("Đổi mật khẩu")}</h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Input name="currentPassword" type="password" label={tr("Mật khẩu hiện tại")} autoComplete="current-password" error={errors.currentPassword} />
        <Input name="newPassword" type="password" label={tr("Mật khẩu mới")} autoComplete="new-password" error={errors.newPassword} />
        <Input name="confirm" type="password" label={tr("Nhập lại mật khẩu mới")} autoComplete="new-password" error={errors.confirm} />
        <Button type="submit" loading={loading}>{tr("Đổi mật khẩu")}</Button>
      </form>
    </Card>
  );
}
