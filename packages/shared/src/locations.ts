/**
 * Đơn vị hành chính miền Bắc sau sắp xếp (Nghị quyết 202/2025/QH15, hiệu lực 01/07/2025):
 * 2 cấp Tỉnh/Thành phố → Phường/Xã (không còn cấp huyện).
 * 15 tỉnh/thành: 9 tỉnh Trung du & miền núi phía Bắc + 6 tỉnh/thành Đồng bằng sông Hồng.
 *
 * Danh sách phường/xã dưới đây chỉ là MỘT PHẦN, dùng cho dữ liệu mẫu và gợi ý; tọa độ là vị trí gần đúng.
 * Khi đăng ký cụm sân, chủ sân nhập phường/xã bất kỳ.
 */
export interface Ward { name: string; lat: number; lng: number }
export interface Province {
  code: string;
  name: string;
  region: "DBSH" | "TDMNPB";
  merged?: string; // các tỉnh cũ hợp thành
  lat: number;
  lng: number;
  wards: Ward[];
}

export const REGION_LABEL = { DBSH: "Đồng bằng sông Hồng", TDMNPB: "Trung du & miền núi phía Bắc" } as const;

const w = (name: string, lat: number, lng: number): Ward => ({ name, lat, lng });

export const PROVINCES: Province[] = [
  { code: "ha-noi", name: "Hà Nội", region: "DBSH", lat: 21.0285, lng: 105.8542, wards: [
    w("Cầu Giấy", 21.0333, 105.794), w("Yên Hòa", 21.019, 105.792), w("Nghĩa Đô", 21.046, 105.798), w("Thanh Xuân", 20.994, 105.81),
    w("Khương Đình", 20.993, 105.818), w("Hoàng Mai", 20.975, 105.863), w("Định Công", 20.982, 105.832), w("Long Biên", 21.036, 105.89),
    w("Bồ Đề", 21.048, 105.878), w("Việt Hưng", 21.058, 105.9), w("Hà Đông", 20.971, 105.778), w("Kiến Hưng", 20.955, 105.79),
    w("Tây Hồ", 21.07, 105.82), w("Đống Đa", 21.018, 105.829), w("Láng", 21.023, 105.809), w("Từ Liêm", 21.028, 105.763),
    w("Xuân Phương", 21.035, 105.748), w("Đông Ngạc", 21.087, 105.78), w("Ba Đình", 21.042, 105.836), w("Ngọc Hà", 21.036, 105.821),
    w("Hai Bà Trưng", 21.006, 105.857), w("Bạch Mai", 21.0, 105.849), w("Vĩnh Tuy", 20.998, 105.874), w("Kim Liên", 21.008, 105.836),
    w("Hoàng Liệt", 20.966, 105.838), w("Lĩnh Nam", 20.983, 105.878), w("Thanh Liệt", 20.968, 105.808), w("Dương Nội", 20.979, 105.756),
  ] },
  { code: "hai-phong", name: "Hải Phòng", region: "DBSH", merged: "Hải Phòng + Hải Dương", lat: 20.8449, lng: 106.6881, wards: [
    w("Lê Chân", 20.85, 106.677), w("Ngô Quyền", 20.855, 106.699), w("Hải An", 20.83, 106.73), w("Kiến An", 20.81, 106.63),
    w("Hải Dương", 20.94, 106.33), w("Thành Đông", 20.937, 106.345),
  ] },
  { code: "quang-ninh", name: "Quảng Ninh", region: "DBSH", lat: 20.9599, lng: 107.0425, wards: [
    w("Hạ Long", 20.955, 107.08), w("Bãi Cháy", 20.96, 107.045), w("Cẩm Phả", 21.01, 107.27), w("Uông Bí", 21.035, 106.77),
    w("Cửa Ông", 21.03, 107.36), w("Mông Dương", 21.07, 107.33), w("Vàng Danh", 21.1, 106.8),
  ] },
  { code: "bac-ninh", name: "Bắc Ninh", region: "DBSH", merged: "Bắc Ninh + Bắc Giang", lat: 21.186, lng: 106.0763, wards: [
    w("Kinh Bắc", 21.186, 106.076), w("Võ Cường", 21.172, 106.06), w("Bắc Giang", 21.273, 106.194), w("Từ Sơn", 21.12, 105.96),
    w("Phương Liễu", 21.13, 106.13), w("Yên Phong", 21.205, 105.99),
  ] },
  { code: "hung-yen", name: "Hưng Yên", region: "DBSH", merged: "Hưng Yên + Thái Bình", lat: 20.6464, lng: 106.0511, wards: [
    w("Phố Hiến", 20.656, 106.055), w("Thái Bình", 20.446, 106.337), w("Trần Hưng Đạo", 20.45, 106.34),
    w("Mỹ Hào", 20.93, 106.07), w("Như Quỳnh", 20.98, 106.0), w("Yên Mỹ", 20.89, 106.02), w("Đông Hưng", 20.55, 106.35),
  ] },
  { code: "ninh-binh", name: "Ninh Bình", region: "DBSH", merged: "Ninh Bình + Hà Nam + Nam Định", lat: 20.2506, lng: 105.9745, wards: [
    w("Hoa Lư", 20.253, 105.975), w("Nam Định", 20.42, 106.168), w("Phủ Lý", 20.541, 105.914),
    w("Nam Trực", 20.33, 106.2), w("Yên Mô", 20.13, 105.99),
  ] },
  { code: "phu-tho", name: "Phú Thọ", region: "TDMNPB", merged: "Phú Thọ + Vĩnh Phúc + Hòa Bình", lat: 21.3227, lng: 105.4019, wards: [
    w("Việt Trì", 21.322, 105.402), w("Vĩnh Yên", 21.309, 105.605), w("Phúc Yên", 21.238, 105.705), w("Hòa Bình", 20.817, 105.338),
  ] },
  { code: "thai-nguyen", name: "Thái Nguyên", region: "TDMNPB", merged: "Thái Nguyên + Bắc Kạn", lat: 21.5942, lng: 105.8482, wards: [
    w("Phan Đình Phùng", 21.594, 105.848), w("Gia Sàng", 21.574, 105.837), w("Bắc Kạn", 22.147, 105.834),
    w("Quan Triều", 21.62, 105.81), w("Quyết Thắng", 21.59, 105.81),
  ] },
  { code: "lao-cai", name: "Lào Cai", region: "TDMNPB", merged: "Lào Cai + Yên Bái", lat: 22.4856, lng: 103.9707, wards: [
    w("Lào Cai", 22.485, 103.97), w("Yên Bái", 21.722, 104.911), w("Sa Pa", 22.336, 103.844),
  ] },
  { code: "tuyen-quang", name: "Tuyên Quang", region: "TDMNPB", merged: "Tuyên Quang + Hà Giang", lat: 21.8233, lng: 105.2141, wards: [
    w("Minh Xuân", 21.823, 105.214), w("Hà Giang 1", 22.823, 104.984), w("Hà Giang 2", 22.81, 104.975),
    w("Sơn Dương", 21.7, 105.39), w("Chiêm Hóa", 22.15, 105.27),
  ] },
  { code: "lang-son", name: "Lạng Sơn", region: "TDMNPB", lat: 21.8537, lng: 106.7615, wards: [
    w("Lương Văn Tri", 21.853, 106.761), w("Đông Kinh", 21.847, 106.77), w("Tam Thanh", 21.85, 106.75),
  ] },
  { code: "cao-bang", name: "Cao Bằng", region: "TDMNPB", lat: 22.6657, lng: 106.2577, wards: [
    w("Thục Phán", 22.666, 106.258), w("Tân Giang", 22.65, 106.27), w("Hòa An", 22.7, 106.2),
  ] },
  { code: "dien-bien", name: "Điện Biên", region: "TDMNPB", lat: 21.386, lng: 103.023, wards: [
    w("Điện Biên Phủ", 21.386, 103.023), w("Mường Thanh", 21.38, 103.01), w("Noọng Hẹt", 21.33, 103.0),
  ] },
  { code: "son-la", name: "Sơn La", region: "TDMNPB", lat: 21.3256, lng: 103.9188, wards: [
    w("Tô Hiệu", 21.327, 103.914), w("Chiềng An", 21.34, 103.9), w("Chiềng Sinh", 21.3, 103.93),
  ] },
  { code: "lai-chau", name: "Lai Châu", region: "TDMNPB", lat: 22.3964, lng: 103.4582, wards: [
    w("Tân Phong", 22.396, 103.458), w("Đoàn Kết", 22.39, 103.47),
  ] },
];

export const PROVINCE_CODES = PROVINCES.map((p) => p.code) as [string, ...string[]];
export const provinceByCode = (code: string) => PROVINCES.find((p) => p.code === code);

/** Khoảng cách đường chim bay (km) — công thức Haversine. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
