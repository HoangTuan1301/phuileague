import { createRoute, z } from "@hono/zod-openapi";
import {
  type Booking, CreateReviewInput, distanceKm, FIELD_TYPES, Pitch, PitchDetail, PitchInput, PROVINCE_CODES, PROVINCES, provinceByCode, Review, slotStartAt,
  REGION_LABEL, Venue, VenueFields, VENUE_STATUSES, VenueInput, VenueSummary,
} from "@sanbong/shared";
import {
  badRequest, bearer, callService, conflict, createServiceApp, errors, forbidden, hasPerm, json, mountModeration, notFound, requireAuth, type AuthUser,
} from "@sanbong/shared/server";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, pitches, reports, reviews, venues } from "./db";

const app = createServiceApp("venue", "Cụm sân & sân con trên toàn miền Bắc: tìm kiếm theo khu vực/khoảng cách, đăng ký chủ sân, duyệt cụm sân.");

type VenueRow = typeof venues.$inferSelect;
type PitchRow = typeof pitches.$inferSelect;

const toPitch = (p: PitchRow): Pitch => ({
  id: p.id, venueId: p.venueId, name: p.name, type: p.type, surface: p.surface, pricePerHour: p.pricePerHour,
  peakPricePerHour: p.peakPricePerHour, weekendSurcharge: p.weekendSurcharge, isActive: p.isActive,
});
const toVenue = (v: VenueRow, ps: PitchRow[]): Venue => ({
  id: v.id, ownerId: v.ownerId, name: v.name, province: v.province, provinceName: provinceByCode(v.province)?.name ?? v.province,
  ward: v.ward, address: v.address, lat: v.lat, lng: v.lng, phone: v.phone, description: v.description, amenities: v.amenities,
  openHour: v.openHour, closeHour: v.closeHour, color: v.color, images: v.images, googleMapsUrl: v.googleMapsUrl, status: v.status, reviewNote: v.reviewNote,
  rating: v.rating, ratingCount: v.ratingCount, createdAt: v.createdAt.toISOString(),
  pitches: ps.sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true })).map(toPitch),
});

async function loadVenues(where: ReturnType<typeof and>) {
  const vs = await db.select().from(venues).where(where);
  if (!vs.length) return [];
  const ps = await db.select().from(pitches).where(inArray(pitches.venueId, vs.map((v) => v.id)));
  return vs.map((v) => toVenue(v, ps.filter((p) => p.venueId === v.id)));
}

