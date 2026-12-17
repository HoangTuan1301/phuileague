/**
 * Tích hợp cổng VNPay (bản sandbox). Đăng ký tài khoản test tại
 * https://sandbox.vnpayment.vn/devreg/ để nhận VNPAY_TMN_CODE và VNPAY_HASH_SECRET.
 */
import { createHmac } from "node:crypto";

const VNPAY_URL = process.env.VNPAY_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";

export const vnpayEnabled = () => Boolean(process.env.VNPAY_TMN_CODE && process.env.VNPAY_HASH_SECRET);

/** yyyyMMddHHmmss theo giờ Việt Nam */
function vnTime(d: Date) {
  return new Date(d.getTime() + 7 * 3600_000).toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

function signedQuery(params: Record<string, string>) {
  const query = Object.keys(params)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k]).replace(/%20/g, "+")}`)
    .join("&");
  const hash = createHmac("sha512", process.env.VNPAY_HASH_SECRET!).update(query, "utf8").digest("hex");
  return { query, hash };
}

export function buildPaymentUrl(opts: { txnRef: string; amount: number; orderInfo: string; returnUrl: string; ip: string }) {
  const now = new Date();
  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: process.env.VNPAY_TMN_CODE!,
    vnp_Amount: String(opts.amount * 100),
    vnp_CurrCode: "VND",
    vnp_TxnRef: opts.txnRef,
    vnp_OrderInfo: opts.orderInfo,
    vnp_OrderType: "other",
    vnp_Locale: "vn",
    vnp_ReturnUrl: opts.returnUrl,
    vnp_IpAddr: opts.ip,
    vnp_CreateDate: vnTime(now),
    vnp_ExpireDate: vnTime(new Date(now.getTime() + 15 * 60_000)),
  };
  const { query, hash } = signedQuery(params);
  return `${VNPAY_URL}?${query}&vnp_SecureHash=${hash}`;
}

/** Kiểm tra chữ ký dữ liệu VNPay trả về. */
export function verifyReturn(input: Record<string, string>) {
  const { vnp_SecureHash, vnp_SecureHashType: _t, ...rest } = input;
  const params = Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith("vnp_")));
  return signedQuery(params).hash === vnp_SecureHash?.toLowerCase();
}
