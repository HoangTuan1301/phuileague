import { reportsTable } from "@sanbong/shared/server";
import { boolean, index, integer, jsonb, pgSchema, real, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const venue = pgSchema("venue");

/** Cụm sân — một địa điểm của chủ sân, gồm nhiều sân con. */
export const venues = venue.table(
  "venues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    name: text("name").notNull(),
    province: text("province").notNull(),
    ward: text("ward").notNull(),
    address: text("address").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    phone: text("phone").notNull(),
    description: text("description").notNull().default(""),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    openHour: smallint("open_hour").notNull().default(6),
    closeHour: smallint("close_hour").notNull().default(23),
    color: text("color").notNull().default("emerald"),
    /** @deprecated cột cũ (1 ảnh) — giữ lại để nâng cấp CSDL không phải hỏi đổi tên cột; dùng `images`. */
    imageUrl: text("image_url"),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    googleMapsUrl: text("google_maps_url"),
    status: text("status", { enum: ["PENDING", "APPROVED", "PAUSED", "REJECTED", "SUSPENDED"] }).notNull().default("PENDING"),
    reviewNote: text("review_note"),
    rating: real("rating").notNull().default(5),
    ratingCount: integer("rating_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("venues_province_idx").on(t.province, t.status), index("venues_owner_idx").on(t.ownerId)],
);

/** Sân con thuộc một cụm sân. */
export const pitches = venue.table(
  "pitches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", { enum: ["SAN_7", "SAN_11"] }).notNull(),
    surface: text("surface").notNull().default("Cỏ nhân tạo"),
    pricePerHour: integer("price_per_hour").notNull(),
    peakPricePerHour: integer("peak_price_per_hour").notNull(),
    weekendSurcharge: integer("weekend_surcharge").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pitches_venue_idx").on(t.venueId)],
);

/** Đánh giá cụm sân — chỉ người đã đá xong (xác minh qua Booking Service) mới được đánh giá, mỗi lượt đặt 1 lần. */
export const reviews = venue.table(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
    venueName: text("venue_name").notNull(),
    userId: uuid("user_id").notNull(),
    userName: text("user_name").notNull(),
    userAvatar: text("user_avatar"),
    bookingId: uuid("booking_id"),
    rating: smallint("rating").notNull(),
    comment: text("comment").notNull().default(""),
    /** Chủ sân trả lời công khai dưới đánh giá */
    ownerReply: text("owner_reply"),
    ownerReplyAt: timestamp("owner_reply_at", { withTimezone: true }),
    /** Quản trị viên ẩn vì vi phạm (không hiện công khai, không tính vào điểm sân) */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reviews_venue_idx").on(t.venueId, t.createdAt), uniqueIndex("reviews_booking_uq").on(t.bookingId)],
);

/** Báo cáo vi phạm đánh giá sân (bảng chung do @sanbong/shared định nghĩa). */
export const reports = reportsTable(venue);
