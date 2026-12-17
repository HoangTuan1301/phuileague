import { type Booking, formatDateVN, formatVND, slotRange } from "@sanbong/shared";
import { CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export default async function ResultPage({ searchParams }: { searchParams: Promise<{ status?: string; bookingId?: string }> }) {
  const tr = await getT();
  const { status, bookingId } = await searchParams;
  const session = await getSession();
  const ok = status === "success";
  const booking = session
    ? (await fetchService<Booking[]>("booking", "/bookings/me", { token: session.token }).catch(() => [])).find((b) => b.id === bookingId)
    : undefined;

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="animate-fade-up">
        {ok ? <CheckCircle2 className="mx-auto size-20 text-brand-600" /> : <XCircle className="mx-auto size-20 text-red-500" />}
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">{ok ? tr("Đặt sân thành công!") : tr("Thanh toán không thành công")}</h1>
        <p className="mt-2 text-ink-600">
          {ok ? tr("Email xác nhận đã được gửi tới bạn. Hẹn gặp bạn trên sân ⚽") : tr("Đơn đặt vẫn được giữ chỗ trong thời gian ngắn, bạn có thể thanh toán lại trong mục Lịch đặt.")}
        </p>
      </div>
      {booking && (
        <Card className="mt-8 p-6 text-left">
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-500">{tr("Mã đặt sân")}</span>
            <span className="rounded-lg bg-volt px-2.5 py-1 font-mono text-sm font-bold text-brand-950">{booking.code}</span>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {[
              [tr("Cụm sân"), booking.venueName],
              [tr("Sân"), booking.pitchName],
              [tr("Ngày"), formatDateVN(booking.date)],
              [tr("Giờ"), slotRange(booking.slots)],
              [tr("Tổng tiền"), formatVND(booking.totalAmount)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt className="text-ink-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Card>
      )}
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/tai-khoan?tab=lich-dat" className={buttonVariants()}>{tr("Lịch đặt của tôi")}</Link>
        <Link href="/san" className={buttonVariants({ variant: "outline" })}>{tr("Đặt thêm sân")}</Link>
      </div>
    </div>
  );
}
