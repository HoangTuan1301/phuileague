import { createRoute, z } from "@hono/zod-openapi";
import {
  addDays, BOOK_AHEAD_DAYS, Booking, BOOKING_STATUSES, CANCEL_BEFORE_HOURS, CreateBookingInput, HOLD_MINUTES,
  isPeakHour, type PitchDetail, priceForHalfHour, Slot, slotRange, slotStartAt, todayVN, type Venue, VenueAvailability,
} from "@sanbong/shared";
import {
  badRequest, bearer, callService, conflict, createServiceApp, errors, forbidden, hasPerm, internal, json, notFound,
  requireAuth, requireInternal, requirePerm,
} from "@sanbong/shared/server";
import { and, asc, desc, eq, gt, gte, inArray, lt, lte, not, or, sql, type SQL } from "drizzle-orm";
import { bookings, bookingSlots, db } from "./db";

const app = createServiceApp("booking", "Tra cứu khung giờ trống, kiểm tra sân trống hàng loạt, đặt sân, hủy sân, thống kê doanh thu.");

type Row = typeof bookings.$inferSelect;
const toBooking = (b: Row): Booking => ({
  id: b.id, code: b.code, userId: b.userId, pitchId: b.pitchId, pitchName: b.pitchName, venueId: b.venueId,
  venueName: b.venueName, date: b.date,
  slots: b.slots, totalAmount: b.totalAmount,
  // PENDING đã quá hạn giữ chỗ thì hiển thị là EXPIRED (hết hạn "lười", không cần cron job)
  status: b.status === "PENDING" && b.expiresAt && b.expiresAt < new Date() ? "EXPIRED" : b.status,
  note: b.note, expiresAt: b.expiresAt?.toISOString() ?? null, createdAt: b.createdAt.toISOString(),
});

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
};
const genCode = () => "SB" + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();

/* ------------------------------------------------------------------ */
/* Khung giờ trống                                                     */
/* ------------------------------------------------------------------ */
const getPitch = (id: string) => callService<PitchDetail>("venue", `/pitches/${id}`);
const dateRe = /^\d{4}-\d{2}-\d{2}$/;

/** Ô 30 phút trong giờ mở cửa: mở 6h → ô 12, đóng 23h → ô cuối 45. */
const slotsBetween = (openHour: number, closeHour: number) => Array.from({ length: Math.max(0, (closeHour - openHour) * 2) }, (_, i) => openHour * 2 + i);

/** Trạng thái từng ô 30 phút của nhiều sân con trong 1 ngày (1 truy vấn). */
async function slotStatus(pitchIds: string[], date: string) {
  if (!pitchIds.length) return new Map<string, Map<number, { status: string; expiresAt: Date | null }>>();
  const taken = await db
    .select({ pitchId: bookingSlots.pitchId, slot: bookingSlots.slot, status: bookings.status, expiresAt: bookings.expiresAt })
    .from(bookingSlots)
    .innerJoin(bookings, eq(bookings.id, bookingSlots.bookingId))
    .where(and(inArray(bookingSlots.pitchId, pitchIds), eq(bookingSlots.date, date)));
  const map = new Map<string, Map<number, { status: string; expiresAt: Date | null }>>();
  for (const t of taken) {
    if (!map.has(t.pitchId)) map.set(t.pitchId, new Map());
    map.get(t.pitchId)!.set(t.slot, t);
  }
  return map;
}

function buildSlots(pitch: Parameters<typeof priceForHalfHour>[0], date: string, openHour: number, closeHour: number, taken?: Map<number, { status: string; expiresAt: Date | null }>): Slot[] {
  const now = new Date();
  return slotsBetween(openHour, closeHour).map((slot) => {
    const t = taken?.get(slot);
    let status: Slot["status"] = "AVAILABLE";
    if (slotStartAt(date, slot) <= now) status = "PAST";
    else if (t && t.status === "PENDING") status = t.expiresAt && t.expiresAt > now ? "HELD" : "AVAILABLE";
    else if (t) status = "BOOKED";
    return { slot, price: priceForHalfHour(pitch, date, slot), isPeak: isPeakHour(Math.floor(slot / 2)), status };
  });
}

