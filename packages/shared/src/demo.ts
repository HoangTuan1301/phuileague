/**
 * Dữ liệu demo cố định (ID không đổi) để các service tự seed độc lập mà vẫn khớp nhau.
 * Cụm sân là SÂN CÓ THẬT (tên, địa chỉ công khai); số sân con, giá, lịch trống là dữ liệu minh họa.
 */
import type { FieldType, Foot, Level, PlayFrequency, Position, Role } from "./constants";
import { googleMapsSearchUrl, HANOI_REAL_VENUES } from "./demo-hanoi";
import { REAL_VENUES_BY_PROVINCE } from "./demo-real";
import { PROVINCES } from "./locations";

export const DEMO_PASSWORD = "123456";

const uid = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

export interface DemoUser {
  id: string; fullName: string; email: string; phone: string; role: Role;
  province?: string; position?: Position; foot?: Foot; level?: Level; birthday?: string; bio?: string; lookingForTeam?: boolean;
  playFrequency?: PlayFrequency;
}

export const DEMO_USERS: DemoUser[] = [
  { id: uid("00000000", 1), fullName: "Nguyễn Văn Khách", email: "khach@demo.vn", phone: "0901000001", role: "CUSTOMER" },
  { id: uid("00000000", 2), fullName: "Trần Chủ Sân", email: "chusan@demo.vn", phone: "0901000002", role: "OWNER" },
  { id: uid("00000000", 3), fullName: "Lê Quản Trị", email: "admin@demo.vn", phone: "0901000003", role: "ADMIN" },
  { id: uid("00000000", 4), fullName: "Phạm Văn Hải", email: "chusan.haiphong@demo.vn", phone: "0901000004", role: "OWNER" },
  { id: uid("00000000", 5), fullName: "Đỗ Thị Quỳnh", email: "chusan.dongbac@demo.vn", phone: "0901000005", role: "OWNER" },
  { id: uid("00000000", 6), fullName: "Hoàng Minh Tây", email: "chusan.taybac@demo.vn", phone: "0901000006", role: "OWNER" },
  { id: uid("00000000", 7), fullName: "Vũ Đức Hà", email: "chusan.hanoi@demo.vn", phone: "0901000007", role: "OWNER" },
  { id: uid("00000000", 8), fullName: "Bùi Văn Mới", email: "chusanmoi@demo.vn", phone: "0901000008", role: "CUSTOMER" },
  // Tài khoản quản lý các sân có thật ở Hà Nội (thông tin công khai, chưa được chủ sân xác nhận)
  { id: uid("00000000", 9), fullName: "PhuiLeague Danh bạ sân", email: "danhba@demo.vn", phone: "0901000009", role: "OWNER" },
];
DEMO_USERS[0] = { ...DEMO_USERS[0], province: "ha-noi", position: "MF", foot: "RIGHT", level: "AVERAGE", birthday: "2004-05-20", bio: "Mê đá phủi tối thứ 3, thứ 5. Thích đá sân 7.", lookingForTeam: false, playFrequency: "WEEKLY_2_3" };

