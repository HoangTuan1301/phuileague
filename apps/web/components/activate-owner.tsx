"use client";

import { PartyPopper } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { useT } from "@/lib/i18n/client";

/** Cụm sân đã được duyệt nhưng JWT trong cookie vẫn ghi vai trò cũ => xin Auth Service cấp lại token. */
export function ActivateOwner() {
  const tr = useT();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  async function activate() {
    setLoading(true);
    const res = await fetch("/api/session", { method: "PUT" });
    if (!res.ok) { toast.error(tr("Không kích hoạt được, vui lòng đăng nhập lại")); setLoading(false); return; }
    toast.success(tr("Đã kích hoạt quyền chủ sân!"));
    router.push("/quan-ly");
    router.refresh();
  }
  return (
    <div className="mb-8 flex flex-col items-start gap-4 rounded-2xl bg-volt p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <PartyPopper className="size-8 text-ink-950" />
        <div>
          <p className="font-bold text-ink-950">{tr("Cụm sân của bạn đã được duyệt!")}</p>
          <p className="text-sm text-ink-800">{tr("Kích hoạt quyền chủ sân để quản lý sân, bảng giá và xem doanh thu.")}</p>
        </div>
      </div>
      <Button variant="dark" loading={loading} onClick={activate}>{tr("Kích hoạt ngay")}</Button>
    </div>
  );
}
