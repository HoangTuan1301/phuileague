/**
 * Zod schema dùng chung giữa các service và giao diện.
 * Viết một lần — backend dùng để validate + sinh tài liệu OpenAPI,
 * frontend dùng để validate form.
 */
import { z } from "zod";
import { BOOKING_STATUSES, FEET, FIELD_TYPES, LEVELS, MAX_VENUE_IMAGES, MIN_VENUE_IMAGES, PLAY_FREQUENCIES, POSITIONS, ROLES, VENUE_STATUSES } from "./constants";
import { PROVINCE_CODES } from "./locations";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có dạng YYYY-MM-DD");

/* ---------- Auth ---------- */
export const RegisterInput = z.object({
  fullName: z.string().min(2, "Họ tên tối thiểu 2 ký tự").max(100),
  email: z.email("Email không hợp lệ"),
  phone: z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});
export type RegisterInput = z.infer<typeof RegisterInput>;

export const LoginInput = z.object({
  email: z.email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const ProfileFields = z.object({
  fullName: z.string().min(2, "Họ tên tối thiểu 2 ký tự").max(100),
  phone: z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
  avatarUrl: z.string().url().nullable(),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sinh không hợp lệ").nullable(),
  province: z.string().nullable(),
  bio: z.string().max(300, "Tối đa 300 ký tự").nullable(),
  position: z.enum(POSITIONS).nullable(),
  foot: z.enum(FEET).nullable(),
  level: z.enum(LEVELS).nullable(),
  playFrequency: z.enum(PLAY_FREQUENCIES).nullable(),
  lookingForTeam: z.boolean(),
});
export const UpdateProfileInput = ProfileFields.partial();
export type UpdateProfileInput = z.infer<typeof UpdateProfileInput>;

export const ChangePasswordInput = z.object({
  currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại"),
  newPassword: z.string().min(6, "Mật khẩu mới tối thiểu 6 ký tự"),
});

export const User = ProfileFields.extend({
  id: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  createdAt: z.string(),
});
export type User = z.infer<typeof User>;

/* ---------- Venue (cụm sân) & Pitch (sân con) ---------- */
export const PitchInput = z.object({
  name: z.string().min(1, "Nhập tên sân").max(50),
  type: z.enum(FIELD_TYPES),
  surface: z.string().max(50).default("Cỏ nhân tạo"),
  pricePerHour: z.number().int().min(50000, "Giá tối thiểu 50.000đ").max(10_000_000),
  peakPricePerHour: z.number().int().min(50000).max(10_000_000),
  weekendSurcharge: z.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});
export type PitchInput = z.infer<typeof PitchInput>;

export const Pitch = PitchInput.extend({ id: z.string(), venueId: z.string() });
export type Pitch = z.infer<typeof Pitch>;

/** Phần thông tin cụm sân (không kèm ràng buộc chéo) — dùng cho cập nhật một phần. */
export const VenueFields = z
  .object({
    name: z.string().min(3, "Tên cụm sân tối thiểu 3 ký tự").max(100),
    province: z.enum(PROVINCE_CODES, "Chọn tỉnh/thành phố"),
    ward: z.string().min(2, "Nhập phường/xã").max(60),
    address: z.string().min(5, "Nhập địa chỉ chi tiết").max(255),
    lat: z.number().min(8).max(24),
    lng: z.number().min(102).max(110),
    phone: z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số"),
    description: z.string().max(2000).default(""),
    amenities: z.array(z.string()).default([]),
    openHour: z.number().int().min(0).max(23).default(6),
    closeHour: z.number().int().min(1).max(24).default(23),
    color: z.string().default("emerald"),
    images: z.array(z.string().url()).max(MAX_VENUE_IMAGES, `Tối đa ${MAX_VENUE_IMAGES} ảnh`).default([]),
  });
export const VenueInput = VenueFields
  .refine((v) => v.images.length >= MIN_VENUE_IMAGES, { message: `Cần ít nhất ${MIN_VENUE_IMAGES} ảnh cụm sân`, path: ["images"] })
  .refine((v) => v.closeHour > v.openHour, { message: "Giờ đóng cửa phải sau giờ mở cửa", path: ["closeHour"] });
export type VenueInput = z.infer<typeof VenueInput>;

export const Venue = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string(),
  province: z.string(),
  provinceName: z.string(),
  ward: z.string(),
  address: z.string(),
  lat: z.number(),
  lng: z.number(),
  phone: z.string(),
  description: z.string(),
  amenities: z.array(z.string()),
  openHour: z.number(),
  closeHour: z.number(),
  color: z.string(),
  images: z.array(z.string()),
  /** Sân có thật: liên kết Google Maps để xem ảnh & đánh giá thật. */
  googleMapsUrl: z.string().nullable(),
  status: z.enum(VENUE_STATUSES),
  reviewNote: z.string().nullable(),
  rating: z.number(),
  ratingCount: z.number(),
  pitches: z.array(Pitch),
  createdAt: z.string(),
});
export type Venue = z.infer<typeof Venue>;