/** 12 cầu thủ mẫu — viết đánh giá sân, sau này dùng cho đội bóng & cáp kèo. */
const PLAYER_NAMES: [string, string, Position, Level][] = [
  ["Đặng Minh Quân", "ha-noi", "FW", "GOOD"], ["Ngô Đức Anh", "ha-noi", "GK", "AVERAGE"], ["Phan Thành Long", "ha-noi", "DF", "AVERAGE"],
  ["Vũ Hoàng Nam", "ha-noi", "MF", "SEMI_PRO"], ["Lý Gia Bảo", "hai-phong", "FW", "AVERAGE"], ["Trịnh Văn Tùng", "hai-phong", "DF", "CASUAL"],
  ["Mai Xuân Trường", "bac-ninh", "MF", "GOOD"], ["Hồ Quang Huy", "quang-ninh", "FW", "CASUAL"], ["Đinh Công Phượng", "ninh-binh", "MF", "GOOD"],
  ["Cao Tiến Dũng", "thai-nguyen", "DF", "AVERAGE"], ["Tạ Văn Hậu", "phu-tho", "GK", "GOOD"], ["Kiều Anh Tuấn", "hung-yen", "ANY", "CASUAL"],
];
export const DEMO_PLAYERS: DemoUser[] = PLAYER_NAMES.map(([fullName, province, position, level], i) => ({
  id: uid("00000000", 100 + i), fullName, email: `cauthu${i + 1}@demo.vn`, phone: `09020000${String(i + 10).padStart(2, "0")}`,
  role: "CUSTOMER", province, position, level, foot: i % 4 === 3 ? "LEFT" : "RIGHT",
  birthday: `${1995 + (i % 9)}-0${1 + (i % 9)}-1${i % 9}`, lookingForTeam: i % 3 === 0,
  playFrequency: (["WEEKLY_1", "WEEKLY_2_3", "WEEKLY_4_PLUS", "RARELY"] as const)[i % 4],
}));
export const DEMO_OWNER_ID = DEMO_USERS[1].id;
/** Tài khoản "danh bạ" giữ các sân Hà Nội không gán cho chủ sân demo. */
export const DEMO_DIRECTORY_ID = DEMO_USERS[8].id;
const [, main, , haiPhong, dongBac, tayBac, haNoi2, newOwner, directory] = DEMO_USERS;

export interface DemoPitch {
  id: string; name: string; type: FieldType; surface: string;
  pricePerHour: number; peakPricePerHour: number; weekendSurcharge: number;
}
export interface DemoVenue {
  id: string; ownerId: string; name: string; province: string; ward: string; address: string;
  lat: number; lng: number; phone: string; description: string; amenities: string[];
  openHour: number; closeHour: number; color: string; rating: number; ratingCount: number;
  status: "APPROVED" | "PENDING"; pitches: DemoPitch[]; images: string[];
  /** Chỉ có ở sân có thật: mở địa điểm trên Google Maps (ảnh & đánh giá thật). */
  googleMapsUrl?: string | null;
}

/**
 * Ảnh minh họa từ Unsplash (miễn phí theo Unsplash License — https://unsplash.com/license).
 * Unsplash khuyến khích nhúng trực tiếp (hotlink) ảnh từ images.unsplash.com.
 * COVER: ảnh toàn cảnh sân (làm ảnh đại diện); EXTRA: cảnh đá bóng, khung thành, chi tiết.
 */
const U = (id: string) => `https://images.unsplash.com/photo-${id}`;
export const DEMO_COVER_IMAGES = [
  "1779288440792-f47b71179e21", "1556056504-5c7696c4c28d", "1607414721186-5309963d7b52", "1510526292299-20af3f62d453",
  "1641029185333-7ed62a19d5f0", "1652732876761-47eb529fa714", "1635272340267-84d197fe6ded", "1521217078329-f8fc1becab68",
  "1487466365202-1afdb86c764e", "1785003897037-d7f67231b232", "1785003897039-68237919dc5f", "1759210720456-c9814f721479",
  "1431324155629-1a6deb1dec8d", "1784212022990-c27bff622c88", "1778500386897-30149f22a39f", "1725030971668-684f1e8ca8ee",
  "1652190364244-96ad73c21c4c", "1553627220-92f0446b6a5f", "1517747614396-d21a78b850e8", "1778500386872-1bfcab52d1f3",
].map(U);
export const DEMO_EXTRA_IMAGES = [
  "1785528235825-02c9f23e7382", "1785528235863-486fb475b22c", "1782974396379-c86aa9cf3c1c", "1797129264549-14cf4e0480d7",
  "1704633785114-52104ce3d626", "1630420598913-44208d36f9af", "1630420598771-dd52ab08c8cb", "1676444920926-c8a084ec4003",
  "1699519638135-a6734c58b361", "1494177310973-4841f7d5a882", "1600077063877-22118d6290eb", "1551958219-acbc608c6377",
  "1587384474964-3a06ce1ce699", "1574676581439-89ee9f0a7bf1", "1763775594018-4a84eeadd83d",
].map(U);

// Sinh số giả ngẫu nhiên có hạt giống => lần seed nào cũng ra cùng dữ liệu
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
}

