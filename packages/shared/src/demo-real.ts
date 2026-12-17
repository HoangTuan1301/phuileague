/**
 * Sân bóng CÓ THẬT ở các tỉnh miền Bắc (ngoài Hà Nội) — tên & địa chỉ tổng hợp từ các danh bạ sân công khai
 * (thegioithethao.vn, vecgroup.vn, tuanviet.vn, sports.be5.com.vn, diadiem247.com, các trang toplist địa phương).
 * Địa chỉ giữ nguyên như nguồn (một số là Plus Code của Google Maps, tìm được trực tiếp trên Google Maps).
 * Chỉ tên, địa chỉ, số liên hệ là thông tin thật. Số sân con, bảng giá, lịch trống trên PhuiLeague là
 * DỮ LIỆU MINH HỌA cho đồ án.
 * [tên, địa chỉ, phường/xã (theo danh sách trong locations.ts), SĐT ("" nếu nguồn không ghi)]
 */
export type RealVenue = [name: string, address: string, ward: string, phone: string];

export const REAL_VENUES_BY_PROVINCE: Record<string, RealVenue[]> = {
  "hai-phong": [
    ["Sân bóng đá Đằng Lâm", "Lực Hành, Đằng Lâm, Hải An", "Hải An", ""],
    ["Sân bóng Đông Hải 1", "3/14/274 Bùi Thị Từ Nhiên, Đông Hải 1, Hải An", "Hải An", ""],
    ["Sân bóng đá nhân tạo 240", "286 Đà Nẵng, Vạn Mỹ, Ngô Quyền", "Ngô Quyền", ""],
    ["Sân bóng đá mini Cựu Viên", "Cựu Viên, Bắc Sơn, Kiến An", "Kiến An", ""],
    ["Sân bóng Đại học Dân lập Hải Phòng", "124 Lạch Tray, Lê Chân", "Lê Chân", ""],
    ["Sân bóng Thành Đông", "Đường Nguyễn Dữ, Cẩm Thượng, Hải Dương", "Hải Dương", ""],
  ],
  "quang-ninh": [
    ["Sân bóng đá 88 Legend", "1A Trần Văn Quang, Hạ Long", "Hạ Long", ""],
    ["Sân bóng đá Quảng Hưng", "W4W3+J97, Hạ Long", "Hạ Long", "0963686959"],
    ["Sân bóng nhân tạo Cẩm Bình", "Đường Thanh Niên, Cẩm Bình, Cẩm Phả", "Cẩm Phả", ""],
    ["Sân bóng đá Cao Sơn", "Đường Hoàng Quốc Việt, Cẩm Sơn, Cẩm Phả", "Cẩm Phả", ""],
    ["Sân bóng đá 24/7", "Đường Nguyễn Địa Lô, Cửa Ông, Cẩm Phả", "Cửa Ông", ""],
    ["Sân bóng cỏ nhân tạo Mông Dương", "ĐT329, Mông Dương, Cẩm Phả", "Mông Dương", ""],
    ["Sân cỏ nhân tạo 314 Vàng Danh", "Khu 3, Vàng Danh, Uông Bí", "Vàng Danh", ""],
    ["Sân cỏ nhân tạo Uông Bí", "Quang Trung, Uông Bí", "Uông Bí", ""],
  ],
  "bac-ninh": [
    ["Sân bóng Suối Hoa", "Đường Ngô Gia Tự, Vũ Ninh", "Kinh Bắc", "0336497243"],
    ["Sân bóng Đại Phúc", "Đại Phúc, Bắc Ninh", "Kinh Bắc", "0868357976"],
    ["Sân bóng YNa", "Đường Âu Cơ, Tiền Ninh Vệ", "Kinh Bắc", "0942823448"],
    ["Sân bóng Vệ An", "Thiên Đức, Tiền Ninh Vệ", "Võ Cường", "0963010868"],
    ["Sân bóng Phương Cầu", "Đường Trần Bình Trọng, Phương Liễu, Quế Võ", "Phương Liễu", "0963839565"],
    ["Sân bóng Hải Nam", "Long Châu, Yên Phong", "Yên Phong", "0978343784"],
    ["Sân bóng đá Minh Phương", "Đường Cô Bắc, Lê Lợi, Bắc Giang", "Bắc Giang", "0204350145"],
    ["Sân bóng đá nhân tạo 379", "15 Nguyễn Doãn Địch, Trần Nguyên Hãn, Bắc Giang", "Bắc Giang", "0344801991"],
  ],
  "hung-yen": [
    ["Sân bóng nhân tạo Hiến Nam", "Đường Nguyễn Bỉnh Khiêm, Hiến Nam", "Phố Hiến", ""],
    ["Sân cỏ nhân tạo Khánh An", "Dương Quang, Mỹ Hào", "Mỹ Hào", "0976751990"],
    ["Sân bóng đá cỏ nhân tạo Asean Arena", "Trưng Trắc, Văn Lâm", "Như Quỳnh", "0977540789"],
    ["Sân bóng đá Đại An", "Nghĩa Trai, Văn Lâm", "Như Quỳnh", "0838631991"],
    ["Sân bóng TPG – Yên Mỹ", "Vòng xuyến Ngã 5 Yên Mỹ, Tân Lập", "Yên Mỹ", "0365683989"],
    ["Sân bóng Hưng Sơn", "Dốc Đen, Trần Lãm, Thái Bình", "Thái Bình", "0985222111"],
    ["Sân cỏ nhân tạo Hương Hà (Trang Long cũ)", "439 Ngô Thì Nhậm, Trần Lãm, Thái Bình", "Thái Bình", "0948966222"],
    ["Sân bóng đá Lam Sơn", "Đông Xuân, Đông Hưng", "Đông Hưng", "0937056595"],
  ],
  "ninh-binh": [
    ["Sân bóng Mạnh Dũng", "476 Đặng Xuân Bảng, Nam Vân, Nam Định", "Nam Định", ""],
    ["Sân bóng Lộc Hạ", "Đường Tuệ Tĩnh, Lộc Vượng, Nam Định", "Nam Định", ""],
    ["Sân bóng Vườn Xoài", "23 Lạc Long Quân, Cửa Nam, Nam Định", "Nam Định", ""],
    ["Sân bóng nhân tạo Nam Mỹ Stadium", "Đường Võ Nguyên Giáp, Nam Mỹ, Nam Trực", "Nam Trực", ""],
    ["Sân bóng cỏ nhân tạo Thanh Xuân", "Quốc lộ 1A, Mai Sơn, Yên Mô", "Yên Mô", ""],
  ],
  "phu-tho": [
    ["Sân bóng cỏ nhân tạo Vườn Bia Dũng Bò", "Tổ 3, Đường Trần Phú, Dữu Lâu, Việt Trì", "Việt Trì", "0964887438"],
    ["Sân bóng đá Đức Thịnh", "Khu 4, Dữu Lâu, Việt Trì", "Việt Trì", ""],
    ["Sân bóng nhân tạo Vân Cơ", "Tổ 14A Khu 3, Vân Cơ, Việt Trì", "Việt Trì", ""],
    ["Sân bóng Nam Việt Trì", "Đường Âu Cơ, Sông Lô, Việt Trì", "Việt Trì", ""],
    ["Sân cỏ nhân tạo Động Lực", "Đường Tôn Đức Thắng, Chu Hóa, Việt Trì", "Việt Trì", ""],
    ["Sân bóng Việt Đức", "Liên Bảo, Vĩnh Yên", "Vĩnh Yên", ""],
    ["Sân bóng Doanh Gia", "Đường Nguyễn Tông Lỗi, Khai Quang, Vĩnh Yên", "Vĩnh Yên", ""],
  ],
  "thai-nguyen": [
    ["Sân bóng cỏ nhân tạo Tân Long", "Số 40 ngõ 236 Dương Tự Minh, Quán Triều", "Quan Triều", "0345999693"],
    ["Sân cỏ nhân tạo Thái Hưng", "Ngõ 756 Cách Mạng Tháng 8, Gia Sàng", "Gia Sàng", ""],
    ["Sân cỏ nhân tạo Gia Sàng", "463 Cách Mạng Tháng 8, Gia Sàng", "Gia Sàng", ""],
    ["Sân cỏ nhân tạo Quang Vinh", "JR58+GPR, Quang Vinh, Thái Nguyên", "Quan Triều", "0963715930"],
    ["Sân bóng nhân tạo Đại học Nông Lâm Thái Nguyên", "Quyết Thắng, Thái Nguyên", "Quyết Thắng", ""],
  ],
  "lao-cai": [
    ["Sân bóng Phố Mới", "Đường Phan Đình Phùng, Phố Mới, Lào Cai", "Lào Cai", ""],
    ["Sân bóng nhân tạo Cốc Lếu", "Đường Phan Chu Trinh, Cốc Lếu, Lào Cai", "Lào Cai", ""],
    ["Sân bóng cỏ nhân tạo Nam Tiến", "Bắc Cường, Lào Cai", "Lào Cai", ""],
    ["Sân bóng cỏ nhân tạo Hoàng Nam", "Tổ 11, Yên Ninh, Yên Bái", "Yên Bái", ""],
    ["Sân bóng Babylon", "PV7J+3XR, Nguyễn Thái Học, Yên Bái", "Yên Bái", ""],
    ["Sân bóng Sunrise", "PW83+V43, Minh Tân, Yên Bái", "Yên Bái", "0588889298"],
  ],
  "tuyen-quang": [
    ["Sân bóng đá Dốc Đỏ", "Dốc Đỏ, Tuyên Quang", "Minh Xuân", "0912288872"],
    ["Sân bóng cỏ nhân tạo Sơn Dương", "Tổ dân phố Quyết Tiến, Sơn Dương", "Sơn Dương", ""],
    ["Sân cỏ nhân tạo Hùng Hằng", "188 Vĩnh Lộc, Chiêm Hóa", "Chiêm Hóa", ""],
    ["Sân cỏ nhân tạo Viettel Hà Giang", "Đường Lý Tự Trọng, Trần Phú, Hà Giang", "Hà Giang 1", ""],
    ["Sân bóng cỏ nhân tạo Phong Quang", "Quang Trung, Hà Giang", "Hà Giang 2", ""],
  ],
  "lang-son": [
    ["Sân bóng đá cỏ nhân tạo T2", "33 Ngô Gia Tự, Đông Kinh", "Đông Kinh", ""],
    ["Sân bóng đá Hải Lâm", "45 Văn Vỉ, Chi Lăng, Lạng Sơn", "Lương Văn Tri", ""],
    ["Sân cỏ nhân tạo Bông Lau", "Khối 14 Bông Lau, Hoàng Văn Thụ, Lạng Sơn", "Lương Văn Tri", "0978789304"],
    ["Sân bóng Tam Thanh", "Ngõ 175 Tam Thanh, Lạng Sơn", "Tam Thanh", ""],
  ],
  "cao-bang": [
    ["Sân bóng Toàn Thắng", "Nàm Keo, Tân Giang, Cao Bằng", "Tân Giang", ""],
    ["Sân bóng Nà Cạn", "Nà Cạn, Cao Bằng", "Thục Phán", ""],
    ["Sân bóng Hòa An", "ĐT204, Nước Hai, Hòa An", "Hòa An", ""],
  ],
  "dien-bien": [
    ["Sân bóng Tapo", "125 Lê Trọng Tấn, Thanh Bình, Điện Biên Phủ", "Điện Biên Phủ", ""],
    ["Sân bóng Thành Hoàng", "Noọng Hẹt, Điện Biên", "Noọng Hẹt", ""],
  ],
  "son-la": [
    ["Sân cỏ bóng đá Thành Công", "Tổ 3, Chiềng Sinh, Sơn La", "Chiềng Sinh", ""],
    ["Sân bóng Picenza Sơn La", "Đường Lê Hiến Mai, Chiềng An, Sơn La", "Chiềng An", ""],
    ["Sân bóng X Zone", "Đường Nguyễn Du, Quyết Thắng, Sơn La", "Tô Hiệu", "0869078989"],
    ["Sân bóng Sung Phong", "Bản Ca Láp, Chiềng Ngần, Sơn La", "Chiềng Sinh", ""],
  ],
  "lai-chau": [
    ["Sân bóng Công an tỉnh Lai Châu", "Đường Nguyễn Hữu Thọ, Tân Phong, Lai Châu", "Tân Phong", ""],
    ["Sân bóng Tình Ca", "Tổ 10, Tân Phong, Lai Châu", "Tân Phong", ""],
    ["Sân bóng nhân tạo Phương Thanh", "Đường Huỳnh Thúc Kháng, Đoàn Kết, Lai Châu", "Đoàn Kết", ""],
  ],
};
