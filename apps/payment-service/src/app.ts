import { createRoute, z } from "@hono/zod-openapi";
import { type Booking, CreatePaymentInput } from "@sanbong/shared";
import {
  badRequest, bearer, callService, createServiceApp, errors, forbidden, json, notFound, requireAuth,
} from "@sanbong/shared/server";
import { eq } from "drizzle-orm";
import { db, payments } from "./db";
import { buildPaymentUrl, verifyReturn, vnpayEnabled } from "./vnpay";

const app = createServiceApp("payment", "Thanh toán đặt sân qua VNPay (sandbox) hoặc cổng DEMO.");

const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const selfUrl = () => (process.env.PAYMENT_SERVICE_URL || `http://localhost:${process.env.PORT ?? 4004}`).replace(/\/$/, "");

const Payment = z.object({
  id: z.string(), bookingId: z.string(), amount: z.number(), method: z.string(), status: z.string(),
  createdAt: z.string(), paidAt: z.string().nullable(),
});
const toPayment = (p: typeof payments.$inferSelect) => ({
  id: p.id, bookingId: p.bookingId, amount: p.amount, method: p.method, status: p.status,
  createdAt: p.createdAt.toISOString(), paidAt: p.paidAt?.toISOString() ?? null,
});

/** Đánh dấu kết quả thanh toán và báo cho Booking Service (dùng chung cho DEMO, VNPay return và IPN). */
async function settle(p: typeof payments.$inferSelect, success: boolean, providerTxnNo?: string) {
  if (p.status !== "PENDING") return p; // đã xử lý rồi (idempotent)
  const [u] = await db
    .update(payments)
    .set({ status: success ? "SUCCESS" : "FAILED", providerTxnNo: providerTxnNo ?? null, paidAt: success ? new Date() : null })
    .where(eq(payments.id, p.id))
    .returning();
  if (success) await callService("booking", `/internal/bookings/${p.bookingId}/confirm`, { method: "POST" });
  return u;
}

app.use("/payments", requireAuth());
app.use("/payments/*", requireAuth());

app.openapi(
  createRoute({
    method: "post", path: "/payments", tags: ["Thanh toán"], summary: "Tạo giao dịch thanh toán cho đơn đặt sân", security: bearer,
    request: { body: { content: { "application/json": { schema: CreatePaymentInput } } } },
    responses: {
      201: json(z.object({ paymentId: z.string(), payUrl: z.string(), method: z.string() })),
      400: errors[400], 401: errors[401], 403: errors[403],
    },
  }),
  async (c) => {
    const user = c.get("user");
    const { bookingId, method: wanted } = c.req.valid("json");
    // Hỏi Booking Service số tiền và trạng thái đơn — Payment không tự tin dữ liệu từ client
    const booking = await callService<Booking>("booking", `/internal/bookings/${bookingId}`);
    if (booking.userId !== user.id) throw forbidden("Đơn đặt không thuộc về bạn");
    if (booking.status !== "PENDING") throw badRequest("Đơn đặt không ở trạng thái chờ thanh toán", "INVALID_STATUS");

    const method = wanted === "VNPAY" && vnpayEnabled() ? "VNPAY" : "DEMO";
    const txnRef = `${booking.code}${Date.now().toString().slice(-6)}`;
    const [p] = await db.insert(payments).values({ bookingId, userId: user.id, amount: booking.totalAmount, method, txnRef }).returning();

    const payUrl =
      method === "VNPAY"
        ? buildPaymentUrl({
            txnRef, amount: booking.totalAmount, orderInfo: `Thanh toan dat san ${booking.code}`,
            returnUrl: `${selfUrl()}/vnpay/return`,
            ip: c.req.header("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1",
          })
        : `${appUrl()}/thanh-toan/demo?paymentId=${p.id}`;
    return c.json({ paymentId: p.id, payUrl, method }, 201);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/payments/{id}", tags: ["Thanh toán"], summary: "Trạng thái giao dịch", security: bearer,
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(Payment), 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const p = await db.query.payments.findFirst({ where: eq(payments.id, c.req.valid("param").id) });
    if (!p) throw notFound("Không tìm thấy giao dịch");
    if (p.userId !== c.get("user").id && c.get("user").role !== "ADMIN") throw forbidden();
    return c.json(toPayment(p), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/payments/{id}/demo-complete", tags: ["Thanh toán"], security: bearer,
    summary: "Hoàn tất giao dịch ở cổng DEMO (giả lập ngân hàng trả kết quả)",
    request: {
      params: z.object({ id: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ success: z.boolean() }) } } },
    },
    responses: { 200: json(Payment), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const p = await db.query.payments.findFirst({ where: eq(payments.id, c.req.valid("param").id) });
    if (!p) throw notFound("Không tìm thấy giao dịch");
    if (p.userId !== c.get("user").id) throw forbidden();
    if (p.method !== "DEMO") throw badRequest("Chỉ áp dụng cho giao dịch DEMO");
    return c.json(toPayment(await settle(p, c.req.valid("json").success, `DEMO-${Date.now()}`)), 200);
  },
);

/* ---------- VNPay callbacks ---------- */
async function handleVnpay(query: Record<string, string>) {
  if (!verifyReturn(query)) return { code: "97", payment: null };
  const p = await db.query.payments.findFirst({ where: eq(payments.txnRef, query.vnp_TxnRef) });
  if (!p) return { code: "01", payment: null };
  if (Number(query.vnp_Amount) !== p.amount * 100) return { code: "04", payment: p };
  const success = query.vnp_ResponseCode === "00" && query.vnp_TransactionStatus === "00";
  return { code: "00", payment: await settle(p, success, query.vnp_TransactionNo) };
}

app.get("/vnpay/return", async (c) => {
  const { payment } = await handleVnpay(c.req.query()).catch(() => ({ payment: null }));
  const status = payment?.status === "SUCCESS" ? "success" : "failed";
  return c.redirect(`${appUrl()}/thanh-toan/ket-qua?status=${status}&bookingId=${payment?.bookingId ?? ""}`);
});

app.get("/vnpay/ipn", async (c) => {
  const { code } = await handleVnpay(c.req.query()).catch(() => ({ code: "99" }));
  const messages: Record<string, string> = { "00": "Confirm Success", "01": "Order not found", "04": "Invalid amount", "97": "Invalid signature", "99": "Unknown error" };
  return c.json({ RspCode: code, Message: messages[code] });
});

export default app;
