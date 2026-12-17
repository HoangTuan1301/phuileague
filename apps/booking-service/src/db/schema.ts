import { date, index, integer, pgSchema, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const booking = pgSchema("booking");

export const bookings = booking.table(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    userId: uuid("user_id").notNull(),
    userName: text("user_name").notNull(),
    userEmail: text("user_email").notNull(),
    // Sao chép (denormalize) từ Venue Service tại thời điểm đặt — đúng tinh thần
    // mỗi service tự chủ dữ liệu, không JOIN chéo sang CSDL của service khác.
    pitchId: uuid("pitch_id").notNull(),
    pitchName: text("pitch_name").notNull(),
    venueId: uuid("venue_id").notNull(),
    venueName: text("venue_name").notNull(),
    ownerId: uuid("owner_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    /** Các ô 30 phút đã đặt (0 = 0:00, 37 = 18:30). Giữ tên cột "hours" để nâng cấp CSDL không cần đổi tên cột. */
    slots: integer("hours").array().notNull(),
    totalAmount: integer("total_amount").notNull(),
    status: text("status", { enum: ["PENDING", "CONFIRMED", "CANCELLED", "EXPIRED", "COMPLETED"] }).notNull().default("PENDING"),
    note: text("note"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("bookings_user_idx").on(t.userId), index("bookings_owner_date_idx").on(t.ownerId, t.date)],
);

/**
 * Mỗi khung giờ đã giữ/đặt là một dòng. Mỗi ô 30 phút đã giữ/đặt là một dòng. Ràng buộc UNIQUE (pitch_id, date, ô)
 * đảm bảo ở mức CSDL rằng hai người KHÔNG THỂ đặt trùng một khung giờ,
 * kể cả khi gửi request cùng lúc.
 */
export const bookingSlots = booking.table(
  "booking_slots",
  {
    bookingId: uuid("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    pitchId: uuid("pitch_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    /** Ô 30 phút (cột CSDL tên "hour" giữ nguyên để không phải đổi tên khi nâng cấp). */
    slot: smallint("hour").notNull(),
  },
  (t) => [unique("booking_slots_unique").on(t.pitchId, t.date, t.slot)],
);
