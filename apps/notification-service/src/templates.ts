import { formatDateVN, formatVND } from "@sanbong/shared";

export interface BookingConfirmedData {
  name: string; code: string; fieldName: string; date: string; time: string; totalAmount: number;
}


export function bookingConfirmed(d: BookingConfirmedData) {
  const subject = `✅ Xác nhận đặt sân ${d.code} – ${d.fieldName}`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
    <div style="background:#065f46;color:#fff;padding:20px 24px">
      <h2 style="margin:0">Đặt sân thành công!</h2>
      <p style="margin:4px 0 0;opacity:.85">Mã đặt sân: <b>${d.code}</b></p>
    </div>
    <div style="padding:20px 24px;color:#111827">
      <p>Chào ${d.name},</p>
      <p>Lượt đặt của bạn đã được xác nhận:</p>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:6px 0;color:#6b7280">Sân</td><td><b>${d.fieldName}</b></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Ngày</td><td><b>${formatDateVN(d.date)}</b></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Giờ</td><td><b>${d.time}</b></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Tổng tiền</td><td><b>${formatVND(d.totalAmount)}</b></td></tr>
      </table>
      <p style="color:#6b7280;font-size:13px">Vui lòng có mặt trước giờ đá 10 phút. Hẹn gặp bạn trên sân! ⚽</p>
    </div>
  </div>`;
  return { subject, html };
}
