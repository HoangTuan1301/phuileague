/**
 * Dữ liệu mẫu Giai đoạn 2 (đội bóng, kèo, tuyển người, thông báo). ID cố định để
 * Team / Match / Notification Service seed độc lập mà vẫn khớp nhau.
 */
import type { DealType, FieldType, Level, Position, TeamRole } from "./constants";
import { addDays } from "./date";
import { DEMO_PLAYERS, DEMO_USERS } from "./demo";

const uid = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const P = DEMO_PLAYERS;
const KHACH = DEMO_USERS[0];

export interface DemoTeam {
  id: string; name: string; province: string; ward: string | null; level: Level; description: string; homeDays: string;
  captainId: string; inviteCode: string; reputation: number; reputationCount: number; wins: number; draws: number; losses: number;
  members: { userId: string; role: TeamRole }[];
}

const T = (n: number) => uid("50000000", n);
const team = (
  n: number, name: string, province: string, ward: string | null, level: Level, captain: string, others: string[],
  stats: [number, number, number, number, number], description: string, homeDays: string,
): DemoTeam => ({
  id: T(n), name, province, ward, level, description, homeDays, captainId: captain, inviteCode: `DEMO${String(n).padStart(3, "0")}`,
  reputation: stats[0], reputationCount: stats[1], wins: stats[2], draws: stats[3], losses: stats[4],
  members: [{ userId: captain, role: "CAPTAIN" }, ...others.map((u, i) => ({ userId: u, role: (i === 0 ? "VICE" : "MEMBER") as TeamRole }))],
});

export const DEMO_TEAMS: DemoTeam[] = [
  team(1, "FC Cầu Giấy United", "ha-noi", "Cầu Giấy", "AVERAGE", KHACH.id, [P[0].id, P[1].id, P[2].id], [4.7, 12, 8, 3, 4], "Anh em văn phòng khu Cầu Giấy, đá vui là chính, fair-play.", "Tối thứ 3, thứ 5"),
  team(2, "Anh Em Bồ Đề", "ha-noi", "Bồ Đề", "GOOD", P[3].id, [P[0].id], [4.8, 20, 15, 4, 6], "Đội phủi lâu năm bên Long Biên, đá chắc, ít bỏ kèo.", "Tối thứ 4, chủ nhật"),
  team(3, "Thanh Xuân Phủi", "ha-noi", "Thanh Xuân", "AVERAGE", P[1].id, [P[2].id, P[11].id], [4.5, 9, 5, 2, 5], "Sinh viên & cựu sinh viên khu Thanh Xuân.", "Tối thứ 6"),
  team(4, "Hà Đông Old Boys", "ha-noi", "Hà Đông", "CASUAL", P[2].id, [], [4.9, 7, 2, 2, 5], "Hội các ông chú U35, đá giao lưu rèn sức khỏe.", "Sáng chủ nhật"),
  team(5, "Long Biên FC", "ha-noi", "Long Biên", "AVERAGE", P[0].id, [P[3].id], [4.3, 10, 6, 1, 5], "Đá sân 7 bên kia sông, thích kèo chia đôi.", "Tối thứ 2, thứ 7"),
  team(6, "Phủi Lê Chân", "hai-phong", "Lê Chân", "AVERAGE", P[4].id, [P[5].id], [4.6, 11, 7, 2, 4], "Đội phủi đất Cảng, nhiệt tình, vui vẻ.", "Tối thứ 3, thứ 7"),
  team(7, "Hải An Stars", "hai-phong", "Hải An", "CASUAL", P[5].id, [], [4.4, 5, 2, 1, 3], "Đá giao lưu cuối tuần.", "Chiều chủ nhật"),
  team(8, "Kinh Bắc FC", "bac-ninh", "Kinh Bắc", "GOOD", P[6].id, [], [4.8, 14, 10, 2, 3], "Đội phong trào mạnh của Bắc Ninh.", "Tối thứ 5"),
  team(9, "Hạ Long Sea", "quang-ninh", "Hạ Long", "CASUAL", P[7].id, [], [4.5, 6, 3, 1, 3], "Anh em ngành du lịch Hạ Long.", "Tối thứ 2"),
  team(10, "Hoa Lư Boys", "ninh-binh", "Hoa Lư", "GOOD", P[8].id, [], [4.7, 8, 6, 1, 2], "Đá chắc chắn, đúng giờ.", "Tối thứ 6"),
  team(11, "Gang Thép Youth", "thai-nguyen", "Gia Sàng", "AVERAGE", P[9].id, [], [4.2, 6, 3, 0, 4], "Đội trẻ đất Thái.", "Tối thứ 4"),
  team(12, "Việt Trì United", "phu-tho", "Việt Trì", "GOOD", P[10].id, [], [4.6, 9, 6, 2, 2], "Đội bóng thành phố ngã ba sông.", "Tối thứ 7"),
];