/* ------------------------------------------------------------------ */
/* Tra cứu công khai                                                  */
/* ------------------------------------------------------------------ */
app.openapi(
  createRoute({
    method: "get", path: "/provinces", tags: ["Khu vực"], summary: "15 tỉnh/thành miền Bắc kèm số cụm sân",
    responses: {
      200: json(z.array(z.object({
        code: z.string(), name: z.string(), region: z.string(), regionName: z.string(), merged: z.string().nullable(),
        lat: z.number(), lng: z.number(), venueCount: z.number(), wards: z.array(z.object({ name: z.string(), venueCount: z.number() })),
      }))),
    },
  }),
  async (c) => {
    const counts = await db
      .select({ province: venues.province, ward: venues.ward, n: sql<number>`count(*)::int` })
      .from(venues).where(eq(venues.status, "APPROVED")).groupBy(venues.province, venues.ward);
    c.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
    return c.json(PROVINCES.map((p) => {
      const rows = counts.filter((r) => r.province === p.code);
      return {
        code: p.code, name: p.name, region: p.region, regionName: REGION_LABEL[p.region], merged: p.merged ?? null,
        lat: p.lat, lng: p.lng, venueCount: rows.reduce((s, r) => s + r.n, 0),
        wards: rows.map((r) => ({ name: r.ward, venueCount: r.n })).sort((a, b) => b.venueCount - a.venueCount),
      };
    }), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/venues", tags: ["Cụm sân"], summary: "Tìm cụm sân (lọc khu vực, loại sân, từ khóa; sắp xếp theo khoảng cách/đánh giá/giá)",
    request: {
      query: z.object({
        province: z.enum(PROVINCE_CODES).optional(),
        ward: z.string().optional(),
        type: z.enum(FIELD_TYPES).optional(),
        q: z.string().optional().describe("Từ khóa: tên sân, phường/xã, địa chỉ"),
        lat: z.coerce.number().optional(), lng: z.coerce.number().optional(),
        radiusKm: z.coerce.number().positive().optional(),
        ids: z.string().optional().describe("Danh sách id, phân tách bằng dấu phẩy"),
        sort: z.enum(["rating", "price", "distance", "name"]).default("rating"),
        limit: z.coerce.number().int().min(1).max(200).default(24),
        offset: z.coerce.number().int().min(0).default(0),
      }),
    },
    responses: { 200: json(z.object({ total: z.number(), items: z.array(VenueSummary) })), 400: errors[400] },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const conds = [eq(venues.status, "APPROVED")];
    if (q.province) conds.push(eq(venues.province, q.province));
    if (q.ward) conds.push(eq(venues.ward, q.ward));
    if (q.ids) conds.push(inArray(venues.id, q.ids.split(",").filter(Boolean)));
    if (q.q) {
      const kw = `%${q.q.trim()}%`;
      conds.push(sql`(${venues.name} ilike ${kw} or ${venues.ward} ilike ${kw} or ${venues.address} ilike ${kw})`);
    }
    const hasPos = q.lat !== undefined && q.lng !== undefined;

    let items = (await loadVenues(and(...conds)))
      .map((v) => {
        const active = v.pitches.filter((p) => p.isActive && (!q.type || p.type === q.type));
        const { pitches: _p, description: _d, reviewNote: _r, ...rest } = v;
        return {
          ...rest,
          pitchCount: active.length,
          pitchIds: active.map((p) => p.id),
          pitchTypes: FIELD_TYPES.filter((t) => v.pitches.some((p) => p.isActive && p.type === t)),
          minPrice: active.length ? Math.min(...active.map((p) => p.pricePerHour)) : 0,
          distanceKm: hasPos ? Math.round(distanceKm(q.lat!, q.lng!, v.lat, v.lng) * 10) / 10 : null,
        };
      })
      .filter((v) => v.pitchCount > 0)
      .filter((v) => !q.radiusKm || v.distanceKm === null || v.distanceKm <= q.radiusKm!);

    const weighted = (v: VenueSummary) => (v.rating * v.ratingCount + 4.5 * 20) / (v.ratingCount + 20);
    const sorters: Record<string, (a: VenueSummary, b: VenueSummary) => number> = {
      // Điểm có trọng số (Bayes): sân ít lượt đánh giá không lấn át sân nhiều lượt đánh giá
      rating: (a, b) => weighted(b) - weighted(a),
      price: (a, b) => a.minPrice - b.minPrice,
      distance: (a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9),
      name: (a, b) => a.name.localeCompare(b.name, "vi"),
    };
    items.sort(sorters[q.sort === "distance" && !hasPos ? "rating" : q.sort]);
    const total = items.length;
    items = items.slice(q.offset, q.offset + q.limit);
    c.header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
    return c.json({ total, items }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/venues/{id}", tags: ["Cụm sân"], summary: "Chi tiết cụm sân và các sân con",
    request: { params: z.object({ id: z.uuid("ID không hợp lệ") }) },
    responses: { 200: json(Venue), 400: errors[400], 404: errors[404] },
  }),
  async (c) => {
    const [v] = await loadVenues(and(eq(venues.id, c.req.valid("param").id), inArray(venues.status, ["APPROVED", "PAUSED"])));
    if (!v) throw notFound("Không tìm thấy cụm sân");
    return c.json(v, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/pitches/{id}", tags: ["Cụm sân"], summary: "Sân con kèm thông tin cụm sân (Booking Service dùng)",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(PitchDetail), 404: errors[404] },
  }),
  async (c) => {
    const [row] = await db.select().from(pitches).innerJoin(venues, eq(venues.id, pitches.venueId)).where(eq(pitches.id, c.req.valid("param").id));
    if (!row) throw notFound("Không tìm thấy sân");
    const v = row.venues;
    return c.json({
      ...toPitch(row.pitches),
      venue: { id: v.id, name: v.name, ownerId: v.ownerId, openHour: v.openHour, closeHour: v.closeHour, status: v.status, province: v.province, ward: v.ward },
    }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/stats/overview", tags: ["Khu vực"], summary: "Số liệu tổng quan cho trang chủ",
    responses: { 200: json(z.object({ venues: z.number(), pitches: z.number(), provinces: z.number(), owners: z.number() })) },
  }),
  async (c) => {
    const [r] = await db
      .select({
        venues: sql<number>`count(distinct ${venues.id})::int`, pitches: sql<number>`count(${pitches.id})::int`,
        provinces: sql<number>`count(distinct ${venues.province})::int`, owners: sql<number>`count(distinct ${venues.ownerId})::int`,
      })
      .from(venues).innerJoin(pitches, eq(pitches.venueId, venues.id)).where(eq(venues.status, "APPROVED"));
    c.header("Cache-Control", "public, s-maxage=60");
    return c.json(r, 200);
  },
);

/* ------------------------------------------------------------------ */
/* Chủ sân: đăng ký & quản lý                                         */
/* ------------------------------------------------------------------ */
app.use("/me/*", requireAuth());
app.use("/owner/*", requireAuth());

async function loadOwned(id: string, user: AuthUser) {
  const v = await db.query.venues.findFirst({ where: eq(venues.id, id) });
  if (!v) throw notFound("Không tìm thấy cụm sân");
  if (user.role !== "ADMIN" && v.ownerId !== user.id) throw forbidden("Bạn không phải chủ cụm sân này");
  return v;
}

app.openapi(
  createRoute({
    method: "get", path: "/me/venues", tags: ["Chủ sân"], summary: "Các cụm sân của tôi (mọi trạng thái)", security: bearer,
    responses: { 200: json(z.array(Venue)), 401: errors[401] },
  }),
  async (c) => {
    const list = await loadVenues(and(eq(venues.ownerId, c.get("user").id)));
    return c.json(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)), 200);
  },
);