const COLORS = ["emerald", "teal", "lime", "green", "cyan"];
const ALL_AMENITIES = ["Đèn LED", "Bãi đỗ xe máy", "Bãi đỗ ô tô", "Phòng thay đồ", "Tắm nước nóng", "Nước uống", "Căng-tin", "Wifi", "Thuê áo bib", "Thuê bóng", "Camera quay trận"];

/** 4–6 ảnh mỗi cụm sân: 1 ảnh toàn cảnh làm ảnh đại diện + ảnh khác, không trùng trong cùng cụm sân. */
function pickImages(i: number, r: () => number) {
  const n = 4 + Math.floor(r() * 3);
  const imgs = [DEMO_COVER_IMAGES[i % DEMO_COVER_IMAGES.length], DEMO_COVER_IMAGES[(i * 7 + 3) % DEMO_COVER_IMAGES.length]];
  for (let k = 0; imgs.length < n; k++) {
    const pool = k % 3 === 2 ? DEMO_COVER_IMAGES : DEMO_EXTRA_IMAGES;
    const img = pool[(i * 5 + k * 3 + Math.floor(r() * pool.length)) % pool.length];
    if (!imgs.includes(img)) imgs.push(img);
  }
  return imgs;
}

/** Chủ sân demo phụ trách từng tỉnh (để thử trang quản lý); các sân Hà Nội còn lại thuộc tài khoản danh bạ. */
const PITCH_COUNTS = [3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 7, 8];

function ownerFor(province: string, region: string, idx: number) {
  if (province === "ha-noi") return idx < 5 ? main.id : idx < 15 ? haNoi2.id : directory.id;
  if (province === "hai-phong") return haiPhong.id;
  return region === "DBSH" ? dongBac.id : tayBac.id;
}

/**
 * Tất cả cụm sân đều là SÂN CÓ THẬT (tên, địa chỉ, SĐT công khai — xem demo-hanoi.ts, demo-real.ts).
 * Số sân con, bảng giá, lịch trống là dữ liệu minh họa. Miền Bắc chủ yếu là sân 7 người, vài nơi có sân 11.
 */
function buildVenues(): DemoVenue[] {
  const r = rng(2026);
  const venues: DemoVenue[] = [];
  let vi = 0;
  let pi = 0;
  for (const p of PROVINCES) {
    // Hệ số giá theo khu vực: Hà Nội đắt nhất, miền núi rẻ hơn
    const factor = p.code === "ha-noi" ? 1.15 : ["hai-phong", "quang-ninh", "bac-ninh"].includes(p.code) ? 0.95 : p.region === "DBSH" ? 0.85 : 0.75;
    const list = p.code === "ha-noi" ? HANOI_REAL_VENUES : REAL_VENUES_BY_PROVINCE[p.code] ?? [];
    list.forEach(([name, address, wardName, phone], idx) => {
      vi++;
      const ward = p.wards.find((w) => w.name === wardName) ?? p.wards[0];
      // Thực tế: phần lớn cụm sân có 4–5 sân 7 người, nhiều nơi 6–8 sân; hiếm khi chỉ 2–3 sân
      const pitchCount = PITCH_COUNTS[Math.floor(r() * PITCH_COUNTS.length)];
      const has11 = pitchCount >= 5 && r() < 0.2;
      const pitches: DemoPitch[] = Array.from({ length: pitchCount }, (_, k) => {
        pi++;
        const type: FieldType = has11 && k === pitchCount - 1 ? "SAN_11" : "SAN_7";
        const base = type === "SAN_7" ? 480000 : 1500000;
        const price = Math.round((base * factor * (0.9 + r() * 0.25)) / 10000) * 10000;
        return {
          id: uid("30000000", pi), name: `Sân ${k + 1}`, type, surface: "Cỏ nhân tạo",
          pricePerHour: price, peakPricePerHour: Math.round((price * 1.35) / 10000) * 10000,
          weekendSurcharge: [0, 10, 10, 15, 20][Math.floor(r() * 5)],
        };
      });
      const extra = ALL_AMENITIES.filter((a) => !["Đèn LED", "Bãi đỗ xe máy", "Nước uống"].includes(a)).filter(() => r() < 0.3);
      venues.push({
        id: uid("20000000", vi), ownerId: ownerFor(p.code, p.region, idx), name, province: p.code, ward: ward.name, address,
        lat: +(ward.lat + (r() - 0.5) * 0.014).toFixed(5), lng: +(ward.lng + (r() - 0.5) * 0.014).toFixed(5), phone,
        description: "", amenities: ["Đèn LED", "Bãi đỗ xe máy", "Nước uống", ...extra],
        openHour: 6, closeHour: r() < 0.3 ? 24 : 23, color: COLORS[vi % COLORS.length],
        rating: 5, ratingCount: 0, status: "APPROVED", pitches, images: pickImages(vi, r),
        googleMapsUrl: googleMapsSearchUrl(name, address, ward.name, p.name),
      });
    });
  }
  // Một cụm sân đang chờ admin duyệt — để demo luồng duyệt chủ sân
  venues.push({
    id: uid("20000000", 999), ownerId: newOwner.id, name: "Sân bóng Hoàng Hôn",
    province: "ha-noi", ward: "Từ Liêm", address: "Số 18 Lê Đức Thọ", lat: 21.0305, lng: 105.7685, phone: "0901000008",
    description: "Cụm sân mới khai trương, 3 sân 7 người, cỏ nhân tạo thế hệ 3.", amenities: ["Đèn LED", "Bãi đỗ xe máy", "Nước uống"],
    openHour: 6, closeHour: 23, color: "teal", rating: 5, ratingCount: 0, status: "PENDING", images: pickImages(7, rng(9)),
    pitches: [1, 2, 3].map((k) => ({
      id: uid("30000000", 9990 + k), name: `Sân ${k}`, type: "SAN_7" as const, surface: "Cỏ nhân tạo",
      pricePerHour: 450000, peakPricePerHour: 600000, weekendSurcharge: 10,
    })),
  });
  return venues;
}

