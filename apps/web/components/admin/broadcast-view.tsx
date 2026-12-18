"use client";

import { type Broadcast, BROADCAST_AUDIENCE_LABEL, BROADCAST_AUDIENCES, type BroadcastAudience, PROVINCES, provinceByCode } from "@sanbong/shared";
import { Bell, Loader2, Send, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Chip, PageHead, SELECT, vnDate } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Soạn và gửi thông báo vào chuông của nhiều người cùng lúc + lịch sử đã gửi. */
export function BroadcastView({ history }: { history: Broadcast[] }) {
  const tr = useT();
  const router = useRouter();
  const [audience, setAudience] = useState<BroadcastAudience>("ALL");
  const [province, setProvince] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Đếm trước số người sẽ nhận mỗi khi đổi đối tượng
  useEffect(() => {
    setCount(null);
    setConfirming(false);
    setErrors((x) => ({ ...x, audience: "" }));
    const qs = new URLSearchParams({ audience });
    if (province) qs.set("province", province);
    let live = true;
    api<{ count: number }>(`/notification/admin/broadcasts/preview?${qs}`).then((r) => live && setCount(r.count)).catch(() => live && setCount(-1));
    return () => { live = false; };
  }, [audience, province]);

  /** Kiểm tra form, báo lỗi ngay dưới từng ô (thay vì khóa nút mà không nói lý do). */
  function check() {
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = tr("Tiêu đề cần ít nhất 5 ký tự");
    if (body.trim().length < 10) e.body = tr("Nội dung cần ít nhất 10 ký tự");
    if (link.trim() && !/^(\/|https?:\/\/)/.test(link.trim())) e.link = tr("Link phải bắt đầu bằng / (trang trong web) hoặc https://");
    if (count === 0) e.audience = tr("Không có ai thuộc đối tượng này. Hãy chọn đối tượng hoặc tỉnh khác.");
    setErrors(e);
    return !Object.keys(e).length;
  }
  async function send() {
    if (!confirming) {
      if (check()) setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      const b = await api<Broadcast>("/notification/admin/broadcasts", {
        method: "POST", body: { audience, province: province || null, title, body, link: link.trim() || null },
      });
      toast.success(tr("Đã gửi tới {0} người", b.recipients));
      setTitle(""); setBody(""); setLink(""); setConfirming(false); setErrors({});
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const who = `${tr(BROADCAST_AUDIENCE_LABEL[audience])}${province ? ` · ${provinceByCode(province)?.name}` : ""}`;
  const input = "h-11 w-full rounded-xl border border-ink-200 px-3.5 text-sm text-ink-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/15";

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={tr("Hệ thống")} title={tr("Thông báo hàng loạt")}
        sub={tr("Gửi thông báo vào chuông của nhiều người cùng lúc, theo vai trò hoặc tỉnh/thành. Tài khoản đang bị khóa sẽ không nhận.")}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px] [&>*]:min-w-0">
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="text-[17px] font-bold text-ink-900">{tr("Soạn thông báo")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[13px] font-bold text-ink-900">{tr("Gửi tới")}
              <Select className={cn(SELECT, "mt-1.5")} value={audience} onChange={(e) => setAudience(e.target.value as BroadcastAudience)}>
                {BROADCAST_AUDIENCES.map((a) => <option key={a} value={a}>{tr(BROADCAST_AUDIENCE_LABEL[a])}</option>)}
              </Select>
            </label>
            <label className="text-[13px] font-bold text-ink-900">{tr("Tỉnh/thành")}
              <Select className={cn(SELECT, "mt-1.5")} value={province} onChange={(e) => setProvince(e.target.value)}>
                <option value="">{tr("Toàn miền Bắc")}</option>
                {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </Select>
            </label>
          </div>
          <label className="block text-[13px] font-bold text-ink-900">{tr("Tiêu đề")}
            <input value={title} onChange={(e) => { setTitle(e.target.value); setErrors((x) => ({ ...x, title: "" })); setConfirming(false); }} maxLength={120}
              placeholder={tr("VD: Bảo trì hệ thống 23h00 tối nay")} aria-invalid={!!errors.title} className={cn(input, "mt-1.5 font-normal", errors.title && "border-red-400")} />
            {errors.title && <span className="mt-1 block text-xs font-medium text-red-600">{errors.title}</span>}
          </label>
          <label className="block text-[13px] font-bold text-ink-900">{tr("Nội dung")}
            <textarea value={body} onChange={(e) => { setBody(e.target.value); setErrors((x) => ({ ...x, body: "" })); setConfirming(false); }} maxLength={500} rows={4}
              placeholder={tr("Viết ngắn gọn, rõ việc người nhận cần biết hoặc cần làm")} aria-invalid={!!errors.body}
              className={cn("mt-1.5 w-full resize-none rounded-xl border border-ink-200 px-3.5 py-2.5 text-sm font-normal text-ink-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/15", errors.body && "border-red-400")} />
            <span className="flex justify-between gap-3 text-xs font-normal">
              <span className="font-medium text-red-600">{errors.body}</span>
              <span className="text-ink-400">{body.length}/500</span>
            </span>
          </label>
          <label className="block text-[13px] font-bold text-ink-900">{tr("Link khi bấm vào")} <span className="font-normal text-ink-500">({tr("không bắt buộc")})</span>
            <input value={link} onChange={(e) => { setLink(e.target.value); setErrors((x) => ({ ...x, link: "" })); setConfirming(false); }} maxLength={200}
              placeholder="/giai-dau" aria-invalid={!!errors.link} className={cn(input, "mt-1.5 font-normal", errors.link && "border-red-400")} />
            {errors.link && <span className="mt-1 block text-xs font-medium text-red-600">{errors.link}</span>}
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-admin-50 px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-admin-700">
              <Users className="size-4" /> {who}:{" "}
              {count === null ? <Loader2 className="size-4 animate-spin" /> : count < 0 ? tr("chưa đếm được") : <b>{tr("{0} người nhận", count)}</b>}
            </span>
            {confirming ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-ink-800">{tr("Gửi cho {0} người? Không thu hồi được.", Math.max(0, count ?? 0))}</span>
                <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>{tr("Hủy")}</Button>
                <Button size="sm" variant="admin" loading={busy} onClick={send}><Send className="size-4" /> {tr("Gửi ngay")}</Button>
              </span>
            ) : (
              <Button variant="admin" disabled={count === null} onClick={send}><Send className="size-4" /> {tr("Gửi thông báo")}</Button>
            )}
          </div>
          {errors.audience && <p className="text-sm font-medium text-red-600">{errors.audience}</p>}
        </Card>

        <Card className="p-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-ink-500">{tr("Xem trước trong chuông")}</p>
          <div className="mt-3 flex gap-3 rounded-xl border border-ink-100 bg-white p-3.5 shadow-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-admin-50 text-admin"><Bell className="size-4" /></span>
            <div className="min-w-0">
              <p className="font-bold text-ink-900">{title || tr("Tiêu đề thông báo")}</p>
              <p className="mt-0.5 whitespace-pre-line text-sm text-ink-600">{body || tr("Nội dung sẽ hiện ở đây…")}</p>
              <p className="mt-1 text-xs text-ink-400">{tr("Vừa xong")}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 p-5">
          <h2 className="text-[17px] font-bold text-ink-900">{tr("Đã gửi gần đây")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-ink-50/70 text-left text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-500">
                <th scope="col" className="w-[14%] px-5 py-3">{tr("Thời gian")}</th>
                <th scope="col" className="py-3 pr-3">{tr("Thông báo")}</th>
                <th scope="col" className="w-[22%] py-3 pr-3">{tr("Gửi tới")}</th>
                <th scope="col" className="w-[16%] py-3 pr-5">{tr("Người gửi")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {history.map((b) => (
                <tr key={b.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-ink-500">{vnDate(b.createdAt, { time: true })}</td>
                  <td className="py-3 pr-3"><p className="font-bold text-ink-900">{b.title}</p><p className="line-clamp-2 text-[13px] text-ink-500">{b.body}</p></td>
                  <td className="py-3 pr-3">
                    <Chip tone="violet">{tr(BROADCAST_AUDIENCE_LABEL[b.audience])}{b.province ? ` · ${provinceByCode(b.province)?.name}` : ""}</Chip>
                    <p className="mt-1 text-xs text-ink-500">{tr("{0} người nhận", b.recipients)}</p>
                  </td>
                  <td className="py-3 pr-5 text-ink-700">{b.sentByName}</td>
                </tr>
              ))}
              {!history.length && <tr><td colSpan={4} className="py-12 text-center text-sm text-ink-500">{tr("Chưa gửi thông báo nào.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