const CreateVenueBody = z.object({ venue: VenueInput, pitches: z.array(PitchInput).min(1, "Cần ít nhất 1 sân con").max(20) });
app.openapi(
  createRoute({
    method: "post", path: "/owner/venues", tags: ["Chủ sân"], security: bearer,
    summary: "Đăng ký cụm sân mới — trạng thái PENDING, chờ admin duyệt",
    request: { body: { content: { "application/json": { schema: CreateVenueBody } } } },
    responses: { 201: json(Venue), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const { venue: input, pitches: ps } = c.req.valid("json");
    const user = c.get("user");
    const pending = await db.select({ n: sql<number>`count(*)::int` }).from(venues).where(and(eq(venues.ownerId, user.id), eq(venues.status, "PENDING")));
    if (pending[0].n >= 3) throw badRequest("Bạn đang có 3 cụm sân chờ duyệt, vui lòng đợi admin xử lý");
    const created = await db.transaction(async (tx) => {
      const [v] = await tx.insert(venues).values({ ...input, ownerId: user.id, status: user.role === "ADMIN" ? "APPROVED" : "PENDING", rating: 5 }).returning();
      const rows = await tx.insert(pitches).values(ps.map((p) => ({ ...p, venueId: v.id }))).returning();
      return toVenue(v, rows);
    });
    return c.json(created, 201);
  },
);

app.openapi(
  createRoute({
    method: "put", path: "/owner/venues/{id}", tags: ["Chủ sân"], summary: "Cập nhật thông tin cụm sân", security: bearer,
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: VenueFields.partial() } } } },
    responses: { 200: json(Venue), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await loadOwned(id, c.get("user"));
    await db.update(venues).set({ ...c.req.valid("json"), updatedAt: new Date() }).where(eq(venues.id, id));
    const [v] = await loadVenues(and(eq(venues.id, id)));
    return c.json(v, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/owner/venues/{id}/pitches", tags: ["Chủ sân"], summary: "Thêm sân con", security: bearer,
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: PitchInput } } } },
    responses: { 201: json(Pitch), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await loadOwned(id, c.get("user"));
    const [p] = await db.insert(pitches).values({ ...c.req.valid("json"), venueId: id }).returning();
    return c.json(toPitch(p), 201);
  },
);