/** Bản rút gọn cho danh sách / bản đồ. */
export const VenueSummary = Venue.omit({ pitches: true, description: true, reviewNote: true }).extend({
  pitchCount: z.number(),
  pitchIds: z.array(z.string()),
  pitchTypes: z.array(z.enum(FIELD_TYPES)),
  minPrice: z.number(),
  distanceKm: z.number().nullable(),
});
export type VenueSummary = z.infer<typeof VenueSummary>;

/** Thông tin sân con kèm cụm sân — Booking Service cần để tính giá và giờ mở cửa. */
export const PitchDetail = Pitch.extend({
  venue: Venue.pick({ id: true, name: true, ownerId: true, openHour: true, closeHour: true, status: true, province: true, ward: true }),
});
export type PitchDetail = z.infer<typeof PitchDetail>;

/* ---------- Booking ---------- */
export const CreateBookingInput = z.object({
  pitchId: z.string(),
  date: dateStr,
  /** Các ô 30 phút liên tiếp (0 = 0:00, 37 = 18:30). */
  slots: z
    .array(z.number().int().min(0).max(47))
    .min(1, "Chọn ít nhất 1 ô (30 phút)")
    .max(8, "Tối đa 4 giờ (8 ô) mỗi lần đặt"),
  note: z.string().max(300).optional(),
});
export type CreateBookingInput = z.infer<typeof CreateBookingInput>;

/** Một ô 30 phút trên lịch của sân con. */
export const Slot = z.object({
  slot: z.number(),
  price: z.number(),
  isPeak: z.boolean(),
  status: z.enum(["AVAILABLE", "BOOKED", "HELD", "PAST"]),
});
export type Slot = z.infer<typeof Slot>;

export const Booking = z.object({
  id: z.string(),
  code: z.string(),
  userId: z.string(),
  pitchId: z.string(),
  pitchName: z.string(),
  venueId: z.string(),
  venueName: z.string(),
  date: z.string(),
  slots: z.array(z.number()),
  totalAmount: z.number(),
  status: z.enum(BOOKING_STATUSES),
  note: z.string().nullable(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
});
export type Booking = z.infer<typeof Booking>;

/** Lịch trống của cả cụm sân trong một ngày — mỗi sân con một dòng, mỗi ô 30 phút. */
export const VenueAvailability = z.object({
  date: z.string(),
  openHour: z.number(),
  closeHour: z.number(),
  pitches: z.array(z.object({
    pitchId: z.string(), name: z.string(), type: z.enum(FIELD_TYPES), pricePerHour: z.number(), peakPricePerHour: z.number(),
    slots: z.array(Slot),
  })),
});
export type VenueAvailability = z.infer<typeof VenueAvailability>;

/* ---------- Payment ---------- */
export const CreatePaymentInput = z.object({
  bookingId: z.string(),
  method: z.enum(["VNPAY", "DEMO"]).default("DEMO"),
});
export type CreatePaymentInput = z.infer<typeof CreatePaymentInput>;

/* ---------- Chung ---------- */
export const ErrorResponse = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

/* ---------- Đánh giá sân ---------- */
export const CreateReviewInput = z.object({
  bookingId: z.string(),
  rating: z.number().int().min(1, "Chọn số sao").max(5),
  comment: z.string().max(1000).default(""),
});
export type CreateReviewInput = z.infer<typeof CreateReviewInput>;

export const Review = z.object({
  id: z.string(),
  venueId: z.string(),
  venueName: z.string(),
  userId: z.string(),
  userName: z.string(),
  userAvatar: z.string().nullable(),
  bookingId: z.string().nullable(),
  rating: z.number(),
  comment: z.string(),
  ownerReply: z.string().nullable().default(null),
  ownerReplyAt: z.string().nullable().default(null),
  createdAt: z.string(),
});
export type Review = z.infer<typeof Review>;
