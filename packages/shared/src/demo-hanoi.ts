/**
 * Sân bóng CÓ THẬT ở Hà Nội — tên & địa chỉ tổng hợp từ danh sách công khai
 * "Tổng hợp 100+ sân bóng đá cỏ nhân tạo tại Hà Nội" (sport9.vn).
 * Chỉ tên, địa chỉ, số liên hệ là thông tin thật. Số sân con, bảng giá, lịch trống trên PhuiLeague là
 * DỮ LIỆU MINH HỌA cho đồ án; ảnh thật của sân xem qua liên kết Google Maps.
 * [tên, địa chỉ, phường (theo danh sách phường trong locations.ts), SĐT]
 */
export const HANOI_REAL_VENUES: [string, string, string, string][] = [
  // Thanh Xuân
  ["Sân bóng Top Group", "Ngã ba Lê Văn Lương – Khuất Duy Tiến", "Thanh Xuân", "0856891616"],
  ["Sân bóng Minh Kiệt", "Đường Hoàng Minh Giám", "Thanh Xuân", "0978102022"],
  ["Sân bóng Khương Hạ", "Phố Khương Hạ", "Khương Đình", "0987866389"],
  ["Sân bóng Bộ Công An", "369 Cầu Dậu, Nguyễn Xiển", "Khương Đình", "0858885555"],
  ["Sân bóng Thượng Đình", "129 Nguyễn Trãi", "Thanh Xuân", "0842347826"],
  ["Sân bóng Nhà văn hóa Thanh Xuân", "186 Khuất Duy Tiến", "Thanh Xuân", "0866255526"],
  ["Sân bóng Sơn Trang 2", "Số 1 Hoàng Minh Giám", "Thanh Xuân", "0988005065"],
  ["Sân bóng VSA", "25D Lê Trọng Tấn, Khương Mai", "Khương Đình", "0977641696"],
  ["Sân bóng Giáp Nhất", "Ngõ 72 Nguyễn Trãi, Nhân Chính", "Thanh Xuân", "0882454115"],
  // Nam Từ Liêm & Bắc Từ Liêm
  ["Sân bóng CT6 – The Garden", "CT6 Khu đô thị Mỹ Đình", "Từ Liêm", "0949135909"],
  ["Sân bóng Mễ Trì Thượng", "Châu Văn Liêm, Mễ Trì", "Từ Liêm", "0986528891"],
  ["Sân bóng Mỹ Đình 2", "P2 Lê Quang Đạo, Mỹ Đình", "Từ Liêm", "0966116365"],
  ["Sân bóng Nhân Mỹ", "Làng Nhân Mỹ, Mỹ Đình", "Từ Liêm", "0904141089"],
  ["Sân bóng MIC Lương Thế Vinh", "379A Lương Thế Vinh, Trung Văn", "Từ Liêm", "0975764173"],
  ["Sân bóng Mirolin Sport Club", "Lê Đức Thọ, đối diện SVĐ Mỹ Đình", "Từ Liêm", "0363035585"],
  ["Sân bóng Thành Lâm VTC", "108 Mỹ Đình", "Từ Liêm", "0985736869"],
  ["Sân bóng Lê Văn Lương", "88 Lê Văn Lương, Trung Văn", "Từ Liêm", "0916311498"],
  ["Sân bóng Cổ Nhuế 2", "Đường Tăng Thiết Giáp, Cổ Nhuế", "Đông Ngạc", "0982493311"],
  // Cầu Giấy
  ["Sân bóng Cao đẳng Múa Hà Nội", "Hồ Tùng Mậu, Mai Dịch", "Cầu Giấy", "0985136869"],
  ["Sân bóng chân cầu vượt Mai Dịch", "Số 1 Phạm Hùng", "Cầu Giấy", "0985531619"],
  ["Sân bóng Thiên Trường", "Đường Hoàng Minh Giám, Trung Hòa", "Yên Hòa", "0946795885"],
  ["Sân bóng PVV Liên hợp thể thao", "22 Trần Thái Tông", "Cầu Giấy", "0905731986"],
  ["Sân bóng Yên Hòa 2", "Nguyễn Phong Sắc", "Cầu Giấy", "0372438600"],
  ["Sân bóng Đông Đô", "Cổng công viên Cầu Giấy, Dịch Vọng Hậu", "Cầu Giấy", "0986676116"],
  ["Sân bóng mini Trung Kính Hạ", "Số 6 Nguyễn Chánh, Trung Hòa", "Yên Hòa", "0915144060"],
  ["Sân bóng Thành Đồng", "Nam Trung Yên, Trung Hòa", "Yên Hòa", "0945697597"],
  // Hai Bà Trưng
  ["Sân bóng Vĩnh Tuy 30", "Ngõ 122 Vĩnh Tuy", "Vĩnh Tuy", "0833439999"],
  ["Sân bóng Thanh Nhàn", "Đối diện 187 Thanh Nhàn", "Hai Bà Trưng", "0984420372"],
  ["Sân bóng SportLand Vĩnh Tuy", "Số 25 ngõ 122 Vĩnh Tuy", "Vĩnh Tuy", "0359984845"],
  ["Sân bóng Minh Kiệt 44 Đại La", "44 Đại La, Đồng Tâm", "Bạch Mai", "0964434433"],
  // Hoàng Mai
  ["Sân bóng Định Công", "Ngõ 99 Định Công Hạ", "Định Công", "0855155885"],
  ["Sân bóng BKC Sport", "58 Linh Đường", "Hoàng Liệt", "0833878555"],
  ["Sân bóng Lĩnh Nam", "74 Thúy Lĩnh", "Lĩnh Nam", "0942572666"],
  ["Sân bóng Hồ Đền Lừ", "Ngã ba Đền Lừ, Tân Mai", "Hoàng Mai", "0856777779"],
  ["Sân bóng Linh Đàm", "Ngõ 32 Linh Đường", "Hoàng Liệt", "0903429669"],
  ["Sân bóng Đại Từ", "Đặng Xuân Bảng, Đại Kim", "Định Công", "0987652589"],
  ["Sân bóng 226 Vĩnh Hưng", "226 Vĩnh Hưng", "Hoàng Mai", "0945148867"],
  ["Sân bóng Pháp Vân", "Khu đô thị Pháp Vân, Giáp Bát", "Hoàng Liệt", "0333457274"],
  ["Sân bóng Tân Mai", "250 Tân Mai", "Hoàng Mai", "0914626883"],
  // Đống Đa
  ["Sân bóng Phòng không – Không quân", "Số 1 Trường Chinh", "Kim Liên", "0989836795"],
  ["Sân bóng ĐH Thủy Lợi", "Ngõ 95 Chùa Bộc, Trung Liệt", "Đống Đa", "0976299980"],
  ["Sân bóng Kim Liên", "Số 15 Hoàng Tích Trí", "Kim Liên", "0904136138"],
  ["Sân bóng Artex Thăng Long", "Số 60 Thịnh Hào 1, Tôn Đức Thắng", "Đống Đa", "0942237335"],
  ["Sân bóng ĐH Công Đoàn", "167 Tây Sơn", "Đống Đa", "0979912791"],
  ["Sân bóng 69 Hoàng Cầu", "Số 69 Hoàng Cầu, Chợ Dừa", "Đống Đa", "0985296589"],
  ["Sân bóng Chùa Láng", "112 Chùa Láng, Láng Thượng", "Láng", "0961629889"],
  ["Sân bóng ĐH Ngân Hàng", "Số 12 Chùa Bộc", "Kim Liên", "0978987737"],
  // Ba Đình
  ["Sân bóng Viglacera Hoàng Hoa Thám", "Số 671 Hoàng Hoa Thám", "Ngọc Hà", "0904646025"],
  ["Sân bóng Hồng Hà", "Đường Hồng Hà, Phúc Xá", "Ba Đình", "0942418158"],
  ["Sân bóng Quần Ngựa", "Văn Cao", "Ngọc Hà", "0936356393"],
  ["Sân bóng Đại Việt", "24 Nguyễn Công Hoan", "Ngọc Hà", "0944199376"],
  ["Sân bóng Phạm Hồng Thái", "Số 1 Phạm Hồng Thái", "Ba Đình", "0906561199"],
  // Tây Hồ
  ["Sân bóng Xuân La", "101 Xuân La", "Tây Hồ", "0913210774"],
  ["Sân bóng An Dương", "Ngõ 76 An Dương, Yên Phụ", "Tây Hồ", "0984380888"],
  ["Sân bóng Bầu Trời Xanh", "Công viên nước Hồ Tây, Quảng An", "Tây Hồ", "0966601545"],
  // Long Biên
  ["Sân bóng Đường sắt Long Biên", "Số 2 ngõ 167 Gia Quất", "Bồ Đề", "0911371801"],
  ["Sân bóng ven đê 1", "138 Phú Viên", "Bồ Đề", "0328875038"],
  ["Sân bóng ven đê 2", "302 Phú Viên", "Bồ Đề", "0944341979"],
  ["Sân bóng Vinhomes Riverside", "Khu đô thị Vinhomes Riverside", "Việt Hưng", "0969089999"],
  ["Sân bóng Tin Lớn", "Bồ Đề", "Bồ Đề", "0904512267"],
  ["Sân bóng Chương Dương", "Bồ Đề", "Bồ Đề", "0988169439"],
  ["Sân bóng Thạch Cầu", "Khu Mô Đền, Lâm Du", "Bồ Đề", "0976816869"],
  ["Sân bóng Ái Mộ", "99 Ái Mộ, Ngọc Thụy", "Bồ Đề", "0904397766"],
  ["Sân bóng Garden City", "Tổ 12 đường Thạch Bàn", "Long Biên", "0383694954"],
  ["Sân bóng Gia Quất", "Ngõ 54 ngách 268/58, Ngọc Thụy", "Bồ Đề", "0913366770"],
  ["Sân bóng Hòa Bình", "Chân cầu Vĩnh Tuy, Thượng Thanh", "Long Biên", "0336912636"],
  ["Sân bóng Vietnet", "Cầu Vĩnh Tuy, Thượng Thanh", "Long Biên", "0986197622"],
  // Hà Đông
  ["Sân bóng Zon9", "Khu đô thị Văn Quán", "Hà Đông", "0917698989"],
  ["Sân bóng Bắc Việt", "Yên Xá, Tân Triều", "Thanh Liệt", "0969799235"],
  ["Sân bóng C500", "Học viện An ninh, Văn Quán", "Hà Đông", "0966886500"],
  ["Sân bóng Cường Quốc 2", "Đa Sỹ, Kiến Hưng", "Kiến Hưng", "0962611167"],
  ["Sân bóng Bình Minh 2", "Công viên thể thao Hà Đông, đường Cầu Đơ", "Kiến Hưng", "0366311182"],
  ["Sân bóng Cầu Đơ", "46 Lê Hồng Phong", "Hà Đông", "0356525327"],
  ["Sân bóng Mậu Lương", "Đường Mậu Lương", "Kiến Hưng", "0963161719"],
  ["Sân bóng Thắng Lợi", "NO33-LK07 Hà Trì, Hà Cầu", "Hà Đông", "0933565589"],
  ["Sân bóng Bắc Việt 3", "Đường Tô Hiệu, Hà Cầu", "Hà Đông", "0987189308"],
  ["Sân bóng La Khê", "Ngã ba Lý Tự Trọng – Ngô Đình Mẫn, La Khê", "Dương Nội", "0966856896"],
  ["Sân bóng Văn Phú", "Ngõ 20 phố Vạn Phúc", "Hà Đông", "0966026286"],
  ["Sân bóng Mộ Lao", "Tổ 16 Mộ Lao", "Hà Đông", "0963088986"],
  ["Sân bóng Văn Quán", "Đường 19/5, Văn Quán", "Hà Đông", "0917483333"],
  ["Sân bóng Minh Kiệt Dương Nội", "Trường VIS, gần Aeon Mall Hà Đông", "Dương Nội", "0904458863"],
];

/** Liên kết mở đúng địa điểm trên Google Maps (kèm ảnh thật, đánh giá thật của sân). */
export const googleMapsSearchUrl = (name: string, address: string, ward: string, province = "Hà Nội") =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${address}, ${ward}, ${province}`)}`;