app.openapi(
  createRoute({
    method: "put", path: "/owner/pitches/{id}", tags: ["Chủ sân"], summary: "Sửa sân con / bảng giá / bật-tắt hoạt động", security: bearer,
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: PitchInput.partial() } } } },
    responses: { 200: json(Pitch), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const p = await db.query.pitches.findFirst({ where: eq(pitches.id, id) });
    if (!p) throw notFound("Không tìm thấy sân");
    await loadOwned(p.venueId, c.get("user"));
    const [u] = await db.update(pitches).set(c.req.valid("json")).where(eq(pitches.id, id)).returning();
    return c.json(toPitch(u), 200);
  },
);

/** Số lượt đặt còn hiệu lực từ hôm nay (hỏi Booking Service) — không cho xóa khi khách đã đặt. */
async function upcomingCount(q: string) {
  const r = await callService<{ count: number }>("booking", `/internal/bookings/upcoming-count?${q}`);
  return r.count;
}
async function cancelUpcoming(body: { venueId?: string; pitchId?: string }) {
  const r = await callService<{ cancelled: number }>("booking", "/internal/bookings/cancel-upcoming", { method: "POST", body, timeoutMs: 20000 });
  return r.cancelled;
}

app.openapi(
  createRoute({
    method: "post", path: "/owner/venues/{id}/pause", tags: ["Chủ sân"], security: bearer,
    summary: "Tạm ngừng / mở lại nhận đặt cho cả cụm sân (trang sân vẫn hiển thị, nhưng không đặt được)",
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ paused: z.boolean() }) } } } },
    responses: { 200: json(Venue), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { paused } = c.req.valid("json");
    const v = await loadOwned(id, c.get("user"));
    if (!["APPROVED", "PAUSED"].includes(v.status)) throw badRequest("Chỉ cụm sân đang hoạt động mới tạm ngừng / mở lại được");
    await db.update(venues).set({ status: paused ? "PAUSED" : "APPROVED", updatedAt: new Date() }).where(eq(venues.id, id));
    const [out] = await loadVenues(and(eq(venues.id, id)));
    return c.json(out, 200);
  },
);

