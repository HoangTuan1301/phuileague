"use client";

/**
 * Cổng thanh toán DEMO — giả lập trang ngân hàng khi chưa cấu hình VNPay.
 * Bấm "Thanh toán" => Payment Service ghi nhận => gọi Booking Service xác nhận đơn.
 */
import { formatVND } from "@sanbong/shared";
import { CreditCard, Landmark, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

type Payment = { id: string; bookingId: string; amount: number; status: string };

function DemoGateway() {
  const tr = useT();
  const router = useRouter();
  const paymentId = useSearchParams().get("paymentId");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [busy, setBusy] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    if (paymentId) api<Payment>(`/payment/payments/${paymentId}`).then(setPayment).catch((e) => toast.error(e.message));
  }, [paymentId]);

  async function complete(success: boolean) {
    setBusy(success ? "ok" : "fail");
    try {
      const p = await api<Payment>(`/payment/payments/${paymentId}/demo-complete`, { method: "POST", body: { success } });
      router.replace(`/thanh-toan/ket-qua?status=${p.status === "SUCCESS" ? "success" : "failed"}&bookingId=${p.bookingId}`);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-sky-700 to-indigo-800 p-6 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold opacity-90"><Landmark className="size-4" /> {tr("Cổng thanh toán DEMO")}</div>
          <p className="mt-4 text-sm opacity-80">{tr("Số tiền thanh toán")}</p>
          {payment ? <p className="text-3xl font-extrabold">{formatVND(payment.amount)}</p> : <Skeleton className="mt-1 h-9 w-40 bg-white/20" />}
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-center gap-3 rounded-xl border border-ink-200 p-3">
            <CreditCard className="size-5 text-indigo-700" />
            <div className="text-sm">
              <p className="font-semibold">{tr("Thẻ test NCB 9704 1985 2619 1432 198")}</p>
              <p className="text-ink-500">NGUYEN VAN A · 07/15</p>
            </div>
          </div>
          {payment && payment.status !== "PENDING" ? (
            <p className="rounded-lg bg-ink-100 p-3 text-center text-sm">{tr("Giao dịch đã được xử lý (")}{payment.status}).</p>
          ) : (
            <div className="grid gap-2">
              <Button size="lg" loading={busy === "ok"} disabled={!payment || !!busy} onClick={() => complete(true)}>{tr("Thanh toán")}</Button>
              <Button variant="outline" loading={busy === "fail"} disabled={!payment || !!busy} onClick={() => complete(false)}>{tr("Hủy giao dịch")}</Button>
            </div>
          )}
          <p className="flex items-center justify-center gap-1.5 text-xs text-ink-500">
            <ShieldCheck className="size-3.5" /> {tr("Môi trường giả lập — không trừ tiền thật")}
          </p>
        </div>
      </Card>
    </div>
  );
}

export default function Page() {
  return <Suspense><DemoGateway /></Suspense>;
}
