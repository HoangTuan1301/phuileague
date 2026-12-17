/** Các hằng số nghiệp vụ dùng chung cho toàn hệ thống. */

export const ROLES = ["CUSTOMER", "OWNER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

/** Loại sân con (pitch). */
/** Miền Bắc thực tế chỉ có sân 7 người và sân 11 người. */
export const FIELD_TYPES = ["SAN_7", "SAN_11"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** PAUSED: chủ sân tự tạm ngừng nhận đặt (khác SUSPENDED do admin khóa). */
export const VENUE_STATUSES = ["PENDING", "APPROVED", "PAUSED", "REJECTED", "SUSPENDED"] as const;
export type VenueStatus = (typeof VENUE_STATUSES)[number];
export const VENUE_STATUS_LABEL: Record<VenueStatus, string> = {
  PENDING: "Chờ duyệt", APPROVED: "Đang hoạt động", PAUSED: "Tạm ngừng", REJECTED: "Bị từ chối", SUSPENDED: "Tạm khóa",
};

export const AMENITIES = [
  "Đèn LED", "Bãi đỗ xe máy", "Bãi đỗ ô tô", "Phòng thay đồ", "Tắm nước nóng", "Nước uống",
  "Căng-tin", "Wifi", "Thuê áo bib", "Thuê bóng", "Camera quay trận", "Trọng tài (thuê thêm)", "Khán đài",
] as const;

export const FIELD_TYPE_LABEL: Record<FieldType, string> = {
  SAN_7: "Sân 7 người",
  SAN_11: "Sân 11 người",
};

export const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED", "EXPIRED", "COMPLETED"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn giữ chỗ",
  COMPLETED: "Đã hoàn thành",
};

/** Giờ mở cửa mặc định; mỗi cụm sân có thể tự đặt. Mỗi khung giờ 1 tiếng. */
export const OPEN_HOUR = 6;
export const CLOSE_HOUR = 23;
export const hoursBetween = (open: number, close: number) => Array.from({ length: Math.max(0, close - open) }, (_, i) => open + i);
export const HOURS: number[] = hoursBetween(OPEN_HOUR, CLOSE_HOUR);

/** Giờ vàng: 17h – 21h. */
export const PEAK_START = 17;
export const PEAK_END = 21;

/** Đơn PENDING được giữ chỗ trong bao nhiêu phút trước khi tự hết hạn. */
export const HOLD_MINUTES = 10;

/** Phải hủy trước giờ đá ít nhất bao nhiêu tiếng. */
export const CANCEL_BEFORE_HOURS = 6;

/* ---------- Ô đặt sân 30 phút ---------- */
/** Mỗi ô đặt sân dài 30 phút; ô số `s` bắt đầu lúc s×30 phút tính từ 0:00 (VD ô 37 = 18:30). */
export const SLOT_MINUTES = 30;
export const SLOTS_PER_HOUR = 60 / SLOT_MINUTES;
/** Tối thiểu 1 ô (30 phút), tối đa 8 ô (4 giờ) mỗi lần đặt. */
export const MAX_SLOTS_PER_BOOKING = 8;
/** Được đặt trước tối đa bao nhiêu ngày. */
export const BOOK_AHEAD_DAYS = 60;

export const SERVICE_NAMES = ["auth", "venue", "booking", "payment", "notification", "media", "team", "match", "tournament"] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

/* ---------- Hồ sơ cầu thủ ---------- */
export const POSITIONS = ["GK", "DF", "MF", "FW", "ANY"] as const;
export type Position = (typeof POSITIONS)[number];
export const POSITION_LABEL: Record<Position, string> = {
  GK: "Thủ môn", DF: "Hậu vệ", MF: "Tiền vệ", FW: "Tiền đạo", ANY: "Đá được nhiều vị trí",
};
export const LEVELS = ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = {
  CASUAL: "Giao lưu", AVERAGE: "Trung bình", GOOD: "Khá", SEMI_PRO: "Bán chuyên",
};
export const FEET = ["RIGHT", "LEFT", "BOTH"] as const;
export type Foot = (typeof FEET)[number];
export const FOOT_LABEL: Record<Foot, string> = { RIGHT: "Chân phải", LEFT: "Chân trái", BOTH: "Cả hai chân" };

/** Tần suất chơi bóng — để đội trưởng biết cầu thủ có đá đều không. */
export const PLAY_FREQUENCIES = ["RARELY", "WEEKLY_1", "WEEKLY_2_3", "WEEKLY_4_PLUS"] as const;
export type PlayFrequency = (typeof PLAY_FREQUENCIES)[number];
export const PLAY_FREQUENCY_LABEL: Record<PlayFrequency, string> = {
  RARELY: "Thỉnh thoảng", WEEKLY_1: "1 buổi/tuần", WEEKLY_2_3: "2–3 buổi/tuần", WEEKLY_4_PLUS: "4+ buổi/tuần",
};

/** Số ảnh tối thiểu / tối đa của một cụm sân. */
export const MIN_VENUE_IMAGES = 3;
export const MAX_VENUE_IMAGES = 10;

/* ---------- Cộng đồng: đội bóng & cáp kèo ---------- */
export const TEAM_ROLES = ["CAPTAIN", "VICE", "MEMBER"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];
export const TEAM_ROLE_LABEL: Record<TeamRole, string> = { CAPTAIN: "Đội trưởng", VICE: "Đội phó", MEMBER: "Thành viên" };

export const DEAL_TYPES = ["SPLIT", "LOSER_PAYS", "HOST_PAYS", "GUEST_PAYS"] as const;
export type DealType = (typeof DEAL_TYPES)[number];
export const DEAL_LABEL: Record<DealType, string> = {
  SPLIT: "Chia đôi tiền sân", LOSER_PAYS: "Thua trả sân", HOST_PAYS: "Đội nhà trả sân", GUEST_PAYS: "Đội khách trả sân",
};

export const MATCH_STATUSES = ["OPEN", "MATCHED", "COMPLETED", "CANCELLED", "EXPIRED"] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];
export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  OPEN: "Đang tìm đối", MATCHED: "Đã chốt kèo", COMPLETED: "Đã đá xong", CANCELLED: "Đã hủy", EXPIRED: "Hết hạn",
};
export const REQUEST_STATUSES = ["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const RECRUIT_STATUSES = ["OPEN", "FULL", "CLOSED"] as const;
export type RecruitStatus = (typeof RECRUIT_STATUSES)[number];

/** Điểm uy tín mặc định của đội mới (thang 5). */
export const DEFAULT_REPUTATION = 5;