export const DEMO_VENUES = buildVenues();

/* ---------- Đánh giá mẫu ---------- */
const COMMENTS: [number, string][] = [
  [5, "Sân đẹp, cỏ mới, đèn sáng. Chủ sân nhiệt tình, sẽ quay lại!"],
  [5, "Đặt online tiện, đến nơi là có sân luôn, không phải chờ."],
  [4, "Sân ổn, giá hợp lý. Giờ vàng hơi đông nên nên đặt sớm."],
  [4, "Mặt cỏ êm, có nước uống miễn phí. Chỗ để xe hơi chật."],
  [5, "Đá tối rất mát, đèn LED sáng đều cả sân. Recommend!"],
  [3, "Sân được, nhưng lưới khung thành hơi cũ, mong chủ sân thay mới."],
  [4, "Vị trí dễ tìm, gần đường lớn. Phòng thay đồ sạch sẽ."],
  [5, "Anh em đá cố định ở đây mỗi tuần, chưa bao giờ bị trùng lịch."],
  [4, "Giá tốt so với khu vực, nhân viên hỗ trợ nhanh."],
  [2, "Hôm đó trời mưa sân hơi đọng nước ở góc, mong khắc phục."],
];
export interface DemoReview { id: string; venueId: string; venueName: string; userId: string; userName: string; rating: number; comment: string; daysAgo: number }

function buildReviews(): DemoReview[] {
  const r = rng(77);
  const out: DemoReview[] = [];
  let n = 0;
  for (const v of DEMO_VENUES.filter((x) => x.status === "APPROVED" && !x.googleMapsUrl)) {
    const count = 3 + Math.floor(r() * 6);
    const users = [...DEMO_PLAYERS].sort(() => r() - 0.5).slice(0, count);
    for (const u of users) {
      // Ưu tiên nhận xét tốt để điểm trung bình thực tế (~4.0–4.8)
      const [rating, comment] = COMMENTS[Math.floor(r() ** 1.6 * COMMENTS.length)];
      out.push({ id: uid("40000000", ++n), venueId: v.id, venueName: v.name, userId: u.id, userName: u.fullName, rating, comment, daysAgo: 1 + Math.floor(r() * 90) });
    }
  }
  return out;
}
export const DEMO_REVIEWS = buildReviews();