app.openapi(
  createRoute({
    method: "delete", path: "/owner/venues/{id}", tags: ["Chủ sân"], security: bearer,
    summary: "Xóa hẳn cụm sân (kèm sân con, đánh giá). Bị từ chối nếu còn lượt đặt sắp tới.",
    request: { params: z.object({ id: z.uuid() }), query: z.object({ force: z.enum(["0", "1"]).optional() }) },
    responses: { 200: json(z.object({ ok: z.boolean(), cancelled: z.number() })), 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const force = c.req.valid("query").force === "1";
    await loadOwned(id, c.get("user"));
    const n = await upcomingCount(`venueId=${id}`);
    // force=1: chủ sân xác nhận hủy các lượt đặt sắp tới (Booking Service hủy + báo khách) rồi xóa
    const cancelled = n > 0 && force ? (await cancelUpcoming({ venueId: id })) : 0;
    if (n > 0 && !force) throw conflict(`Cụm sân còn ${n} lượt đặt sắp tới. Bạn có thể "Tạm ngừng nhận đặt" và chờ các lượt này đá xong, hoặc xóa luôn và hủy các lượt đặt này (khách sẽ nhận thông báo).`, "HAS_UPCOMING_BOOKINGS");
    await db.delete(venues).where(eq(venues.id, id)); // ON DELETE CASCADE: sân con, đánh giá
    return c.json({ ok: true, cancelled }, 200);
  },
);

app.openapi(
  createRoute({
    method: "delete", path: "/owner/pitches/{id}", tags: ["Chủ sân"], security: bearer,
    summary: "Xóa một sân con. Bị từ chối nếu còn lượt đặt sắp tới hoặc đây là sân con cuối cùng.",
    request: { params: z.object({ id: z.uuid() }), query: z.object({ force: z.enum(["0", "1"]).optional() }) },
    responses: { 200: json(z.object({ ok: z.boolean(), cancelled: z.number() })), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const force = c.req.valid("query").force === "1";
    const p = await db.query.pitches.findFirst({ where: eq(pitches.id, id) });
    if (!p) throw notFound("Không tìm thấy sân");
    await loadOwned(p.venueId, c.get("user"));
    const [{ n: left }] = await db.select({ n: sql<number>`count(*)::int` }).from(pitches).where(eq(pitches.venueId, p.venueId));
    if (left <= 1) throw badRequest("Cụm sân phải còn ít nhất 1 sân con. Muốn dừng hẳn, hãy tạm ngừng hoặc xóa cả cụm sân.");
    const n = await upcomingCount(`pitchId=${id}`);
    const cancelled = n > 0 && force ? (await cancelUpcoming({ pitchId: id })) : 0;
    if (n > 0 && !force) throw conflict(`${p.name} còn ${n} lượt đặt sắp tới. Bạn có thể tắt "Hoạt động" và chờ các lượt này đá xong, hoặc xóa luôn và hủy các lượt đặt này (khách sẽ nhận thông báo).`, "HAS_UPCOMING_BOOKINGS");
    await db.delete(pitches).where(eq(pitches.id, id));
    return c.json({ ok: true, cancelled }, 200);
  },
);

/* ------------------------------------------------------------------ */
/* Admin: duyệt cụm sân                                                */
/* ------------------------------------------------------------------ */
app.use("/admin/*", requireAuth("ADMIN"));

app.openapi(
  createRoute({
    method: "get", path: "/admin/venues", tags: ["Quản trị"], summary: "Danh sách cụm sân theo trạng thái (ADMIN)", security: bearer,
    request: { query: z.object({ status: z.enum(VENUE_STATUSES).default("PENDING") }) },
    responses: { 200: json(z.array(Venue)), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    if (!hasPerm(c.get("user"), "venues.approve", "venues.suspend", "bookings.view", "finance.view")) throw forbidden("Vai trò quản trị của bạn không xem được danh sách cụm sân");
    const vs = await db.select().from(venues).where(eq(venues.status, c.req.valid("query").status)).orderBy(desc(venues.createdAt)).limit(100);
    const ps = vs.length ? await db.select().from(pitches).where(inArray(pitches.venueId, vs.map((v) => v.id))).orderBy(asc(pitches.name)) : [];
    return c.json(vs.map((v) => toVenue(v, ps.filter((p) => p.venueId === v.id))), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/admin/venues/{id}/review", tags: ["Quản trị"], security: bearer,
    summary: "Duyệt / từ chối / tạm khóa cụm sân. Duyệt => Auth Service nâng tài khoản thành OWNER",
    request: {
      params: z.object({ id: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ action: z.enum(["APPROVE", "REJECT", "SUSPEND"]), note: z.string().max(500).optional() }) } } },
    },
    responses: { 200: json(Venue), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { action, note } = c.req.valid("json");
    const v = await db.query.venues.findFirst({ where: eq(venues.id, id) });
    if (!v) throw notFound("Không tìm thấy cụm sân");
    if (action === "REJECT" && !note) throw badRequest("Vui lòng nhập lý do từ chối");
    const actor = c.get("user");
    if (!hasPerm(actor, action === "SUSPEND" ? "venues.suspend" : "venues.approve")) throw forbidden("Vai trò quản trị của bạn không có quyền này");
    const status = action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "SUSPENDED";

    // Gọi Auth Service (API nội bộ) để cấp quyền chủ sân cho người đăng ký
    if (action === "APPROVE") await callService("auth", `/internal/users/${v.ownerId}/promote-owner`, { method: "POST" });

    await db.update(venues).set({ status, reviewNote: note ?? null, updatedAt: new Date() }).where(eq(venues.id, id));
    // Ghi vào nhật ký hoạt động quản trị (Auth Service giữ nhật ký)
    await callService("auth", "/internal/audit", {
      method: "POST", timeoutMs: 5000,
      body: { actorId: actor.id, actorName: actor.fullName, action: `VENUE_${action}`, targetType: "venue", targetId: id, targetLabel: v.name, reason: note ?? null, ip: c.req.header("x-forwarded-for") ?? null },
    }).catch((e) => console.warn("[venue] ghi nhật ký thất bại:", e.message));
    const [updated] = await loadVenues(and(eq(venues.id, id)));
    return c.json(updated, 200);
  },
);

/** Điểm trung bình & số đánh giá của cụm sân (bỏ qua đánh giá đã bị ẩn). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function recomputeRating(tx: any, venueId: string) {
  await tx.update(venues).set({
    rating: sql`coalesce((select round(avg(rating)::numeric, 1) from ${reviews} where ${reviews.venueId} = ${venueId} and ${reviews.hiddenAt} is null), 5)`,
    ratingCount: sql`(select count(*) from ${reviews} where ${reviews.venueId} = ${venueId} and ${reviews.hiddenAt} is null)`,
  }).where(eq(venues.id, venueId));
}

/* ------------------------------------------------------------------ */
/* Đánh giá sân                                                        */
/* ------------------------------------------------------------------ */
const toReview = (r: typeof reviews.$inferSelect): Review => ({
  id: r.id, venueId: r.venueId, venueName: r.venueName, userId: r.userId, userName: r.userName, userAvatar: r.userAvatar,
  bookingId: r.bookingId, rating: r.rating, comment: r.comment,
  ownerReply: r.ownerReply, ownerReplyAt: r.ownerReplyAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString(),
});

app.openapi(
  createRoute({
    method: "get", path: "/owner/reviews", tags: ["Chủ sân"], security: bearer,
    summary: "Đánh giá trên các cụm sân của tôi (lọc theo cụm sân, số sao, chưa trả lời)",
    request: { query: z.object({
      venueId: z.uuid().optional(), rating: z.coerce.number().int().min(1).max(5).optional(),
      unreplied: z.enum(["0", "1"]).optional(), limit: z.coerce.number().int().min(1).max(200).default(100),
    }) },
    responses: { 200: json(z.object({ items: z.array(Review), total: z.number(), unreplied: z.number(), average: z.number() })), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const user = c.get("user");
    const q = c.req.valid("query");
    const mine = await db.select({ id: venues.id }).from(venues).where(user.role === "ADMIN" ? undefined : eq(venues.ownerId, user.id));
    const ids = mine.map((v) => v.id);
    if (!ids.length) return c.json({ items: [], total: 0, unreplied: 0, average: 0 }, 200);
    const scope = and(inArray(reviews.venueId, q.venueId ? ids.filter((id) => id === q.venueId) : ids), isNull(reviews.hiddenAt));
    const where = and(scope, q.rating ? eq(reviews.rating, q.rating) : undefined, q.unreplied === "1" ? isNull(reviews.ownerReply) : undefined);
    const [items, [agg]] = await Promise.all([
      db.select().from(reviews).where(where).orderBy(desc(reviews.createdAt)).limit(q.limit),
      db.select({
        total: sql<number>`count(*)::int`, avg: sql<number>`coalesce(avg(${reviews.rating}), 0)::float`,
        unreplied: sql<number>`count(*) filter (where ${reviews.ownerReply} is null)::int`,
      }).from(reviews).where(scope),
    ]);
    return c.json({ items: items.map(toReview), total: agg.total, unreplied: agg.unreplied, average: Math.round(agg.avg * 10) / 10 }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/owner/reviews/{id}/reply", tags: ["Chủ sân"], security: bearer,
    summary: "Chủ sân trả lời (hoặc sửa / xóa câu trả lời) một đánh giá — hiển thị công khai dưới đánh giá",
    request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: z.object({ reply: z.string().trim().max(1000) }) } } } },
    responses: { 200: json(Review), 401: errors[401], 403: errors[403], 404: errors[404] },
  }),
  async (c) => {
    const r = await db.query.reviews.findFirst({ where: eq(reviews.id, c.req.valid("param").id) });
    if (!r) throw notFound("Không tìm thấy đánh giá");
    await loadOwned(r.venueId, c.get("user"));
    const reply = c.req.valid("json").reply;
    const [u] = await db.update(reviews).set({ ownerReply: reply || null, ownerReplyAt: reply ? new Date() : null }).where(eq(reviews.id, r.id)).returning();
    return c.json(toReview(u), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/venues/{id}/reviews", tags: ["Đánh giá"], summary: "Đánh giá của một cụm sân + thống kê số sao",
    request: { params: z.object({ id: z.uuid() }), query: z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) }) },
    responses: {
      200: json(z.object({ average: z.number(), count: z.number(), distribution: z.array(z.number()), items: z.array(Review) })),
      400: errors[400],
    },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const [items, dist] = await Promise.all([
      db.select().from(reviews).where(and(eq(reviews.venueId, id), isNull(reviews.hiddenAt))).orderBy(desc(reviews.createdAt)).limit(c.req.valid("query").limit),
      db.select({ rating: reviews.rating, n: sql<number>`count(*)::int` }).from(reviews).where(and(eq(reviews.venueId, id), isNull(reviews.hiddenAt))).groupBy(reviews.rating),
    ]);
    const count = dist.reduce((s, d) => s + d.n, 0);
    const average = count ? Math.round((dist.reduce((s, d) => s + d.rating * d.n, 0) / count) * 10) / 10 : 0;
    const distribution = [5, 4, 3, 2, 1].map((star) => dist.find((d) => d.rating === star)?.n ?? 0);
    c.header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
    return c.json({ average, count, distribution, items: items.map(toReview) }, 200);
  },
);

app.use("/reviews", requireAuth());
app.openapi(
  createRoute({
    method: "post", path: "/reviews", tags: ["Đánh giá"], security: bearer,
    summary: "Đánh giá sân sau khi đá (Venue hỏi Booking Service để xác minh lượt đặt)",
    request: { body: { content: { "application/json": { schema: CreateReviewInput } } } },
    responses: { 201: json(Review), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const user = c.get("user");
    const input = c.req.valid("json");
    // Service-to-service: lấy lượt đặt từ Booking Service để kiểm tra quyền đánh giá
    const b = await callService<Booking>("booking", `/internal/bookings/${input.bookingId}`);
    if (b.userId !== user.id) throw forbidden("Bạn chỉ đánh giá được lượt đặt của chính mình");
    if (!["CONFIRMED", "COMPLETED"].includes(b.status)) throw badRequest("Lượt đặt này chưa được xác nhận", "NOT_PLAYED");
    const end = slotStartAt(b.date, b.slots[b.slots.length - 1] + 1);
    if (end > new Date()) throw badRequest("Bạn có thể đánh giá sau khi trận đấu kết thúc", "NOT_PLAYED");

    const v = await db.query.venues.findFirst({ where: eq(venues.id, b.venueId) });
    if (!v) throw notFound("Cụm sân không còn tồn tại");
    const created = await db.transaction(async (tx) => {
      const [r] = await tx.insert(reviews).values({
        venueId: v.id, venueName: v.name, userId: user.id, userName: user.fullName, userAvatar: user.avatarUrl ?? null,
        bookingId: b.id, rating: input.rating, comment: input.comment.trim(),
      }).onConflictDoNothing().returning();
      if (!r) throw conflict("Bạn đã đánh giá lượt đặt này rồi", "ALREADY_REVIEWED");
      // Cập nhật lại điểm trung bình của cụm sân
      await recomputeRating(tx, v.id);
      return r;
    });
    return c.json(toReview(created), 201);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/me/reviews", tags: ["Đánh giá"], summary: "Các đánh giá tôi đã viết", security: bearer,
    responses: { 200: json(z.array(Review)), 401: errors[401] },
  }),
  async (c) => {
    const rows = await db.select().from(reviews).where(eq(reviews.userId, c.get("user").id)).orderBy(desc(reviews.createdAt)).limit(200);
    return c.json(rows.map(toReview), 200);
  },
);

/* Quản trị: số cụm sân theo trạng thái (trang Tổng quan quản trị) */
app.openapi(
  createRoute({
    method: "get", path: "/admin/venue-stats", tags: ["Quản trị"], security: bearer, summary: "Số cụm sân theo trạng thái và số tỉnh có sân",
    responses: { 200: json(z.object({ byStatus: z.record(z.string(), z.number()), provinces: z.number(), pitches: z.number() })), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const [rows, [p], [ps]] = await Promise.all([
      db.select({ status: venues.status, n: sql<number>`count(*)::int` }).from(venues).groupBy(venues.status),
      db.select({ n: sql<number>`count(distinct ${venues.province})::int` }).from(venues).where(eq(venues.status, "APPROVED")),
      db.select({ n: sql<number>`count(*)::int` }).from(pitches).innerJoin(venues, eq(venues.id, pitches.venueId)).where(eq(venues.status, "APPROVED")),
    ]);
    return c.json({ byStatus: Object.fromEntries(rows.map((r) => [r.status, r.n])), provinces: p.n, pitches: ps.n }, 200);
  },
);

/* Quản trị: số cụm sân sở hữu và số đánh giá đã viết của từng người dùng */
app.openapi(
  createRoute({
    method: "get", path: "/admin/user-stats", tags: ["Quản trị"], security: bearer, summary: "Số cụm sân (chủ sân) và số đánh giá của nhiều người dùng",
    request: { query: z.object({ ids: z.string() }) },
    responses: { 200: json(z.record(z.string(), z.object({ venues: z.number(), reviews: z.number() }))), 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    if (!hasPerm(c.get("user"), "users.view")) throw forbidden();
    const ids = c.req.valid("query").ids.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 200);
    const out: Record<string, { venues: number; reviews: number }> = Object.fromEntries(ids.map((id) => [id, { venues: 0, reviews: 0 }]));
    if (!ids.length) return c.json(out, 200);
    const [vs, rs] = await Promise.all([
      db.select({ id: venues.ownerId, n: sql<number>`count(*)::int` }).from(venues).where(inArray(venues.ownerId, ids)).groupBy(venues.ownerId),
      db.select({ id: reviews.userId, n: sql<number>`count(*)::int` }).from(reviews).where(inArray(reviews.userId, ids)).groupBy(reviews.userId),
    ]);
    for (const r of vs) out[r.id].venues = r.n;
    for (const r of rs) out[r.id].reviews = r.n;
    return c.json(out, 200);
  },
);

/* Báo cáo vi phạm: đánh giá sân */
mountModeration(app, db, reports, {
  REVIEW: {
    find: async (id) => {
      const r = await db.query.reviews.findFirst({ where: eq(reviews.id, id) });
      return r && {
        label: `${r.userName} · ${r.rating}★ · ${r.venueName}`, excerpt: r.comment || "(Không có nhận xét)", link: `/san/${r.venueId}`,
        ownerId: r.userId, ownerName: r.userName, hidden: !!r.hiddenAt,
      };
    },
    setHidden: async (id, hidden) => {
      const [r] = await db.update(reviews).set({ hiddenAt: hidden ? new Date() : null }).where(eq(reviews.id, id)).returning();
      if (r) await recomputeRating(db, r.venueId);
    },
  },
});

export default app;