/** ID cố định của 4 giải mẫu (Giai đoạn 3) — để thông báo mẫu trỏ đúng giải. */
export const DEMO_TOURNAMENT_IDS = [1, 2, 3, 4].map((n) => uid("70000000", n));

export const teamBrief = (t: DemoTeam) => ({
  id: t.id, name: t.name, logoUrl: null, level: t.level, reputation: t.reputation, reputationCount: t.reputationCount, played: t.wins + t.draws + t.losses,
});

export interface DemoPost {
  id: string; teamId: string; province: string; area: string; date: string; startHour: number; duration: number; pitchType: FieldType;
  deal: DealType; hasVenue: boolean; venueName: string; note: string; status: "OPEN" | "MATCHED" | "COMPLETED"; opponentTeamId: string | null;
}
export interface DemoRecruit {
  id: string; teamId: string; province: string; area: string; date: string; startHour: number; positions: Position[]; slots: number;
  fee: number; level: Level; venueName: string; note: string;
}

/** Sinh kèo / tuyển người theo ngày chạy seed để luôn có dữ liệu "sắp tới". */
export function buildCommunity(today: string) {
  const D = (n: number) => addDays(today, n);
  const tm = (n: number) => DEMO_TEAMS[n - 1];
  const post = (n: number, t: number, d: number, h: number, pitch: FieldType, deal: DealType, area: string, extra: Partial<DemoPost> = {}): DemoPost => ({
    id: uid("60000000", n), teamId: T(t), province: tm(t).province, area, date: D(d), startHour: h, duration: pitch === "SAN_11" ? 2 : h >= 20 ? 1 : 2,
    pitchType: pitch, deal, hasVenue: false, venueName: "", note: "", status: "OPEN", opponentTeamId: null, ...extra,
  });
  const posts: DemoPost[] = [
    post(1, 1, 2, 19, "SAN_7", "SPLIT", "Cầu Giấy / Nghĩa Đô", { hasVenue: true, venueName: "Sân bóng Đông Đô", note: "Đã đặt sân, cần đối cùng trình độ trung bình. Áo xanh." }),
    post(2, 2, 1, 20, "SAN_7", "LOSER_PAYS", "Long Biên / Bồ Đề", { note: "Đội mạnh, tìm đối khá trở lên." }),
    post(3, 3, 3, 18, "SAN_7", "SPLIT", "Thanh Xuân", { note: "Sinh viên, đá vui vẻ." }),
    post(4, 4, 4, 7, "SAN_7", "HOST_PAYS", "Hà Đông", { hasVenue: true, venueName: "Sân cỏ Kim Cương Hà Đông", note: "Đội nhà trả sân, chỉ cần đối giao lưu vui vẻ." }),
    post(5, 5, 5, 19, "SAN_7", "SPLIT", "Long Biên"),
    post(6, 6, 2, 19, "SAN_7", "SPLIT", "Lê Chân / Ngô Quyền", { note: "Ưu tiên đối Hải Phòng." }),
    post(7, 7, 6, 16, "SAN_7", "SPLIT", "Hải An"),
    post(8, 8, 3, 20, "SAN_7", "LOSER_PAYS", "TP. Bắc Ninh"),
    post(9, 9, 4, 18, "SAN_7", "SPLIT", "Bãi Cháy / Hạ Long"),
    post(10, 10, 2, 19, "SAN_7", "SPLIT", "Hoa Lư / Nam Định"),
    post(11, 11, 5, 20, "SAN_7", "SPLIT", "Gia Sàng"),
    post(12, 12, 3, 19, "SAN_7", "LOSER_PAYS", "Việt Trì"),
    // Đã chốt (tương lai) & đã đá (quá khứ) — để demo trạng thái và báo kết quả
    post(13, 3, 1, 19, "SAN_7", "SPLIT", "Thanh Xuân", { status: "MATCHED", opponentTeamId: T(5) }),
    post(14, 1, -1, 19, "SAN_7", "SPLIT", "Cầu Giấy", { status: "MATCHED", opponentTeamId: T(2), hasVenue: true, venueName: "Sân bóng Đông Đô", note: "Trận hôm qua — đội trưởng 2 đội hãy báo kết quả." }),
    post(15, 1, -8, 20, "SAN_7", "SPLIT", "Cầu Giấy", { status: "COMPLETED", opponentTeamId: T(4) }),
  ];
  const requests = [
    { id: uid("61000000", 1), postId: posts[0].id, teamId: T(2), message: "Bọn mình đá chắc, đúng giờ. Áo đỏ nhé!" },
    { id: uid("61000000", 2), postId: posts[0].id, teamId: T(5), message: "Long Biên FC xin kèo, trình độ tương đương." },
    { id: uid("61000000", 3), postId: posts[2].id, teamId: T(4), message: "" },
  ];
  const matchReviews = [
    { postId: posts[14].id, teamId: T(1), goalsFor: 5, goalsAgainst: 3, opponentShowedUp: true, rating: 5, comment: "Các chú đá rất fair-play, vui vẻ." },
    { postId: posts[14].id, teamId: T(4), goalsFor: 3, goalsAgainst: 5, opponentShowedUp: true, rating: 5, comment: "Đội trẻ đá hay, đúng giờ." },
  ];
  const rec = (n: number, t: number, d: number, h: number, positions: Position[], slots: number, fee: number, area: string, venueName = "", note = ""): DemoRecruit => ({
    id: uid("62000000", n), teamId: T(t), province: tm(t).province, area, date: D(d), startHour: h, positions, slots, fee, level: tm(t).level, venueName, note,
  });
  const recruits: DemoRecruit[] = [
    rec(1, 1, 2, 19, ["GK"], 1, 50000, "Cầu Giấy", "Sân bóng Đông Đô", "Thiếu thủ môn cho kèo tối thứ này."),
    rec(2, 2, 1, 20, ["DF", "MF"], 2, 0, "Bồ Đề", "", "Đội trả tiền sân, chỉ cần đến đá!"),
    rec(3, 3, 3, 18, ["ANY"], 3, 40000, "Thanh Xuân", "", "Đá sân 5, ai cũng được, vui là chính."),
    rec(4, 5, 5, 19, ["FW"], 1, 50000, "Long Biên"),
    rec(5, 6, 2, 19, ["GK", "DF"], 2, 50000, "Lê Chân"),
    rec(6, 8, 3, 20, ["MF"], 1, 0, "TP. Bắc Ninh", "", "Tuyển thành viên lâu dài."),
    rec(7, 10, 2, 19, ["DF"], 1, 50000, "Hoa Lư"),
  ];
  const applications = [
    { id: uid("63000000", 1), postId: recruits[0].id, user: P[10], position: "GK" as Position, message: "Mình bắt chính ở Việt Trì, đang ở HN cuối tuần này." },
    { id: uid("63000000", 2), postId: recruits[0].id, user: P[1], position: "GK" as Position, message: "" },
  ];
  const inbox = [
    { userId: KHACH.id, type: "MATCH_REQUEST", title: "Anh Em Bồ Đề muốn nhận kèo của FC Cầu Giấy United", body: "Uy tín 4.8★ · 25 trận · “Bọn mình đá chắc, đúng giờ. Áo đỏ nhé!”", link: `/cap-keo/${posts[0].id}`, minutesAgo: 25 },
    { userId: KHACH.id, type: "MATCH_REQUEST", title: "Long Biên FC muốn nhận kèo của FC Cầu Giấy United", body: "Uy tín 4.3★ · 12 trận", link: `/cap-keo/${posts[0].id}`, minutesAgo: 60 },
    { userId: KHACH.id, type: "RECRUIT_APPLY", title: "Tạ Văn Hậu muốn đá cho FC Cầu Giấy United", body: "Vị trí: Thủ môn · “Mình bắt chính ở Việt Trì…”", link: `/cap-keo/tuyen/${recruits[0].id}`, minutesAgo: 90 },
    { userId: KHACH.id, type: "MATCH_SUGGESTED", title: "Kèo mới phù hợp: Thanh Xuân Phủi tìm đối", body: "Sân 5 người · 18:00 — xem ngay", link: `/cap-keo/${posts[2].id}`, minutesAgo: 180 },
    { userId: KHACH.id, type: "MATCH_REVIEW_DUE", title: "Hãy báo kết quả trận FC Cầu Giấy United – Anh Em Bồ Đề", body: "Trận hôm qua đã kết thúc. Báo tỷ số & đánh giá uy tín đội bạn.", link: `/cap-keo/${posts[13].id}`, minutesAgo: 600 },
    { userId: KHACH.id, type: "TOURNAMENT_REGISTER", title: "Thanh Xuân Phủi đăng ký giải Cúp Phủi Khương Đình 2027", body: "Uy tín 4.5★ · 12 trận · “Đội mình xin một suất!”", link: `/giai-dau/${DEMO_TOURNAMENT_IDS[2]}?tab=doi`, minutesAgo: 45 },
    { userId: KHACH.id, type: "TOURNAMENT_RESULT", title: "Cúp Phủi Hà Nội Mùa Đông: vòng 4 đã đá xong", body: "Bạn là BTC — hãy nhập tỷ số & cầu thủ ghi bàn để cập nhật bảng xếp hạng.", link: `/giai-dau/${DEMO_TOURNAMENT_IDS[0]}?tab=lich`, minutesAgo: 400 },
  ];
  return { posts, requests, matchReviews, recruits, applications, inbox };
}