app.openapi(
  createRoute({
    method: "get", path: "/availability", tags: ["Lịch sân"], summary: "Các ô 30 phút trong ngày của một sân con",
    request: { query: z.object({ pitchId: z.uuid(), date: z.string().regex(dateRe) }) },
    responses: { 200: json(z.object({ pitchId: z.string(), date: z.string(), slots: z.array(Slot) })), 400: errors[400], 404: errors[404] },
  }),
  async (c) => {
    const { pitchId, date } = c.req.valid("query");
    // Gọi Venue Service lấy bảng giá + giờ mở cửa (giao tiếp giữa các service)
    const [pitch, taken] = await Promise.all([getPitch(pitchId), slotStatus([pitchId], date)]);
    return c.json({ pitchId, date, slots: buildSlots(pitch, date, pitch.venue.openHour, pitch.venue.closeHour, taken.get(pitchId)) }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/availability/venue", tags: ["Lịch sân"],
    summary: "Lịch trống cả cụm sân trong 1 ngày — mỗi sân con một dòng, mỗi ô 30 phút (bảng chọn giờ kiểu Excel)",
    request: { query: z.object({ venueId: z.uuid(), date: z.string().regex(dateRe) }) },
    responses: { 200: json(VenueAvailability), 400: errors[400], 404: errors[404] },
  }),
  async (c) => {
    const { venueId, date } = c.req.valid("query");
    // Venue Service: danh sách sân con + bảng giá + giờ mở cửa; Booking Service: các ô đã đặt / đang giữ
    const venue = await callService<Venue>("venue", `/venues/${venueId}`);
    const active = venue.pitches.filter((p) => p.isActive);
    const taken = await slotStatus(active.map((p) => p.id), date);
    return c.json({
      date, openHour: venue.openHour, closeHour: venue.closeHour,
      pitches: active.map((p) => ({
        pitchId: p.id, name: p.name, type: p.type, pricePerHour: p.pricePerHour, peakPricePerHour: p.peakPricePerHour,
        slots: buildSlots(p, date, venue.openHour, venue.closeHour, taken.get(p.id)),
      })),
    }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/availability/check", tags: ["Lịch sân"],
    summary: "Trong danh sách sân con, sân nào còn trống trọn khung giờ đã chọn (dùng cho tìm kiếm theo giờ)",
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              date: z.string().regex(dateRe),
              hour: z.number().int().min(0).max(23),
              duration: z.number().int().min(1).max(4).default(1),
              pitchIds: z.array(z.uuid()).max(1000),
            }),
          },
        },
      },
    },
    responses: { 200: json(z.object({ freePitchIds: z.array(z.string()) })), 400: errors[400] },
  }),
  async (c) => {
    const { date, hour, duration, pitchIds } = c.req.valid("json");
    if (!pitchIds.length || slotStartAt(date, hour * 2) <= new Date()) return c.json({ freePitchIds: [] }, 200);
    const slots = Array.from({ length: duration * 2 }, (_, i) => hour * 2 + i);
    const now = new Date();
    const busy = await db
      .selectDistinct({ pitchId: bookingSlots.pitchId })
      .from(bookingSlots)
      .innerJoin(bookings, eq(bookings.id, bookingSlots.bookingId))
      .where(and(
        inArray(bookingSlots.pitchId, pitchIds), eq(bookingSlots.date, date), inArray(bookingSlots.slot, slots),
        not(and(eq(bookings.status, "PENDING"), lt(bookings.expiresAt, now))!),
      ));
    const busySet = new Set(busy.map((b) => b.pitchId));
    return c.json({ freePitchIds: pitchIds.filter((id) => !busySet.has(id)) }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* Đặt sân                                                             */
/* ------------------------------------------------------------------ */
app.use("/bookings", requireAuth());
app.use("/bookings/*", requireAuth());

app.openapi(
  createRoute({
    method: "post", path: "/bookings", tags: ["Đặt sân"], security: bearer,
    summary: `Đặt sân — giữ chỗ ${HOLD_MINUTES} phút chờ thanh toán`,
    request: { body: { content: { "application/json": { schema: CreateBookingInput } } } },
    responses: { 201: json(Booking, "Đã giữ chỗ"), 400: errors[400], 401: errors[401], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const input = c.req.valid("json");
    const user = c.get("user");
    const slots = [...new Set(input.slots)].sort((a, b) => a - b);
    const now = new Date();

    if (slots.some((s) => slotStartAt(input.date, s) <= now)) throw badRequest("Không thể đặt khung giờ đã qua", "SLOT_PAST");
    if (input.date > addDays(todayVN(), BOOK_AHEAD_DAYS)) throw badRequest(`Chỉ được đặt trước tối đa ${BOOK_AHEAD_DAYS} ngày`);
    if (slots.some((s, i) => i > 0 && s !== slots[i - 1] + 1)) throw badRequest("Các ô giờ phải liên tiếp nhau");

    const pitch = await getPitch(input.pitchId);
    if (!pitch.isActive || pitch.venue.status !== "APPROVED") throw badRequest("Sân đang tạm ngưng hoạt động", "PITCH_INACTIVE");
    const { openHour, closeHour } = pitch.venue;
    if (slots.some((s) => s < openHour * 2 || s >= closeHour * 2)) throw badRequest(`Sân mở cửa từ ${openHour}h đến ${closeHour}h`);
    const totalAmount = slots.reduce((sum, s) => sum + priceForHalfHour(pitch, input.date, s), 0);

    const created = await db.transaction(async (tx) => {
      // 1. Giải phóng các đơn PENDING đã quá hạn giữ chỗ của sân con/ngày này
      const expired = await tx
        .update(bookings)
        .set({ status: "EXPIRED" })
        .where(and(eq(bookings.pitchId, pitch.id), eq(bookings.date, input.date), eq(bookings.status, "PENDING"), lt(bookings.expiresAt, now)))
        .returning({ id: bookings.id });
      if (expired.length) await tx.delete(bookingSlots).where(inArray(bookingSlots.bookingId, expired.map((e) => e.id)));

      // 2. Tạo đơn + giữ các khung giờ. Trùng khung giờ => vi phạm UNIQUE => rollback.
      const [b] = await tx.insert(bookings).values({
        code: genCode(), userId: user.id, userName: user.fullName, userEmail: user.email,
        pitchId: pitch.id, pitchName: pitch.name, venueId: pitch.venue.id, venueName: pitch.venue.name, ownerId: pitch.venue.ownerId,
        date: input.date, slots, totalAmount,
        note: input.note ?? null, status: "PENDING", expiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
      }).returning();
      try {
        await tx.insert(bookingSlots).values(slots.map((slot) => ({ bookingId: b.id, pitchId: pitch.id, date: input.date, slot })));
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("Khung giờ bạn chọn vừa có người đặt, vui lòng chọn giờ khác", "SLOT_TAKEN");
        throw e;
      }
      return b;
    });
    return c.json(toBooking(created), 201);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/bookings/me", tags: ["Đặt sân"], summary: "Lịch sử đặt sân của tôi", security: bearer,
    responses: { 200: json(z.array(Booking)), 401: errors[401] },
  }),
  async (c) => {
    const rows = await db.select().from(bookings).where(eq(bookings.userId, c.get("user").id)).orderBy(desc(bookings.createdAt)).limit(100);
    return c.json(rows.map(toBooking), 200);
  },
);

const ManageBooking = Booking.extend({ userName: z.string(), userEmail: z.string() });
app.openapi(
  createRoute({
    method: "get", path: "/bookings", tags: ["Quản lý"], summary: "Danh sách đơn đặt (OWNER: sân của mình, ADMIN: tất cả)", security: bearer,
    request: {
      query: z.object({
        from: z.string().optional(), to: z.string().optional(), status: z.enum(BOOKING_STATUSES).optional(), venueId: z.uuid().optional(),
        order: z.enum(["asc", "desc"]).default("desc"),
        upcoming: z.enum(["0", "1"]).optional().describe("1: chỉ các lượt chưa đá xong (tính theo giờ Việt Nam)"),
        limit: z.coerce.number().int().min(1).max(500).default(100),
      }),
    },
    responses: { 200: json(z.array(ManageBooking)), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const user = c.get("user");
    if (user.role === "CUSTOMER") throw forbidden();
    if (user.role === "ADMIN" && !hasPerm(user, "bookings.view")) throw forbidden("Vai trò quản trị của bạn không được xem đơn đặt sân");
    const q = c.req.valid("query");
    const where: SQL[] = [];
    if (user.role === "OWNER") where.push(eq(bookings.ownerId, user.id));
    if (q.from) where.push(gte(bookings.date, q.from));
    if (q.to) where.push(lte(bookings.date, q.to));
    if (q.status) where.push(eq(bookings.status, q.status));
    if (q.venueId) where.push(eq(bookings.venueId, q.venueId));
    if (q.upcoming === "1") {
      const vn = new Date(Date.now() + 7 * 3600_000);
      const nowSlot = vn.getUTCHours() * 2 + Math.floor(vn.getUTCMinutes() / 30);
      where.push(or(gt(bookings.date, todayVN()), and(eq(bookings.date, todayVN()), sql`${bookings.slots}[cardinality(${bookings.slots})] >= ${nowSlot}`))!);
    }
    const order = q.order === "asc" ? [asc(bookings.date), sql`${bookings.slots}[1]`] : [desc(bookings.date), desc(bookings.createdAt)];
    const rows = await db.select().from(bookings).where(and(...where)).orderBy(...order).limit(q.limit);
    return c.json(rows.map((r) => ({ ...toBooking(r), userName: r.userName, userEmail: r.userEmail })), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/bookings/{id}/cancel", tags: ["Đặt sân"], summary: "Hủy đơn đặt sân", security: bearer,
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(Booking), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const user = c.get("user");
    const b = await db.query.bookings.findFirst({ where: eq(bookings.id, c.req.valid("param").id) });
    if (!b) throw notFound("Không tìm thấy đơn đặt");
    const isManager = hasPerm(user, "bookings.cancel") || (user.role === "OWNER" && b.ownerId === user.id);
    if (!isManager && b.userId !== user.id) throw forbidden();
    if (b.status !== "PENDING" && b.status !== "CONFIRMED") throw badRequest("Đơn này không thể hủy", "INVALID_STATUS");
    const hoursLeft = (slotStartAt(b.date, b.slots[0]).getTime() - Date.now()) / 3600_000;
    if (!isManager && b.status === "CONFIRMED" && hoursLeft < CANCEL_BEFORE_HOURS)
      throw badRequest(`Chỉ được hủy trước giờ đá ít nhất ${CANCEL_BEFORE_HOURS} tiếng`, "CANCEL_TOO_LATE");

    const updated = await db.transaction(async (tx) => {
      await tx.delete(bookingSlots).where(eq(bookingSlots.bookingId, b.id));
      const [u] = await tx.update(bookings).set({ status: "CANCELLED", expiresAt: null }).where(eq(bookings.id, b.id)).returning();
      return u;
    });
    return c.json(toBooking(updated), 200);
  },
);

/* ------------------------------------------------------------------ */
/* Thống kê                                                            */
/* ------------------------------------------------------------------ */
const Totals = z.object({ totalRevenue: z.number(), totalBookings: z.number(), cancelRate: z.number(), bookedSlots: z.number() });
const Stats = Totals.extend({
  from: z.string(), to: z.string(), days: z.number(),
  prev: Totals.extend({ from: z.string(), to: z.string() }).describe("Kỳ liền trước, cùng độ dài — để so sánh tăng/giảm"),
  revenueByDay: z.array(z.object({ date: z.string(), revenue: z.number(), bookings: z.number(), prevRevenue: z.number() })),
  bookingsByHour: z.array(z.object({ hour: z.number(), count: z.number() })),
  /** Mọi cụm sân có doanh thu trong kỳ (đã sắp giảm dần) + số ô 30 phút đã bán — web tính tỷ lệ lấp đầy */
  venues: z.array(z.object({ venueId: z.string(), venueName: z.string(), revenue: z.number(), bookings: z.number(), slots: z.number() })),
  topVenues: z.array(z.object({ venueId: z.string(), venueName: z.string(), revenue: z.number(), bookings: z.number() })),
  /** Số ô 30 phút đã bán theo thứ (1 = Thứ 2 … 7 = CN) × giờ */
  heat: z.array(z.object({ dow: z.number(), hour: z.number(), slots: z.number() })),
  today: z.object({
    date: z.string(), bookings: z.number(), revenue: z.number(), held: z.number(), slots: z.number(),
    next: z.object({ code: z.string(), date: z.string(), slots: z.array(z.number()), pitchName: z.string(), venueName: z.string(), userName: z.string(), status: z.string(), totalAmount: z.number() }).nullable(),
  }),
});
const PERIODS = ["7d", "30d", "month", "year"] as const;
app.use("/stats", requireAuth("OWNER", "ADMIN"));
app.openapi(
  createRoute({
    method: "get", path: "/stats", tags: ["Quản lý"], summary: "Thống kê cho Kênh chủ sân / admin: doanh thu, so với kỳ trước, lấp đầy, giờ đông khách, hôm nay", security: bearer,
    request: { query: z.object({
      period: z.enum(PERIODS).optional(), days: z.coerce.number().int().min(7).max(366).optional(), venueId: z.uuid().optional(),
    }) },
    responses: { 200: json(Stats), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const user = c.get("user");
    if (user.role === "ADMIN" && !hasPerm(user, "finance.view", "bookings.view")) throw forbidden("Vai trò quản trị của bạn không được xem số liệu đặt sân");
    const q = c.req.valid("query");
    const to = todayVN();
    const from = q.period === "7d" ? addDays(to, -6) : q.period === "month" ? `${to.slice(0, 8)}01` : q.period === "year" ? `${to.slice(0, 5)}01-01` : addDays(to, -((q.days ?? 30) - 1));
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400_000) + 1;
    const prevTo = addDays(from, -1), prevFrom = addDays(from, -days);

    const owner: SQL[] = [];
    if (user.role === "OWNER") owner.push(eq(bookings.ownerId, user.id));
    if (q.venueId) owner.push(eq(bookings.venueId, q.venueId));
    const range = (a: string, b: string) => [gte(bookings.date, a), lte(bookings.date, b), ...owner];
    const paidIn = (a: string, b: string) => and(...range(a, b), inArray(bookings.status, ["CONFIRMED", "COMPLETED"]));
    const paid = paidIn(from, to);
    const slotCount = sql<number>`coalesce(sum(cardinality(${bookings.slots})), 0)::int`;

    const totalsOf = async (a: string, b: string) => {
      const [[m], st] = await Promise.all([
        db.select({ revenue: sql<number>`coalesce(sum(${bookings.totalAmount}), 0)::bigint`, n: sql<number>`count(*)::int`, slots: slotCount }).from(bookings).where(paidIn(a, b)),
        db.select({ status: bookings.status, n: sql<number>`count(*)::int` }).from(bookings).where(and(...range(a, b))).groupBy(bookings.status),
      ]);
      const all = st.reduce((x, t) => x + t.n, 0);
      const cancelled = st.find((t) => t.status === "CANCELLED")?.n ?? 0;
      return { totalRevenue: Number(m.revenue), totalBookings: m.n, bookedSlots: m.slots, cancelRate: all ? Math.round((cancelled / all) * 1000) / 10 : 0 };
    };

    const now = new Date();
    const [cur, prev, byDay, prevByDay, byHour, perVenue, heat, todayRows] = await Promise.all([
      totalsOf(from, to), totalsOf(prevFrom, prevTo),
      db.select({ date: bookings.date, revenue: sql<number>`sum(${bookings.totalAmount})::int`, bookings: sql<number>`count(*)::int` })
        .from(bookings).where(paid).groupBy(bookings.date),
      db.select({ date: bookings.date, revenue: sql<number>`sum(${bookings.totalAmount})::int` })
        .from(bookings).where(paidIn(prevFrom, prevTo)).groupBy(bookings.date),
      // Giờ bắt đầu của từng lượt đặt = ô đầu tiên / 2 (mảng PostgreSQL đánh số từ 1)
      db.select({ hour: sql<number>`(${bookings.slots}[1] / 2)::int`, count: sql<number>`count(*)::int` })
        .from(bookings).where(paid).groupBy(sql`1`).orderBy(sql`1`),
      db.select({ venueId: bookings.venueId, venueName: bookings.venueName, revenue: sql<number>`sum(${bookings.totalAmount})::int`, bookings: sql<number>`count(*)::int`, slots: slotCount })
        .from(bookings).where(paid).groupBy(bookings.venueId, bookings.venueName).orderBy(sql`3 desc`),
      // Bảng nhiệt: mỗi ô 30 phút đã bán → (thứ, giờ)
      db.select({ dow: sql<number>`extract(isodow from ${bookings.date}::date)::int`, hour: sql<number>`(s / 2)::int`, slots: sql<number>`count(*)::int` })
        .from(sql`${bookings}, unnest(${bookings.slots}) as s`).where(paid).groupBy(sql`1`, sql`2`),
      db.select().from(bookings).where(and(eq(bookings.date, to), ...owner, or(inArray(bookings.status, ["CONFIRMED", "COMPLETED"]), and(eq(bookings.status, "PENDING"), gt(bookings.expiresAt, now))))),
    ]);

    const dayMap = new Map(byDay.map((d) => [d.date, d]));
    const prevMap = new Map(prevByDay.map((d) => [d.date, d.revenue]));
    const revenueByDay = [];
    for (let d = from, k = 0; d <= to; d = addDays(d, 1), k++) {
      const x = dayMap.get(d);
      revenueByDay.push({ date: d, revenue: x?.revenue ?? 0, bookings: x?.bookings ?? 0, prevRevenue: prevMap.get(addDays(prevFrom, k)) ?? 0 });
    }
    const paidToday = todayRows.filter((b) => b.status !== "PENDING");
    const nextB = todayRows
      .filter((b) => slotStartAt(b.date, b.slots[b.slots.length - 1] + 1) > now)
      .sort((a, b) => a.slots[0] - b.slots[0])[0];
    return c.json({
      from, to, days, ...cur, prev: { from: prevFrom, to: prevTo, ...prev },
      revenueByDay, bookingsByHour: byHour, venues: perVenue, topVenues: perVenue.slice(0, 5), heat,
      today: {
        date: to, bookings: paidToday.length, revenue: paidToday.reduce((x, b) => x + b.totalAmount, 0),
        held: todayRows.length - paidToday.length, slots: paidToday.reduce((x, b) => x + b.slots.length, 0),
        next: nextB ? { code: nextB.code, date: nextB.date, slots: nextB.slots, pitchName: nextB.pitchName, venueName: nextB.venueName, userName: nextB.userName, status: nextB.status, totalAmount: nextB.totalAmount } : null,
      },
    }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* API nội bộ — chỉ Payment Service gọi                               */
/* ------------------------------------------------------------------ */
app.use("/internal/*", requireInternal);
const InternalBooking = Booking.extend({ userEmail: z.string(), userName: z.string() });

/** Điều kiện "lượt đặt còn hiệu lực từ hôm nay" của một cụm sân hoặc một sân con. */
function upcomingWhere(q: { venueId?: string; pitchId?: string }) {
  if (!q.venueId && !q.pitchId) throw badRequest("Cần venueId hoặc pitchId");
  return and(
    q.venueId ? eq(bookings.venueId, q.venueId) : eq(bookings.pitchId, q.pitchId!),
    gte(bookings.date, todayVN()),
    or(eq(bookings.status, "CONFIRMED"), and(eq(bookings.status, "PENDING"), gt(bookings.expiresAt, new Date()))),
  );
}

app.openapi(
  createRoute({
    method: "get", path: "/internal/bookings/upcoming-count", tags: ["Nội bộ"], security: internal,
    summary: "Số lượt đặt còn hiệu lực từ hôm nay của một cụm sân / sân con (Venue Service gọi trước khi xóa sân)",
    request: { query: z.object({ venueId: z.uuid().optional(), pitchId: z.uuid().optional() }) },
    responses: { 200: json(z.object({ count: z.number() })), 400: errors[400], 403: errors[403] },
  }),
  async (c) => {
    const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(bookings).where(upcomingWhere(c.req.valid("query")));
    return c.json({ count: r.n }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/internal/bookings/cancel-upcoming", tags: ["Nội bộ"], security: internal,
    summary: "Hủy mọi lượt đặt sắp tới của cụm sân / sân con bị chủ sân xóa, giải phóng giờ và báo cho khách",
    request: { body: { content: { "application/json": { schema: z.object({ venueId: z.uuid().optional(), pitchId: z.uuid().optional() }) } } } },
    responses: { 200: json(z.object({ cancelled: z.number() })), 400: errors[400], 403: errors[403] },
  }),
  async (c) => {
    const q = c.req.valid("json");
    const rows = await db.update(bookings).set({ status: "CANCELLED" }).where(upcomingWhere(q)).returning();
    if (!rows.length) return c.json({ cancelled: 0 }, 200);
    await db.delete(bookingSlots).where(inArray(bookingSlots.bookingId, rows.map((r) => r.id)));
    // Báo cho từng khách trong mục Thông báo (lỗi gửi không làm hỏng việc hủy)
    await Promise.all(rows.map((b) => callService("notification", "/internal/inbox", {
      method: "POST", timeoutMs: 5000,
      body: {
        userIds: [b.userId], type: "BOOKING_CANCELLED_BY_OWNER", title: `Lượt đặt ${b.code} đã bị hủy`,
        body: `${b.pitchName} – ${b.venueName}, ngày ${b.date.split("-").reverse().join("/")} lúc ${slotRange(b.slots)}: chủ sân đã ngừng hoạt động sân này. Vui lòng liên hệ chủ sân để được hoàn tiền.`,
        link: "/tai-khoan?tab=lich-dat",
      },
    }).catch((e) => console.warn("[booking] gửi thông báo hủy thất bại:", e.message))));
    return c.json({ cancelled: rows.length }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/internal/bookings/{id}", tags: ["Nội bộ"], summary: "Lấy đơn đặt (service-to-service)", security: internal,
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(InternalBooking), 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const b = await db.query.bookings.findFirst({ where: eq(bookings.id, c.req.valid("param").id) });
    if (!b) throw notFound("Không tìm thấy đơn đặt");
    return c.json({ ...toBooking(b), userEmail: b.userEmail, userName: b.userName }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/internal/bookings/{id}/confirm", tags: ["Nội bộ"], security: internal,
    summary: "Xác nhận đơn sau khi thanh toán thành công (idempotent)",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(Booking), 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const id = c.req.valid("param").id;
    const b = await db.query.bookings.findFirst({ where: eq(bookings.id, id) });
    if (!b) throw notFound("Không tìm thấy đơn đặt");
    if (b.status === "CONFIRMED") return c.json(toBooking(b), 200); // gọi lặp lại vẫn an toàn
    if (b.status !== "PENDING") throw conflict(`Đơn đang ở trạng thái ${b.status}, không thể xác nhận`, "INVALID_STATUS");

    // Thanh toán về hơi trễ: chỉ xác nhận nếu các khung giờ vẫn còn thuộc về đơn này
    const held = await db.select({ n: sql<number>`count(*)::int` }).from(bookingSlots).where(eq(bookingSlots.bookingId, id));
    if (held[0].n !== b.slots.length) throw conflict("Khung giờ đã được giải phóng do quá hạn giữ chỗ", "HOLD_EXPIRED");

    const [u] = await db.update(bookings).set({ status: "CONFIRMED", expiresAt: null }).where(eq(bookings.id, id)).returning();

    // Gọi Notification Service gửi email xác nhận. Lỗi gửi mail không làm hỏng việc đặt sân.
    await callService("notification", "/internal/notify", {
      method: "POST",
      body: {
        type: "BOOKING_CONFIRMED", to: u.userEmail,
        data: { name: u.userName, code: u.code, fieldName: `${u.pitchName} – ${u.venueName}`, date: u.date, time: slotRange(u.slots), totalAmount: u.totalAmount },
      },
      timeoutMs: 5000,
    }).catch((e) => console.warn("[booking] gửi thông báo thất bại:", e.message));

    return c.json(toBooking(u), 200);
  },
);

/**
 * Giữ sân cho trận đấu của giải (Tournament Service gọi khi xếp lịch).
 * Tạo đơn CONFIRMED ngay (BTC thanh toán tại sân); trùng khung giờ => 409 để bên gọi thử khung khác.
 */
app.openapi(
  createRoute({
    method: "post", path: "/internal/bookings/reserve", tags: ["Nội bộ"], security: internal,
    summary: "Giữ sân cho trận đấu của giải (service-to-service)",
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              pitchId: z.uuid(), date: z.string().regex(dateRe), slots: z.array(z.number().int().min(0).max(47)).min(1).max(6),
              userId: z.uuid(), userName: z.string(), userEmail: z.string(), note: z.string().max(200).default(""),
            }),
          },
        },
      },
    },
    responses: { 201: json(Booking), 400: errors[400], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const input = c.req.valid("json");
    const slots = [...new Set(input.slots)].sort((a, b) => a - b);
    if (slots.some((s) => slotStartAt(input.date, s) <= new Date())) throw badRequest("Không thể giữ khung giờ đã qua", "SLOT_PAST");
    const pitch = await getPitch(input.pitchId);
    if (!pitch.isActive || pitch.venue.status !== "APPROVED") throw badRequest("Sân đang tạm ngưng hoạt động", "PITCH_INACTIVE");
    if (slots.some((s) => s < pitch.venue.openHour * 2 || s >= pitch.venue.closeHour * 2)) throw badRequest("Ngoài giờ mở cửa của sân", "OUT_OF_HOURS");
    const totalAmount = slots.reduce((sum, s) => sum + priceForHalfHour(pitch, input.date, s), 0);
    const created = await db.transaction(async (tx) => {
      const [b] = await tx.insert(bookings).values({
        code: genCode(), userId: input.userId, userName: input.userName, userEmail: input.userEmail,
        pitchId: pitch.id, pitchName: pitch.name, venueId: pitch.venue.id, venueName: pitch.venue.name, ownerId: pitch.venue.ownerId,
        date: input.date, slots, totalAmount, note: input.note || null, status: "CONFIRMED", expiresAt: null,
      }).returning();
      try {
        await tx.insert(bookingSlots).values(slots.map((slot) => ({ bookingId: b.id, pitchId: pitch.id, date: input.date, slot })));
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("Khung giờ đã có người đặt", "SLOT_TAKEN");
        throw e;
      }
      return b;
    });
    return c.json(toBooking(created), 201);
  },
);

/* ------------------------------------------------------------------ */
/* Quản trị: hoạt động đặt sân của từng người dùng                     */
/* ------------------------------------------------------------------ */
app.use("/admin/*", requirePerm("users.view"));
app.openapi(
  createRoute({
    method: "get", path: "/admin/user-stats", tags: ["Quản trị"], security: bearer, summary: "Số lượt đặt / đã hủy của nhiều người dùng",
    request: { query: z.object({ ids: z.string() }) },
    responses: { 200: json(z.record(z.string(), z.object({ bookings: z.number(), cancelled: z.number() }))), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const ids = c.req.valid("query").ids.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 200);
    if (!ids.length) return c.json({}, 200);
    const rows = await db.select({
      userId: bookings.userId,
      bookings: sql<number>`count(*) filter (where ${bookings.status} in ('CONFIRMED','COMPLETED'))::int`,
      cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'CANCELLED')::int`,
    }).from(bookings).where(inArray(bookings.userId, ids)).groupBy(bookings.userId);
    return c.json(Object.fromEntries(rows.map((r) => [r.userId, { bookings: r.bookings, cancelled: r.cancelled }])), 200);
  },
);
app.openapi(
  createRoute({
    method: "get", path: "/admin/users/{id}/bookings", tags: ["Quản trị"], security: bearer, summary: "Các lượt đặt gần nhất của một người dùng",
    request: { params: z.object({ id: z.uuid() }), query: z.object({ limit: z.coerce.number().int().min(1).max(50).default(5) }) },
    responses: { 200: json(z.array(Booking)), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const rows = await db.select().from(bookings).where(eq(bookings.userId, c.req.valid("param").id))
      .orderBy(desc(bookings.createdAt)).limit(c.req.valid("query").limit);
    return c.json(rows.map(toBooking), 200);
  },
);

export default app;
